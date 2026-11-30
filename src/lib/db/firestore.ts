import type { BatchOperation, Database, QueryOptions, QueryResult, Where } from "./types";
import { getAdminDb } from "@/lib/firebase/admin";

/** Firestore rejects nested undefined values. Remove them recursively. */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (item !== undefined) result[key] = stripUndefined(item);
    }
    return result as T;
  }
  return value;
}

class FirestoreDatabase implements Database {
  constructor(private readonly firestore: import("firebase-admin/firestore").Firestore) {}

  private get db() {
    return this.firestore;
  }

  async get<T extends { id: string }>(path: string): Promise<T | null> {
    const snapshot = await this.db.doc(path).get();
    if (!snapshot.exists) return null;
    return { ...(snapshot.data() as Record<string, unknown>), id: snapshot.id } as T;
  }

  async set<T extends object>(path: string, data: T): Promise<void> {
    await this.db.doc(path).set(stripUndefined(data) as Record<string, unknown>);
  }

  async update<T extends object>(path: string, patch: Partial<T>): Promise<void> {
    await this.db.doc(path).update(stripUndefined(patch) as Record<string, unknown>);
  }

  async delete(path: string): Promise<void> {
    await this.db.doc(path).delete();
  }

  async deleteTree(path: string): Promise<void> {
    await this.db.recursiveDelete(this.db.doc(path));
  }

  private buildQuery(collectionPath: string, options: QueryOptions) {
    let query: import("firebase-admin/firestore").Query = this.db.collection(collectionPath);
    for (const clause of options.where ?? []) {
      query = query.where(clause.field, clause.op as never, clause.value as never);
    }
    for (const order of options.orderBy ?? []) {
      query = query.orderBy(order.field, order.direction);
    }
    return query;
  }

  async list<T extends { id: string }>(
    collectionPath: string,
    options: QueryOptions = {},
  ): Promise<QueryResult<T>> {
    const limit = options.limit ?? 20;
    let query = this.buildQuery(collectionPath, options);

    if (options.cursor) {
      const cursorSnap = await this.db.doc(`${collectionPath}/${options.cursor}`).get();
      if (cursorSnap.exists) {
        query = query.startAfter(cursorSnap);
      }
    }

    const snapshot = await query.limit(limit + 1).get();
    const docs = snapshot.docs.slice(0, limit);
    const items = docs.map(
      (doc) => ({ ...(doc.data() as Record<string, unknown>), id: doc.id }) as T,
    );
    const hasMore = snapshot.docs.length > limit;
    return {
      items,
      nextCursor: hasMore ? docs[docs.length - 1]?.id ?? null : null,
    };
  }

  async count(collectionPath: string, where: Where[] = []): Promise<number> {
    let query: import("firebase-admin/firestore").Query = this.db.collection(collectionPath);
    for (const clause of where) {
      query = query.where(clause.field, clause.op as never, clause.value as never);
    }
    const snapshot = await query.count().get();
    return snapshot.data().count;
  }

  async collectionGroup<T extends { id: string }>(
    group: string,
    options: QueryOptions = {},
  ): Promise<QueryResult<T>> {
    const limit = options.limit ?? 20;
    let query: import("firebase-admin/firestore").Query = this.db.collectionGroup(group);
    for (const clause of options.where ?? []) {
      query = query.where(clause.field, clause.op as never, clause.value as never);
    }
    for (const order of options.orderBy ?? []) {
      query = query.orderBy(order.field, order.direction);
    }
    if (options.cursor) {
      const segments = options.cursor.split("/");
      const id = segments[segments.length - 1];
      // Fall back to the collection group query when the parent path is unknown.
      if (options.cursor.includes("/")) {
        const snapshot = await this.db.doc(options.cursor).get();
        if (snapshot.exists) query = query.startAfter(snapshot);
      } else {
        // Cursor ids are unique enough; query for the document snapshot by
        // scanning the group is not possible, so re-query without cursor.
        void id;
      }
    }
    const snapshot = await query.limit(limit + 1).get();
    const docs = snapshot.docs.slice(0, limit);
    const items = docs.map(
      (doc) => ({ ...(doc.data() as Record<string, unknown>), id: doc.id }) as T,
    );
    return {
      items,
      nextCursor: snapshot.docs.length > limit ? docs[docs.length - 1]?.ref.path ?? null : null,
    };
  }

  async batch(operations: BatchOperation[]): Promise<void> {
    const batch = this.db.batch();
    for (const operation of operations) {
      const ref = this.db.doc(operation.path);
      if (operation.type === "delete") batch.delete(ref);
      else if (operation.type === "set") batch.set(ref, stripUndefined(operation.data) as Record<string, unknown>);
      else batch.update(ref, stripUndefined(operation.data) as Record<string, unknown>);
    }
    await batch.commit();
  }
}

export function createFirestoreDatabase(): Database {
  return new FirestoreDatabase(getAdminDb());
}

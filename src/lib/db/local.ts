import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  BatchOperation,
  Database,
  QueryOptions,
  QueryResult,
  Where,
} from "./types";

/**
 * File-backed database used for local development, tests and previews.
 * It implements the same query contract as Firestore, including cursor
 * pagination, so application code is identical in both modes.
 *
 * It is not intended for production: writes are serialized in-process and the
 * whole database lives in a single JSON file.
 */

interface LocalState {
  version: 1;
  collections: Record<string, Record<string, Record<string, unknown>>>;
}

const DATA_DIR = process.env.CMS_LOCAL_DATA_DIR ?? path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");

function emptyState(): LocalState {
  return { version: 1, collections: {} };
}

function splitDocPath(docPath: string): { collection: string; id: string } {
  const segments = docPath.split("/").filter(Boolean);
  if (segments.length < 2) throw new Error(`Invalid document path: ${docPath}`);
  return { collection: segments.slice(0, -1).join("/"), id: segments[segments.length - 1] };
}

function readValue(source: unknown, field: string): unknown {
  if (source === null || source === undefined) return undefined;
  const parts = field.split(".");
  let current: unknown = source;
  for (const part of parts) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === undefined || a === null) return 1;
  if (b === undefined || b === null) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b));
}

function matches(doc: Record<string, unknown>, clauses: Where[]): boolean {
  for (const clause of clauses) {
    const value = readValue(doc, clause.field);
    switch (clause.op) {
      case "==":
        if (value !== clause.value) return false;
        break;
      case "!=":
        if (value === clause.value) return false;
        break;
      case "in":
        if (!Array.isArray(clause.value) || !clause.value.includes(value as never)) return false;
        break;
      case "array-contains":
        if (!Array.isArray(value) || !value.includes(clause.value as never)) return false;
        break;
      case ">":
        if (value === undefined || compareValues(value, clause.value) <= 0) return false;
        break;
      case ">=":
        if (value === undefined || compareValues(value, clause.value) < 0) return false;
        break;
      case "<":
        if (value === undefined || compareValues(value, clause.value) >= 0) return false;
        break;
      case "<=":
        if (value === undefined || compareValues(value, clause.value) > 0) return false;
        break;
      default:
        return false;
    }
  }
  return true;
}

class LocalDatabase implements Database {
  private state: LocalState | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  private async waitForWrites(): Promise<void> {
    await this.queue.catch(() => undefined);
  }

  private async load(): Promise<LocalState> {
    if (this.state) return this.state;
    try {
      const raw = await fs.readFile(DATA_FILE, "utf8");
      const parsed = JSON.parse(raw) as LocalState;
      this.state = parsed?.collections ? parsed : emptyState();
    } catch {
      this.state = emptyState();
    }
    return this.state;
  }

  private async persist(state: LocalState): Promise<void> {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${DATA_FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(state, null, 2), "utf8");
    await fs.rename(tmp, DATA_FILE);
  }

  private async mutate<T>(operation: (state: LocalState) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const state = await this.load();
      const result = operation(state);
      await this.persist(state);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run as Promise<T>;
  }

  private collection(state: LocalState, collection: string): Record<string, Record<string, unknown>> {
    if (!state.collections[collection]) state.collections[collection] = {};
    return state.collections[collection];
  }

  async get<T extends { id: string }>(docPath: string): Promise<T | null> {
    await this.waitForWrites();
    const { collection, id } = splitDocPath(docPath);
    const state = await this.load();
    const doc = state.collections[collection]?.[id];
    return doc ? ({ ...doc, id } as T) : null;
  }

  async set<T extends object>(pathValue: string, data: T): Promise<void> {
    await this.mutate((state) => {
      const { collection, id } = splitDocPath(pathValue);
      this.collection(state, collection)[id] = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
    });
  }

  async update<T extends object>(pathValue: string, patch: Partial<T>): Promise<void> {
    await this.mutate((state) => {
      const { collection, id } = splitDocPath(pathValue);
      const existing = this.collection(state, collection)[id];
      if (!existing) throw new Error(`Document not found: ${pathValue}`);
      this.collection(state, collection)[id] = {
        ...existing,
        ...(JSON.parse(JSON.stringify(patch)) as Record<string, unknown>),
      };
    });
  }

  async delete(docPath: string): Promise<void> {
    await this.mutate((state) => {
      const { collection, id } = splitDocPath(docPath);
      delete state.collections[collection]?.[id];
    });
  }

  async deleteTree(docPath: string): Promise<void> {
    await this.mutate((state) => {
      const { collection, id } = splitDocPath(docPath);
      const prefix = `${collection}/${id}/`;
      delete state.collections[collection]?.[id];
      for (const key of Object.keys(state.collections)) {
        if (key.startsWith(prefix)) delete state.collections[key];
      }
    });
  }

  async list<T extends { id: string }>(
    collectionPath: string,
    options: QueryOptions = {},
  ): Promise<QueryResult<T>> {
    await this.waitForWrites();
    const state = await this.load();
    const docs = state.collections[collectionPath] ?? {};
    const where = options.where ?? [];
    let items = Object.entries(docs)
      .map(([id, data]) => ({ ...data, id }) as T)
      .filter((doc) => matches(doc as Record<string, unknown>, where));

    // Deterministic tie-breaker for stable cursors.
    items = items.sort((a, b) => {
      for (const order of options.orderBy ?? []) {
        const result = compareValues(readValue(a, order.field), readValue(b, order.field));
        if (result !== 0) return order.direction === "asc" ? result : -result;
      }
      return a.id.localeCompare(b.id);
    });

    let start = 0;
    if (options.cursor) {
      const index = items.findIndex((item) => item.id === options.cursor);
      start = index >= 0 ? index + 1 : 0;
    }

    const limit = options.limit ?? 20;
    const page = items.slice(start, start + limit);
    const hasMore = start + limit < items.length;
    return { items: page, nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null };
  }

  async count(collectionPath: string, where: Where[] = []): Promise<number> {
    await this.waitForWrites();
    const state = await this.load();
    const docs = state.collections[collectionPath] ?? {};
    return Object.values(docs).filter((doc) => matches(doc, where)).length;
  }

  async collectionGroup<T extends { id: string }>(
    group: string,
    options: QueryOptions = {},
  ): Promise<QueryResult<T>> {
    await this.waitForWrites();
    const state = await this.load();
    const collections = Object.keys(state.collections).filter(
      (key) => key === group || key.endsWith(`/${group}`),
    );
    const where = options.where ?? [];
    // Memberships share ids (the user id) across workspaces, so documents from
    // different parents must never be merged by id.
    let items = collections.flatMap((collection) =>
      Object.entries(state.collections[collection]).map(
        ([id, data]) => ({ ...data, id }) as T,
      ),
    );
    items = items.filter((doc) => matches(doc as Record<string, unknown>, where));

    for (const order of options.orderBy ?? []) {
      items = items.sort((a, b) => {
        const result = compareValues(readValue(a, order.field), readValue(b, order.field));
        return order.direction === "asc" ? result : -result;
      });
    }

    let start = 0;
    if (options.cursor) {
      const index = items.findIndex((item) => item.id === options.cursor);
      start = index >= 0 ? index + 1 : 0;
    }
    const limit = options.limit ?? 20;
    const page = items.slice(start, start + limit);
    const hasMore = start + limit < items.length;
    return { items: page, nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null };
  }

  async batch(operations: BatchOperation[]): Promise<void> {
    await this.mutate((state) => {
      for (const operation of operations) {
        const { collection, id } = splitDocPath(operation.path);
        const target = this.collection(state, collection);
        if (operation.type === "delete") {
          delete target[id];
        } else if (operation.type === "set") {
          target[id] = JSON.parse(JSON.stringify(operation.data)) as Record<string, unknown>;
        } else {
          target[id] = { ...(target[id] ?? {}), ...JSON.parse(JSON.stringify(operation.data)) };
        }
      }
    });
  }
}

const globalForDb = globalThis as unknown as { __ledgerLocalDb?: LocalDatabase };

export function createLocalDatabase(): Database {
  if (!globalForDb.__ledgerLocalDb) {
    globalForDb.__ledgerLocalDb = new LocalDatabase();
  }
  return globalForDb.__ledgerLocalDb;
}

export const localDbFile = DATA_FILE;

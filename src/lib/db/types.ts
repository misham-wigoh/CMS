export type WhereOp = "==" | "!=" | "in" | "array-contains" | ">" | ">=" | "<" | "<=";

export interface Where {
  field: string;
  op: WhereOp;
  value: unknown;
}

export interface OrderBy {
  field: string;
  direction: "asc" | "desc";
}

export interface QueryOptions {
  where?: Where[];
  orderBy?: OrderBy[];
  limit?: number;
  cursor?: string | null;
}

export interface StoredDoc {
  id: string;
  [key: string]: unknown;
}

export interface QueryResult<T> {
  items: T[];
  nextCursor: string | null;
}

export type BatchOperation =
  | { type: "set"; path: string; data: object }
  | { type: "update"; path: string; data: object }
  | { type: "delete"; path: string };

/**
 * Minimal document-store contract used by the repository layer.
 * Implementations: Firestore (production) and a JSON file store (local dev).
 */
export interface Database {
  get<T extends { id: string }>(path: string): Promise<T | null>;
  set<T extends object>(path: string, data: T): Promise<void>;
  update<T extends object>(path: string, patch: Partial<T>): Promise<void>;
  delete(path: string): Promise<void>;
  deleteTree(path: string): Promise<void>;
  list<T extends { id: string }>(collectionPath: string, options?: QueryOptions): Promise<QueryResult<T>>;
  count(collectionPath: string, where?: Where[]): Promise<number>;
  collectionGroup<T extends { id: string }>(
    group: string,
    options?: QueryOptions,
  ): Promise<QueryResult<T>>;
  batch(operations: BatchOperation[]): Promise<void>;
}

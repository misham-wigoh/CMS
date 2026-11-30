import type { Database } from "./types";
import { getDataDriver } from "@/lib/firebase/config";

let databasePromise: Promise<Database> | null = null;

async function createDatabase(): Promise<Database> {
  if (getDataDriver() === "firebase") {
    const { createFirestoreDatabase } = await import("./firestore");
    return createFirestoreDatabase();
  }
  const { createLocalDatabase } = await import("./local");
  return createLocalDatabase();
}

/** Lazily creates the configured database driver (Firestore or local file store). */
export function getDatabase(): Promise<Database> {
  if (!databasePromise) databasePromise = createDatabase();
  return databasePromise;
}

/** Used by tests to swap drivers between cases. */
export function resetDatabase(): void {
  databasePromise = null;
}

export * from "./paths";
export * from "./types";

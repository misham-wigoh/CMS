import { getDatabase, paths } from "@/lib/db";
import type { QueryOptions, Where } from "@/lib/db/types";
import type {
  EntryRecord,
  PublishedEntryRecord,
  RevisionRecord,
} from "@/lib/db/paths";

export async function listEntries(
  workspaceId: string,
  environmentId: string,
  options: QueryOptions,
): Promise<{ items: EntryRecord[]; nextCursor: string | null }> {
  const db = await getDatabase();
  return db.list<EntryRecord>(paths.entries(workspaceId, environmentId), options);
}

export async function countEntries(
  workspaceId: string,
  environmentId: string,
  where: Where[] = [],
): Promise<number> {
  const db = await getDatabase();
  return db.count(paths.entries(workspaceId, environmentId), where);
}

export async function getEntry(
  workspaceId: string,
  environmentId: string,
  id: string,
): Promise<EntryRecord | null> {
  const db = await getDatabase();
  return db.get<EntryRecord>(paths.entry(workspaceId, environmentId, id));
}

export async function saveEntry(
  workspaceId: string,
  environmentId: string,
  entry: EntryRecord,
): Promise<void> {
  const db = await getDatabase();
  await db.set<EntryRecord>(paths.entry(workspaceId, environmentId, entry.id), entry);
}

export async function deleteEntryRecord(
  workspaceId: string,
  environmentId: string,
  id: string,
): Promise<void> {
  const db = await getDatabase();
  await db.deleteTree(paths.entry(workspaceId, environmentId, id));
}

export async function listRevisions(
  workspaceId: string,
  environmentId: string,
  entryId: string,
): Promise<RevisionRecord[]> {
  const db = await getDatabase();
  const result = await db.list<RevisionRecord>(paths.revisions(workspaceId, environmentId, entryId), {
    orderBy: [{ field: "version", direction: "desc" }],
    limit: 100,
  });
  return result.items;
}

export async function getRevision(
  workspaceId: string,
  environmentId: string,
  entryId: string,
  revisionId: string,
): Promise<RevisionRecord | null> {
  const db = await getDatabase();
  return db.get<RevisionRecord>(paths.revision(workspaceId, environmentId, entryId, revisionId));
}

export async function saveRevision(
  workspaceId: string,
  environmentId: string,
  entryId: string,
  revision: RevisionRecord,
): Promise<void> {
  const db = await getDatabase();
  await db.set<RevisionRecord>(
    paths.revision(workspaceId, environmentId, entryId, revision.id),
    revision,
  );
}

export async function getPublishedEntry(
  workspaceId: string,
  environmentId: string,
  id: string,
): Promise<PublishedEntryRecord | null> {
  const db = await getDatabase();
  return db.get<PublishedEntryRecord>(paths.publishedEntry(workspaceId, environmentId, id));
}

export async function savePublishedEntry(
  workspaceId: string,
  environmentId: string,
  entry: PublishedEntryRecord,
): Promise<void> {
  const db = await getDatabase();
  await db.set<PublishedEntryRecord>(
    paths.publishedEntry(workspaceId, environmentId, entry.id),
    entry,
  );
}

export async function deletePublishedEntry(
  workspaceId: string,
  environmentId: string,
  id: string,
): Promise<void> {
  const db = await getDatabase();
  await db.delete(paths.publishedEntry(workspaceId, environmentId, id));
}

export async function listPublishedEntries(
  workspaceId: string,
  environmentId: string,
  options: QueryOptions,
): Promise<{ items: PublishedEntryRecord[]; nextCursor: string | null }> {
  const db = await getDatabase();
  return db.list<PublishedEntryRecord>(paths.publishedEntries(workspaceId, environmentId), options);
}

export async function countPublishedEntries(
  workspaceId: string,
  environmentId: string,
  where: Where[] = [],
): Promise<number> {
  const db = await getDatabase();
  return db.count(paths.publishedEntries(workspaceId, environmentId), where);
}

import { getDatabase, paths } from "@/lib/db";
import type { ApiKeyRecord } from "@/lib/db/paths";

export async function listApiKeys(workspaceId: string): Promise<ApiKeyRecord[]> {
  const db = await getDatabase();
  const result = await db.list<ApiKeyRecord>(paths.apiKeys(workspaceId), {
    orderBy: [{ field: "createdAt", direction: "desc" }],
    limit: 100,
  });
  return result.items;
}

export async function getApiKey(workspaceId: string, id: string): Promise<ApiKeyRecord | null> {
  const db = await getDatabase();
  return db.get<ApiKeyRecord>(paths.apiKey(workspaceId, id));
}

export async function findApiKeyByHash(
  workspaceId: string,
  keyHash: string,
): Promise<ApiKeyRecord | null> {
  const db = await getDatabase();
  const result = await db.list<ApiKeyRecord>(paths.apiKeys(workspaceId), {
    where: [{ field: "keyHash", op: "==", value: keyHash }],
    limit: 1,
  });
  return result.items[0] ?? null;
}

export async function saveApiKey(workspaceId: string, apiKey: ApiKeyRecord): Promise<void> {
  const db = await getDatabase();
  await db.set<ApiKeyRecord>(paths.apiKey(workspaceId, apiKey.id), apiKey);
}

export async function updateApiKey(
  workspaceId: string,
  id: string,
  patch: Partial<ApiKeyRecord>,
): Promise<void> {
  const db = await getDatabase();
  await db.update(paths.apiKey(workspaceId, id), patch);
}

import { getDatabase, paths } from "@/lib/db";
import type { AssetRecord } from "@/lib/db/paths";
import type { Where } from "@/lib/db/types";

export async function listAssets(
  workspaceId: string,
  options?: { q?: string; limit?: number; cursor?: string | null },
): Promise<{ items: AssetRecord[]; nextCursor: string | null }> {
  const db = await getDatabase();
  const where: Where[] = [];
  return db.list<AssetRecord>(paths.assets(workspaceId), {
    where,
    orderBy: [{ field: "createdAt", direction: "desc" }],
    limit: options?.limit ?? 48,
    cursor: options?.cursor ?? null,
  });
}

export async function getAsset(workspaceId: string, id: string): Promise<AssetRecord | null> {
  const db = await getDatabase();
  return db.get<AssetRecord>(paths.asset(workspaceId, id));
}

export async function findAssetsByIds(
  workspaceId: string,
  ids: string[],
): Promise<AssetRecord[]> {
  if (!ids.length) return [];
  const db = await getDatabase();
  const result = await db.list<AssetRecord>(paths.assets(workspaceId), {
    where: [{ field: "id", op: "in", value: [...new Set(ids)].slice(0, 30) }],
    limit: 30,
  });
  return result.items;
}

export async function saveAsset(workspaceId: string, asset: AssetRecord): Promise<void> {
  const db = await getDatabase();
  await db.set<AssetRecord>(paths.asset(workspaceId, asset.id), asset);
}

export async function deleteAssetRecord(workspaceId: string, id: string): Promise<void> {
  const db = await getDatabase();
  await db.delete(paths.asset(workspaceId, id));
}

export async function countAssets(workspaceId: string): Promise<number> {
  const db = await getDatabase();
  return db.count(paths.assets(workspaceId));
}

export async function listAllAssets(workspaceId: string): Promise<AssetRecord[]> {
  const db = await getDatabase();
  const result = await db.list<AssetRecord>(paths.assets(workspaceId), {
    orderBy: [{ field: "createdAt", direction: "desc" }],
    limit: 100,
  });
  return result.items;
}

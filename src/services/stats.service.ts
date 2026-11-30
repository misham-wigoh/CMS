import type { WorkspaceContext } from "@/lib/auth/guard";
import type { AuditLog, ContentEntry, ContentType } from "@/types";
import { listContentTypes } from "@/repositories/content-type.repository";
import { countEntries, listEntries } from "@/repositories/entry.repository";
import { countAssets } from "@/repositories/asset.repository";
import { listAuditLogs } from "@/repositories/audit.repository";
import { listMembers } from "@/repositories/workspace.repository";

export interface ContentTypeStat {
  contentType: ContentType;
  total: number;
  published: number;
  draft: number;
}

export interface OverviewData {
  counts: {
    contentTypes: number;
    entries: number;
    published: number;
    drafts: number;
    assets: number;
    members: number;
  };
  contentTypeStats: ContentTypeStat[];
  recentEntries: Array<ContentEntry & { contentTypeName: string }>;
  recentActivity: AuditLog[];
}

export async function getOverviewData(ctx: WorkspaceContext): Promise<OverviewData> {
  const contentTypes = await listContentTypes(ctx.workspace.id, ctx.environmentId, false);

  const [totalEntries, published, drafts, assets, members, recentEntriesPage, activity] = await Promise.all([
    countEntries(ctx.workspace.id, ctx.environmentId),
    countEntries(ctx.workspace.id, ctx.environmentId, [{ field: "status", op: "==", value: "published" }]),
    countEntries(ctx.workspace.id, ctx.environmentId, [{ field: "status", op: "==", value: "draft" }]),
    countAssets(ctx.workspace.id),
    listMembers(ctx.workspace.id),
    listEntries(ctx.workspace.id, ctx.environmentId, {
      orderBy: [{ field: "updatedAt", direction: "desc" }],
      limit: 6,
    }),
    listAuditLogs(ctx.workspace.id, { limit: 8 }),
  ]);

  const typeStats = await Promise.all(
    contentTypes.slice(0, 12).map(async (contentType) => {
      const [total, publishedCount, draftCount] = await Promise.all([
        countEntries(ctx.workspace.id, ctx.environmentId, [
          { field: "contentTypeId", op: "==", value: contentType.id },
        ]),
        countEntries(ctx.workspace.id, ctx.environmentId, [
          { field: "contentTypeId", op: "==", value: contentType.id },
          { field: "status", op: "==", value: "published" },
        ]),
        countEntries(ctx.workspace.id, ctx.environmentId, [
          { field: "contentTypeId", op: "==", value: contentType.id },
          { field: "status", op: "==", value: "draft" },
        ]),
      ]);
      return { contentType, total, published: publishedCount, draft: draftCount };
    }),
  );

  const typeById = new Map(contentTypes.map((type) => [type.id, type]));
  const recentEntries = recentEntriesPage.items.map((entry) => ({
    ...entry,
    contentTypeName: typeById.get(entry.contentTypeId)?.name ?? entry.contentTypeApiId,
  }));

  return {
    counts: {
      contentTypes: contentTypes.length,
      entries: totalEntries,
      published,
      drafts,
      assets,
      members: members.filter((member) => member.status === "active").length,
    },
    contentTypeStats: typeStats,
    recentEntries,
    recentActivity: activity.items,
  };
}

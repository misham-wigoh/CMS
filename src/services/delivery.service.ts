import { AppError } from "@/lib/errors";
import type {
  Asset,
  ContentField,
  ContentType,
  DeliveryAsset,
  DeliveryEntry,
  FieldValues,
  PublishedEntry,
} from "@/types";
import {
  findContentTypeByApiId,
  getContentType,
} from "@/repositories/content-type.repository";
import {
  countPublishedEntries,
  listPublishedEntries,
} from "@/repositories/entry.repository";
import { findAssetsByIds } from "@/repositories/asset.repository";
import { encodeCursor, decodeCursor } from "@/lib/utils";

/** Tenant scope resolved from the public delivery URL (workspace + environment). */
export interface DeliveryScope {
  workspaceId: string;
  environmentId: string;
}

const SCALAR_FIELD_TYPES = new Set([
  "shortText",
  "longText",
  "number",
  "boolean",
  "date",
  "singleSelect",
  "slug",
]);

export interface DeliveryQuery {
  limit?: number;
  cursor?: string;
  q?: string;
  order?: string;
  include?: number;
  filters?: Record<string, string>;
}

interface DeliveryContext {
  workspaceId: string;
  environmentId: string;
  baseUrl: string;
  include: number;
  contentTypeCache: Map<string, ContentType | null>;
  visited: Set<string>;
}

function toDeliveryAsset(asset: Asset, baseUrl: string): DeliveryAsset {
  return {
    id: asset.id,
    url: new URL(asset.downloadURL, baseUrl).toString(),
    fileName: asset.fileName,
    mimeType: asset.mimeType,
    size: asset.fileSize,
    width: asset.width,
    height: asset.height,
    alt: asset.altText,
  };
}

function coerceFilterValue(field: ContentField, raw: string): unknown {
  if (field.type === "number") {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      throw new AppError("VALIDATION_ERROR", `Filter "${field.id}" must be a number`);
    }
    return parsed;
  }
  if (field.type === "boolean") {
    return raw === "true" || raw === "1";
  }
  return raw;
}

async function resolveMedia(
  workspaceId: string,
  contentTypeFields: ContentField[],
  fields: FieldValues,
  baseUrl: string,
  assetCache: Map<string, Asset>,
): Promise<FieldValues> {
  const mediaFields = contentTypeFields.filter((field) => field.type === "media");
  if (!mediaFields.length) return fields;

  const ids: string[] = [];
  for (const field of mediaFields) {
    const value = fields[field.id];
    if (typeof value === "string" && value) ids.push(value);
  }
  const missing = ids.filter((id) => !assetCache.has(id));
  if (missing.length) {
    const assets = await findAssetsByIds(workspaceId, missing);
    for (const asset of assets) assetCache.set(asset.id, asset);
  }

  const next: FieldValues = { ...fields };
  for (const field of mediaFields) {
    const value = fields[field.id];
    if (typeof value !== "string") {
      if (value === undefined) next[field.id] = null;
      continue;
    }
    const asset = assetCache.get(value);
    next[field.id] = asset ? toDeliveryAsset(asset, baseUrl) : null;
  }
  return next;
}

async function expandReferences(
  ctx: DeliveryContext,
  contentType: ContentType,
  fields: FieldValues,
  depth: number,
  assetCache: Map<string, Asset>,
): Promise<FieldValues> {
  if (depth <= 0) return fields;
  const referenceFields = contentType.fields.filter((field) => field.type === "reference");
  if (!referenceFields.length) return fields;

  const ids = new Set<string>();
  for (const field of referenceFields) {
    const value = fields[field.id];
    if (typeof value === "string") ids.add(value);
    if (Array.isArray(value)) {
      for (const item of value) if (typeof item === "string") ids.add(item);
    }
  }
  if (!ids.size) return fields;

  const idList = [...ids].filter((id) => !ctx.visited.has(id)).slice(0, 30);
  if (!idList.length) return fields;

  const { items } = await listPublishedEntries(ctx.workspaceId, ctx.environmentId, {
    where: [
      { field: "id", op: "in", value: idList },
    ],
    limit: 30,
  });
  const map = new Map<string, DeliveryEntry>();
  for (const item of items) {
    ctx.visited.add(item.id);
    let referencedType = ctx.contentTypeCache.get(item.contentTypeId);
    if (referencedType === undefined) {
      referencedType = await getContentType(ctx.workspaceId, ctx.environmentId, item.contentTypeId);
      ctx.contentTypeCache.set(item.contentTypeId, referencedType);
    }
    const resolvedFields = referencedType
      ? await expandReferences(
          ctx,
          referencedType,
          await resolveMedia(ctx.workspaceId, referencedType.fields, item.fields, ctx.baseUrl, assetCache),
          depth - 1,
          assetCache,
        )
      : item.fields;
    map.set(item.id, {
      id: item.id,
      contentType: item.contentTypeApiId,
      slug: item.slug,
      fields: resolvedFields,
      version: item.version,
      publishedAt: item.publishedAt,
      updatedAt: item.updatedAt,
    });
  }

  const next: FieldValues = { ...fields };
  for (const field of referenceFields) {
    const value = fields[field.id];
    if (typeof value === "string") {
      next[field.id] = map.get(value) ?? null;
    } else if (Array.isArray(value)) {
      next[field.id] = value.map((item) =>
        typeof item === "string" ? map.get(item) ?? null : item,
      );
    }
  }
  return next;
}

async function toDeliveryEntry(
  ctx: DeliveryContext,
  entry: PublishedEntry,
  contentType: ContentType | null,
  assetCache: Map<string, Asset>,
): Promise<DeliveryEntry> {
  let fields = await resolveMedia(ctx.workspaceId, contentType?.fields ?? [], entry.fields, ctx.baseUrl, assetCache);
  if (contentType && ctx.include > 0) {
    fields = await expandReferences(
      ctx,
      contentType,
      fields,
      ctx.include,
      assetCache,
    );
  }
  return {
    id: entry.id,
    contentType: entry.contentTypeApiId,
    slug: entry.slug,
    fields,
    version: entry.version,
    publishedAt: entry.publishedAt,
    updatedAt: entry.updatedAt,
  };
}

export async function deliveryList(
  scope: DeliveryScope,
  contentTypeApiId: string,
  query: DeliveryQuery,
  baseUrl: string,
): Promise<{ data: DeliveryEntry[]; meta: Record<string, unknown> }> {
  const contentType = await findContentTypeByApiId(
    scope.workspaceId,
    scope.environmentId,
    contentTypeApiId,
  );
  if (!contentType) throw new AppError("NOT_FOUND", "Content type not found");

  const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
  const where: Parameters<typeof listPublishedEntries>[2]["where"] = [
    { field: "contentTypeId", op: "==", value: contentType.id },
  ];

  for (const [fieldId, raw] of Object.entries(query.filters ?? {})) {
    const field = contentType.fields.find((item) => item.id === fieldId);
    if (!field || !SCALAR_FIELD_TYPES.has(field.type)) {
      throw new AppError("VALIDATION_ERROR", `Cannot filter by "${fieldId}"`);
    }
    where.push({ field: `fields.${fieldId}`, op: "==", value: coerceFilterValue(field, raw) });
  }

  const q = query.q?.trim().toLowerCase();
  const queryTokens = q ? q.split(/\s+/).filter(Boolean) : [];
  if (queryTokens.length) {
    where.push({ field: "searchKeywords", op: "array-contains", value: queryTokens[0] });
  }

  let orderBy: Parameters<typeof listPublishedEntries>[2]["orderBy"] = [
    { field: "publishedAt", direction: "desc" },
  ];
  if (query.order) {
    const descending = query.order.startsWith("-");
    const fieldName = descending ? query.order.slice(1) : query.order;
    if (fieldName === "publishedAt" || fieldName === "updatedAt" || fieldName === "version") {
      orderBy = [{ field: fieldName, direction: descending ? "desc" : "asc" }];
    } else if (fieldName.startsWith("fields.")) {
      const field = contentType.fields.find((item) => item.id === fieldName.slice(7));
      if (!field || !SCALAR_FIELD_TYPES.has(field.type)) {
        throw new AppError("VALIDATION_ERROR", `Cannot sort by "${fieldName}"`);
      }
      orderBy = [{ field: fieldName, direction: descending ? "desc" : "asc" }];
    } else {
      throw new AppError("VALIDATION_ERROR", `Cannot sort by "${fieldName}"`);
    }
  }
  const cursor = query.cursor ? decodeCursor(query.cursor) : null;
  const [page, total] = await Promise.all([
    listPublishedEntries(scope.workspaceId, scope.environmentId, {
      where,
      orderBy,
      limit,
      cursor,
    }),
    countPublishedEntries(scope.workspaceId, scope.environmentId, where),
  ]);

  const ctx: DeliveryContext = {
    workspaceId: scope.workspaceId,
    environmentId: scope.environmentId,
    baseUrl,
    include: Math.min(query.include ?? 0, 3),
    contentTypeCache: new Map([[contentType.id, contentType]]),
    visited: new Set(page.items.map((item) => item.id)),
  };
  const assetCache = new Map<string, Asset>();
  const filtered =
    queryTokens.length > 1
      ? page.items.filter((entry) =>
          queryTokens.every((token) =>
            [...entry.searchKeywords, entry.slug ?? ""].some((keyword) =>
              keyword.includes(token),
            ),
          ),
        )
      : page.items;
  const data = await Promise.all(
    filtered.map((entry) => toDeliveryEntry(ctx, entry, contentType, assetCache)),
  );

  return {
    data,
    meta: {
      total,
      limit,
      nextCursor: page.nextCursor ? encodeCursor(page.nextCursor) : null,
      environment: scope.environmentId,
    },
  };
}

export async function deliveryGetBySlug(
  scope: DeliveryScope,
  contentTypeApiId: string,
  slug: string,
  query: DeliveryQuery,
  baseUrl: string,
): Promise<{ data: DeliveryEntry; meta: Record<string, unknown> }> {
  const contentType = await findContentTypeByApiId(
    scope.workspaceId,
    scope.environmentId,
    contentTypeApiId,
  );
  if (!contentType) throw new AppError("NOT_FOUND", "Content type not found");

  const result = await listPublishedEntries(scope.workspaceId, scope.environmentId, {
    where: [
      { field: "contentTypeId", op: "==", value: contentType.id },
      { field: "slug", op: "==", value: slug },
    ],
    limit: 1,
  });
  const entry = result.items[0];
  if (!entry) throw new AppError("NOT_FOUND", "Entry not found");

  const ctx: DeliveryContext = {
    workspaceId: scope.workspaceId,
    environmentId: scope.environmentId,
    baseUrl,
    include: Math.min(query.include ?? 1, 3),
    contentTypeCache: new Map([[contentType.id, contentType]]),
    visited: new Set([entry.id]),
  };
  const data = await toDeliveryEntry(ctx, entry, contentType, new Map());
  return { data, meta: { environment: scope.environmentId } };
}

export async function deliveryAssets(
  scope: DeliveryScope,
  query: { limit?: number; cursor?: string; q?: string },
  baseUrl: string,
): Promise<{ data: DeliveryAsset[]; meta: Record<string, unknown> }> {
  const limit = Math.min(Math.max(query.limit ?? 30, 1), 100);
  const q = query.q?.trim().toLowerCase();
  if (q) {
    const { listAssets } = await import("@/repositories/asset.repository");
    const page = await listAssets(scope.workspaceId, { limit: 100 });
    const filtered = page.items.filter(
      (asset) =>
        asset.fileName.toLowerCase().includes(q) ||
        asset.altText.toLowerCase().includes(q),
    );
    return {
      data: filtered.slice(0, limit).map((asset) => toDeliveryAsset(asset, baseUrl)),
      meta: { total: filtered.length, limit, nextCursor: null, environment: scope.environmentId },
    };
  }

  const { listAssets, countAssets } = await import("@/repositories/asset.repository");
  const [page, total] = await Promise.all([
    listAssets(scope.workspaceId, {
      limit,
      cursor: query.cursor ? decodeCursor(query.cursor) : null,
    }),
    countAssets(scope.workspaceId),
  ]);
  return {
    data: page.items.map((asset) => toDeliveryAsset(asset, baseUrl)),
    meta: {
      total,
      limit,
      nextCursor: page.nextCursor ? encodeCursor(page.nextCursor) : null,
      environment: scope.environmentId,
    },
  };
}

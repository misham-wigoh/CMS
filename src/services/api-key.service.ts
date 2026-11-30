import { createHash, randomBytes } from "node:crypto";
import { AppError } from "@/lib/errors";
import type { WorkspaceContext } from "@/lib/auth/guard";
import type { ApiKey, Workspace } from "@/types";
import { newId, nowIso } from "@/lib/utils";
import {
  findApiKeyByHash,
  getApiKey,
  listApiKeys,
  saveApiKey,
  updateApiKey,
} from "@/repositories/api-key.repository";
import { findWorkspace, getEnvironment } from "@/repositories/workspace.repository";
import { recordAudit } from "@/repositories/audit.repository";

export type PublicApiKey = Omit<ApiKey, "keyHash">;

function pepper(): string {
  const value = process.env.CMS_API_KEY_PEPPER;
  if (!value || value.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("CMS_API_KEY_PEPPER must be set in production");
    }
    return "ledger-local-development-api-pepper";
  }
  return value;
}

export function hashApiKey(secret: string): string {
  return createHash("sha256").update(`${pepper()}:${secret}`).digest("hex");
}

export function toPublicApiKey(key: ApiKey): PublicApiKey {
  const copy: Partial<ApiKey> = { ...key };
  delete copy.keyHash;
  return copy as PublicApiKey;
}

export async function createApiKey(
  ctx: WorkspaceContext,
  input: { name: string; environmentId: string; permissions: string[] },
): Promise<{ apiKey: PublicApiKey; secret: string }> {
  const environment = await getEnvironment(ctx.workspace.id, input.environmentId);
  if (!environment) throw new AppError("VALIDATION_ERROR", "Choose a valid environment");
  if (!input.permissions.length || input.permissions.some((permission) => permission !== "delivery.read")) {
    throw new AppError("VALIDATION_ERROR", "Delivery API keys are read-only");
  }

  const secret = randomBytes(24).toString("base64url");
  const raw = `lgr_${ctx.workspace.id}.${secret}`;
  const apiKey: ApiKey = {
    id: newId("key"),
    name: input.name.trim(),
    keyHash: hashApiKey(secret),
    keyPrefix: raw.slice(0, 18),
    permissions: ["delivery.read"],
    environmentId: input.environmentId,
    createdBy: ctx.actor.id,
    createdAt: nowIso(),
    lastUsedAt: null,
    revokedAt: null,
  };
  await saveApiKey(ctx.workspace.id, apiKey);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "apiKey.created",
    resourceType: "apiKey",
    resourceId: apiKey.id,
    resourceName: apiKey.name,
    metadata: { environmentId: apiKey.environmentId },
  });
  return { apiKey: toPublicApiKey(apiKey), secret: raw };
}

export async function listApiKeysForWorkspace(workspaceId: string): Promise<ApiKey[]> {
  return listApiKeys(workspaceId);
}

export async function revokeApiKey(ctx: WorkspaceContext, keyId: string): Promise<PublicApiKey> {
  const key = await getApiKey(ctx.workspace.id, keyId);
  if (!key) throw new AppError("NOT_FOUND", "API key not found");
  if (key.revokedAt) return toPublicApiKey(key);
  const timestamp = nowIso();
  await updateApiKey(ctx.workspace.id, keyId, { revokedAt: timestamp });
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "apiKey.revoked",
    resourceType: "apiKey",
    resourceId: key.id,
    resourceName: key.name,
    metadata: { environmentId: key.environmentId },
  });
  return toPublicApiKey({ ...key, revokedAt: timestamp });
}

export interface DeliveryAuth {
  workspace: Workspace;
  apiKey: ApiKey;
}

function parseToken(token: string): { workspaceId: string; secret: string } | null {
  const match = /^lgr_([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{16,})$/.exec(token.trim());
  if (!match) return null;
  return { workspaceId: match[1], secret: match[2] };
}

/** Verify a delivery key. Only published reads are possible with these keys. */
export async function authenticateDeliveryKey(request: Request): Promise<DeliveryAuth> {
  const header = request.headers.get("authorization");
  const bearer = header?.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : null;
  const raw = request.headers.get("x-api-key") ?? bearer;
  if (!raw) {
    throw new AppError("UNAUTHENTICATED", "Provide an API key via Authorization: Bearer or x-api-key");
  }
  const parsed = parseToken(raw);
  if (!parsed) throw new AppError("UNAUTHENTICATED", "Invalid API key");

  const workspace = await findWorkspace(parsed.workspaceId);
  if (!workspace) throw new AppError("UNAUTHENTICATED", "Invalid API key");

  const key = await findApiKeyByHash(workspace.id, hashApiKey(parsed.secret));
  if (!key || key.revokedAt) throw new AppError("UNAUTHENTICATED", "Invalid or revoked API key");
  if (!key.permissions.includes("delivery.read")) {
    throw new AppError("FORBIDDEN", "This key cannot read content");
  }
  const environment = await getEnvironment(workspace.id, key.environmentId);
  if (!environment) throw new AppError("FORBIDDEN", "This key's environment no longer exists");

  return { workspace, apiKey: key };
}

export async function touchApiKey(auth: DeliveryAuth): Promise<void> {
  const now = nowIso();
  const last = auth.apiKey.lastUsedAt ? new Date(auth.apiKey.lastUsedAt).getTime() : 0;
  if (Date.now() - last < 60_000) return;
  await updateApiKey(auth.workspace.id, auth.apiKey.id, { lastUsedAt: now }).catch(() => undefined);
}

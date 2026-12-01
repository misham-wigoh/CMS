import { AppError } from "@/lib/errors";
import { findWorkspaceBySlug, getEnvironment } from "@/repositories/workspace.repository";
import type { DeliveryScope } from "@/services/delivery.service";

/**
 * Resolves the tenant scope for the public Delivery API.
 *
 * The workspace is part of the URL (`/api/v1/delivery/{workspace}/{contentType}`)
 * and the environment defaults to `master`, so no API key is required. Only
 * published snapshots are ever queried by the delivery service.
 */
export async function resolveDeliveryScope(
  workspaceSlug: string,
  environmentId?: string | null,
): Promise<DeliveryScope> {
  const slug = decodeURIComponent(workspaceSlug).trim().toLowerCase();
  if (!slug) throw new AppError("NOT_FOUND", "Workspace not found");

  const workspace = await findWorkspaceBySlug(slug);
  if (!workspace) throw new AppError("NOT_FOUND", "Workspace not found");

  const requested = (environmentId ?? "master").trim().toLowerCase() || "master";
  const environment = await getEnvironment(workspace.id, requested);
  if (!environment) throw new AppError("NOT_FOUND", "Environment not found");

  return { workspaceId: workspace.id, environmentId: environment.id };
}

/** Stable, privacy-preserving rate-limit key for anonymous delivery clients. */
export function deliveryClientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const real = request.headers.get("x-real-ip")?.trim();
  return forwarded || real || "anonymous";
}

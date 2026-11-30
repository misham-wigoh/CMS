"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { hasPermission, type Permission } from "@/lib/permissions";
import type { Role } from "@/types";

export interface WorkspaceClientContext {
  workspace: { id: string; name: string; slug: string };
  environment: { id: string; name: string };
  environments: Array<{ id: string; name: string; isDefault: boolean }>;
  workspaces: Array<{ id: string; name: string; slug: string }>;
  actor: { id: string; name: string; email: string; photoURL: string | null };
  role: Role;
}

const WorkspaceContext = createContext<WorkspaceClientContext | null>(null);

export function WorkspaceProvider({
  value,
  children,
}: {
  value: WorkspaceClientContext;
  children: React.ReactNode;
}) {
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceClientContext {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return context;
}

export function usePermission(permission: Permission): boolean {
  const { role } = useWorkspace();
  return hasPermission(role, permission);
}

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
  get fieldErrors(): Record<string, string> {
    const details = this.details as { fieldErrors?: Record<string, string> } | undefined;
    return details?.fieldErrors ?? {};
  }
}

export type ApiOptions = Omit<RequestInit, "body"> & {
  json?: unknown;
  body?: BodyInit | null;
};

export interface ApiResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export function useApi() {
  const { workspace, environment } = useWorkspace();

  return useCallback(
    async <T,>(path: string, options: ApiOptions = {}): Promise<ApiResponse<T>> => {
      const headers = new Headers(options.headers);
      headers.set("x-workspace-id", workspace.id);
      headers.set("x-environment-id", environment.id);

      let body = options.body;
      if (options.json !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.json);
      }

      const response = await fetch(path, {
        ...options,
        headers,
        body,
        credentials: "same-origin",
      });

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        const error = (payload as { error?: { message?: string; code?: string; details?: unknown } })
          ?.error;
        throw new ApiError(
          error?.message ?? "Something went wrong",
          response.status,
          error?.code,
          error?.details,
        );
      }
      return payload as ApiResponse<T>;
    },
    [workspace.id, environment.id],
  );
}

export function useWorkspaceHref() {
  const { workspace } = useWorkspace();
  return useMemo(
    () => ({
      overview: `/w/${workspace.slug}/overview`,
      contentTypes: `/w/${workspace.slug}/content-types`,
      entries: `/w/${workspace.slug}/entries`,
      assets: `/w/${workspace.slug}/assets`,
      users: `/w/${workspace.slug}/users`,
      apiKeys: `/w/${workspace.slug}/api-keys`,
      environments: `/w/${workspace.slug}/environments`,
      activity: `/w/${workspace.slug}/activity`,
      settings: `/w/${workspace.slug}/settings`,
    }),
    [workspace.slug],
  );
}

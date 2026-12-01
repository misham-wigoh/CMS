"use client";

import { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import { cn } from "@/lib/utils";
import type { Environment } from "@/types";

const ENV_LABELS: Record<string, string> = {
  master: "Production",
  staging: "Staging",
  development: "Development",
};

function formatEnvLabel(env: Environment): string {
  return ENV_LABELS[env.id] ?? env.name;
}

export function DeliveryApiCard({
  workspaceSlug,
  environments,
  currentEnvironmentId,
  contentTypesByEnvironment,
  baseUrl,
}: {
  workspaceSlug: string;
  environments: Environment[];
  currentEnvironmentId: string;
  contentTypesByEnvironment: Record<string, { apiId: string; name: string }[]>;
  baseUrl: string;
}) {
  const [selectedEnvId, setSelectedEnvId] = useState(
    currentEnvironmentId || environments[0]?.id || "master",
  );
  const [selectedType, setSelectedType] = useState(
    () => contentTypesByEnvironment[currentEnvironmentId || environments[0]?.id || "master"]?.[0]?.apiId ?? "",
  );
  const [snippetTab, setSnippetTab] = useState<"curl" | "fetch">("curl");
  const [origin, setOrigin] = useState(baseUrl.replace(/\/+$/, ""));

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const selectedEnv =
    environments.find((env) => env.id === selectedEnvId) ??
    ({ id: selectedEnvId, name: selectedEnvId, isDefault: selectedEnvId === "master" } as Environment);

  const envContentTypes = contentTypesByEnvironment[selectedEnv.id] ?? [];
  const hasContentTypes = envContentTypes.length > 0;
  const effectiveType = envContentTypes.some((ct) => ct.apiId === selectedType)
    ? selectedType
    : (envContentTypes[0]?.apiId ?? "");

  const encodedWorkspace = encodeURIComponent(workspaceSlug);
  const typeSegment = hasContentTypes ? encodeURIComponent(effectiveType) : "<content-type>";
  const envQuery = `environment=${encodeURIComponent(selectedEnv.id)}`;

  const listUrl = `${origin}/api/v1/delivery/${encodedWorkspace}/${typeSegment}?${envQuery}&limit=10&include=1`;
  const singleUrl = `${origin}/api/v1/delivery/${encodedWorkspace}/${typeSegment}/<entry-slug>?${envQuery}&include=2`;
  const assetsUrl = `${origin}/api/v1/delivery/${encodedWorkspace}/assets`;

  const curlSnippet = `curl "${listUrl}"`;
  const fetchSnippet = `const res = await fetch(\n  "${listUrl}",\n  { next: { revalidate: 60 } }\n);\nconst { data, meta } = await res.json();`;
  const activeSnippet = snippetTab === "curl" ? curlSnippet : fetchSnippet;

  const endpoints = [
    ...(hasContentTypes
      ? [
          { label: "List published entries", method: "GET", url: listUrl },
          { label: "Single entry by slug", method: "GET", url: singleUrl },
        ]
      : []),
    { label: "Workspace media assets", method: "GET", url: assetsUrl },
  ];

  return (
    <section className="border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Globe className="size-3.5 text-muted" />
          <p className="eyebrow text-faint">Delivery API</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{workspaceSlug}</Badge>
          <Badge variant="success">{formatEnvLabel(selectedEnv)}</Badge>
        </div>
      </div>

      <div className="space-y-4 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mono text-[8.5px] uppercase tracking-[0.12em] text-faint">
              Environment
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {environments.map((env) => {
                const active = env.id === selectedEnv.id;
                const count = (contentTypesByEnvironment[env.id] ?? []).length;
                return (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => setSelectedEnvId(env.id)}
                    className={cn(
                      "rounded-[4px] border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      active
                        ? "border-ink bg-ink text-paper"
                        : "border-line bg-paper text-muted hover:border-ink/40 hover:text-ink",
                    )}
                  >
                    {formatEnvLabel(env)}
                    <span className={cn("mono ml-1.5 text-[9px]", active ? "text-paper/70" : "text-faint")}>
                      {env.id} · {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:min-w-[220px]">
            <label
              htmlFor="delivery-content-type"
              className="mono block text-[8.5px] uppercase tracking-[0.12em] text-faint"
            >
              Content type
            </label>
            {hasContentTypes ? (
              <select
                id="delivery-content-type"
                value={effectiveType}
                onChange={(event) => setSelectedType(event.target.value)}
                className="mono mt-1.5 h-8 w-full rounded-[4px] border border-line bg-paper px-2.5 text-[11px] text-ink focus:border-ink focus:outline-none"
              >
                {envContentTypes.map((ct) => (
                  <option key={ct.apiId} value={ct.apiId}>
                    {ct.name} ({ct.apiId})
                  </option>
                ))}
              </select>
            ) : (
              <p className="mono mt-2 text-[10.5px] text-faint">
                No content types in {formatEnvLabel(selectedEnv)}
              </p>
            )}
          </div>
        </div>

        {!hasContentTypes ? (
          <div className="border border-line bg-paper/50 px-3.5 py-3">
            <p className="text-[11.5px] text-ink">
              No content types exist in <span className="font-medium">{formatEnvLabel(selectedEnv)}</span> yet.
            </p>
            <p className="mt-0.5 text-[10.5px] text-muted">
              Create a content type in this environment (or clone from another environment) to get
              entry delivery endpoints. Workspace media assets are available below.
            </p>
          </div>
        ) : null}

        <div className="divide-y divide-line/70 border border-line bg-paper/40">
          {endpoints.map((item) => (
            <div
              key={item.label}
              className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="mono rounded-[3px] border border-line bg-surface px-1.5 py-0.5 text-[8.5px] font-medium text-moss">
                    {item.method}
                  </span>
                  <span className="text-[11px] font-medium text-ink">{item.label}</span>
                </div>
                <p className="mono mt-1 truncate text-[10.5px] text-muted" title={item.url}>
                  {item.url}
                </p>
              </div>
              <CopyButton value={item.url} variant="outline" size="sm" />
            </div>
          ))}
        </div>

        {hasContentTypes ? (
          <div className="border border-line bg-paper/40">
            <div className="flex items-center justify-between border-b border-line px-3 py-2">
              <div className="flex items-center gap-1">
                {(["curl", "fetch"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSnippetTab(tab)}
                    className={cn(
                      "mono rounded-[3px] px-2 py-0.5 text-[9.5px] uppercase tracking-[0.08em] transition-colors",
                      snippetTab === tab
                        ? "bg-ink text-paper"
                        : "text-faint hover:text-ink",
                    )}
                  >
                    {tab === "curl" ? "cURL" : "fetch()"}
                  </button>
                ))}
              </div>
              <CopyButton value={activeSnippet} variant="ghost" size="sm" />
            </div>
            <pre className="mono overflow-x-auto p-3 text-[10.5px] leading-relaxed text-ink">
              <code>{activeSnippet}</code>
            </pre>
          </div>
        ) : null}
      </div>

      <div className="border-t border-line bg-paper/50 px-4 py-2.5">
        <p className="text-[10.5px] leading-relaxed text-muted">
          Public read-only endpoints — no API key required. Only{" "}
          <span className="text-ink">published</span> entries are returned; drafts remain private.
          Omit <span className="mono text-ink">?environment=</span> to default to{" "}
          <span className="mono text-ink">master</span>.
        </p>
      </div>
    </section>
  );
}

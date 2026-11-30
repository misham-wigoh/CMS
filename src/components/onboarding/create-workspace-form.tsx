"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Spinner } from "@/components/ui/feedback";
import { AuthError } from "@/components/auth/auth-shell";
import { getErrorMessage, slugify } from "@/lib/utils";
import type { Workspace } from "@/types";

export function CreateWorkspaceForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug: slug || undefined }),
      });
      const payload = (await response.json()) as {
        data?: Workspace;
        error?: { message?: string };
      };
      if (!response.ok || !payload.data) {
        throw new Error(payload.error?.message ?? "Could not create the workspace");
      }
      const workspace = payload.data;
      await fetch("/api/v1/session/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: workspace.id, environmentId: "master" }),
      });
      router.push(`/w/${workspace.slug}/overview`);
      router.refresh();
    } catch (caught) {
      setError(getErrorMessage(caught));
      setLoading(false);
    }
  }

  const effectiveSlug = slug || slugify(name);

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <p className="eyebrow text-faint">New workspace</p>
        <h2 className="display mt-2 text-[30px] leading-none text-ink">Name it, then build it.</h2>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">
          You can rename it later. The slug appears in dashboard URLs.
        </p>
      </div>

      <AuthError>{error}</AuthError>

      <Field label="Workspace name" htmlFor="workspace-name" required>
        <Input
          id="workspace-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (!slugEdited) setSlug(slugify(event.target.value));
          }}
          placeholder="Northwind Studio"
          autoFocus
          required
          minLength={2}
        />
      </Field>

      <Field
        label="Slug"
        htmlFor="workspace-slug"
        required
        description="Lowercase letters, numbers and hyphens."
      >
        <div className="flex items-center gap-2">
          <span className="mono shrink-0 text-[10px] text-faint">/w/</span>
          <Input
            id="workspace-slug"
            value={slug}
            onChange={(event) => {
              setSlugEdited(true);
              setSlug(slugify(event.target.value));
            }}
            placeholder="northwind-studio"
            required
            minLength={2}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          />
        </div>
      </Field>

      <div className="rounded-[5px] border border-line bg-paper-deep/40 px-3 py-2.5">
        <p className="mono text-[9px] uppercase tracking-[0.12em] text-faint">Preview</p>
        <p className="mono mt-1 truncate text-[10.5px] text-graphite">
          /w/{effectiveSlug || "your-workspace"}/overview
        </p>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={loading || !name.trim()}>
        {loading ? <Spinner /> : null}
        Create workspace
      </Button>
      <p className="text-center text-[10.5px] leading-relaxed text-faint">
        You become the owner. Master, development and staging environments are provisioned.
      </p>
    </form>
  );
}

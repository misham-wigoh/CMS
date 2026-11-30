"use client";

import { ExternalLink, FileText, Link2 } from "lucide-react";
import { RichTextView } from "@/components/rich-text-editor/rich-text-view";
import { Badge } from "@/components/ui/badge";
import { getEntryTitle } from "@/lib/content/display";
import { formatDate } from "@/lib/utils";
import type { Asset, ContentType, FieldValues } from "@/types";

export function EntryPreview({
  contentType,
  fields,
  assets,
  status,
}: {
  contentType: ContentType;
  fields: FieldValues;
  assets: Asset[];
  status: string;
}) {
  const assetMap = new Map(assets.map((asset) => [asset.id, asset]));
  const titleField = contentType.fields.find((field) => field.type === "shortText");
  const title = getEntryTitle(
    { fields, slug: (fields.slug as string) ?? null, id: "preview" },
    contentType,
  );

  return (
    <div className="bg-paper p-5 sm:p-8">
      <div className="mx-auto max-w-[720px] border border-line bg-surface p-6 sm:p-10">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <span className="mono text-[8.5px] uppercase tracking-[0.16em] text-faint">
            {contentType.apiId} / preview
          </span>
          <Badge variant={status === "published" ? "success" : "warning"}>{status}</Badge>
        </div>

        <div className="mt-7">
          <p className="eyebrow text-accent">{contentType.name}</p>
          <h1 className="display mt-3 text-[38px] leading-[1.03] text-ink sm:text-[46px]">
            {title}
          </h1>
        </div>

        <div className="mt-8 space-y-7">
          {contentType.fields.map((field) => {
            const value = fields[field.id];
            if (value === undefined || value === null || value === "") return null;
            if (field.type === "shortText" && field.id === titleField?.id) return null;

            if (field.type === "richText") {
              return (
                <div key={field.id}>
                  <RichTextView value={value} />
                </div>
              );
            }

            if (field.type === "media") {
              const asset = typeof value === "string" ? assetMap.get(value) : null;
              if (!asset) return null;
              return (
                <figure key={field.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asset.downloadURL}
                    alt={asset.altText}
                    className="w-full rounded-[4px] border border-line object-cover"
                  />
                  {asset.altText ? (
                    <figcaption className="mono mt-1.5 text-[8.5px] uppercase tracking-[0.1em] text-faint">
                      {asset.altText}
                    </figcaption>
                  ) : null}
                </figure>
              );
            }

            if (field.type === "json") {
              return (
                <div key={field.id}>
                  <p className="eyebrow mb-1.5 text-faint">{field.name}</p>
                  <pre className="overflow-x-auto rounded-[4px] border border-line bg-paper p-3 font-mono text-[10px] leading-relaxed text-graphite">
                    {JSON.stringify(value, null, 2)}
                  </pre>
                </div>
              );
            }

            if (field.type === "boolean") {
              return (
                <div key={field.id} className="flex items-center gap-2">
                  <span className="text-[11px] text-muted">{field.name}</span>
                  <Badge variant={value ? "success" : "outline"}>{value ? "Yes" : "No"}</Badge>
                </div>
              );
            }

            if (field.type === "reference") {
              const ids = Array.isArray(value) ? value : [value];
              return (
                <div key={field.id}>
                  <p className="eyebrow mb-1.5 text-faint">{field.name}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ids.filter(Boolean).map((id) => (
                      <span
                        key={String(id)}
                        className="mono inline-flex items-center gap-1 rounded-[3px] border border-line bg-paper px-2 py-1 text-[9px] text-graphite"
                      >
                        <Link2 className="size-2.5" />
                        {String(id)}
                      </span>
                    ))}
                  </div>
                </div>
              );
            }

            if (field.type === "date") {
              return (
                <div key={field.id}>
                  <p className="eyebrow mb-1 text-faint">{field.name}</p>
                  <p className="mono text-[11px] text-graphite">{formatDate(String(value))}</p>
                </div>
              );
            }

            if (Array.isArray(value)) {
              return (
                <div key={field.id}>
                  <p className="eyebrow mb-1.5 text-faint">{field.name}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {value.map((item) => (
                      <Badge key={String(item)} variant="outline">
                        {String(item)}
                      </Badge>
                    ))}
                  </div>
                </div>
              );
            }

            return (
              <div key={field.id}>
                <p className="eyebrow mb-1 text-faint">{field.name}</p>
                {field.type === "longText" ? (
                  <p className="whitespace-pre-wrap text-[13px] leading-[1.7] text-graphite">
                    {String(value)}
                  </p>
                ) : field.type === "slug" ? (
                  <p className="mono inline-flex items-center gap-1.5 rounded-[3px] border border-line bg-paper px-2 py-1 text-[10px] text-graphite">
                    <ExternalLink className="size-2.5" />
                    {String(value)}
                  </p>
                ) : (
                  <p className="text-[13px] leading-relaxed text-graphite">{String(value)}</p>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex items-center justify-between border-t border-line pt-4">
          <span className="mono flex items-center gap-1.5 text-[8.5px] uppercase tracking-[0.1em] text-faint">
            <FileText className="size-2.5" />
            Internal preview — not published
          </span>
          <span className="mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
            model v{contentType.version}
          </span>
        </div>
      </div>
    </div>
  );
}

"use client";

import { FieldRenderer, fieldSpan } from "@/components/dynamic-form/field-renderer";
import { isFieldDisabled, isFieldVisible } from "@/lib/content/conditions";
import type { Asset, ContentType, FieldValues, Role } from "@/types";

export function DynamicForm({
  contentType,
  values,
  errors,
  onChange,
  disabled,
  assets,
  contentTypes,
  onRequestMediaRefresh,
  role,
  onImageUpload,
}: {
  contentType: ContentType;
  values: FieldValues;
  errors: Record<string, string>;
  onChange: (fieldId: string, value: unknown) => void;
  disabled?: boolean;
  assets: Asset[];
  contentTypes: Array<Pick<ContentType, "id" | "name" | "apiId" | "fields">>;
  onRequestMediaRefresh?: () => void;
  role?: Role;
  onImageUpload?: (file: File) => Promise<{ src: string; alt?: string }>;
}) {
  if (!contentType.fields.length) {
    return (
      <div className="dot-grid border border-dashed border-line-strong px-6 py-10 text-center">
        <p className="display text-[22px] text-ink">This model has no fields</p>
        <p className="mt-1 text-[11.5px] text-muted">
          Add fields in the content type builder to generate a form here.
        </p>
      </div>
    );
  }

  const slugSourceField = contentType.fields.find(
    (field) => field.type === "shortText" || field.type === "longText",
  );
  const visibleFields = contentType.fields.filter((field) =>
    isFieldVisible(field, { values, role }),
  );

  return (
    <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
      {visibleFields.map((field) => {
        const conditionallyDisabled = isFieldDisabled(field, { values, role });
        return (
          <div key={field.id} className={fieldSpan(field)}>
            <FieldRenderer
              field={field}
              value={values[field.id]}
              error={errors[field.id]}
              onChange={(value) => onChange(field.id, value)}
              disabled={disabled || conditionallyDisabled}
              assets={assets}
              contentTypes={contentTypes}
              onRequestMediaRefresh={onRequestMediaRefresh}
              onImageUpload={onImageUpload}
              slugSource={() => {
                if (!slugSourceField) return "";
                const source = values[slugSourceField.id];
                return typeof source === "string" ? source : "";
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

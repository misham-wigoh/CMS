/**
 * Domain model for Ledger CMS.
 *
 * All timestamps are ISO-8601 UTC strings. This keeps documents portable between
 * Firestore and the local development driver, and avoids Timestamp objects
 * leaking across the React Server Component boundary.
 */

export type ID = string;

export type Role = "owner" | "admin" | "editor" | "viewer";
export type MemberStatus = "active" | "invited";

export type EntryStatus = "draft" | "published" | "archived";
export type ContentTypeStatus = "active" | "archived";

export interface User {
  id: ID;
  name: string;
  email: string;
  photoURL: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Workspace {
  id: ID;
  name: string;
  slug: string;
  ownerId: ID;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: ID; // userId for active members, `invite_*` for pending invitations
  workspaceId: ID;
  userId: ID | null;
  name: string;
  email: string;
  role: Role;
  status: MemberStatus;
  environmentIds: string[]; // empty array = access to every environment
  invitedBy?: ID;
  joinedAt: string;
}

export interface Environment {
  id: ID; // master | development | staging (slug-safe)
  name: string;
  isDefault: boolean;
  createdAt: string;
}

/* ── Content modelling ─────────────────────────────────────────────────────── */

export const FIELD_TYPES = [
  "shortText",
  "longText",
  "richText",
  "number",
  "boolean",
  "date",
  "media",
  "singleSelect",
  "multiSelect",
  "reference",
  "json",
  "slug",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export interface FieldTypeMeta {
  type: FieldType;
  label: string;
  hint: string;
  group: "text" | "number" | "media" | "choice" | "relation" | "other";
}

export const FIELD_TYPE_META: Record<FieldType, FieldTypeMeta> = {
  shortText: { type: "shortText", label: "Short text", hint: "A single line of text", group: "text" },
  longText: { type: "longText", label: "Long text", hint: "Multi-line plain text", group: "text" },
  richText: { type: "richText", label: "Rich text", hint: "Structured Tiptap document", group: "text" },
  number: { type: "number", label: "Number", hint: "Integer or decimal", group: "number" },
  boolean: { type: "boolean", label: "Boolean", hint: "True or false", group: "other" },
  date: { type: "date", label: "Date", hint: "Calendar date", group: "other" },
  media: { type: "media", label: "Media", hint: "Reference to an asset", group: "media" },
  singleSelect: { type: "singleSelect", label: "Single select", hint: "One of a fixed set", group: "choice" },
  multiSelect: { type: "multiSelect", label: "Multiple select", hint: "Many from a fixed set", group: "choice" },
  reference: { type: "reference", label: "Reference", hint: "Link to another entry", group: "relation" },
  json: { type: "json", label: "JSON", hint: "Arbitrary structured data", group: "other" },
  slug: { type: "slug", label: "Slug", hint: "URL-safe identifier", group: "text" },
};

export interface SelectOption {
  label: string;
  value: string;
}

export type JsonLogicRule =
  | boolean
  | number
  | string
  | null
  | JsonLogicRule[]
  | { [key: string]: JsonLogicRule };

export interface FieldConditions {
  /** Show the field only when this JSON Logic rule evaluates to true. */
  show?: JsonLogicRule;
  /** Disable the field when this JSON Logic rule evaluates to true. */
  disable?: JsonLogicRule;
  /** Delete the stored value when the field becomes hidden or disabled. */
  clearOnDisabled?: boolean;
}

export interface FieldValidations {
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  min?: number;
  max?: number;
  minItems?: number;
  maxItems?: number;
}

export interface ContentField {
  id: string;
  name: string;
  type: FieldType;
  required: boolean;
  unique: boolean;
  description?: string;
  defaultValue?: unknown;
  options?: SelectOption[];
  reference?: {
    contentTypeIds: string[];
    multiple: boolean;
  };
  media?: {
    accept: "image" | "any";
  };
  validations?: FieldValidations;
  conditions?: FieldConditions;
}

export interface DeprecatedField extends ContentField {
  removedAt: string;
}

export interface ContentType {
  id: ID;
  name: string;
  apiId: string;
  description: string;
  fields: ContentField[];
  deprecatedFields: DeprecatedField[];
  status: ContentTypeStatus;
  version: number;
  createdBy: ID;
  createdAt: string;
  updatedAt: string;
}

/* ── Entries ───────────────────────────────────────────────────────────────── */

export type FieldValues = Record<string, unknown>;

export interface ContentEntry {
  id: ID;
  contentTypeId: ID;
  contentTypeApiId: string;
  fields: FieldValues;
  slug: string | null;
  searchText: string;
  searchKeywords: string[];
  status: EntryStatus;
  draftVersion: number;
  publishedVersion: number | null;
  createdBy: ID;
  createdByName: string;
  updatedBy: ID;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  scheduledAt: string | null;
}

export interface ContentRevision {
  id: ID;
  entryId: ID;
  version: number;
  fields: FieldValues;
  status: EntryStatus;
  note: string | null;
  createdBy: ID;
  createdByName: string;
  createdAt: string;
}

export interface PublishedEntry {
  id: ID;
  contentTypeId: ID;
  contentTypeApiId: string;
  slug: string | null;
  fields: FieldValues;
  searchKeywords: string[];
  version: number;
  publishedAt: string;
  updatedAt: string;
  publishedBy: ID;
}

/* ── Assets, keys, auditing ────────────────────────────────────────────────── */

export interface Asset {
  id: ID;
  fileName: string;
  fileType: "image" | "document";
  mimeType: string;
  fileSize: number;
  storagePath: string;
  downloadURL: string;
  altText: string;
  width: number | null;
  height: number | null;
  uploadedBy: ID;
  uploadedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiKey {
  id: ID;
  name: string;
  keyHash: string;
  keyPrefix: string;
  permissions: string[];
  environmentId: ID;
  createdBy: ID;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface AuditLog {
  id: ID;
  userId: ID;
  userName: string;
  action: string;
  resourceType: string;
  resourceId: string;
  resourceName: string;
  timestamp: string;
  metadata: Record<string, unknown>;
}

/* ── API DTOs ──────────────────────────────────────────────────────────────── */

export interface DeliveryAsset {
  id: string;
  url: string;
  fileName: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  alt: string;
}

export interface DeliveryEntry {
  id: string;
  contentType: string;
  slug: string | null;
  fields: FieldValues;
  version: number;
  publishedAt: string;
  updatedAt: string;
}

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
  total?: number;
}

export type EnvironmentName = "master" | "development" | "staging";

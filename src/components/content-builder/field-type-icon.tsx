import {
  AlignLeft,
  Braces,
  Calendar,
  CheckSquare,
  CircleDot,
  Hash,
  Image,
  Link2,
  ListChecks,
  Pilcrow,
  Route,
  ToggleLeft,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { FieldType } from "@/types";

export const FIELD_ICONS: Record<FieldType, LucideIcon> = {
  shortText: Type,
  longText: AlignLeft,
  richText: Pilcrow,
  number: Hash,
  boolean: ToggleLeft,
  date: Calendar,
  media: Image,
  singleSelect: CircleDot,
  multiSelect: ListChecks,
  reference: Link2,
  json: Braces,
  slug: Route,
};

export function FieldTypeIcon({ type, className }: { type: FieldType; className?: string }) {
  const Icon = FIELD_ICONS[type] ?? Type;
  return <Icon className={className} />;
}

export const CHECKBOX_FIELD_ICON = CheckSquare;

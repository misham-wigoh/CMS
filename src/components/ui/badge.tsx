import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import type { EntryStatus } from "@/types";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[4px] border font-mono text-[11px] font-medium uppercase tracking-[0.1em] leading-none",
  {
    variants: {
      variant: {
        neutral: "border-line-strong bg-paper-deep/50 text-graphite",
        accent: "border-accent/25 bg-accent-soft/60 text-accent-deep",
        success: "border-moss/20 bg-moss-soft text-moss",
        warning: "border-gold/25 bg-gold-soft text-gold",
        danger: "border-danger/20 bg-danger/8 text-danger",
        outline: "border-line-strong bg-transparent text-muted",
        ink: "border-ink bg-ink text-cream",
      },
      size: {
        sm: "px-1.5 py-1",
        md: "px-2 py-[5px]",
      },
    },
    defaultVariants: { variant: "neutral", size: "md" },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, size, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, size }), className)} {...props} />;
}

export function StatusBadge({ status }: { status: EntryStatus | "invited" | "revoked" | "active" }) {
  const map: Record<string, { variant: BadgeProps["variant"]; label: string; dot: string }> = {
    published: { variant: "success", label: "Published", dot: "bg-moss" },
    draft: { variant: "warning", label: "Draft", dot: "bg-gold" },
    archived: { variant: "neutral", label: "Archived", dot: "bg-faint" },
    invited: { variant: "warning", label: "Invited", dot: "bg-gold" },
    active: { variant: "success", label: "Active", dot: "bg-moss" },
    revoked: { variant: "danger", label: "Revoked", dot: "bg-danger" },
  };
  const item = map[status] ?? map.draft;
  return (
    <Badge variant={item.variant}>
      <span className={cn("size-1.5 rounded-full", item.dot)} />
      {item.label}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: string }) {
  const variant = role === "owner" ? "ink" : role === "admin" ? "accent" : role === "editor" ? "success" : "outline";
  return <Badge variant={variant}>{role}</Badge>;
}

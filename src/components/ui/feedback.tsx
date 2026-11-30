import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact,
}: {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "dot-grid flex flex-col items-center justify-center border border-dashed border-line-strong bg-surface/50 text-center",
        compact ? "px-5 py-8" : "px-6 py-16",
        className,
      )}
    >
      {Icon ? (
        <div className="mb-4 flex size-9 items-center justify-center rounded-[6px] border border-line bg-surface text-muted shadow-[0_1px_0_rgba(255,255,255,0.8)_inset]">
          <Icon className="size-4" />
        </div>
      ) : null}
      <h3 className="display text-[22px] text-ink">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-[4px]", className)} />;
}

export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const sizes = {
    xs: "size-5 text-[8px]",
    sm: "size-7 text-[9px]",
    md: "size-8 text-[10px]",
    lg: "size-10 text-[12px]",
  };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line-strong bg-paper-deep font-mono font-medium text-graphite",
        sizes[size],
        className,
      )}
      title={name}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="size-full object-cover" />
      ) : (
        initials || "?"
      )}
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="mono rounded-[3px] border border-line-strong bg-paper px-1.5 py-0.5 text-[9.5px] text-muted">
      {children}
    </kbd>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block size-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent",
        className,
      )}
      aria-label="Loading"
    />
  );
}

import Link from "next/link";
import { cn } from "@/lib/utils";

export function LedgerMark({ className, tone = "ink" }: { className?: string; tone?: "ink" | "cream" }) {
  const stroke = tone === "cream" ? "var(--color-cream)" : "var(--color-ink)";
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("size-6 shrink-0", className)}
      fill="none"
    >
      <rect
        x="2.5"
        y="2.5"
        width="19"
        height="19"
        rx="4"
        stroke={stroke}
        strokeWidth="1.6"
      />
      <path
        d="M7.5 8.5L10 15.5L12 10.5L14 15.5L16.5 8.5"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="6" r="1.75" fill="var(--color-accent)" />
    </svg>
  );
}

export function Wordmark({
  className,
  tone = "ink",
  href = "/",
  compact,
}: {
  className?: string;
  tone?: "ink" | "cream";
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="WIGOH home"
    >
      <LedgerMark tone={tone} className="size-[22px] transition-transform duration-300 group-hover:-rotate-3" />
      <span className="flex items-baseline gap-2">
        <span
          className={cn(
            "display text-[19px] font-bold tracking-[-0.03em] leading-none",
            tone === "cream" ? "text-cream" : "text-ink",
          )}
        >
          WIGOH
        </span>
        {!compact ? (
          <span
            className={cn(
              "mono text-[9px] font-medium uppercase tracking-[0.16em]",
              tone === "cream" ? "text-cream/45" : "text-faint",
            )}
          >
            CMS
          </span>
        ) : null}
      </span>
    </Link>
  );
}

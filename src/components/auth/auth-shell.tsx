import type { ReactNode } from "react";

export function AuthHeading({
  title,
  description,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <div className="mb-7">
      <h1 className="display text-[30px] leading-[1.08] text-ink">{title}</h1>
      {description ? (
        <p className="mt-2 text-[13px] leading-relaxed text-muted">{description}</p>
      ) : null}
    </div>
  );
}

export function AuthError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className="mb-4 rounded-[5px] border border-danger/25 bg-danger/[0.05] px-3 py-2.5 text-[11.5px] leading-relaxed text-danger"
    >
      {children}
    </div>
  );
}

export function AuthNotice({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <div className="mb-4 rounded-[5px] border border-moss/20 bg-moss-soft/60 px-3 py-2.5 text-[11.5px] leading-relaxed text-moss">
      {children}
    </div>
  );
}

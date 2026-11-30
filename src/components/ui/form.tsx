import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-[6px] border border-line-strong bg-surface px-3.5 text-[14.5px] text-ink placeholder:text-faint transition-[border,box-shadow] focus:border-ink/40 focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-60";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "min-h-[96px] py-2.5 leading-relaxed", className)} {...props} />;
}

export function FieldLabel({
  children,
  htmlFor,
  required,
  hint,
  className,
}: {
  children: ReactNode;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3", className)}>
      <label htmlFor={htmlFor} className="text-[13.5px] font-medium tracking-[-0.01em] text-graphite">
        {children}
        {required ? <span className="ml-1 text-accent">*</span> : null}
      </label>
      {hint ? <span className="mono text-[11px] text-faint">{hint}</span> : null}
    </div>
  );
}

export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="text-[12.5px] leading-snug text-danger">{children}</p>;
}

export function FieldHint({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="text-[12.5px] leading-snug text-muted">{children}</p>;
}

export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  description,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <FieldLabel htmlFor={htmlFor} required={required} hint={hint}>
        {label}
      </FieldLabel>
      {children}
      {error ? <FieldError>{error}</FieldError> : description ? <FieldHint>{description}</FieldHint> : null}
    </div>
  );
}

export interface SelectOptionItem {
  value: string;
  label: string;
}

export function Select({
  className,
  options,
  placeholder,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  options: SelectOptionItem[];
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <select
        className={cn(fieldBase, "h-9 appearance-none pr-8", className)}
        {...props}
      >
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 12 12"
        className="pointer-events-none absolute right-2.5 top-1/2 size-3 -translate-y-1/2 text-muted"
      >
        <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    </div>
  );
}

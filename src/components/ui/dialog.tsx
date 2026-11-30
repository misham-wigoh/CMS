"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  children,
  hideClose,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & { hideClose?: boolean }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out" />
      <DialogPrimitive.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[8px] border border-line-strong bg-surface shadow-[0_24px_80px_-20px_rgba(22,21,15,0.4)] focus:outline-none",
          className,
        )}
        {...props}
      >
        {children}
        {!hideClose ? (
          <DialogPrimitive.Close className="absolute right-3.5 top-3.5 flex size-7 items-center justify-center rounded-[4px] text-muted transition-colors hover:bg-paper-deep hover:text-ink">
            <X className="size-3.5" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({
  title,
  description,
  eyebrow,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: string;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-line px-5 py-4">
      {eyebrow ? <p className="eyebrow mb-1.5 text-faint">{eyebrow}</p> : null}
      <DialogPrimitive.Title className="display pr-8 text-[24px] text-ink">
        {title}
      </DialogPrimitive.Title>
      {description ? (
        <DialogPrimitive.Description className="mt-1 text-[12.5px] leading-relaxed text-muted">
          {description}
        </DialogPrimitive.Description>
      ) : null}
      {children}
    </div>
  );
}

export function DialogBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("px-5 py-4", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex items-center justify-end gap-2 border-t border-line bg-paper-deep/30 px-5 py-3",
        className,
      )}
      {...props}
    />
  );
}

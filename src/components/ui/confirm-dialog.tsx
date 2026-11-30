"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogBody,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, FieldLabel } from "@/components/ui/form";
import { Spinner } from "@/components/ui/feedback";
import { getErrorMessage } from "@/lib/utils";
import { toast } from "sonner";

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  onConfirm,
  destructive,
  requireText,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
  destructive?: boolean;
  requireText?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [typed, setTyped] = useState("");

  const blocked = Boolean(requireText && typed.trim() !== requireText);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!loading) {
          setTyped("");
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader
          eyebrow={destructive ? "Destructive action" : "Confirm"}
          title={title}
          description={description}
        />
        <DialogBody className="space-y-3">
          {destructive ? (
            <div className="flex items-start gap-2.5 rounded-[5px] border border-danger/20 bg-danger/[0.04] px-3 py-2.5 text-[11.5px] leading-relaxed text-danger">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              This action cannot be undone.
            </div>
          ) : null}
          {requireText ? (
            <div className="space-y-1.5">
              <FieldLabel>
                Type <span className="mono text-ink">{requireText}</span> to confirm
              </FieldLabel>
              <Input
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder={requireText}
                autoFocus
              />
            </div>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" size="md" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            onClick={async () => {
              setLoading(true);
              try {
                await onConfirm();
                onOpenChange(false);
                setTyped("");
              } catch (error) {
                toast.error(getErrorMessage(error));
              } finally {
                setLoading(false);
              }
            }}
            disabled={loading || blocked}
          >
            {loading ? <Spinner /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

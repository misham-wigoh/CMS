"use client";

import { useRef, useState } from "react";
import { FileText, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useWorkspace } from "@/components/dashboard/workspace-provider";
import { compressImage } from "@/lib/media/compress-image";
import { uploadAssetFile, UploadError } from "@/lib/media/upload";
import { formatBytes, getErrorMessage } from "@/lib/utils";
import type { Asset } from "@/types";

export function UploadButton({
  onUploaded,
  label = "Upload",
  variant = "outline",
  size = "md",
  accept = "image/*,application/pdf,text/plain,text/csv,application/json,.doc,.docx,.xls,.xlsx",
  runOnServer,
}: {
  onUploaded: (asset: Asset) => void;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  accept?: string;
  runOnServer?: (form: FormData) => Promise<Asset>;
}) {
  const { workspace, environment } = useWorkspace();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [currentFile, setCurrentFile] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    let optimizedBytes = 0;
    try {
      for (const file of Array.from(files)) {
        if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name} is larger than 10 MB`);
        setCurrentFile(file.name);
        setProgress(0);
        abortRef.current = new AbortController();

        if (runOnServer) {
          const compressed = await compressImage(file);
          optimizedBytes += compressed.originalSize - compressed.compressedSize;
          const form = new FormData();
          form.append("file", compressed.file, compressed.file.name);
          form.append("altText", file.name.replace(/\.[^.]+$/, ""));
          const asset = await runOnServer(form);
          onUploaded(asset);
          setProgress(100);
        } else {
          const { asset, compression } = await uploadAssetFile(file, {
            workspaceId: workspace.id,
            environmentId: environment.id,
            altText: file.name.replace(/\.[^.]+$/, ""),
            onProgress: setProgress,
            signal: abortRef.current.signal,
          });
          optimizedBytes += compression.originalSize - compression.compressedSize;
          onUploaded(asset);
        }
      }
      const optimizedNote =
        optimizedBytes > 0 ? ` · saved ${formatBytes(optimizedBytes)}` : "";
      toast.success(
        `${files.length === 1 ? "Asset" : `${files.length} assets`} uploaded${optimizedNote}`,
      );
    } catch (error) {
      if (error instanceof UploadError && error.message === "Upload cancelled") {
        toast.message("Upload cancelled");
      } else {
        toast.error(getErrorMessage(error));
      }
    } finally {
      setUploading(false);
      setProgress(null);
      setCurrentFile(null);
      abortRef.current = null;
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple
        className="hidden"
        onChange={(event) => void handleFiles(event.target.files)}
      />
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={() => {
          if (uploading) {
            abortRef.current?.abort();
            return;
          }
          inputRef.current?.click();
        }}
      >
        {uploading ? <FileText className="animate-pulse" /> : <Upload />}
        {uploading
          ? progress !== null
            ? `Uploading ${progress}% · Cancel`
            : "Optimising… · Cancel"
          : label}
      </Button>
      {uploading ? (
        <span className="sr-only" role="status">
          Uploading {currentFile ?? "file"}
        </span>
      ) : null}
    </>
  );
}

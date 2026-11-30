"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FieldValues } from "@/types";

const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_BYTES = 2 * 1024 * 1024;

export interface StoredDraft {
  values: FieldValues;
  savedAt: string;
  baseDraftVersion: number | null;
  baseUpdatedAt: string | null;
  userId: string;
}

function readDraft(key: string, userId: string, baseline: FieldValues): StoredDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    if (raw.length > MAX_BYTES) {
      window.localStorage.removeItem(key);
      return null;
    }
    const parsed = JSON.parse(raw) as StoredDraft;
    if (!parsed?.values || parsed.userId !== userId) return null;
    if (Date.now() - new Date(parsed.savedAt).getTime() > TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }
    if (JSON.stringify(parsed.values) === JSON.stringify(baseline)) {
      window.localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface FormDraftState {
  pendingDraft: StoredDraft | null;
  restore: () => FieldValues | null;
  discard: () => void;
  clear: () => void;
}

/**
 * Debounced, user-scoped local draft recovery. It never overwrites the server
 * document: the editor decides whether to restore the snapshot.
 */
export function useFormDraft({
  storageKey,
  userId,
  values,
  baseline,
  enabled,
  baseDraftVersion,
  baseUpdatedAt,
}: {
  storageKey: string;
  userId: string;
  values: FieldValues;
  baseline: FieldValues;
  enabled: boolean;
  baseDraftVersion: number | null;
  baseUpdatedAt: string | null;
}): FormDraftState {
  const [pendingDraft, setPendingDraft] = useState<StoredDraft | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const baselineRef = useRef(baseline);

  // localStorage is unavailable during SSR. Load after mount so the server and
  // first client render agree, then offer recovery explicitly.
  useEffect(() => {
    setPendingDraft(readDraft(storageKey, userId, baselineRef.current));
    setHydrated(true);
  }, [storageKey, userId]);

  const dirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(baseline),
    [baseline, values],
  );

  useEffect(() => {
    if (!hydrated || !enabled || pendingDraft) return;
    if (!dirty) {
      window.localStorage.removeItem(storageKey);
      return;
    }
    const timer = window.setTimeout(() => {
      const payload: StoredDraft = {
        values,
        savedAt: new Date().toISOString(),
        baseDraftVersion,
        baseUpdatedAt,
        userId,
      };
      try {
        const serialized = JSON.stringify(payload);
        if (serialized.length > MAX_BYTES) return;
        window.localStorage.setItem(storageKey, serialized);
      } catch {
        // localStorage can be unavailable or full; autosave is best-effort.
      }
    }, 1_000);
    return () => window.clearTimeout(timer);
  }, [baseDraftVersion, baseUpdatedAt, dirty, enabled, hydrated, pendingDraft, storageKey, userId, values]);

  function discard() {
    window.localStorage.removeItem(storageKey);
    setPendingDraft(null);
  }

  function restore(): FieldValues | null {
    if (!pendingDraft) return null;
    const restored = pendingDraft.values;
    setPendingDraft(null);
    return restored;
  }

  function clear() {
    window.localStorage.removeItem(storageKey);
    setPendingDraft(null);
  }

  return { pendingDraft, restore, discard, clear };
}

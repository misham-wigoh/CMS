"use client";

import { useCallback, useRef, useState } from "react";

interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export interface UndoableState<T> {
  present: T;
  set: (next: T | ((current: T) => T), options?: { coalesceKey?: string }) => void;
  undo: () => void;
  redo: () => void;
  reset: (value: T) => void;
  canUndo: boolean;
  canRedo: boolean;
  historyLength: number;
}

/**
 * Form-level undo/redo. Changes made with the same coalesceKey within
 * `coalesceMs` share one history entry, so typing is one undo step rather than
 * one per character. The rich-text editor keeps its own document history.
 */
export function useUndoableState<T>(
  initial: T,
  options?: { limit?: number; coalesceMs?: number },
): UndoableState<T> {
  const limit = options?.limit ?? 50;
  const coalesceMs = options?.coalesceMs ?? 600;
  const [state, setState] = useState<HistoryState<T>>({
    past: [],
    present: initial,
    future: [],
  });
  const lastChange = useRef<{ key: string; at: number }>({ key: "", at: 0 });

  const set = useCallback(
    (next: T | ((current: T) => T), opts?: { coalesceKey?: string }) => {
      const now = Date.now();
      const coalesce =
        Boolean(opts?.coalesceKey) &&
        lastChange.current.key === opts?.coalesceKey &&
        now - lastChange.current.at < coalesceMs;
      if (opts?.coalesceKey) {
        lastChange.current = { key: opts.coalesceKey, at: now };
      } else {
        lastChange.current = { key: "", at: now };
      }

      setState((current) => {
        const value =
          typeof next === "function" ? (next as (value: T) => T)(current.present) : next;
        if (value === current.present) return current;
        const past = coalesce
          ? current.past
          : [...current.past, current.present].slice(-limit);
        return { past, present: value, future: [] };
      });
    },
    [coalesceMs, limit],
  );

  const undo = useCallback(() => {
    lastChange.current = { key: "", at: 0 };
    setState((current) => {
      const previous = current.past[current.past.length - 1];
      if (previous === undefined) return current;
      return {
        past: current.past.slice(0, -1),
        present: previous,
        future: [current.present, ...current.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    lastChange.current = { key: "", at: 0 };
    setState((current) => {
      const next = current.future[0];
      if (next === undefined) return current;
      return {
        past: [...current.past, current.present].slice(-limit),
        present: next,
        future: current.future.slice(1),
      };
    });
  }, [limit]);

  const reset = useCallback((value: T) => {
    lastChange.current = { key: "", at: 0 };
    setState({ past: [], present: value, future: [] });
  }, []);

  return {
    present: state.present,
    set,
    undo,
    redo,
    reset,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    historyLength: state.past.length,
  };
}

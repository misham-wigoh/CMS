// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useUndoableState } from "@/hooks/use-undoable-state";

describe("useUndoableState", () => {
  it("coalesces rapid changes and supports undo/redo", () => {
    const { result } = renderHook(() => useUndoableState({ title: "", body: "" }));

    act(() => {
      result.current.set((value) => ({ ...value, title: "H" }), { coalesceKey: "title" });
      result.current.set((value) => ({ ...value, title: "He" }), { coalesceKey: "title" });
      result.current.set((value) => ({ ...value, title: "Hello" }), { coalesceKey: "title" });
    });

    expect(result.current.present.title).toBe("Hello");
    expect(result.current.canUndo).toBe(true);

    act(() => result.current.undo());
    expect(result.current.present.title).toBe("");

    act(() => result.current.redo());
    expect(result.current.present.title).toBe("Hello");
  });

  it("resets history when an entry is saved", () => {
    const { result } = renderHook(() => useUndoableState({ value: 1 }));
    act(() => result.current.set({ value: 2 }));
    act(() => result.current.reset({ value: 2 }));
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
    expect(result.current.present.value).toBe(2);
  });

  it("caps history entries", () => {
    const { result } = renderHook(() => useUndoableState({ value: 0 }, { limit: 3 }));
    act(() => {
      for (let index = 1; index <= 5; index += 1) {
        result.current.set({ value: index });
      }
    });
    expect(result.current.historyLength).toBe(3);
    act(() => result.current.undo());
    expect(result.current.present.value).toBe(4);
  });
});

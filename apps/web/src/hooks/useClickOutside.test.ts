import { fireEvent, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useClickOutside } from "./useClickOutside";

it("dismisses only on an outside press while open and removes the listener", () => {
  const root = { current: document.createElement("div") };
  const item = document.createElement("button");
  root.current.append(item);
  const dismiss = vi.fn();
  const { rerender, unmount } = renderHook(
    (open) => useClickOutside(root, open, dismiss),
    { initialProps: false },
  );
  document.body.append(root.current);
  try {
    fireEvent.pointerDown(document.body);
    rerender(true);
    fireEvent.pointerDown(item);
    expect(dismiss).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    expect(dismiss).toHaveBeenCalledTimes(1);
    rerender(false);
    fireEvent.pointerDown(document.body);
    rerender(true);
    unmount();
    fireEvent.pointerDown(document.body);
    expect(dismiss).toHaveBeenCalledTimes(1);
  } finally {
    root.current.remove();
  }
});

"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { MARK_CLASSES, MARK_KEYS, MARK_LABELS, MARKS, type Mark } from "@/lib/marks";

const WIDTH = 176;
const HEIGHT = 280;
const OPTIONS: (Mark | null)[] = [...MARKS, null];

type Props = {
  anchor: DOMRect;
  label: string;
  current: Mark | null;
  onPick: (mark: Mark | null) => void;
  /** refocus is false when the user has already moved on to something else. */
  onClose: (refocus: boolean) => void;
};

export function MarkPicker({ anchor, label, current, onPick, onClose }: Props) {
  const menu = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const node = menu.current!;
    // Start on the cell's mark, or on Present when it is blank.
    const checked = node.querySelector<HTMLElement>('[aria-checked="true"]:not([data-clear])');
    (checked ?? node.querySelector("button"))?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      if (!node.contains(event.target as Node)) close.current(false);
    };
    const onMove = () => close.current(false);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, []);

  function onKeyDown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const items = [...menu.current!.querySelectorAll("button")];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const mark = MARK_KEYS[event.key.toLowerCase()];
    if (event.key === "ArrowDown") items[(index + 1) % items.length].focus();
    else if (event.key === "ArrowUp") items[(index - 1 + items.length) % items.length].focus();
    else if (event.key === "Escape" || event.key === "Tab") onClose(true);
    else if (event.key === "Backspace" || event.key === "Delete") onPick(null);
    else if (mark) onPick(mark);
    else return;
    event.preventDefault();
  }

  const left = Math.max(8, Math.min(anchor.left, window.innerWidth - WIDTH - 8));
  const below = anchor.bottom + 4;
  const top = below + HEIGHT > window.innerHeight ? Math.max(8, anchor.top - HEIGHT - 4) : below;

  return (
    <div
      ref={menu}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      style={{ left, top, width: WIDTH }}
      className="fixed z-40 rounded-lg border border-gray-300 bg-white p-1 shadow-xl"
    >
      {OPTIONS.map((mark) => (
        <button
          key={mark ?? "clear"}
          role="menuitemradio"
          aria-checked={mark === current}
          data-clear={mark === null ? "" : undefined}
          tabIndex={-1}
          onClick={() => onPick(mark)}
          className="flex h-9 w-full cursor-pointer items-center gap-2 rounded px-2 text-left text-sm hover:bg-gray-100 focus:bg-gray-100 aria-checked:font-semibold"
        >
          <span
            className={`w-8 rounded py-0.5 text-center text-xs font-semibold ${mark ? MARK_CLASSES[mark] : "border border-gray-300"}`}
          >
            {mark ?? "–"}
          </span>
          {mark ? MARK_LABELS[mark] : "Clear"}
        </button>
      ))}
    </div>
  );
}

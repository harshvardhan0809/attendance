"use client";

export type NoticeData = { kind: "error" | "info"; text: string; undo?: () => void };

export function Notice({ notice, onClose }: { notice: NoticeData | null; onClose: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-4 z-50 flex justify-center" aria-live="polite">
      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : undefined}
          className={`pointer-events-auto flex max-w-xl items-center gap-3 rounded-lg px-4 py-2 text-sm text-white shadow-lg ${
            notice.kind === "error" ? "bg-red-800" : "bg-gray-900"
          }`}
        >
          <span>{notice.text}</span>
          {notice.undo && (
            <button onClick={notice.undo} className="min-h-8 cursor-pointer px-1 font-semibold underline outline-white">
              Undo
            </button>
          )}
          <button onClick={onClose} className="min-h-8 cursor-pointer px-1 font-semibold outline-white">
            Close
          </button>
        </div>
      )}
    </div>
  );
}

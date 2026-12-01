"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

export function GuideModal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-5"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[75vh] w-full max-w-sm flex-col rounded-3xl border border-white/20 bg-zinc-950/95 p-5 text-white shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white active:scale-95"
        >
          <X className="h-4 w-4" strokeWidth={3} />
        </button>
        <h2 className="pr-10 text-lg font-bold">{title}</h2>
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto text-sm leading-relaxed text-white/80">
          {children}
        </div>
      </div>
    </div>
  );
}

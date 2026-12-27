"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  error?: string | null;
  wide?: boolean;
  children: ReactNode;
}

export function Modal({
  open,
  title,
  onClose,
  error,
  wide = false,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#231605]/35 p-0 backdrop-blur-[4px] sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`animate-sheet-up sm:animate-modal-in flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[24px] bg-white shadow-[0_25px_100px_rgba(42,22,15,0.22)] sm:rounded-[22px] ${
          wide ? "sm:max-w-2xl" : "sm:max-w-[465px]"
        }`}
      >
        <div className="flex min-h-[64px] shrink-0 items-center gap-3 border-b border-[#f0ece8] px-6">
          <h2 className="font-display text-[20px] font-bold tracking-tight text-[#272421]">
            {title}
          </h2>
          <div className="flex-1" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#76716d] transition hover:bg-[#f6f2ed] hover:text-[#272421]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="thin-scroll flex-1 overflow-y-auto px-6 py-5">
          {children}
          {error ? (
            <div
              id="problem"
              role="alert"
              className="mt-4 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-sm font-medium text-[#b93410]"
            >
              {error}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

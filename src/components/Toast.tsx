"use client";

import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

interface ToastProps {
  message: string | null;
  tone?: "default" | "success" | "error";
  onDismiss: () => void;
}

export function Toast({ message, tone = "default", onDismiss }: ToastProps) {
  if (!message) return null;

  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "error"
        ? AlertCircle
        : Info;

  const iconColor =
    tone === "success"
      ? "text-emerald-400"
      : tone === "error"
        ? "text-orange-400"
        : "text-amber-300";

  return (
    <div
      id="toast"
      role="status"
      aria-live="polite"
      className="animate-msg-in fixed inset-x-3 top-[72px] z-50 mx-auto flex w-fit max-w-[min(92vw,460px)] items-center gap-2.5 rounded-2xl bg-[#272421] px-4 py-3 text-[13.5px] leading-snug font-medium text-white shadow-xl shadow-black/20 sm:top-auto sm:right-auto sm:bottom-5 sm:left-1/2 sm:mx-0 sm:-translate-x-1/2"
    >
      <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 rounded-lg p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

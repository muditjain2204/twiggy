"use client";

import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clock,
  Flame,
  ReceiptText,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { useState } from "react";
import { OrderProgressBar } from "./OrderProgressBar";
import type { ChatMessage } from "@/lib/types";

interface MessageBubbleProps {
  message: ChatMessage;
  onQuickSend: (text: string) => void;
  onOpenOrders: () => void;
}

export function MessageBubble({
  message,
  onQuickSend,
  onOpenOrders,
}: MessageBubbleProps) {
  const [traceOpen, setTraceOpen] = useState(false);

  if (message.role === "user") {
    return (
      <div className="animate-msg-in mb-5 flex justify-end">
        <div className="max-w-[85%] rounded-[20px] rounded-br-[6px] bg-[#fff0e6] px-4 py-3 text-[15px] leading-relaxed text-[#272421] shadow-xs sm:max-w-[78%] sm:px-5 sm:text-[15.5px]">
          {message.text}
        </div>
      </div>
    );
  }

  if (message.role === "tracking") {
    return (
      <div className="tracking animate-msg-in my-3 rounded-2xl border border-emerald-200/80 bg-[#effaf4] px-4 py-3 text-[14px] font-semibold text-[#247545]">
        <div className="mb-1.5">{message.text}</div>
        {message.status ? (
          <OrderProgressBar status={message.status} compact />
        ) : null}
      </div>
    );
  }

  const result = message.result;
  const showActions = !message.actionsDismissed && result;
  const tools = message.tools ?? [];

  return (
    <div className="animate-msg-in mb-6 grid grid-cols-[34px_minmax(0,1fr)] gap-2.5 sm:grid-cols-[44px_minmax(0,1fr)] sm:gap-3">
      <img
        src="/genie.webp"
        alt="Genie"
        className="mt-0.5 h-9 w-9 rounded-full object-contain mix-blend-multiply sm:h-11 sm:w-11"
      />

      <div className="min-w-0">
        {/* Collapsible MCP tool trace */}
        {tools.length > 0 ? (
          <details
            open={traceOpen}
            onToggle={(e) => setTraceOpen(e.currentTarget.open)}
            className="mb-2 text-[12.5px] text-[#746e68]"
          >
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg bg-[#f6f2ed] px-2.5 py-1 font-medium transition hover:bg-[#efe9e1]">
              <Sparkles className="h-3 w-3 text-[#fa581b]" />
              <span>
                {tools.length} tool call{tools.length === 1 ? "" : "s"}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  traceOpen ? "rotate-180" : ""
                }`}
              />
            </summary>
            <div className="trace mt-1.5 space-y-1 rounded-xl border border-[#eee8e0] bg-[#faf8f5] px-3 py-2 font-mono text-[11.5px]">
              {tools.map((t, i) => (
                <div
                  key={`${t.name}-${i}`}
                  title={
                    Object.keys(t.args).length
                      ? JSON.stringify(t.args)
                      : undefined
                  }
                  className="flex items-start gap-1.5"
                >
                  {t.ok ? (
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#28b66b]" />
                  ) : (
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                  )}
                  <span className="break-all">
                    <strong className="font-semibold text-[#272421]">
                      {t.name}
                    </strong>{" "}
                    <span className="text-[#76716d]">· {t.summary}</span>
                  </span>
                </div>
              ))}
            </div>
          </details>
        ) : null}

        {/* Primary text response */}
        <div className="text whitespace-pre-line text-[15px] leading-[1.58] text-[#272421] sm:text-[15.5px]">
          {message.streaming && !message.text ? (
            <span className="inline-flex items-center gap-1 py-1 text-[#76716d]">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#fa581b] [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#fa581b] [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#fa581b]" />
              <span className="ml-1.5 text-[14px]">Checking…</span>
            </span>
          ) : (
            message.text
          )}
        </div>

        {/* Rich Order Preview Receipt Card */}
        {showActions && result.kind === "preview" && result.preview ? (
          <div className="mt-3 rounded-2xl border border-[#ece7e1] bg-[#fffdfb] p-4 shadow-xs">
            <div className="mb-2.5 flex items-center justify-between border-b border-[#f0ece8] pb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#76716d]">
                <ReceiptText className="h-3.5 w-3.5 text-[#fa581b]" />
                Order preview
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#76716d]">
                <Clock className="h-3 w-3" />
                {result.preview.eta_minutes} min
              </span>
            </div>

            <div className="space-y-1.5 text-[13.5px]">
              {result.preview.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-[#272421]">
                    <b className="font-semibold">{item.quantity} ×</b>{" "}
                    {item.name}
                    <span className="ml-1 text-xs text-[#8a837d]">
                      ({item.restaurant_name})
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-[#272421]">
                    ₹{item.subtotal}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[#f0ece8] pt-2.5 text-[15px] font-bold">
              <span>Total</span>
              <span>₹{result.preview.total}</span>
            </div>
            <p className="mt-1 text-xs text-[#76716d]">
              Deliver to {result.preview.address}, {result.preview.city}
            </p>

            {result.preview.requires_extra_confirmation ? (
              <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  {result.preview.total > 2000
                    ? "Above ₹2,000 — requires a second confirmation"
                    : "Above your saved budget — requires a second confirmation"}
                </span>
              </div>
            ) : null}

            <div className="actions mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onQuickSend("Yes")}
                className="rounded-xl bg-[#fa581b] px-4 py-2.5 text-[14px] font-semibold text-white shadow-xs transition hover:bg-[#e2490b] active:scale-[0.98]"
              >
                Yes, place order
              </button>
              <button
                type="button"
                onClick={() => onQuickSend("No")}
                className="rounded-xl border border-[#e7e3df] bg-white px-4 py-2.5 text-[14px] font-semibold text-[#272421] transition hover:bg-[#f8f5f1] active:scale-[0.98]"
              >
                Not now
              </button>
            </div>
          </div>
        ) : null}

        {/* High-value / Over-budget Second Confirmation Card */}
        {showActions && result.kind === "reconfirm" && result.total != null ? (
          <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="text-sm font-semibold text-amber-950">
                  Final safety confirmation
                </p>
                <p className="mt-0.5 text-xs text-amber-900/80">
                  No order has been placed yet. Approve ₹{result.total} to
                  proceed.
                </p>
              </div>
            </div>
            <div className="actions mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onQuickSend("Yes")}
                className="rounded-xl bg-[#fa581b] px-4 py-2.5 text-[14px] font-semibold text-white shadow-xs transition hover:bg-[#e2490b] active:scale-[0.98]"
              >
                Yes, confirm ₹{result.total}
              </button>
              <button
                type="button"
                onClick={() => onQuickSend("No")}
                className="rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-[14px] font-semibold text-[#272421] transition hover:bg-amber-50 active:scale-[0.98]"
              >
                Not now
              </button>
            </div>
          </div>
        ) : null}

        {/* Alternative Dish Suggestion Card */}
        {showActions && result.alternative ? (
          <div className="actions mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onQuickSend("Add alternative")}
              className="inline-flex items-center gap-2 rounded-xl border border-[#ffc19f] bg-[#fffaf7] px-3.5 py-2.5 text-[13.5px] font-semibold text-[#c64610] transition hover:bg-[#ffefe5] active:scale-[0.98]"
            >
              <span>Add {result.alternative.name}</span>
              <span className="rounded-md bg-white px-1.5 py-0.5 text-xs text-[#272421]">
                ₹{result.alternative.price}
              </span>
            </button>
          </div>
        ) : null}

        {/* Selectable Dish Option Cards */}
        {showActions && result.options && result.options.length > 0 ? (
          <div className="actions mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {result.options.map((d, i) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onQuickSend(`Option ${i + 1}`)}
                className="group flex flex-col items-start rounded-2xl border border-[#ece7e1] bg-white p-3 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#ffb38a] hover:shadow-sm active:scale-[0.99]"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 truncate text-[14px] font-semibold text-[#272421]">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        d.veg_type === "veg"
                          ? "bg-[#24834d]"
                          : d.veg_type === "egg"
                            ? "bg-amber-500"
                            : "bg-red-600"
                      }`}
                    />
                    <span className="truncate">{d.name}</span>
                  </span>
                  <span className="shrink-0 text-[13.5px] font-bold text-[#fa581b]">
                    ₹{d.price}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2.5 text-[11.5px] text-[#76716d]">
                  <span className="inline-flex items-center gap-0.5">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {d.rating}
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <Clock className="h-3 w-3" />
                    {d.eta_minutes}m
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <Flame className="h-3 w-3 text-[#fa581b]" />
                    {d.spice_level}/5
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : null}

        {/* Placed Order Card with Live Progress Bar */}
        {result?.kind === "placed" && result.order ? (
          <div className="mt-3 rounded-2xl border border-emerald-200 bg-[#effaf4] p-4">
            <OrderProgressBar status={result.order.status} />
            {showActions ? (
              <div className="actions mt-3">
                <button
                  type="button"
                  onClick={onOpenOrders}
                  className="rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-[13.5px] font-semibold text-[#1f6b3e] transition hover:bg-emerald-50 active:scale-[0.98]"
                >
                  Track order
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { ORDER_STATUS_LABELS, ORDER_STEPS } from "@/lib/constants";
import type { OrderStatus } from "@/lib/types";

interface OrderProgressBarProps {
  status: OrderStatus;
  compact?: boolean;
}

const SHORT_LABELS: Record<Exclude<OrderStatus, "CANCELLED">, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "On the way",
  DELIVERED: "Delivered",
};

export function OrderProgressBar({
  status,
  compact = false,
}: OrderProgressBarProps) {
  if (status === "CANCELLED") {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">
        <XCircle className="h-3.5 w-3.5" />
        <span>Order cancelled</span>
      </div>
    );
  }

  const activeIndex = ORDER_STEPS.indexOf(status);

  return (
    <div className={compact ? "space-y-1.5" : "space-y-2"}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1 font-semibold text-[#247545]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {ORDER_STATUS_LABELS[status]}
        </span>
        <span className="text-[11px] font-medium text-[#76716d]">
          Step {activeIndex + 1}/{ORDER_STEPS.length}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1">
        {ORDER_STEPS.map((step, idx) => {
          const done = idx <= activeIndex;
          return (
            <div key={step} className="space-y-1">
              <div
                className={`h-1.5 rounded-full transition-all duration-500 ${
                  done ? "bg-[#28b66b]" : "bg-[#eae4dc]"
                }`}
              />
              {!compact ? (
                <div
                  className={`truncate text-[10px] font-medium ${
                    idx === activeIndex
                      ? "text-[#247545] font-semibold"
                      : done
                        ? "text-[#586a5e]"
                        : "text-[#9c9690]"
                  }`}
                >
                  {SHORT_LABELS[step]}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

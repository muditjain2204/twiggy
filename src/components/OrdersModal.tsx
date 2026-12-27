"use client";

import { ReceiptText } from "lucide-react";
import { OrderProgressBar } from "./OrderProgressBar";
import type { OrderSnapshot } from "@/lib/types";

interface OrdersModalProps {
  orders: OrderSnapshot[];
  onCancelRequest: (order: OrderSnapshot) => void;
}

export function OrdersModal({ orders, onCancelRequest }: OrdersModalProps) {
  if (!orders.length) {
    return (
      <div className="flex flex-col items-center py-8 text-center">
        <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[#fff0e6] text-[#fa581b]">
          <ReceiptText className="h-6 w-6" />
        </div>
        <h3 className="font-display text-lg font-bold text-[#272421]">
          No orders yet
        </h3>
        <p className="mt-1 max-w-xs text-sm text-[#76716d]">
          Your orders and live delivery status will appear here after checkout.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-[#f0ece8]">
      {orders.map((order) => (
        <div key={order.order_id} className="space-y-2.5 py-4 first:pt-0 last:pb-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#76716d]">
              {new Date(order.created_at).toLocaleString("en-IN")}
            </span>
            <span className="text-sm font-bold text-[#272421]">
              ₹{order.total} · {order.city}
            </span>
          </div>

          <OrderProgressBar status={order.status} />

          <div className="rounded-xl bg-[#faf8f5] px-3 py-2 text-[13.5px] text-[#272421]">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-2">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span className="text-[#76716d]">₹{item.subtotal}</span>
              </div>
            ))}
          </div>

          {["ACCEPTED", "PLACED"].includes(order.status) ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onCancelRequest(order)}
                className="rounded-xl border border-[#e7e3df] bg-white px-3 py-1.5 text-xs font-semibold text-[#b93410] transition hover:bg-orange-50"
              >
                Cancel order
              </button>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

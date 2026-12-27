"use client";

import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Flame,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import type { CartSnapshot, Profile } from "@/lib/types";

interface CartPanelProps {
  cart: CartSnapshot | null;
  profile: Profile | null;
  busy: boolean;
  onUpdateQty: (dishId: string, nextQty: number) => void;
  onReviewOrder: () => void;
  onClearCart: () => void;
  onClose?: () => void;
}

export function CartPanel({
  cart,
  profile,
  busy,
  onUpdateQty,
  onReviewOrder,
  onClearCart,
  onClose,
}: CartPanelProps) {
  const count = cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;
  const budget = profile?.budget ?? 500;
  const total = cart?.total ?? 0;
  const budgetPct = Math.min(100, Math.round((total / Math.max(budget, 1)) * 100));
  const overBudget = total > budget;
  const overHardLimit = total > 2000;

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[#ece7e1] bg-white shadow-[0_3px_9px_rgba(83,49,9,0.02),0_1px_2px_rgba(83,49,9,0.015)]">
      {/* Header */}
      <div className="flex min-h-[54px] shrink-0 items-center gap-2.5 border-b border-[#f0ece8] px-5">
        <ShoppingBag className="h-[20px] w-[20px] text-[#272421]" />
        <h2 className="font-display text-[19px] font-bold tracking-tight">
          Your cart
        </h2>
        <b
          id="count"
          className={`grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[12px] font-bold transition-transform ${
            count > 0
              ? "bg-[#fa581b] text-white"
              : "bg-[#fff0e8] text-[#ed5618]"
          }`}
        >
          {count}
        </b>
        <div className="flex-1" />
        {count > 0 ? (
          <button
            type="button"
            disabled={busy}
            onClick={onClearCart}
            className="rounded-lg px-2 py-1 text-xs font-semibold text-[#8a837d] transition hover:bg-orange-50 hover:text-[#fa581b]"
            title="Clear cart"
          >
            Clear
          </button>
        ) : null}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#76716d] transition hover:bg-[#f6f2ed] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      {/* Body */}
      <div id="cart" className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {!cart || count === 0 ? (
          <div className="m-auto flex flex-col items-center px-6 py-4 text-center">
            <img
              src="/bag.webp"
              alt=""
              className="mb-2.5 w-[clamp(84px,13vh,126px)] max-w-[55%] object-contain"
            />
            <h3 className="font-display text-[18px] font-bold tracking-tight text-[#272421]">
              Your cart is empty
            </h3>
            <p className="mt-1.5 max-w-[210px] text-[13.5px] leading-relaxed text-[#76716d]">
              Chat with Genie or browse safe dishes to find something delicious.
            </p>
          </div>
        ) : (
          <>
            <div className="thin-scroll flex-1 overflow-y-auto px-5">
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="animate-msg-in border-b border-[#f0ece8] py-4 last:border-b-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full border ${
                            item.veg_type === "veg"
                              ? "border-[#24834d] bg-[#24834d]"
                              : item.veg_type === "egg"
                                ? "border-amber-500 bg-amber-500"
                                : "border-red-600 bg-red-600"
                          }`}
                          title={item.veg_type}
                        />
                        <strong className="truncate text-[15px] font-semibold text-[#272421]">
                          {item.name}
                        </strong>
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-[#76716d]">
                        {item.restaurant_name} · {item.eta_minutes} min
                      </p>
                    </div>
                    <b className="shrink-0 text-[15px] font-bold text-[#272421]">
                      ₹{item.subtotal}
                    </b>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#76716d]">
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-[#faf6f2] px-1.5 py-0.5 font-medium">
                        <Flame className="h-3 w-3 text-[#fa581b]" />
                        {item.spice_level}/5
                      </span>
                      {item.allergens.length > 0 ? (
                        <span className="rounded-md bg-amber-50 px-1.5 py-0.5 font-medium text-amber-800">
                          {item.allergens.join(", ").replaceAll("_", " ")}
                        </span>
                      ) : null}
                    </div>

                    <div className="inline-flex items-center gap-1 rounded-xl border border-[#ffc19f] bg-[#fffaf7] text-[13.5px] font-bold text-[#e65011]">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                        aria-label="Remove one"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-l-xl transition hover:bg-[#ffefe5] disabled:opacity-40"
                      >
                        {item.quantity === 1 ? (
                          <Trash2 className="h-3.5 w-3.5" />
                        ) : (
                          <Minus className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <span className="min-w-[20px] text-center">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                        aria-label="Add one"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-r-xl transition hover:bg-[#ffefe5] disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Summary & budget bar */}
            <div className="shrink-0 border-t border-[#ece7e1] bg-[#fffdfb] px-5 pt-3.5 pb-4">
              {/* Budget meter */}
              <div className="mb-3">
                <div className="mb-1 flex items-center justify-between text-[11.5px] font-medium">
                  <span className="text-[#76716d]">
                    Budget: ₹{total} / ₹{budget}
                  </span>
                  <span
                    className={
                      overHardLimit || overBudget
                        ? "font-semibold text-[#b93410]"
                        : "text-[#24834d]"
                    }
                  >
                    {overBudget ? `₹${total - budget} over` : `${budgetPct}% used`}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#efeae4]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      overHardLimit
                        ? "bg-red-500"
                        : overBudget
                          ? "bg-amber-500"
                          : "bg-[#28b66b]"
                    }`}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-[17px] font-bold text-[#272421]">
                <span>Total</span>
                <strong>₹{cart.total.toLocaleString("en-IN")}</strong>
              </div>

              <div className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[#76716d]">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {cart.eta_minutes} min · {cart.address}, {cart.city}
                </span>
              </div>

              {cart.requires_extra_confirmation ? (
                <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>Extra confirmation required</span>
                </div>
              ) : null}

              <button
                type="button"
                disabled={busy}
                onClick={onReviewOrder}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#fa581b] px-4 py-3 text-[15px] font-semibold text-white shadow-sm shadow-orange-500/20 transition hover:bg-[#e2490b] active:scale-[0.98] disabled:opacity-50"
              >
                <span>Review order</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

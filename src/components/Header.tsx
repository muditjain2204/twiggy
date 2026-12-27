"use client";

import Link from "next/link";
import {
  ChevronDown,
  MapPin,
  ReceiptText,
  ShoppingBag,
  UserRound,
  UsersRound,
  UtensilsCrossed,
} from "lucide-react";

interface HeaderProps {
  city: string;
  email: string | null;
  cartCount: number;
  onOpenPrefs: () => void;
  onOpenGroup: () => void;
  onOpenOrders: () => void;
  onOpenCart: () => void;
  onOpenAccount: () => void;
  onOpenMenu: () => void;
}

export function Header({
  city,
  email,
  cartCount,
  onOpenPrefs,
  onOpenGroup,
  onOpenOrders,
  onOpenCart,
  onOpenAccount,
  onOpenMenu,
}: HeaderProps) {
  const initials = email ? email.slice(0, 2).toUpperCase() : null;

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-[#ece7e1] bg-white/95 backdrop-blur-md">
      <nav className="mx-auto flex h-[58px] w-full max-w-[1460px] items-center gap-1 px-2.5 sm:h-[62px] sm:w-[94%] sm:gap-3 sm:px-0 lg:h-[64px] lg:gap-5">
        {/* Brand */}
        <Link
          href="/"
          className="font-display flex shrink-0 items-center gap-1 text-[21px] font-extrabold tracking-[-1.2px] text-[#211e1b] transition hover:opacity-85 sm:gap-2 sm:text-[31px] sm:tracking-[-1.4px] lg:text-[34px]"
          title="Back to home"
        >
          <img
            src="/logo.svg"
            alt=""
            className="h-6 w-6 sm:h-9 sm:w-9 lg:h-10 lg:w-10"
          />
          <span>twiggy</span>
        </Link>

        <span className="hidden h-6 border-l border-[#e7e2db] sm:inline-block" />

        {/* City selector */}
        <button
          id="location"
          type="button"
          onClick={onOpenPrefs}
          className="inline-flex min-w-0 shrink items-center gap-0.5 rounded-xl px-1.5 py-2 text-[12.5px] font-semibold text-[#272421] transition hover:bg-[#f8f5f1] sm:shrink-0 sm:gap-1.5 sm:px-2.5 sm:text-[15px]"
          title="Change delivery city & preferences"
        >
          <MapPin className="hidden h-4 w-4 shrink-0 text-[#fa581b] sm:block" strokeWidth={2.3} />
          <span id="city" className="truncate whitespace-nowrap">
            {city}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#76716d]" />
        </button>

        <div className="flex-1" />

        {/* Quick Browse Menu */}
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Browse menu"
          className="hidden items-center gap-2 rounded-xl px-2.5 py-2 text-[14px] font-semibold text-[#272421] transition hover:bg-[#f8f5f1] active:scale-[0.97] sm:inline-flex sm:px-3"
          title="Browse safe dishes for your preferences"
        >
          <UtensilsCrossed className="h-[19px] w-[19px] text-[#fa581b]" />
          <span className="hidden md:inline">Browse</span>
        </button>

        {/* Group order */}
        <button
          type="button"
          onClick={onOpenGroup}
          aria-label="Group order"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl px-1.5 py-2 text-[14px] font-semibold text-[#272421] transition hover:bg-[#f8f5f1] active:scale-[0.97] sm:px-3"
          title="Start or join a group order"
        >
          <UsersRound className="h-[19px] w-[19px]" />
          <span className="hidden lg:inline">Group order</span>
        </button>

        {/* My orders */}
        <button
          type="button"
          onClick={onOpenOrders}
          aria-label="My orders"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl px-1.5 py-2 text-[14px] font-semibold text-[#272421] transition hover:bg-[#f8f5f1] active:scale-[0.97] sm:px-3"
          title="View and track orders"
        >
          <ReceiptText className="h-[19px] w-[19px]" />
          <span className="hidden lg:inline">My orders</span>
        </button>

        {/* Cart button (visible on mobile/tablet where sidebar is hidden) */}
        <button
          id="cartBtn"
          type="button"
          onClick={onOpenCart}
          aria-label="Your cart"
          className="relative inline-flex shrink-0 items-center gap-1 rounded-xl px-2 py-2 text-[#272421] transition hover:bg-[#f8f5f1] active:scale-[0.97] lg:hidden"
        >
          <ShoppingBag className="h-[20px] w-[20px]" />
          <b
            id="countTop"
            className={`absolute top-0.5 right-0 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold sm:static sm:h-[18px] sm:min-w-[18px] sm:text-[11px] ${
              cartCount > 0
                ? "bg-[#fa581b] text-white"
                : "bg-[#fff0e8] text-[#ed5618]"
            }`}
          >
            {cartCount}
          </b>
        </button>

        <span className="hidden h-6 border-l border-[#e7e2db] sm:inline-block" />

        {/* Account */}
        <button
          id="account"
          type="button"
          onClick={onOpenAccount}
          aria-label="Account"
          className="inline-flex items-center gap-1.5 rounded-xl p-1 transition hover:bg-[#f8f5f1] active:scale-[0.97]"
        >
          <span
            id="avatar"
            className="grid h-8 w-8 place-items-center rounded-full bg-[#ffeadc] text-[12px] font-bold text-[#b9440b] sm:h-[38px] sm:w-[38px] sm:text-[13px]"
          >
            {initials ?? <UserRound className="h-[19px] w-[19px]" />}
          </span>
          <ChevronDown className="hidden h-3.5 w-3.5 text-[#76716d] sm:block" />
        </button>
      </nav>
    </header>
  );
}

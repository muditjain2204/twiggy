"use client";

import { LogOut, SlidersHorizontal, UserCheck } from "lucide-react";

interface AccountModalProps {
  email: string | null;
  onLogin: () => void;
  onSignup: () => void;
  onLogout: () => void;
  onOpenPrefs: () => void;
}

export function AccountModal({
  email,
  onLogin,
  onSignup,
  onLogout,
  onOpenPrefs,
}: AccountModalProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#ece7e1] bg-[#faf8f5] p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-full bg-[#ffeadc] text-sm font-bold text-[#b9440b]">
            {email ? email.slice(0, 2).toUpperCase() : <UserCheck className="h-5 w-5" />}
          </div>
          <div className="min-w-0">
            <strong className="block truncate text-[15px] font-bold text-[#272421]">
              {email ?? "Guest account"}
            </strong>
            <p className="text-[13px] text-[#76716d]">
              {email
                ? "Signed in to Twiggy"
                : "Sign up to keep your preferences and access order history across devices."}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {email ? (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e3df] bg-white px-4 py-2.5 text-sm font-semibold text-[#272421] transition hover:bg-[#f8f5f1]"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onLogin}
              className="rounded-xl border border-[#e7e3df] bg-white px-4 py-2.5 text-sm font-semibold text-[#272421] transition hover:bg-[#f8f5f1]"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={onSignup}
              className="rounded-xl bg-[#fa581b] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e2490b]"
            >
              Sign up
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onOpenPrefs}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e3df] bg-white px-4 py-2.5 text-sm font-semibold text-[#272421] transition hover:bg-[#f8f5f1]"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Preferences
        </button>
      </div>
    </div>
  );
}

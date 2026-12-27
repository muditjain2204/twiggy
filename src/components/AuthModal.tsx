"use client";

import { useState } from "react";

interface AuthModalProps {
  kind: "login" | "signup";
  onSubmit: (email: string, password: string) => Promise<void>;
}

export function AuthModal({ kind, onSubmit }: AuthModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const label = kind === "signup" ? "Sign up" : "Log in";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(email, password);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form id={kind} onSubmit={handleSubmit} className="space-y-4">
      <label className="grid gap-1.5 text-sm font-semibold text-[#272421]">
        <span>Email</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-[#e4dfda] bg-white px-3 py-2.5 text-[15px] font-normal focus:border-[#fa581b] focus:outline-none"
        />
      </label>

      <label className="grid gap-1.5 text-sm font-semibold text-[#272421]">
        <span>Password</span>
        <input
          name="password"
          type="password"
          minLength={8}
          maxLength={128}
          placeholder="At least 8 characters"
          required
          autoComplete={kind === "signup" ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-[#e4dfda] bg-white px-3 py-2.5 text-[15px] font-normal focus:border-[#fa581b] focus:outline-none"
        />
      </label>

      <p className="text-xs text-[#76716d]">
        Guest orders and cart stay with the guest account.
      </p>

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-2xl bg-[#fa581b] px-4 py-3 text-[15px] font-semibold text-white transition hover:bg-[#e2490b] active:scale-[0.98] disabled:opacity-50"
      >
        {submitting ? "Please wait…" : label}
      </button>
    </form>
  );
}

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FoodArcTrack } from "./FoodArcTrack";

export default function LandingPage() {
  useEffect(() => {
    // Preserve legacy /#group=<key> invite links by routing directly into /order.
    if (/^#group=[\w-]{32}$/.test(window.location.hash)) {
      window.location.replace(`/order${window.location.hash}`);
    }
  }, []);

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[#faf8f5] text-[#272421]">
      {/* Soft warm ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(ellipse 68% 54% at 50% 34%, rgba(255, 229, 208, 0.56), rgba(250, 248, 245, 0) 74%)",
        }}
      />

      {/* Minimal Header — brand mark only */}
      <header className="mx-auto flex h-[70px] w-full max-w-[1280px] shrink-0 items-center px-6 sm:h-[80px] sm:px-10">
        <Link
          href="/"
          className="font-display inline-flex items-center gap-2 text-[28px] font-extrabold tracking-[-1.4px] text-[#211e1b] transition hover:opacity-85 sm:text-[32px]"
        >
          <img src="/logo.svg" alt="" className="h-8 w-8 sm:h-9 sm:w-9" />
          <span>twiggy</span>
        </Link>
      </header>

      {/* Single-Focus Hero + Sweeping Rainbow Food Train */}
      <main className="flex flex-1 flex-col items-center justify-center pt-1 pb-4 sm:pb-6">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center px-6 text-center sm:px-8">
          <img
            src="/genie.webp"
            alt="Genie chef mascot"
            className="animate-gentle-float mb-3 w-[112px] mix-blend-multiply select-none sm:mb-4 sm:w-[138px] lg:w-[148px]"
          />

          <h1 className="font-display text-[40px] leading-[1.05] font-extrabold tracking-[-0.032em] text-[#211e1b] sm:text-[56px] lg:text-[64px]">
            Fresh food,
            <br />
            <span className="text-[#fa581b]">ordered fast.</span>
          </h1>

          <p className="mt-3.5 max-w-xl text-[15.5px] leading-relaxed text-[#726c66] sm:mt-4 sm:text-[18px]">
            Tell Genie what you’re craving and get it to your door.
          </p>

          {/* Single primary feature CTA */}
          <Link
            href="/order"
            className="group relative z-20 mt-6 inline-flex items-center justify-center gap-3 rounded-full bg-[#fa581b] px-9 py-3.5 text-[16.5px] font-bold text-white shadow-[0_14px_34px_rgba(250,88,27,0.3)] transition-[background-color,transform] duration-150 hover:bg-[#e2490b] active:scale-[0.97] sm:mt-7 sm:px-11 sm:py-4 sm:text-[18px]"
          >
            <span>Order food</span>
            <ArrowRight
              className="h-5 w-5"
              strokeWidth={2.5}
            />
          </Link>
        </div>

        {/* Rainbow Racing-Track Arc with Food Train */}
        <FoodArcTrack />
      </main>
    </div>
  );
}

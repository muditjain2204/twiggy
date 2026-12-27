"use client";

import {
  Leaf,
  Pencil,
  ShieldAlert,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import { ALLERGEN_LABELS, DIET_LABELS } from "@/lib/constants";
import type { Profile } from "@/lib/types";

interface PreferencesCardProps {
  profile: Profile | null;
  onEdit: () => void;
}

export function PreferencesCard({ profile, onEdit }: PreferencesCardProps) {
  const isPlant = profile && ["veg", "jain"].includes(profile.diet);

  return (
    <section className="shrink-0 overflow-hidden rounded-[22px] border border-[#ece7e1] bg-white px-5 pb-4 shadow-[0_3px_9px_rgba(83,49,9,0.02),0_1px_2px_rgba(83,49,9,0.015)]">
      <div className="flex min-h-[60px] items-center gap-2.5">
        <SlidersHorizontal className="h-[19px] w-[19px] text-[#272421]" />
        <h2 className="font-display text-[19px] font-bold tracking-tight">
          Preferences
        </h2>
        <div className="flex-1" />
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-[13px] font-semibold text-[#fa581b] transition hover:bg-[#fff3ec]"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </button>
      </div>

      {!profile ? (
        <div className="space-y-3 py-1">
          <div className="h-5 animate-pulse rounded-lg bg-[#f3efe9]" />
          <div className="h-5 animate-pulse rounded-lg bg-[#f3efe9]" />
          <div className="h-5 animate-pulse rounded-lg bg-[#f3efe9]" />
        </div>
      ) : (
        <div className="divide-y divide-[#f5f1ec]">
          <div className="flex items-center gap-2.5 py-2.5 text-[14px]">
            <Leaf className="h-4 w-4 shrink-0 text-[#837d77]" />
            <span className="text-[#746e68]">Diet</span>
            <span className="ml-auto">
              {isPlant ? (
                <b className="inline-flex items-center gap-1.5 rounded-lg bg-[#ebf8ed] px-2.5 py-1 text-[12.5px] font-semibold text-[#24834d]">
                  <Leaf className="h-3.5 w-3.5" />
                  {DIET_LABELS[profile.diet]}
                </b>
              ) : (
                <strong className="font-semibold text-[#272421]">
                  {DIET_LABELS[profile.diet]}
                </strong>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2.5 py-2.5 text-[14px]">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#837d77]" />
            <span className="text-[#746e68]">Allergies</span>
            <strong className="ml-auto max-w-[60%] text-right font-semibold text-[#272421]">
              {profile.allergens.length
                ? profile.allergens.map((k) => ALLERGEN_LABELS[k] ?? k).join(", ")
                : "None"}
            </strong>
          </div>

          <div className="flex items-center gap-2.5 py-2.5 text-[14px]">
            <Wallet className="h-4 w-4 shrink-0 text-[#837d77]" />
            <span className="text-[#746e68]">Budget</span>
            <strong className="ml-auto font-semibold text-[#272421]">
              ₹{profile.budget.toLocaleString("en-IN")}
            </strong>
          </div>
        </div>
      )}
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Clock, Flame, Plus, Search, Star } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import { CUISINES } from "@/lib/constants";
import type { Dish, Profile, SearchRestaurantResult } from "@/lib/types";

interface MenuDrawerProps {
  token: string;
  profile: Profile;
  onAddDish: (dish: Dish, restaurantName: string) => Promise<void>;
  onError: (msg: string) => void;
}

export function MenuDrawer({
  token,
  profile,
  onAddDish,
  onError,
}: MenuDrawerProps) {
  const [query, setQuery] = useState("");
  const [cuisine, setCuisine] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [spicyOnly, setSpicyOnly] = useState(false);
  const [fastOnly, setFastOnly] = useState(false);
  const [restaurants, setRestaurants] = useState<SearchRestaurantResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const args: Record<string, unknown> = { open_only: true, limit: 18 };
        if (query.trim()) args.query = query.trim();
        if (cuisine) args.cuisine = cuisine;
        if (maxPrice && Number(maxPrice) > 0) args.max_price = Number(maxPrice);
        if (spicyOnly) args.min_spice = 4;
        if (fastOnly) args.max_eta_minutes = 30;
        const res = await clientApi.searchRestaurants(token, args);
        if (active) setRestaurants(res.restaurants);
      } catch (e) {
        if (active) onError(e instanceof Error ? e.message : "Search failed");
      } finally {
        if (active) setLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [token, query, cuisine, maxPrice, spicyOnly, fastOnly, onError]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#76716d]">
        <span>
          Showing open, safe dishes in <strong>{profile.city}</strong> matching
          your <strong>{profile.diet}</strong> profile
          {profile.allergens.length > 0
            ? ` (excluding ${profile.allergens.join(", ").replaceAll("_", " ")})`
            : ""}
          .
        </span>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#938e89]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search dishes, cuisines, or restaurants…"
          className="w-full rounded-xl border border-[#e4dfda] bg-white py-2.5 pr-3 pl-10 text-sm focus:border-[#fa581b] focus:outline-none"
        />
      </div>

      {/* Filter chips */}
      <div className="space-y-2">
        <div className="thin-scroll flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCuisine("")}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              !cuisine
                ? "border-[#fa581b] bg-[#fff0e6] text-[#d94d14]"
                : "border-[#e7e2db] bg-white text-[#5c5650] hover:bg-[#faf8f5]"
            }`}
          >
            All cuisines
          </button>
          {CUISINES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCuisine(cuisine === c ? "" : c)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                cuisine === c
                  ? "border-[#fa581b] bg-[#fff0e6] text-[#d94d14]"
                  : "border-[#e7e2db] bg-white text-[#5c5650] hover:bg-[#faf8f5]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSpicyOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              spicyOnly
                ? "border-[#fa581b] bg-[#fff0e6] text-[#d94d14]"
                : "border-[#e7e2db] bg-white text-[#5c5650]"
            }`}
          >
            <Flame className="h-3 w-3" />
            Spicy
          </button>
          <button
            type="button"
            onClick={() => setFastOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              fastOnly
                ? "border-[#fa581b] bg-[#fff0e6] text-[#d94d14]"
                : "border-[#e7e2db] bg-white text-[#5c5650]"
            }`}
          >
            <Clock className="h-3 w-3" />
            Under 30 min
          </button>
          <button
            type="button"
            onClick={() => setMaxPrice(maxPrice === "300" ? "" : "300")}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              maxPrice === "300"
                ? "border-[#fa581b] bg-[#fff0e6] text-[#d94d14]"
                : "border-[#e7e2db] bg-white text-[#5c5650]"
            }`}
          >
            Under ₹300
          </button>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-[#f0ece8] bg-[#faf8f5]"
            />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#e4dfda] px-4 py-8 text-center">
          <p className="text-sm font-semibold text-[#272421]">
            No matching dishes found
          </p>
          <p className="mt-1 text-xs text-[#76716d]">
            Try loosening your filters or changing city in Preferences.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {restaurants.map((r) => {
            const d = r.top_dish;
            const isAdding = addingId === d.id;
            return (
              <div
                key={r.id}
                className="flex flex-col justify-between rounded-2xl border border-[#ece7e1] bg-white p-3.5 shadow-xs transition hover:border-[#ffbe97]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            d.veg_type === "veg"
                              ? "bg-[#24834d]"
                              : d.veg_type === "egg"
                                ? "bg-amber-500"
                                : "bg-red-600"
                          }`}
                        />
                        <h4 className="truncate text-[14.5px] font-bold text-[#272421]">
                          {d.name}
                        </h4>
                      </div>
                      <p className="truncate text-xs text-[#76716d]">
                        {r.name} · {r.cuisine}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-[#272421]">
                      ₹{d.price}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px] text-[#76716d]">
                    <span className="inline-flex items-center gap-0.5 font-medium text-[#272421]">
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
                    <span className="text-[#938e89]">
                      {r.matches} safe dish{r.matches === 1 ? "" : "es"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isAdding}
                  onClick={async () => {
                    setAddingId(d.id);
                    try {
                      await onAddDish(d, r.name);
                    } finally {
                      setAddingId(null);
                    }
                  }}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-xl border border-[#ffc19f] bg-[#fffaf7] px-3 py-2 text-xs font-bold text-[#d94d14] transition hover:bg-[#ffefe5] active:scale-[0.98] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isAdding ? "Adding…" : "Add to cart"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

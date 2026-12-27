"use client";

import { useState } from "react";
import { ALLERGEN_LABELS, CITIES, DIET_LABELS } from "@/lib/constants";
import type { Allergen, City, Diet, Profile } from "@/lib/types";

interface PreferencesModalProps {
  profile: Profile;
  onSave: (data: Record<string, unknown>) => Promise<void>;
}

export function PreferencesModal({ profile, onSave }: PreferencesModalProps) {
  const [city, setCity] = useState<City>(profile.city);
  const [address, setAddress] = useState(profile.address);
  const [diet, setDiet] = useState<Diet>(profile.diet);
  const [budget, setBudget] = useState(String(profile.budget));
  const [allergens, setAllergens] = useState<Allergen[]>(profile.allergens);
  const [lat, setLat] = useState(profile.lat != null ? String(profile.lat) : "");
  const [lng, setLng] = useState(profile.lng != null ? String(profile.lng) : "");
  const [saving, setSaving] = useState(false);

  const toggleAllergen = (key: Allergen) => {
    setAllergens((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        city,
        address,
        diet,
        budget: Number(budget),
        allergens,
      };
      if (lat.trim() !== "") payload.lat = Number(lat);
      if (lng.trim() !== "") payload.lng = Number(lng);
      await onSave(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form id="profile" onSubmit={handleSubmit} className="space-y-4">
      <label className="grid gap-1.5 text-sm font-semibold text-[#272421]">
        <span>Delivery city</span>
        <select
          name="city"
          value={city}
          onChange={(e) => {
            setCity(e.target.value as City);
            setAddress("City centre");
            setLat("");
            setLng("");
          }}
          className="w-full rounded-xl border border-[#e4dfda] bg-white px-3 py-2.5 text-[15px] font-normal text-[#272421] focus:border-[#fa581b] focus:outline-none"
        >
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-1.5 text-sm font-semibold text-[#272421]">
        <span>Delivery address</span>
        <input
          name="address"
          required
          maxLength={150}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="w-full rounded-xl border border-[#e4dfda] bg-white px-3 py-2.5 text-[15px] font-normal text-[#272421] focus:border-[#fa581b] focus:outline-none"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1.5 text-sm font-semibold text-[#272421]">
          <span>Diet</span>
          <select
            name="diet"
            value={diet}
            onChange={(e) => setDiet(e.target.value as Diet)}
            className="w-full rounded-xl border border-[#e4dfda] bg-white px-3 py-2.5 text-[15px] font-normal text-[#272421] focus:border-[#fa581b] focus:outline-none"
          >
            {(Object.entries(DIET_LABELS) as [Diet, string][]).map(
              ([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ),
            )}
          </select>
        </label>

        <label className="grid gap-1.5 text-sm font-semibold text-[#272421]">
          <span>Budget (₹)</span>
          <input
            name="budget"
            type="number"
            min={1}
            max={100000}
            required
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="w-full rounded-xl border border-[#e4dfda] bg-white px-3 py-2.5 text-[15px] font-normal text-[#272421] focus:border-[#fa581b] focus:outline-none"
          />
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-[#272421]">
          Allergies
        </legend>
        <div className="flex flex-wrap gap-2">
          {(Object.entries(ALLERGEN_LABELS) as [Allergen, string][]).map(
            ([k, label]) => {
              const checked = allergens.includes(k);
              return (
                <label
                  key={k}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-[13.5px] font-medium transition ${
                    checked
                      ? "border-[#ffbe97] bg-[#fff3ea] text-[#b9440b]"
                      : "border-[#ece7e1] bg-white text-[#534d47] hover:bg-[#faf8f5]"
                  }`}
                >
                  <input
                    type="checkbox"
                    name="allergens"
                    value={k}
                    checked={checked}
                    onChange={() => toggleAllergen(k)}
                    className="h-4 w-4 accent-[#fa581b]"
                  />
                  <span>{label}</span>
                </label>
              );
            },
          )}
        </div>
      </fieldset>

      <p className="text-xs leading-relaxed text-[#76716d]">
        ETAs use the city centre unless you provide coordinates. Updating
        preferences removes incompatible items and resets checkout.
      </p>

      <details className="rounded-xl border border-[#ece7e1] bg-[#faf8f5] px-3.5 py-2.5">
        <summary className="cursor-pointer text-xs font-semibold text-[#534d47]">
          Delivery coordinates (optional)
        </summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-xs font-semibold text-[#534d47]">
            <span>Latitude</span>
            <input
              name="lat"
              type="number"
              step="any"
              min={-90}
              max={90}
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              className="w-full rounded-lg border border-[#e4dfda] bg-white px-2.5 py-2 text-sm font-normal focus:border-[#fa581b] focus:outline-none"
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-[#534d47]">
            <span>Longitude</span>
            <input
              name="lng"
              type="number"
              step="any"
              min={-180}
              max={180}
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              className="w-full rounded-lg border border-[#e4dfda] bg-white px-2.5 py-2 text-sm font-normal focus:border-[#fa581b] focus:outline-none"
            />
          </label>
        </div>
      </details>

      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-2xl bg-[#fa581b] px-4 py-3 text-[15px] font-semibold text-white transition hover:bg-[#e2490b] active:scale-[0.98] disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save preferences"}
      </button>
    </form>
  );
}

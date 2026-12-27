"use client";

import { useState } from "react";
import { Check, Copy, Link2, Search, UsersRound } from "lucide-react";
import type { GroupDish } from "@/lib/types";

interface GroupShareProps {
  city: string;
  inviteLink: string | null;
  onCreateInvite: () => Promise<void>;
  onStopGroup: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function GroupShareModal({
  city,
  inviteLink,
  onCreateInvite,
  onStopGroup,
  onToast,
}: GroupShareProps) {
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleCopy = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast("Copy the selected link using your device.");
    }
  };

  if (inviteLink) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-[#76716d]">
          Send this link to your friends. It expires in 30 minutes or when you
          place the order, change preferences, or start a new chat.
        </p>

        <div className="flex items-center gap-2 rounded-xl border border-[#e4dfda] bg-[#faf8f5] p-2">
          <Link2 className="ml-1.5 h-4 w-4 shrink-0 text-[#fa581b]" />
          <input
            aria-label="Group link"
            readOnly
            value={inviteLink}
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 bg-transparent text-sm text-[#272421] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#fa581b] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e2490b]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy link"}
          </button>
          <button
            type="button"
            onClick={onStopGroup}
            className="rounded-xl border border-[#e7e3df] bg-white px-4 py-2.5 text-sm font-semibold text-[#272421] transition hover:bg-[#f8f5f1]"
          >
            End group
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl border border-[#ece7e1] bg-[#faf8f5] p-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#fff0e6] text-[#fa581b]">
          <UsersRound className="h-5 w-5" />
        </div>
        <p className="text-sm leading-relaxed text-[#534d47]">
          Invite friends to add dishes from <strong>{city}</strong> to your
          cart. Every addition checks both people’s saved food preferences. Only
          you can see your address and approve checkout.
        </p>
      </div>
      <p className="text-xs text-[#76716d]">
        Anyone with the link can add items. Creating a new link disables the
        previous one.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            try {
              await onCreateInvite();
            } finally {
              setLoading(false);
            }
          }}
          className="rounded-xl bg-[#fa581b] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e2490b] disabled:opacity-50"
        >
          {loading ? "Creating…" : "Create invite link"}
        </button>
        <button
          type="button"
          onClick={onStopGroup}
          className="rounded-xl border border-[#e7e3df] bg-white px-4 py-2.5 text-sm font-semibold text-[#272421] transition hover:bg-[#f8f5f1]"
        >
          End group
        </button>
      </div>
    </div>
  );
}

interface GroupJoinProps {
  city: string;
  dishes: GroupDish[];
  addedMessage: string | null;
  onSearch: (query: string) => Promise<void>;
  onAddDish: (dishId: string) => Promise<void>;
}

export function GroupJoinModal({
  city,
  dishes,
  addedMessage,
  onSearch,
  onAddDish,
}: GroupJoinProps) {
  const [query, setQuery] = useState("");
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSearch(query);
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-[#76716d]">
        Add dishes in <strong>{city}</strong> to the host’s cart. Your diet and
        allergy settings still apply.
      </p>

      <form
        id="filterGroup"
        onSubmit={handleSearch}
        className="flex items-center gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#938e89]" />
          <input
            name="query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for a dish"
            maxLength={80}
            className="w-full rounded-xl border border-[#e4dfda] bg-white py-2.5 pr-3 pl-9 text-sm focus:border-[#fa581b] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl border border-[#e7e3df] bg-white px-4 py-2.5 text-sm font-semibold text-[#272421] transition hover:bg-[#f8f5f1]"
        >
          Search
        </button>
      </form>

      {addedMessage ? (
        <div
          id="added"
          role="status"
          className="rounded-xl bg-[#effaf4] px-3 py-2 text-xs font-semibold text-[#228650]"
        >
          {addedMessage}
        </div>
      ) : (
        <small id="added" role="status" className="block empty:hidden" />
      )}

      <div className="divide-y divide-[#f0ece8]">
        {dishes.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#76716d]">
            No compatible dishes found.
          </p>
        ) : (
          dishes.map((d) => {
            const isAdded = addedIds.has(d.id);
            const isAdding = addingId === d.id;
            return (
              <div
                key={d.id}
                className="flex items-center justify-between gap-3 py-3"
              >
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
                    <b className="truncate text-sm font-semibold text-[#272421]">
                      {d.name}
                    </b>
                  </div>
                  <p className="text-xs text-[#76716d]">
                    ₹{d.price} · {d.restaurant} · {d.veg_type}
                  </p>
                  {d.allergens.length > 0 ? (
                    <p className="text-[11px] text-amber-800">
                      Contains {d.allergens.join(", ").replaceAll("_", " ")}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  disabled={isAdding || isAdded}
                  onClick={async () => {
                    setAddingId(d.id);
                    try {
                      await onAddDish(d.id);
                      setAddedIds((prev) => new Set(prev).add(d.id));
                    } finally {
                      setAddingId(null);
                    }
                  }}
                  className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    isAdded
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-[#e7e3df] bg-white text-[#272421] hover:border-[#ffbe97] hover:bg-[#fff4ec] hover:text-[#fa581b]"
                  } disabled:opacity-70`}
                >
                  {isAdded ? "Added" : isAdding ? "…" : "Add"}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

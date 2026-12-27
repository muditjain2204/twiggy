import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import { query, check, load, atomic } from "./store";
import { menu, places, conflict } from "./catalogue";
import { add } from "./commerce";
import type { GroupDish, GroupJoinResponse } from "./types";

const digest = (key: string) => createHash("sha256").update(key).digest("hex");

export async function stopGroup(id: string): Promise<void> {
  await query("DELETE FROM twiggy_invites WHERE owner=$1", [id]);
}

export async function invite(
  id: string,
): Promise<{ key: string; expires: number }> {
  const key = randomBytes(24).toString("base64url");
  const expires = Date.now() + 1800000;
  await query(
    "INSERT INTO twiggy_invites VALUES ($1,$2,$3) ON CONFLICT(owner) DO UPDATE SET digest=excluded.digest,expires=excluded.expires",
    [id, digest(key), expires],
  );
  return { key, expires };
}

const inputSchema = z
  .object({
    key: z.string().length(32),
    query: z.string().max(80).default(""),
    dish_id: z
      .string()
      .regex(/^D\d{4}$/)
      .optional(),
  })
  .strict();

// Invitations are capabilities for a restricted menu and single-item contributions.
// Neither cart contents nor the host's profile or session token are returned.
export function contribute(
  id: string,
  body: unknown,
): Promise<GroupJoinResponse> {
  const { key, query, dish_id } = inputSchema.parse(body);
  return atomic(async (tx) => {
    const result = await tx.query<{ owner: string }>(
      "SELECT owner FROM twiggy_invites WHERE digest=$1 AND expires>$2",
      [digest(key), Date.now()],
    );
    const inv = result.rows[0];
    check(inv, "This group link has expired or was closed.", 404);
    const host = await load(inv.owner, tx, true);
    const guest = await load(id, tx);
    const active = await tx.query(
      "SELECT owner FROM twiggy_invites WHERE digest=$1 AND expires>$2 FOR UPDATE",
      [digest(key), Date.now()],
    );
    check(active.rowCount, "This group link has expired or was closed.", 404);

    const dishes: GroupDish[] = [];
    for (const r of places.values()) {
      if (!r.is_open || r.city !== host.profile.city) continue;
      for (const d of menu(host.profile, r, { query })) {
        if (!conflict(d, guest.profile)) {
          dishes.push({
            id: d.id,
            name: d.name,
            restaurant: r.name,
            price: d.price,
            allergens: d.allergens,
            veg_type: d.veg_type,
            rating: d.rating,
          });
        }
      }
    }
    if (dish_id) {
      const selected = dishes.find((d) => d.id === dish_id);
      check(selected, "This dish does not meet the group’s preferences.");
      check(
        Object.values(host.cart ?? {}).reduce((n, v) => n + v, 0) < 50,
        "Group cart is full.",
      );
      await add(host, { dish_id, quantity: 1, mode: "add" }, tx);
      return { added: selected };
    }
    dishes.sort((a, b) => b.rating - a.rating || a.price - b.price);
    return {
      city: host.profile.city,
      dishes: dishes
        .filter(
          (d, i) => dishes.findIndex((item) => item.name === d.name) === i,
        )
        .slice(0, 15),
    };
  });
}

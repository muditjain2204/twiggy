import { Pool } from "pg";
import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
export const db = new Pool({
  connectionString: url,
  max: 4,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 8000,
  allowExitOnIdle: true,
});
db.on("error", (e) => console.error("Postgres pool", e.code));
let initializing;
export function initialize() {
  check(
    url,
    "Connect a Neon Postgres database and set DATABASE_URL before deployment.",
    503,
  );
  return (initializing ??= atomic(async (tx) => {
    await tx.query("SELECT pg_advisory_xact_lock(67281321)");
    await tx.query(`
 CREATE TABLE IF NOT EXISTS twiggy_users(
 id TEXT PRIMARY KEY, email TEXT UNIQUE, password TEXT, profile JSONB NOT NULL,
 cart JSONB NOT NULL DEFAULT '{}', revision INTEGER NOT NULL DEFAULT 0,
 dialogue JSONB NOT NULL DEFAULT '{}', lease TEXT, lease_until BIGINT);
 CREATE TABLE IF NOT EXISTS twiggy_sessions(
 digest TEXT PRIMARY KEY, owner TEXT REFERENCES twiggy_users(id), expires BIGINT NOT NULL);
 CREATE TABLE IF NOT EXISTS twiggy_invites(
 owner TEXT PRIMARY KEY REFERENCES twiggy_users(id), digest TEXT UNIQUE, expires BIGINT);
 CREATE TABLE IF NOT EXISTS twiggy_previews(
 owner TEXT PRIMARY KEY REFERENCES twiggy_users(id), code TEXT UNIQUE, revision INTEGER, expires BIGINT, extra BOOLEAN);
 CREATE TABLE IF NOT EXISTS twiggy_orders(
 id TEXT PRIMARY KEY, owner TEXT REFERENCES twiggy_users(id), created BIGINT, snapshot JSONB, cancelled BOOLEAN DEFAULT false);
 CREATE INDEX IF NOT EXISTS twiggy_orders_by_user ON twiggy_orders(owner,created DESC);`);
  }).catch((e) => {
    initializing = undefined;
    throw e;
  }));
}
export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
export async function atomic(fn) {
  const tx = await db.connect();
  try {
    await tx.query("BEGIN");
    const result = await fn(tx);
    await tx.query("COMMIT");
    return result;
  } catch (e) {
    await tx.query("ROLLBACK");
    throw e;
  } finally {
    tx.release();
  }
}
export const cities = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707],
  Pune: [18.5204, 73.8567],
};
export const diet = z.enum(["veg", "nonveg", "jain", "eggetarian"]);
const aliases = {
  peanuts: "peanut",
  nuts: "nuts",
  nut: "nuts",
  tree_nuts: "tree_nut",
  milk: "dairy",
  wheat: "gluten",
  eggs: "egg",
  soya: "soy",
  prawn: "shellfish",
  shrimp: "shellfish",
  cashew: "tree_nut",
  almond: "tree_nut",
};
export const allergenList = z
  .array(
    z
      .string()
      .trim()
      .toLowerCase()
      .transform((a) => a.replace(/[- ]/g, "_"))
      .transform((a) => aliases[a] ?? a)
      .pipe(
        z.enum([
          "peanut",
          "tree_nut",
          "dairy",
          "egg",
          "soy",
          "gluten",
          "shellfish",
          "nuts",
        ]),
      ),
  )
  .max(20)
  .transform((xs) => [
    ...new Set(
      xs.flatMap((x) => (x === "nuts" ? ["tree_nut", "peanut"] : [x])),
    ),
  ]);
export const profileSchema = z
  .object({
    diet: diet.default("veg"),
    allergens: allergenList.default([]),
    budget: z.number().int().min(1).max(100000).default(500),
    city: z
      .string()
      .trim()
      .transform(
        (v) =>
          Object.keys(cities).find(
            (c) => c.toLowerCase() === v.toLowerCase(),
          ) ||
          { bangalore: "Bengaluru", "new delhi": "Delhi" }[v.toLowerCase()],
      )
      .pipe(z.enum(Object.keys(cities)))
      .default("Bengaluru"),
    address: z.string().trim().min(1).max(150).default("City centre"),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .refine(
    (p) => (p.lat === undefined) === (p.lng === undefined),
    "Supply both lat and lng",
  );
const hash = (s) => createHash("sha256").update(s).digest("hex");
const derive = async (pw, salt) =>
  (await promisify(scrypt)(pw, salt, 64)).toString("hex");
const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128),
});
async function session(id, tx = db) {
  const token = randomBytes(32).toString("base64url");
  await tx.query("INSERT INTO twiggy_sessions VALUES ($1,$2,$3)", [
    hash(token),
    id,
    Date.now() + 86400000,
  ]);
  return { token };
}
export async function createUser(input, email = null, password = null) {
  const id = randomUUID();
  const profile = profileSchema.parse(input);
  return atomic(async (tx) => {
    const result = await tx.query(
      "INSERT INTO twiggy_users(id,email,password,profile) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [id, email, password, profile],
    );
    check(result.rowCount, "Email already registered", 409);
    return session(id, tx);
  });
}
export async function authenticate(input, signup) {
  const { email, password } = credentials.parse(input);
  if (signup) {
    const salt = randomBytes(16).toString("hex");
    return createUser(
      input.profile ?? {},
      email,
      salt + "." + (await derive(password, salt)),
    );
  }
  const user = (
    await db.query("SELECT id,password FROM twiggy_users WHERE email=$1", [
      email,
    ])
  ).rows[0];
  const [salt, digest] = user?.password.split(".") ?? ["invalid"];
  const key = await derive(password, salt);
  check(
    user && timingSafeEqual(Buffer.from(key), Buffer.from(digest)),
    "Invalid email or password",
    401,
  );
  return session(user.id);
}
export async function identify(token) {
  return (
    await db.query(
      "SELECT owner FROM twiggy_sessions WHERE digest=$1 AND expires>$2",
      [hash(token), Date.now()],
    )
  ).rows[0]?.owner;
}
export function logout(token) {
  return db.query("DELETE FROM twiggy_sessions WHERE digest=$1", [hash(token)]);
}
export async function load(id, tx = db, lock = false) {
  const result = await tx.query(
    "SELECT id,email,profile,cart,revision FROM twiggy_users WHERE id=$1" +
      (lock ? " FOR UPDATE" : ""),
    [id],
  );
  check(result.rowCount, "Account not found", 401);
  return result.rows[0];
}
export async function save(u, tx) {
  const { rows } = await tx.query(
    "UPDATE twiggy_users SET profile=$1,cart=$2,revision=revision+1 WHERE id=$3 RETURNING revision",
    [u.profile, u.cart, u.id],
  );
  u.revision = rows[0].revision;
  await tx.query("DELETE FROM twiggy_previews WHERE owner=$1", [u.id]);
}
export async function withDialogue(id, fn) {
  const lease = randomUUID();
  const { rows } = await db.query(
    "UPDATE twiggy_users SET lease=$1,lease_until=$2 WHERE id=$3 AND (lease IS NULL OR lease_until<$4) RETURNING dialogue",
    [lease, Date.now() + 60000, id, Date.now()],
  );
  check(rows.length, "Wait for the current reply", 409);
  const ctx = rows[0].dialogue;
  ctx.constraints ??= {};
  try {
    return await fn(ctx);
  } finally {
    await db.query(
      "UPDATE twiggy_users SET dialogue=$1,lease=NULL,lease_until=NULL WHERE id=$2 AND lease=$3",
      [ctx, id, lease],
    );
  }
}
export function reset(id, tx = db) {
  return tx.query(
    "UPDATE twiggy_users SET dialogue='{}',lease=NULL,lease_until=NULL WHERE id=$1",
    [id],
  );
}

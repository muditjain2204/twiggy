import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { setDefaultResultOrder } from "node:dns";
import { setDefaultAutoSelectFamily } from "node:net";
import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { CITIES, CITY_COORDS } from "./constants";
import type { Allergen, City, DialogueContext, Diet, Profile, UserRow } from "./types";

// Avoid Node's 250ms Happy Eyeballs timeout causing ETIMEDOUT/ENETUNREACH against
// remote Postgres regions (e.g. Neon us-east-2) on high-latency or IPv4-only networks.
try {
  setDefaultResultOrder("ipv4first");
  setDefaultAutoSelectFamily(false);
} catch {
  // Ignore on runtimes that disallow mutating DNS/net defaults.
}

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function check(
  condition: unknown,
  message: string,
  status = 400,
): asserts condition {
  if (!condition) throw new AppError(message, status);
}

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;

declare global {
  // eslint-disable-next-line no-var
  var __twiggyPgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __twiggyInitPromise: Promise<unknown> | undefined;
}

export const db: Pool =
  globalThis.__twiggyPgPool ??
  new Pool({
    connectionString: url,
    max: 4,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 15000,
    allowExitOnIdle: true,
  });

if (!globalThis.__twiggyPgPool) {
  db.on("error", (e: NodeJS.ErrnoException) =>
    console.error("Postgres pool", e.code),
  );
  globalThis.__twiggyPgPool = db;
}

export type DbClient = Pool | PoolClient;

export const cities = CITY_COORDS;

export const dietSchema = z.enum([
  "veg",
  "nonveg",
  "jain",
  "eggetarian",
] satisfies [Diet, ...Diet[]]);

const aliases: Record<string, string> = {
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

const rawAllergenEnum = z.enum([
  "peanut",
  "tree_nut",
  "dairy",
  "egg",
  "soy",
  "gluten",
  "shellfish",
  "nuts",
]);

export const allergenList = z
  .array(
    z
      .string()
      .trim()
      .toLowerCase()
      .transform((a) => a.replace(/[- ]/g, "_"))
      .transform((a) => aliases[a] ?? a)
      .pipe(rawAllergenEnum),
  )
  .max(20)
  .transform(
    (xs) =>
      [
        ...new Set(
          xs.flatMap((x) => (x === "nuts" ? ["tree_nut", "peanut"] : [x])),
        ),
      ] as Allergen[],
  );

const cityEnum = z.enum(CITIES as unknown as [City, ...City[]]);

export const profileSchema = z
  .object({
    diet: dietSchema.default("veg"),
    allergens: allergenList.default([]),
    budget: z.number().int().min(1).max(100000).default(500),
    city: z
      .string()
      .trim()
      .transform((v) => {
        const match = CITIES.find((c) => c.toLowerCase() === v.toLowerCase());
        if (match) return match;
        return (
          { bangalore: "Bengaluru", "new delhi": "Delhi" }[v.toLowerCase()] ?? v
        );
      })
      .pipe(cityEnum)
      .default("Bengaluru"),
    address: z.string().trim().min(1).max(150).default("City centre"),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .refine(
    (p) => (p.lat === undefined) === (p.lng === undefined),
    "Supply both lat and lng",
  );

const TRANSIENT_NET_CODES = new Set([
  "EAI_AGAIN",
  "ETIMEDOUT",
  "ECONNRESET",
  "ENOTFOUND",
  "ECONNREFUSED",
]);

function isTransientNetError(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const code = (e as { code?: unknown }).code;
  return typeof code === "string" && TRANSIENT_NET_CODES.has(code);
}

async function connectWithRetry(): Promise<PoolClient> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.connect();
    } catch (e) {
      lastErr = e;
      if (!isTransientNetError(e) || attempt === 2) throw e;
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export async function query<R extends QueryResultRow = QueryResultRow>(
  text: string,
  values?: unknown[],
): Promise<{ rows: R[]; rowCount: number | null }> {
  const client = await connectWithRetry();
  try {
    return await client.query<R>(text, values);
  } finally {
    client.release();
  }
}

export async function atomic<T>(fn: (tx: PoolClient) => Promise<T>): Promise<T> {
  const tx = await connectWithRetry();
  try {
    await tx.query("BEGIN");
    const result = await fn(tx);
    await tx.query("COMMIT");
    return result;
  } catch (e) {
    await tx.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    tx.release();
  }
}

export function initialize(): Promise<unknown> {
  const currentUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  check(
    currentUrl,
    "Connect a Neon Postgres database and set DATABASE_URL before deployment.",
    503,
  );
  if (!globalThis.__twiggyInitPromise) {
    globalThis.__twiggyInitPromise = atomic(async (tx) => {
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
      globalThis.__twiggyInitPromise = undefined;
      throw e;
    });
  }
  return globalThis.__twiggyInitPromise;
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const deriveAsync = promisify(scrypt);
const derive = async (pw: string, salt: string) =>
  ((await deriveAsync(pw, salt, 64)) as Buffer).toString("hex");

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128),
});

async function createSession(
  id: string,
  tx: DbClient = db,
): Promise<{ token: string }> {
  const token = randomBytes(32).toString("base64url");
  const values = [hash(token), id, Date.now() + 86400000];
  if (tx === db) {
    await query("INSERT INTO twiggy_sessions VALUES ($1,$2,$3)", values);
  } else {
    await tx.query("INSERT INTO twiggy_sessions VALUES ($1,$2,$3)", values);
  }
  return { token };
}

export async function createUser(
  input: unknown,
  email: string | null = null,
  password: string | null = null,
): Promise<{ token: string }> {
  const id = randomUUID();
  const profile: Profile = profileSchema.parse(input ?? {});
  return atomic(async (tx) => {
    const result = await tx.query(
      "INSERT INTO twiggy_users(id,email,password,profile) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [id, email, password, profile],
    );
    check(result.rowCount, "Email already registered", 409);
    return createSession(id, tx);
  });
}

export async function authenticate(
  input: unknown,
  signup: boolean,
): Promise<{ token: string }> {
  const { email, password } = credentialsSchema.parse(input);
  if (signup) {
    const salt = randomBytes(16).toString("hex");
    const profileInput =
      input && typeof input === "object" && "profile" in input
        ? (input as { profile?: unknown }).profile
        : {};
    return createUser(
      profileInput ?? {},
      email,
      `${salt}.${await derive(password, salt)}`,
    );
  }
  const user = (
    await query<{ id: string; password: string }>(
      "SELECT id,password FROM twiggy_users WHERE email=$1",
      [email],
    )
  ).rows[0];
  const [salt, digest] = user?.password?.split(".") ?? ["invalid", ""];
  const key = await derive(password, salt);
  const keyBuf = Buffer.from(key);
  const digestBuf = Buffer.from(digest);
  check(
    user &&
      keyBuf.length === digestBuf.length &&
      timingSafeEqual(keyBuf, digestBuf),
    "Invalid email or password",
    401,
  );
  return createSession(user.id);
}

export async function identify(token: string): Promise<string | undefined> {
  return (
    await query<{ owner: string }>(
      "SELECT owner FROM twiggy_sessions WHERE digest=$1 AND expires>$2",
      [hash(token), Date.now()],
    )
  ).rows[0]?.owner;
}

export async function logout(token: string): Promise<void> {
  await query("DELETE FROM twiggy_sessions WHERE digest=$1", [hash(token)]);
}

export async function load(
  id: string,
  tx: DbClient = db,
  lock = false,
): Promise<UserRow> {
  const sql = `SELECT id,email,profile,cart,revision FROM twiggy_users WHERE id=$1${lock ? " FOR UPDATE" : ""}`;
  const result =
    tx === db ? await query<UserRow>(sql, [id]) : await tx.query<UserRow>(sql, [id]);
  check(result.rowCount, "Account not found", 401);
  return result.rows[0];
}

export async function save(u: UserRow, tx: PoolClient): Promise<void> {
  const { rows } = await tx.query<{ revision: number }>(
    "UPDATE twiggy_users SET profile=$1,cart=$2,revision=revision+1 WHERE id=$3 RETURNING revision",
    [u.profile, u.cart, u.id],
  );
  u.revision = rows[0].revision;
  await tx.query("DELETE FROM twiggy_previews WHERE owner=$1", [u.id]);
}

export async function withDialogue<T>(
  id: string,
  fn: (ctx: DialogueContext) => Promise<T>,
): Promise<T> {
  const lease = randomUUID();
  const { rows } = await query<{ dialogue: Partial<DialogueContext> }>(
    "UPDATE twiggy_users SET lease=$1,lease_until=$2 WHERE id=$3 AND (lease IS NULL OR lease_until<$4) RETURNING dialogue",
    [lease, Date.now() + 60000, id, Date.now()],
  );
  check(rows.length, "Wait for the current reply", 409);
  const raw = rows[0].dialogue ?? {};
  const ctx: DialogueContext = {
    ...raw,
    constraints: {
      ...(raw.constraints ?? {}),
      exclude_allergens: raw.constraints?.exclude_allergens ?? [],
    },
  };
  try {
    return await fn(ctx);
  } finally {
    await query(
      "UPDATE twiggy_users SET dialogue=$1,lease=NULL,lease_until=NULL WHERE id=$2 AND lease=$3",
      [ctx, id, lease],
    );
  }
}

export async function reset(id: string, tx: DbClient = db): Promise<void> {
  const sql =
    "UPDATE twiggy_users SET dialogue='{}',lease=NULL,lease_until=NULL WHERE id=$1";
  if (tx === db) {
    await query(sql, [id]);
  } else {
    await tx.query(sql, [id]);
  }
}

import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { AsyncLocalStorage } from "node:async_hooks";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const vercelTmp = process.env.VERCEL ? path.join(os.tmpdir(), "rasmalai") : null;
const dataDir = vercelTmp ? path.join(vercelTmp, "data") : path.join(rootDir, "data");
const uploadsDir = vercelTmp ? path.join(vercelTmp, "uploads") : path.join(rootDir, "uploads");
const storePath = path.join(dataDir, "store.json");

// Postgres (Neon via Vercel Marketplace). Vercel injects DATABASE_URL / POSTGRES_URL.
const DATABASE_URL =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.NEON_DATABASE_URL ||
  "";
const useDatabase = Boolean(DATABASE_URL);

export function isDatabaseEnabled() {
  return useDatabase;
}

export function getUploadsDir() {
  return uploadsDir;
}

const empty = () => ({
  customers: [],
  retailers: [],
  products: [],
  carts: {},
  wishlists: {},
  orders: [],
  notifications: [],
  vapid: null,
});

let db = empty();

// ---------- local file mode ----------
export function loadStore() {
  if (useDatabase) return db;
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });
  if (fs.existsSync(storePath)) {
    try {
      db = { ...empty(), ...JSON.parse(fs.readFileSync(storePath, "utf8")) };
    } catch {
      db = empty();
    }
  }
  return db;
}

// ---------- Postgres mode ----------
// Serverless can run several instances of the API at the same time. Each
// instance used to keep its own copy of the store and write the whole copy
// back, so an instance that loaded the data before a sign-up could serve an
// old copy (login fails) or overwrite the database with it (account lost).
// Now every request loads the latest store inside one transaction that holds
// an advisory lock, applies its changes and commits before the response.
const REQUEST_LOCK_ID = 742001;
const requestContext = new AsyncLocalStorage();
let poolPromise = null;

async function getPool() {
  if (!poolPromise) {
    poolPromise = (async () => {
      const pgMod = await import("pg");
      const pg = pgMod.default || pgMod;
      const pool = new pg.Pool({
        connectionString: DATABASE_URL,
        max: 10,
        connectionTimeoutMillis: 8000,
        idleTimeoutMillis: 15000,
        query_timeout: 15000,
        ssl: /sslmode=/.test(DATABASE_URL) ? undefined : { rejectUnauthorized: false },
      });
      pool.on("error", (err) => console.error("[store] pg pool error:", err.message));
      await pool.query(
        "CREATE TABLE IF NOT EXISTS kv_store (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())"
      );
      await pool.query(
        "CREATE TABLE IF NOT EXISTS uploads (id text PRIMARY KEY, mime text NOT NULL, data bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now())"
      );
      return pool;
    })();
    poolPromise.catch(() => {
      poolPromise = null;
    });
  }
  return poolPromise;
}

// Start a request: lock the store, load the latest data, return the context.
export async function beginRequest() {
  if (!useDatabase) return null;
  const pool = await getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '10000ms'");
    await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [REQUEST_LOCK_ID]);
    const { rows } = await client.query("SELECT value FROM kv_store WHERE key = 'main'");
    db = rows[0] && rows[0].value ? { ...empty(), ...rows[0].value } : empty();
    return { client, dirty: false, snapshot: null, done: false };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {}
    client.release();
    throw err;
  }
}

// Run the rest of the request inside the request context (AsyncLocalStorage).
export function runWithStoreContext(ctx, fn) {
  if (!ctx) return fn();
  return requestContext.run(ctx, fn);
}

// Save + commit + release. Safe to call more than once.
export async function finishRequest(ctx) {
  if (!useDatabase) return;
  const c = ctx || requestContext.getStore();
  if (!c || c.done) return;
  c.done = true;
  const { client } = c;
  try {
    if (c.dirty && c.snapshot) {
      await client.query(
        "INSERT INTO kv_store (key, value, updated_at) VALUES ('main', $1::jsonb, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()",
        [c.snapshot]
      );
      await client.query("COMMIT");
    } else {
      await client.query("ROLLBACK");
    }
  } catch (err) {
    console.error("[store] request commit failed:", err.message);
    try {
      await client.query("ROLLBACK");
    } catch {}
  } finally {
    client.release();
  }
}

export function saveStore() {
  if (!useDatabase) {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmp = `${storePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, storePath);
    return;
  }
  const ctx = requestContext.getStore();
  if (ctx && !ctx.done) {
    ctx.dirty = true;
    ctx.snapshot = JSON.stringify(db);
    return;
  }
  // A late callback (for example a push notification error) after the request
  // finished: do not write a stale copy over the database.
  console.warn("[store] saveStore outside of an active request ignored");
}

export function flushSaves(ctx) {
  return finishRequest(ctx);
}

export async function saveUpload(id, mime, buffer) {
  const ctx = useDatabase ? requestContext.getStore() : null;
  const sql =
    "INSERT INTO uploads (id, mime, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data";
  if (ctx && !ctx.done) {
    await ctx.client.query(sql, [id, mime || "application/octet-stream", buffer]);
    return;
  }
  const pool = await getPool();
  await pool.query(sql, [id, mime || "application/octet-stream", buffer]);
}

export async function getUpload(id) {
  const ctx = useDatabase ? requestContext.getStore() : null;
  const sql = "SELECT mime, data FROM uploads WHERE id = $1";
  if (ctx && !ctx.done) {
    const { rows } = await ctx.client.query(sql, [id]);
    return rows[0] || null;
  }
  const pool = await getPool();
  const { rows } = await pool.query(sql, [id]);
  return rows[0] || null;
}

export function getDb() {
  return db;
}

export function uid(prefix = "") {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

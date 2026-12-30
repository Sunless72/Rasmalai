import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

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
let poolPromise = null;
let loadPromise = null;
let storeLoaded = false;
let saveChain = Promise.resolve();
let pendingSaves = 0;

async function getPool() {
  if (!poolPromise) {
    poolPromise = (async () => {
      const pgMod = await import("pg");
      const pg = pgMod.default || pgMod;
      const pool = new pg.Pool({
        connectionString: DATABASE_URL,
        max: 3,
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

export async function ensureStoreLoaded() {
  if (!useDatabase || storeLoaded) return db;
  if (!loadPromise) {
    loadPromise = (async () => {
      const pool = await getPool();
      const { rows } = await pool.query("SELECT value FROM kv_store WHERE key = 'main'");
      if (rows[0] && rows[0].value) {
        db = { ...empty(), ...rows[0].value };
      }
      storeLoaded = true;
    })();
    loadPromise.catch(() => {
      loadPromise = null;
    });
  }
  await loadPromise;
  return db;
}

export function saveStore() {
  if (!useDatabase) {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmp = `${storePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, storePath);
    return;
  }
  const snapshot = JSON.stringify(db);
  pendingSaves++;
  saveChain = saveChain
    .then(async () => {
      const pool = await getPool();
      await pool.query(
        "INSERT INTO kv_store (key, value, updated_at) VALUES ('main', $1::jsonb, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()",
        [snapshot]
      );
    })
    .catch((err) => {
      console.error("[store] saveStore failed:", err.message);
    })
    .finally(() => {
      pendingSaves--;
    });
  return saveChain;
}

export function flushSaves() {
  if (!useDatabase) return Promise.resolve();
  const wait = async () => {
    while (pendingSaves > 0) {
      await saveChain;
    }
  };
  return wait();
}

export async function saveUpload(id, mime, buffer) {
  const pool = await getPool();
  await pool.query(
    "INSERT INTO uploads (id, mime, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data",
    [id, mime || "application/octet-stream", buffer]
  );
}

export async function getUpload(id) {
  const pool = await getPool();
  const { rows } = await pool.query("SELECT mime, data FROM uploads WHERE id = $1", [id]);
  return rows[0] || null;
}

export function getDb() {
  return db;
}

export function uid(prefix = "") {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", "data");
const storePath = path.join(dataDir, "store.json");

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

export function loadStore() {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(path.join(__dirname, "..", "uploads"), { recursive: true });
  if (fs.existsSync(storePath)) {
    try {
      db = { ...empty(), ...JSON.parse(fs.readFileSync(storePath, "utf8")) };
    } catch {
      db = empty();
    }
  }
  return db;
}

export function saveStore() {
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = `${storePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, storePath);
}

export function getDb() {
  return db;
}

export function uid(prefix = "") {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

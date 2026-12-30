import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import {
  loadStore,
  getDb,
  saveStore,
  uid,
  getUploadsDir,
  isDatabaseEnabled,
  beginRequest,
  finishRequest,
  runWithStoreContext,
  saveUpload,
  getUpload,
} from "./store.js";
import {
  hashPassword,
  checkPassword,
  clientIp,
  signToken,
  setAuthCookie,
  clearAuthCookie,
  verifyUser,
  requireRole,
  publicCustomer,
  publicRetailer,
} from "./auth.js";
import { ensureVapid, addNotification } from "./notify.js";
import { seedIfEmpty } from "./seed.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);
const isProd = process.env.NODE_ENV === "production";
const PRODUCT_TYPES = [
  "Electronics",
  "Clothing",
  "Home",
  "Grocery",
  "Beauty",
  "Sports",
  "Books",
  "Other",
];

const useDatabase = isDatabaseEnabled();
if (!useDatabase) {
  loadStore();
  seedIfEmpty();
  ensureVapid();
}

const app = express();
app.set("trust proxy", true);
app.use(
  cors({
    origin: isProd ? true : ["http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

if (useDatabase) {
  const isStoreRequest = (req) =>
    req.path === "/api" || req.path.startsWith("/api/") || req.path.startsWith("/uploads/");

  // Each request loads the latest store from Postgres inside a locked
  // transaction (see store.js) and commits its changes before the response.
  app.use((req, res, next) => {
    if (!isStoreRequest(req)) return next();
    beginRequest()
      .then((ctx) => {
        // Release the lock even if the response never goes through res.send.
        res.on("close", () => {
          void finishRequest(ctx);
        });
        runWithStoreContext(ctx, () => {
          seedIfEmpty();
          ensureVapid();
          next();
        });
      })
      .catch((err) => {
        console.error("[init] store load failed:", err?.message || err);
        if (res.headersSent) return next(err);
        res
          .status(503)
          .json({ error: "The store database is not reachable right now. Please try again in a moment." });
      });
  });

  // Commit the request's changes before the response is sent
  // (serverless instances may freeze right after the response).
  app.use((_req, res, next) => {
    const origSend = res.send.bind(res);
    res.send = (body) => {
      finishRequest().then(
        () => origSend(body),
        () => origSend(body)
      );
      return res;
    };
    next();
  });

  // Uploaded images live in Postgres when there is no persistent disk.
  app.get("/uploads/:id", async (req, res, next) => {
    try {
      const id = String(req.params.id || "");
      if (!/^[A-Za-z0-9_.-]+$/.test(id) || id.includes("..")) {
        return res.status(400).json({ error: "Invalid file name." });
      }
      const row = await getUpload(id);
      if (!row) return res.status(404).json({ error: "File not found." });
      res.set("Content-Type", row.mime || "application/octet-stream");
      res.set("Cache-Control", "public, max-age=31536000, immutable");
      res.send(row.data);
    } catch (err) {
      next(err);
    }
  });
} else {
  app.use("/uploads", express.static(getUploadsDir()));
}
app.use("/products", express.static(path.join(__dirname, "..", "public", "products")));

const storage = useDatabase
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, getUploadsDir()),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || "").slice(0, 8) || ".jpg";
        cb(null, `${uid("img_")}${ext}`);
      },
    });

async function storeUpload(file) {
  if (!file) return null;
  if (!useDatabase) return `/uploads/${file.filename}`;
  const rawExt = path.extname(file.originalname || "").toLowerCase();
  const ext = /^\.[a-z0-9]{1,5}$/.test(rawExt) ? rawExt : ".jpg";
  const id = `${uid("img_")}${ext}`;
  await saveUpload(id, file.mimetype || "image/jpeg", file.buffer);
  return `/uploads/${id}`;
}
const upload = multer({
  storage,
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!/^image\//.test(file.mimetype)) return cb(new Error("Images only"));
    cb(null, true);
  },
});

function genRetailerId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const db = getDb();
  let id = "";
  do {
    id = "";
    for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
  } while (db.retailers.some((r) => r.retailerId === id));
  return id;
}

function issueSession(res, { role, id }, remember, user, ip) {
  const token = signToken({ role, id, remember: !!remember }, remember);
  if (remember) {
    user.rememberToken = token;
    user.rememberIp = ip;
  } else {
    user.rememberToken = null;
    user.rememberIp = null;
  }
  saveStore();
  setAuthCookie(res, token, remember);
}

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/push/public-key", (_req, res) => res.json({ publicKey: ensureVapid().publicKey }));
app.get("/api/meta", (_req, res) => {
  const db = getDb();
  const locations = [
    ...new Set(db.products.flatMap((p) => p.deliveryLocations || [])),
  ].sort();
  res.json({ types: PRODUCT_TYPES, locations });
});

app.get("/api/me", (req, res) => {
  const auth = verifyUser(req);
  if (!auth) return res.status(401).json({ error: "Not signed in" });
  if (auth.role === "customer") return res.json(publicCustomer(auth.user));
  return res.json(publicRetailer(auth.user));
});

app.post("/api/logout", (req, res) => {
  const auth = verifyUser(req);
  if (auth) {
    auth.user.rememberToken = null;
    auth.user.rememberIp = null;
    saveStore();
  }
  clearAuthCookie(res);
  res.json({ ok: true });
});

app.post("/api/signup/customer", (req, res) => {
  const { loginId, password, name, addresses, phones, remember } = req.body || {};
  if (!loginId || !password || !name) {
    return res.status(400).json({ error: "Login ID, name, and password are required." });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }
  const db = getDb();
  if (db.customers.some((c) => c.loginId.toLowerCase() === String(loginId).toLowerCase())) {
    return res.status(409).json({ error: "That login ID is already taken." });
  }
  const addrList = Array.isArray(addresses) ? addresses : [];
  const phoneList = Array.isArray(phones) ? phones : [];
  if (!addrList.length) return res.status(400).json({ error: "Add at least one address." });
  if (!phoneList.length) return res.status(400).json({ error: "Add at least one phone number." });
  const user = {
    id: uid("c_"),
    loginId: String(loginId).trim(),
    passwordHash: hashPassword(password),
    name: String(name).trim(),
    addresses: addrList.map((a) => ({
      id: uid("a_"),
      label: String(a.label || "Home").trim(),
      line1: String(a.line1 || "").trim(),
      area: String(a.area || "").trim(),
      city: String(a.city || "").trim(),
      state: String(a.state || "").trim(),
      pincode: String(a.pincode || "").trim(),
    })),
    phones: phoneList.map((p) => ({
      id: uid("p_"),
      number: String(typeof p === "string" ? p : p.number || "").trim(),
    })).filter((p) => p.number),
    rememberToken: null,
    rememberIp: null,
    createdAt: new Date().toISOString(),
  };
  if (!user.phones.length) return res.status(400).json({ error: "Add a valid phone number." });
  db.customers.push(user);
  db.carts[user.id] = [];
  db.wishlists[user.id] = [];
  issueSession(res, { role: "customer", id: user.id }, remember, user, clientIp(req));
  res.json(publicCustomer(user));
});

app.post("/api/signup/retailer", (req, res) => {
  const { password, shopName, contact, remember } = req.body || {};
  if (!password || !shopName) {
    return res.status(400).json({ error: "Shop name and password are required." });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }
  const db = getDb();
  const user = {
    id: uid("r_"),
    retailerId: genRetailerId(),
    passwordHash: hashPassword(password),
    shopName: String(shopName).trim(),
    contact: String(contact || "").trim(),
    rememberToken: null,
    rememberIp: null,
    pushSubscriptions: [],
    createdAt: new Date().toISOString(),
  };
  db.retailers.push(user);
  issueSession(res, { role: "retailer", id: user.id }, remember, user, clientIp(req));
  res.json(publicRetailer(user));
});

app.post("/api/login", (req, res) => {
  const { role, loginId, retailerId, password, remember } = req.body || {};
  const db = getDb();
  const ip = clientIp(req);
  if (role === "retailer") {
    const user = db.retailers.find(
      (r) => r.retailerId.toUpperCase() === String(retailerId || "").toUpperCase()
    );
    if (!user || !checkPassword(password || "", user.passwordHash)) {
      return res.status(401).json({ error: "Invalid retailer ID or password." });
    }
    issueSession(res, { role: "retailer", id: user.id }, remember, user, ip);
    return res.json(publicRetailer(user));
  }
  const user = db.customers.find(
    (c) => c.loginId.toLowerCase() === String(loginId || "").toLowerCase()
  );
  if (!user || !checkPassword(password || "", user.passwordHash)) {
    return res.status(401).json({ error: "Invalid login ID or password." });
  }
  issueSession(res, { role: "customer", id: user.id }, remember, user, ip);
  res.json(publicCustomer(user));
});

app.put("/api/account", requireRole("customer"), (req, res) => {
  const user = req.auth.user;
  const { name, addresses, phones } = req.body || {};
  if (name) user.name = String(name).trim();
  if (Array.isArray(addresses)) {
    user.addresses = addresses.map((a) => ({
      id: a.id || uid("a_"),
      label: String(a.label || "Home").trim(),
      line1: String(a.line1 || "").trim(),
      area: String(a.area || "").trim(),
      city: String(a.city || "").trim(),
      state: String(a.state || "").trim(),
      pincode: String(a.pincode || "").trim(),
    }));
  }
  if (Array.isArray(phones)) {
    user.phones = phones
      .map((p) => ({
        id: p.id || uid("p_"),
        number: String(typeof p === "string" ? p : p.number || "").trim(),
      }))
      .filter((p) => p.number);
  }
  saveStore();
  res.json(publicCustomer(user));
});

function productPublic(p, db) {
  const retailer = db.retailers.find((r) => r.id === p.retailerId);
  return {
    ...p,
    shopName: retailer?.shopName || "Shop",
  };
}

app.get("/api/products", (req, res) => {
  const db = getDb();
  const q = String(req.query.q || "").toLowerCase().trim();
  const type = String(req.query.type || "");
  const min = req.query.min !== undefined && req.query.min !== "" ? Number(req.query.min) : null;
  const max = req.query.max !== undefined && req.query.max !== "" ? Number(req.query.max) : null;
  const area = String(req.query.area || "");
  let list = db.products.filter((p) => p.stock >= 0);
  if (q) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q)
    );
  }
  if (type) list = list.filter((p) => p.type === type);
  if (min !== null && !Number.isNaN(min)) list = list.filter((p) => p.price >= min);
  if (max !== null && !Number.isNaN(max)) list = list.filter((p) => p.price <= max);
  if (area) list = list.filter((p) => (p.deliveryLocations || []).includes(area));
  res.json(list.map((p) => productPublic(p, db)));
});

app.get("/api/products/:id", (req, res) => {
  const db = getDb();
  const p = db.products.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Product not found." });
  res.json(productPublic(p, db));
});

app.get("/api/cart", requireRole("customer"), (req, res) => {
  const db = getDb();
  const items = (db.carts[req.auth.user.id] || [])
    .map((row) => {
      const product = db.products.find((p) => p.id === row.productId);
      if (!product) return null;
      return { ...row, product: productPublic(product, db) };
    })
    .filter(Boolean);
  res.json(items);
});

app.post("/api/cart", requireRole("customer"), (req, res) => {
  const { productId, qty } = req.body || {};
  const db = getDb();
  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: "Product not found." });
  const n = Math.max(1, Number(qty) || 1);
  if (n > product.stock) return res.status(400).json({ error: "Not enough stock." });
  const cart = db.carts[req.auth.user.id] || [];
  const existing = cart.find((i) => i.productId === productId);
  if (existing) {
    if (existing.qty + n > product.stock) {
      return res.status(400).json({ error: "Not enough stock." });
    }
    existing.qty += n;
  } else {
    cart.push({ productId, qty: n });
  }
  db.carts[req.auth.user.id] = cart;
  saveStore();
  res.json({ ok: true });
});

app.put("/api/cart/:productId", requireRole("customer"), (req, res) => {
  const db = getDb();
  const cart = db.carts[req.auth.user.id] || [];
  const item = cart.find((i) => i.productId === req.params.productId);
  if (!item) return res.status(404).json({ error: "Not in cart." });
  const product = db.products.find((p) => p.id === item.productId);
  const qty = Math.max(0, Number(req.body.qty) || 0);
  if (qty === 0) {
    db.carts[req.auth.user.id] = cart.filter((i) => i.productId !== req.params.productId);
  } else {
    if (product && qty > product.stock) return res.status(400).json({ error: "Not enough stock." });
    item.qty = qty;
  }
  saveStore();
  res.json({ ok: true });
});

app.get("/api/wishlist", requireRole("customer"), (req, res) => {
  const db = getDb();
  const ids = db.wishlists[req.auth.user.id] || [];
  res.json(
    ids
      .map((id) => db.products.find((p) => p.id === id))
      .filter(Boolean)
      .map((p) => productPublic(p, db))
  );
});

app.post("/api/wishlist", requireRole("customer"), (req, res) => {
  const db = getDb();
  const { productId } = req.body || {};
  if (!db.products.some((p) => p.id === productId)) {
    return res.status(404).json({ error: "Product not found." });
  }
  const list = db.wishlists[req.auth.user.id] || [];
  if (!list.includes(productId)) list.push(productId);
  db.wishlists[req.auth.user.id] = list;
  saveStore();
  res.json({ ok: true });
});

app.delete("/api/wishlist/:productId", requireRole("customer"), (req, res) => {
  const db = getDb();
  db.wishlists[req.auth.user.id] = (db.wishlists[req.auth.user.id] || []).filter(
    (id) => id !== req.params.productId
  );
  saveStore();
  res.json({ ok: true });
});

app.post("/api/checkout", requireRole("customer"), (req, res) => {
  const { addressId } = req.body || {};
  const db = getDb();
  const user = req.auth.user;
  const address = user.addresses.find((a) => a.id === addressId);
  if (!address) return res.status(400).json({ error: "Choose a delivery address." });
  const cart = db.carts[user.id] || [];
  if (!cart.length) return res.status(400).json({ error: "Your cart is empty." });

  const lines = [];
  for (const row of cart) {
    const product = db.products.find((p) => p.id === row.productId);
    if (!product) return res.status(400).json({ error: "A product in your cart is no longer available." });
    if (product.stock < row.qty) {
      return res.status(400).json({ error: `${product.name} only has ${product.stock} left.` });
    }
    const areas = product.deliveryLocations || [];
    if (!areas.includes(address.area)) {
      return res.status(400).json({
        error: `${product.name} cannot be delivered to ${address.area}. Choose another address or remove it from the cart.`,
      });
    }
    lines.push({ product, qty: row.qty });
  }

  const byRetailer = new Map();
  for (const line of lines) {
    const key = line.product.retailerId;
    if (!byRetailer.has(key)) byRetailer.set(key, []);
    byRetailer.get(key).push(line);
  }

  const created = [];
  for (const [retailerId, group] of byRetailer) {
    const items = group.map((line) => {
      line.product.stock -= line.qty;
      return {
        productId: line.product.id,
        name: line.product.name,
        price: line.product.price,
        qty: line.qty,
        imageUrl: line.product.imageUrl,
      };
    });
    const total = items.reduce((s, i) => s + i.price * i.qty, 0);
    const order = {
      id: uid("o_"),
      customerId: user.id,
      customerName: user.name,
      retailerId,
      items,
      address: { ...address },
      paymentMethod: "cash",
      status: "pending",
      total,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.orders.unshift(order);
    created.push(order);
    const itemSummary = items.map((i) => `${i.qty}× ${i.name}`).join(", ");
    addNotification(retailerId, {
      title: "New cash order",
      body: `${user.name} ordered ${itemSummary} (₹${total}) for ${address.area}.`,
      orderId: order.id,
    });
  }

  db.carts[user.id] = [];
  saveStore();
  res.json({ orders: created });
});

app.get("/api/orders", requireRole("customer"), (req, res) => {
  const db = getDb();
  const mine = db.orders.filter((o) => o.customerId === req.auth.user.id);
  res.json(mine);
});

app.get("/api/retailer/products", requireRole("retailer"), (req, res) => {
  const db = getDb();
  res.json(db.products.filter((p) => p.retailerId === req.auth.user.id));
});

app.post("/api/retailer/products", requireRole("retailer"), upload.single("image"), async (req, res) => {
  try {
    const db = getDb();
    const { name, description, type, price, stock, deliveryLocations } = req.body || {};
    if (!name || price === undefined) {
      return res.status(400).json({ error: "Name and price are required." });
    }
    let locations = deliveryLocations;
    if (typeof locations === "string") {
      try {
        locations = JSON.parse(locations);
      } catch {
        locations = locations.split(",").map((s) => s.trim()).filter(Boolean);
      }
    }
    if (!Array.isArray(locations) || !locations.length) {
      return res.status(400).json({ error: "Add at least one delivery location (area)." });
    }
    const imageUrl = req.file ? await storeUpload(req.file) : "/products/placeholder.svg";
    const product = {
      id: uid("pr_"),
      retailerId: req.auth.user.id,
      name: String(name).trim(),
      description: String(description || "").trim(),
      type: PRODUCT_TYPES.includes(type) ? type : "Other",
      price: Math.max(0, Number(price) || 0),
      stock: Math.max(0, Number(stock) || 0),
      imageUrl,
      deliveryLocations: locations.map((s) => String(s).trim()).filter(Boolean),
      createdAt: new Date().toISOString(),
    };
    db.products.unshift(product);
    saveStore();
    res.json(product);
  } catch (err) {
    console.error("[api] product create failed:", err?.message || err);
    res.status(400).json({ error: "Could not save the product. Please try again." });
  }
});

app.put("/api/retailer/products/:id", requireRole("retailer"), upload.single("image"), async (req, res) => {
  try {
    const db = getDb();
    const product = db.products.find(
      (p) => p.id === req.params.id && p.retailerId === req.auth.user.id
    );
    if (!product) return res.status(404).json({ error: "Product not found." });
    const { name, description, type, price, stock, deliveryLocations } = req.body || {};
    if (name) product.name = String(name).trim();
    if (description !== undefined) product.description = String(description).trim();
    if (type && PRODUCT_TYPES.includes(type)) product.type = type;
    if (price !== undefined) product.price = Math.max(0, Number(price) || 0);
    if (stock !== undefined) product.stock = Math.max(0, Number(stock) || 0);
    if (deliveryLocations !== undefined) {
      let locations = deliveryLocations;
      if (typeof locations === "string") {
        try {
          locations = JSON.parse(locations);
        } catch {
          locations = locations.split(",").map((s) => s.trim()).filter(Boolean);
        }
      }
      if (Array.isArray(locations) && locations.length) {
        product.deliveryLocations = locations.map((s) => String(s).trim()).filter(Boolean);
      }
    }
    if (req.file) product.imageUrl = await storeUpload(req.file);
    saveStore();
    res.json(product);
  } catch (err) {
    console.error("[api] product update failed:", err?.message || err);
    res.status(400).json({ error: "Could not save the product. Please try again." });
  }
});

app.get("/api/retailer/orders", requireRole("retailer"), (req, res) => {
  const db = getDb();
  res.json(db.orders.filter((o) => o.retailerId === req.auth.user.id));
});

app.post("/api/retailer/orders/:id/cancel", requireRole("retailer"), (req, res) => {
  const db = getDb();
  const order = db.orders.find(
    (o) => o.id === req.params.id && o.retailerId === req.auth.user.id
  );
  if (!order) return res.status(404).json({ error: "Order not found." });
  if (order.status === "cancelled") return res.json(order);
  if (order.status === "delivered") {
    return res.status(400).json({ error: "Delivered orders cannot be cancelled." });
  }
  for (const item of order.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (product) product.stock += item.qty;
  }
  order.status = "cancelled";
  order.updatedAt = new Date().toISOString();
  saveStore();
  res.json(order);
});

app.post("/api/retailer/orders/:id/deliver", requireRole("retailer"), (req, res) => {
  const db = getDb();
  const order = db.orders.find(
    (o) => o.id === req.params.id && o.retailerId === req.auth.user.id
  );
  if (!order) return res.status(404).json({ error: "Order not found." });
  if (order.status === "cancelled") {
    return res.status(400).json({ error: "Cancelled orders cannot be marked delivered." });
  }
  order.status = "delivered";
  order.updatedAt = new Date().toISOString();
  saveStore();
  res.json(order);
});

app.get("/api/retailer/notifications", requireRole("retailer"), (req, res) => {
  const db = getDb();
  res.json(db.notifications.filter((n) => n.retailerId === req.auth.user.id));
});

app.post("/api/retailer/notifications/read", requireRole("retailer"), (req, res) => {
  const db = getDb();
  for (const n of db.notifications) {
    if (n.retailerId === req.auth.user.id) n.read = true;
  }
  saveStore();
  res.json({ ok: true });
});

app.post("/api/retailer/push/subscribe", requireRole("retailer"), (req, res) => {
  const sub = req.body;
  if (!sub?.endpoint) return res.status(400).json({ error: "Invalid subscription." });
  const user = req.auth.user;
  user.pushSubscriptions = user.pushSubscriptions || [];
  if (!user.pushSubscriptions.some((s) => s.endpoint === sub.endpoint)) {
    user.pushSubscriptions.push(sub);
    saveStore();
  }
  res.json({ ok: true });
});

app.use((err, _req, res, _next) => {
  const isDbError = err && typeof err.severity === "string";
  if (isDbError) console.error("[api] db error:", err.message);
  res.status(400).json({
    error: isDbError ? "Something went wrong. Please try again." : err.message || "Request failed.",
  });
});

if (isProd) {
  const dist = path.join(__dirname, "..", "dist");
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
  }
}

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Olive Grove API on http://localhost:${PORT}`);
  });
}

export default app;

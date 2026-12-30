import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { getDb } from "./store.js";

const JWT_SECRET = process.env.JWT_SECRET || "olive-grove-dev-secret-change-me";
const REMEMBER_MS = 90 * 24 * 60 * 60 * 1000;

export function hashPassword(plain) {
  return bcrypt.hashSync(plain, 10);
}

export function checkPassword(plain, hash) {
  return bcrypt.compareSync(plain, hash);
}

export function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  let ip = Array.isArray(forwarded)
    ? forwarded[0]
    : forwarded?.split(",")[0]?.trim() || req.socket.remoteAddress || "";
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  if (ip === "::1") ip = "127.0.0.1";
  return ip;
}

export function signToken(payload, remember) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: remember ? "90d" : "1d",
  });
}

export function setAuthCookie(res, token, remember) {
  res.cookie("og_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    ...(remember ? { maxAge: REMEMBER_MS } : {}),
    path: "/",
  });
}

export function clearAuthCookie(res) {
  res.clearCookie("og_session", { path: "/" });
}

export function readToken(req) {
  const cookie = req.cookies?.og_session;
  const header = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : null;
  return cookie || header || null;
}

export function verifyUser(req) {
  const token = readToken(req);
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const db = getDb();
    if (payload.role === "customer") {
      const user = db.customers.find((c) => c.id === payload.id);
      if (!user) return null;
      if (user.rememberToken && user.rememberIp) {
        const ip = clientIp(req);
        if (payload.remember && user.rememberIp !== ip) return null;
      }
      return { role: "customer", user };
    }
    if (payload.role === "retailer") {
      const user = db.retailers.find((r) => r.id === payload.id);
      if (!user) return null;
      if (user.rememberToken && user.rememberIp) {
        const ip = clientIp(req);
        if (payload.remember && user.rememberIp !== ip) return null;
      }
      return { role: "retailer", user };
    }
    return null;
  } catch {
    return null;
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    const auth = verifyUser(req);
    if (!auth || !roles.includes(auth.role)) {
      return res.status(401).json({ error: "Please log in to continue." });
    }
    req.auth = auth;
    next();
  };
}

export function publicCustomer(user) {
  return {
    id: user.id,
    loginId: user.loginId,
    name: user.name,
    addresses: user.addresses,
    phones: user.phones,
    role: "customer",
  };
}

export function publicRetailer(user) {
  return {
    id: user.id,
    retailerId: user.retailerId,
    shopName: user.shopName,
    contact: user.contact,
    role: "retailer",
  };
}

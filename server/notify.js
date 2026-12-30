import webpush from "web-push";
import { getDb, saveStore } from "./store.js";

export function ensureVapid() {
  const db = getDb();
  if (!db.vapid) {
    db.vapid = webpush.generateVAPIDKeys();
    saveStore();
  }
  webpush.setVapidDetails(
    "mailto:alerts@olivegrove.market",
    db.vapid.publicKey,
    db.vapid.privateKey
  );
  return db.vapid;
}

export function addNotification(retailerId, payload) {
  const db = getDb();
  const note = {
    id: `n_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    retailerId,
    title: payload.title,
    body: payload.body,
    orderId: payload.orderId || null,
    read: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(note);
  saveStore();
  const retailer = db.retailers.find((r) => r.id === retailerId);
  if (retailer?.pushSubscriptions?.length) {
    for (const sub of [...retailer.pushSubscriptions]) {
      webpush.sendNotification(sub, JSON.stringify(payload)).catch(() => {
        retailer.pushSubscriptions = retailer.pushSubscriptions.filter(
          (s) => s.endpoint !== sub.endpoint
        );
        saveStore();
      });
    }
  }
  return note;
}

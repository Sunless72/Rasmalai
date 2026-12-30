import { useEffect, useState } from "react";
import { api } from "../api";
import type { ShopNotification } from "../types";
import { enableRetailerPush } from "../push";

export default function RetailerNotificationsPage() {
  const [notes, setNotes] = useState<ShopNotification[]>([]);
  const [pushMsg, setPushMsg] = useState("");

  async function load() {
    setNotes((await api.notifications()) as ShopNotification[]);
  }

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 6000);
    return () => clearInterval(id);
  }, []);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Purchase alerts</h1>
          <p className="mt-1 text-olive-500">In-app list plus browser notifications when you allow them.</p>
        </div>
        <div className="flex gap-2">
          <button
            className="btn-ghost"
            onClick={async () => {
              try {
                await enableRetailerPush();
                setPushMsg("Browser alerts enabled for this device.");
              } catch {
                setPushMsg("Could not enable push. Use HTTPS in production and allow notifications.");
              }
            }}
          >
            Enable outside-app alerts
          </button>
          <button
            className="btn-primary"
            onClick={async () => {
              await api.markNotesRead();
              await load();
            }}
          >
            Mark all read
          </button>
        </div>
      </div>
      {pushMsg && <p className="mt-3 text-sm text-olive-500">{pushMsg}</p>}
      <div className="mt-6 space-y-3">
        {notes.length === 0 && <p>No purchases yet.</p>}
        {notes.map((n) => (
          <article key={n.id} className={`card p-4 ${n.read ? "opacity-70" : "border-olive-400"}`}>
            <p className="font-semibold">{n.title}</p>
            <p className="text-sm text-olive-600">{n.body}</p>
            <p className="mt-1 text-xs text-olive-400">{new Date(n.createdAt).toLocaleString()}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

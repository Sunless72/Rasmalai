import { useEffect, useState } from "react";
import { api } from "../api";
import type { Order } from "../types";

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<"pending" | "delivered" | "cancelled">("pending");

  useEffect(() => {
    api.orders().then((o) => setOrders(o as Order[]));
  }, []);

  const list = orders.filter((o) => o.status === tab);

  return (
    <div>
      <h1 className="font-display text-4xl">Order history</h1>
      <div className="mt-6 flex gap-2">
        {(["pending", "delivered", "cancelled"] as const).map((t) => (
          <button
            key={t}
            className={t === tab ? "btn-primary capitalize" : "btn-ghost capitalize"}
            onClick={() => setTab(t)}
          >
            {t === "pending" ? "Yet to be delivered" : t}
          </button>
        ))}
      </div>
      <div className="mt-6 space-y-4">
        {list.length === 0 && <p className="text-olive-500">No {tab} orders.</p>}
        {list.map((o) => (
          <article key={o.id} className="card p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <p className="font-mono text-sm text-olive-400">{o.id}</p>
              <p className="text-sm capitalize text-olive-500">{o.status} · {o.paymentMethod}</p>
            </div>
            <ul className="mt-3 text-sm">
              {o.items.map((i) => (
                <li key={i.productId}>
                  {i.qty}× {i.name} — ₹{i.price * i.qty}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-olive-500">
              {o.address.label}: {o.address.area}, {o.address.city}
            </p>
            <p className="mt-1 font-semibold">₹{o.total}</p>
            <p className="text-xs text-olive-400">{new Date(o.createdAt).toLocaleString()}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

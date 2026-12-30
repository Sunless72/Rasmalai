import { useEffect, useState } from "react";
import { api } from "../api";
import type { Order } from "../types";

export default function RetailerOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");

  async function load() {
    setOrders((await api.retailerOrders()) as Order[]);
  }

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 8000);
    return () => clearInterval(id);
  }, []);

  return (
    <div>
      <h1 className="font-display text-4xl">Customer orders</h1>
      <p className="mt-1 text-olive-500">Cancel restores stock. Mark delivered when the cash order is complete.</p>
      {error && <p className="mt-2 text-red-700">{error}</p>}
      <div className="mt-6 space-y-4">
        {orders.length === 0 && <p>No orders yet.</p>}
        {orders.map((o) => (
          <article key={o.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{o.customerName}</p>
                <p className="text-sm text-olive-500">
                  {o.address.line1}, {o.address.area}, {o.address.city}
                </p>
                <ul className="mt-2 text-sm">
                  {o.items.map((i) => (
                    <li key={i.productId}>
                      {i.qty}× {i.name}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 font-semibold">Cash ₹{o.total}</p>
                <p className="text-xs capitalize text-olive-400">
                  {o.status} · {new Date(o.createdAt).toLocaleString()}
                </p>
              </div>
              {o.status === "pending" && (
                <div className="flex gap-2">
                  <button
                    className="btn-primary"
                    onClick={async () => {
                      try {
                        await api.deliverOrder(o.id);
                        await load();
                      } catch (e) {
                        setError(e instanceof Error ? e.message : "Failed");
                      }
                    }}
                  >
                    Mark delivered
                  </button>
                  <button
                    className="btn-ghost"
                    onClick={async () => {
                      try {
                        await api.cancelOrder(o.id);
                        await load();
                      } catch (e) {
                        setError(e instanceof Error ? e.message : "Failed");
                      }
                    }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

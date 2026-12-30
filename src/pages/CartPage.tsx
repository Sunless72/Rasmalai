import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import type { CartItem } from "../types";

export default function CartPage() {
  const [items, setItems] = useState<CartItem[]>([]);
  const nav = useNavigate();

  async function load() {
    setItems((await api.cart()) as CartItem[]);
  }

  useEffect(() => {
    void load();
  }, []);

  const total = items.reduce((s, i) => s + i.product.price * i.qty, 0);

  return (
    <div>
      <h1 className="font-display text-4xl">Cart</h1>
      {items.length === 0 ? (
        <p className="mt-6 text-olive-500">
          Your cart is empty. <Link className="underline" to="/">Browse the grove.</Link>
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {items.map((i) => (
            <div key={i.productId} className="card flex items-center gap-4 p-4">
              <img src={i.product.imageUrl} alt="" className="h-20 w-20 rounded-xl object-cover" />
              <div className="flex-1">
                <p className="font-semibold">{i.product.name}</p>
                <p className="text-sm text-olive-400">₹{i.product.price} · stock {i.product.stock}</p>
              </div>
              <input
                className="input w-20"
                type="number"
                min={0}
                max={i.product.stock}
                value={i.qty}
                onChange={async (e) => {
                  await api.updateCart(i.productId, Number(e.target.value));
                  await load();
                }}
              />
              <p className="w-24 text-right font-semibold">₹{i.product.price * i.qty}</p>
            </div>
          ))}
          <div className="flex items-center justify-between pt-2">
            <p className="text-xl font-semibold">Total ₹{total} · cash on delivery</p>
            <button className="btn-primary" onClick={() => nav("/checkout")}>
              Checkout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

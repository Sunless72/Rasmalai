import { useEffect, useState } from "react";
import { api } from "../api";
import type { Product } from "../types";
import ProductCard from "../components/ProductCard";

export default function WishlistPage() {
  const [items, setItems] = useState<Product[]>([]);

  async function load() {
    setItems((await api.wishlist()) as Product[]);
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div>
      <h1 className="font-display text-4xl">Wishlist</h1>
      {items.length === 0 ? (
        <p className="mt-6 text-olive-500">Nothing saved yet.</p>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <div key={p.id}>
              <ProductCard product={p} onWish={() => void load()} />
              <button
                className="btn-ghost mt-2 w-full"
                onClick={async () => {
                  await api.removeWish(p.id);
                  await load();
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

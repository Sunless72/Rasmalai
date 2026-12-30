import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import type { Product } from "../types";

export default function ProductPage() {
  const { id } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!id) return;
    api.product(id).then((p) => setProduct(p as Product)).catch(() => setProduct(null));
  }, [id]);

  if (!product) return <p>Loading…</p>;

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="card overflow-hidden">
        <img src={product.imageUrl} alt="" className="h-full max-h-[420px] w-full object-cover" />
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-olive-400">{product.type}</p>
        <h1 className="font-display mt-1 text-4xl">{product.name}</h1>
        <p className="mt-3 text-olive-500">{product.description}</p>
        <p className="mt-4 text-2xl font-semibold">₹{product.price}</p>
        <p className="text-sm text-olive-400">
          {product.stock} in stock · Sold by {product.shopName}
        </p>
        <p className="mt-3 text-sm">
          <span className="font-semibold">Delivers to:</span> {product.deliveryLocations.join(", ")}
        </p>
        <div className="mt-6 flex items-center gap-3">
          <input
            className="input w-24"
            type="number"
            min={1}
            max={product.stock}
            value={qty}
            onChange={(e) => setQty(Number(e.target.value))}
          />
          <button
            className="btn-primary"
            disabled={product.stock < 1}
            onClick={async () => {
              try {
                await api.addCart(product.id, qty);
                setMsg("Added to cart");
              } catch (e) {
                setMsg(e instanceof Error ? e.message : "Failed");
              }
            }}
          >
            Add to cart
          </button>
          <button
            className="btn-ghost"
            onClick={async () => {
              await api.addWish(product.id);
              setMsg("Saved to wishlist");
            }}
          >
            Wishlist
          </button>
        </div>
        {msg && <p className="mt-3 text-sm text-olive-500">{msg}</p>}
      </div>
    </div>
  );
}

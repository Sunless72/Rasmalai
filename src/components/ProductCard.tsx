import { Heart, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import type { Product } from "../types";
import { api } from "../api";
import { useState } from "react";

export default function ProductCard({
  product,
  onWish,
}: {
  product: Product;
  onWish?: () => void;
}) {
  const [msg, setMsg] = useState("");

  async function addCart() {
    try {
      await api.addCart(product.id, 1);
      setMsg("Added to cart");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not add");
    }
    setTimeout(() => setMsg(""), 2000);
  }

  async function wish() {
    try {
      await api.addWish(product.id);
      setMsg("Saved to wishlist");
      onWish?.();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save");
    }
    setTimeout(() => setMsg(""), 2000);
  }

  return (
    <article className="card flex flex-col overflow-hidden">
      <Link to={`/product/${product.id}`} className="block aspect-[4/3] bg-cream-200">
        <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-olive-400">{product.type}</p>
        <Link to={`/product/${product.id}`} className="font-display mt-1 text-lg text-olive-700">
          {product.name}
        </Link>
        <p className="mt-1 line-clamp-2 text-sm text-olive-500">{product.description}</p>
        <p className="mt-3 font-semibold text-olive-600">₹{product.price}</p>
        <p className="text-xs text-olive-400">
          {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"} · {product.shopName}
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-primary flex-1 py-2" onClick={() => void addCart()} disabled={product.stock < 1}>
            <ShoppingBag size={16} /> Cart
          </button>
          <button type="button" className="btn-ghost" onClick={() => void wish()} aria-label="Wishlist">
            <Heart size={16} />
          </button>
        </div>
        {msg && <p className="mt-2 text-xs text-olive-500">{msg}</p>}
      </div>
    </article>
  );
}

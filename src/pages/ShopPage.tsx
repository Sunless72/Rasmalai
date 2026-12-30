import { useEffect, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { api } from "../api";
import type { Product } from "../types";
import ProductCard from "../components/ProductCard";

export default function ShopPage() {
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [area, setArea] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [types, setTypes] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      const list = (await api.products({ q, type, min, max, area })) as Product[];
      setProducts(list);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load products");
    }
  }

  useEffect(() => {
    api.meta().then((m) => {
      setTypes(m.types);
      setLocations(m.locations);
    });
  }, []);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <div className="mb-8">
        <h1 className="font-display text-4xl text-olive-700">The grove shelf</h1>
        <p className="mt-1 text-olive-500">Search goods, filter by price and type, pay in cash on delivery.</p>
      </div>
      <form
        className="card mb-8 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 text-olive-400" size={18} />
            <input
              className="input pl-10"
              placeholder="Search products…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <button type="button" className="btn-ghost" onClick={() => setShowFilters((s) => !s)}>
            <SlidersHorizontal size={16} /> Filters
          </button>
          <button className="btn-primary">Search</button>
        </div>
        {showFilters && (
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            <div>
              <label className="label">Product type</label>
              <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">All types</option>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Min price (₹)</label>
              <input className="input" type="number" min={0} value={min} onChange={(e) => setMin(e.target.value)} />
            </div>
            <div>
              <label className="label">Max price (₹)</label>
              <input className="input" type="number" min={0} value={max} onChange={(e) => setMax(e.target.value)} />
            </div>
            <div>
              <label className="label">Delivers to area</label>
              <select className="input" value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">Any area</option>
                {locations.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </form>
      {error && <p className="mb-4 text-red-700">{error}</p>}
      {products.length === 0 ? (
        <p className="text-olive-500">No products match those filters.</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

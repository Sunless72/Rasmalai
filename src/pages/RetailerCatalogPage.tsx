import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import type { Product } from "../types";

export default function RetailerCatalogPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    name: "",
    description: "",
    type: "Home",
    price: "",
    stock: "",
    deliveryLocations: "Koramangala, Indiranagar",
  });
  const [file, setFile] = useState<File | null>(null);

  async function load() {
    setProducts((await api.retailerProducts()) as Product[]);
  }

  useEffect(() => {
    void load();
    api.meta().then((m) => setTypes(m.types));
  }, []);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    fd.set(
      "deliveryLocations",
      JSON.stringify(
        form.deliveryLocations
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
    if (file) fd.append("image", file);
    try {
      await api.createProduct(fd);
      setMsg("Product listed");
      setForm({ ...form, name: "", description: "", price: "", stock: "" });
      setFile(null);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed");
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <h1 className="font-display text-3xl">Add a product</h1>
        <form className="card mt-4 space-y-3 p-5" onSubmit={onCreate}>
          <input className="input" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <textarea className="input" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <input className="input" type="number" min={0} placeholder="Price ₹" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
          <input className="input" type="number" min={0} placeholder="Stock quantity" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required />
          <div>
            <label className="label">Delivery areas (comma separated)</label>
            <input className="input" value={form.deliveryLocations} onChange={(e) => setForm({ ...form, deliveryLocations: e.target.value })} />
          </div>
          <input className="text-sm" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <button className="btn-primary w-full">Publish</button>
          {msg && <p className="text-sm text-olive-500">{msg}</p>}
        </form>
      </div>
      <div>
        <h2 className="font-display text-3xl">Your catalog</h2>
        <div className="mt-4 space-y-3">
          {products.map((p) => (
            <article key={p.id} className="card flex gap-3 p-3">
              <img src={p.imageUrl} alt="" className="h-20 w-20 rounded-lg object-cover" />
              <div className="flex-1">
                <p className="font-semibold">{p.name}</p>
                <p className="text-sm text-olive-500">
                  ₹{p.price} · stock {p.stock} · {p.type}
                </p>
                <p className="text-xs text-olive-400">{p.deliveryLocations.join(", ")}</p>
                <button
                  className="mt-2 text-xs font-semibold text-olive-500"
                  onClick={async () => {
                    const stock = prompt("New stock quantity", String(p.stock));
                    if (stock === null) return;
                    const fd = new FormData();
                    fd.append("stock", stock);
                    await api.updateProduct(p.id, fd);
                    await load();
                  }}
                >
                  Update stock
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

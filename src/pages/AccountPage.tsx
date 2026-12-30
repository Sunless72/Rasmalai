import { useState } from "react";
import { useAuth } from "../AuthContext";
import { api } from "../api";
import type { Address, Customer } from "../types";

const blank = (): Address => ({
  label: "Home",
  line1: "",
  area: "",
  city: "",
  state: "",
  pincode: "",
});

export default function AccountPage() {
  const { user, setUser } = useAuth();
  const customer = user as Customer;
  const [name, setName] = useState(customer.name);
  const [addresses, setAddresses] = useState<Address[]>(customer.addresses);
  const [phones, setPhones] = useState(customer.phones.map((p) => p.number));
  const [msg, setMsg] = useState("");

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-4xl">Your account</h1>
      <p className="mt-1 text-sm text-olive-400">Login ID: {customer.loginId}</p>
      <form
        className="mt-6 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const next = await api.updateAccount({
            name,
            addresses,
            phones: phones.filter(Boolean).map((number) => ({ number })),
          });
          setUser(next as Customer);
          setMsg("Saved");
        }}
      >
        <div>
          <label className="label">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <div className="mb-2 flex justify-between">
            <span className="label mb-0">Addresses</span>
            <button type="button" className="text-xs font-semibold text-olive-500" onClick={() => setAddresses((a) => [...a, blank()])}>
              + Address
            </button>
          </div>
          {addresses.map((a, i) => (
            <div key={i} className="mb-3 grid grid-cols-2 gap-2 rounded-xl border border-olive-500/15 p-3">
              <input className="input col-span-2" value={a.label} onChange={(e) => setAddresses((p) => p.map((x, idx) => (idx === i ? { ...x, label: e.target.value } : x)))} />
              <input className="input col-span-2" placeholder="Street" value={a.line1} onChange={(e) => setAddresses((p) => p.map((x, idx) => (idx === i ? { ...x, line1: e.target.value } : x)))} />
              <input className="input" placeholder="Area" value={a.area} onChange={(e) => setAddresses((p) => p.map((x, idx) => (idx === i ? { ...x, area: e.target.value } : x)))} />
              <input className="input" placeholder="City" value={a.city} onChange={(e) => setAddresses((p) => p.map((x, idx) => (idx === i ? { ...x, city: e.target.value } : x)))} />
              <input className="input" placeholder="State" value={a.state} onChange={(e) => setAddresses((p) => p.map((x, idx) => (idx === i ? { ...x, state: e.target.value } : x)))} />
              <input className="input" placeholder="PIN" value={a.pincode} onChange={(e) => setAddresses((p) => p.map((x, idx) => (idx === i ? { ...x, pincode: e.target.value } : x)))} />
            </div>
          ))}
        </div>
        <div>
          <div className="mb-2 flex justify-between">
            <span className="label mb-0">Phones</span>
            <button type="button" className="text-xs font-semibold text-olive-500" onClick={() => setPhones((p) => [...p, ""])}>
              + Phone
            </button>
          </div>
          {phones.map((p, i) => (
            <input
              key={i}
              className="input mb-2"
              value={p}
              onChange={(e) => setPhones((prev) => prev.map((x, idx) => (idx === i ? e.target.value : x)))}
            />
          ))}
        </div>
        <button className="btn-primary">Save</button>
        {msg && <p className="text-sm text-olive-500">{msg}</p>}
      </form>
    </div>
  );
}

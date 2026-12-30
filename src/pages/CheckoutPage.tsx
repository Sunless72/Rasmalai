import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import type { CartItem, Customer } from "../types";

export default function CheckoutPage() {
  const { user } = useAuth();
  const customer = user as Customer;
  const [items, setItems] = useState<CartItem[]>([]);
  const [addressId, setAddressId] = useState(customer.addresses[0]?.id || "");
  const [error, setError] = useState("");
  const nav = useNavigate();

  useEffect(() => {
    api.cart().then((c) => setItems(c as CartItem[]));
  }, []);

  const address = customer.addresses.find((a) => a.id === addressId);
  const blocked = items.filter(
    (i) => address && !i.product.deliveryLocations.includes(address.area)
  );
  const total = items.reduce((s, i) => s + i.product.price * i.qty, 0);

  async function place() {
    setError("");
    try {
      await api.checkout(addressId);
      nav("/orders");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed");
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-4xl">Cash checkout</h1>
      <p className="mt-1 text-olive-500">Pay the courier in cash. We only place the order if every item ships to your area.</p>
      <div className="card mt-6 space-y-3 p-5">
        <label className="label">Deliver to</label>
        {customer.addresses.map((a) => (
          <label key={a.id} className="flex items-start gap-3 rounded-xl border border-olive-500/15 p-3">
            <input
              type="radio"
              name="addr"
              checked={addressId === a.id}
              onChange={() => setAddressId(a.id || "")}
              className="mt-1 accent-olive-500"
            />
            <span>
              <span className="font-semibold">{a.label}</span> — {a.line1}, {a.area}, {a.city} {a.pincode}
            </span>
          </label>
        ))}
      </div>
      {blocked.length > 0 && (
        <p className="mt-4 text-sm text-red-700">
          These items do not deliver to {address?.area}: {blocked.map((b) => b.product.name).join(", ")}.
          Remove them or pick another address.
        </p>
      )}
      <p className="mt-6 text-lg font-semibold">Amount due in cash: ₹{total}</p>
      {error && <p className="mt-2 text-red-700">{error}</p>}
      <button className="btn-primary mt-4" disabled={!items.length || blocked.length > 0} onClick={() => void place()}>
        Place cash order
      </button>
    </div>
  );
}

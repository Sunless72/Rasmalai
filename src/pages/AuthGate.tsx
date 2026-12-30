import { useState, type FormEvent } from "react";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import type { Address } from "../types";
import { enableRetailerPush } from "../push";

type Mode = "login" | "signup";
type Role = "customer" | "retailer";

const blankAddr = (): Address => ({
  label: "Home",
  line1: "",
  area: "",
  city: "",
  state: "",
  pincode: "",
});

export default function AuthGate() {
  const { setUser } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [role, setRole] = useState<Role>("customer");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loginId, setLoginId] = useState("");
  const [retailerId, setRetailerId] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [shopName, setShopName] = useState("");
  const [contact, setContact] = useState("");
  const [addresses, setAddresses] = useState<Address[]>([blankAddr()]);
  const [phones, setPhones] = useState([""]);
  const [newRetailerId, setNewRetailerId] = useState("");

  function updateAddr(i: number, patch: Partial<Address>) {
    setAddresses((prev) => prev.map((a, idx) => (idx === i ? { ...a, ...patch } : a)));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        const user = await api.login({
          role,
          loginId,
          retailerId,
          password,
          remember,
        });
        setUser(user as never);
        if ((user as { role: string }).role === "retailer") void enableRetailerPush();
      } else if (role === "customer") {
        const user = await api.signupCustomer({
          loginId,
          password,
          name,
          remember,
          addresses,
          phones: phones.filter(Boolean).map((number) => ({ number })),
        });
        setUser(user as never);
      } else {
        const user = (await api.signupRetailer({
          shopName,
          password,
          contact,
          remember,
        })) as { retailerId: string; role: string };
        setNewRetailerId(user.retailerId);
        setUser(user as never);
        void enableRetailerPush();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream-100 px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="mb-8 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-olive-400">Welcome</p>
          <h1 className="font-display mt-2 text-4xl text-olive-700">Olive Grove Market</h1>
          <p className="mt-2 text-olive-500">Log in or create an account to shop or sell.</p>
        </div>
        <div className="card p-6 md:p-8">
          <div className="mb-6 flex rounded-xl bg-cream-200 p-1">
            {(["login", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError("");
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold capitalize ${
                  mode === m ? "bg-olive-500 text-cream-50" : "text-olive-600"
                }`}
              >
                {m === "login" ? "Login" : "Sign Up"}
              </button>
            ))}
          </div>
          <div className="mb-5 flex gap-3">
            {(["customer", "retailer"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`flex-1 rounded-xl border py-2 text-sm font-medium capitalize ${
                  role === r
                    ? "border-olive-500 bg-olive-500/10 text-olive-700"
                    : "border-olive-500/20 text-olive-400"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          {newRetailerId && (
            <div className="mb-4 rounded-xl border border-olive-400 bg-cream-200 px-4 py-3 text-sm">
              Your unique retailer ID is{" "}
              <span className="font-mono text-lg font-bold tracking-widest">{newRetailerId}</span>.
              Save it — you will use it to log in.
            </div>
          )}
          <form onSubmit={onSubmit} className="space-y-4">
            {mode === "login" && role === "customer" && (
              <div>
                <label className="label">Login ID</label>
                <input className="input" value={loginId} onChange={(e) => setLoginId(e.target.value)} required />
              </div>
            )}
            {mode === "login" && role === "retailer" && (
              <div>
                <label className="label">Retailer ID</label>
                <input
                  className="input uppercase tracking-widest"
                  maxLength={6}
                  value={retailerId}
                  onChange={(e) => setRetailerId(e.target.value)}
                  required
                />
              </div>
            )}
            {mode === "signup" && role === "customer" && (
              <>
                <div>
                  <label className="label">Full name</label>
                  <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div>
                  <label className="label">Login ID</label>
                  <input className="input" value={loginId} onChange={(e) => setLoginId(e.target.value)} required />
                </div>
              </>
            )}
            {mode === "signup" && role === "retailer" && (
              <>
                <div>
                  <label className="label">Shop name</label>
                  <input className="input" value={shopName} onChange={(e) => setShopName(e.target.value)} required />
                </div>
                <div>
                  <label className="label">Contact phone</label>
                  <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} />
                </div>
              </>
            )}
            <div>
              <label className="label">Password</label>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            {mode === "signup" && role === "customer" && (
              <>
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="label mb-0">Addresses</span>
                    <button
                      type="button"
                      className="text-xs font-semibold text-olive-500"
                      onClick={() => setAddresses((a) => [...a, blankAddr()])}
                    >
                      + Add address
                    </button>
                  </div>
                  {addresses.map((a, i) => (
                    <div key={i} className="mb-3 grid grid-cols-2 gap-2 rounded-xl border border-olive-500/15 p-3">
                      <input className="input col-span-2" placeholder="Label (Home, Office)" value={a.label} onChange={(e) => updateAddr(i, { label: e.target.value })} />
                      <input className="input col-span-2" placeholder="Street" value={a.line1} onChange={(e) => updateAddr(i, { line1: e.target.value })} required />
                      <input className="input" placeholder="Area / locality" value={a.area} onChange={(e) => updateAddr(i, { area: e.target.value })} required />
                      <input className="input" placeholder="City" value={a.city} onChange={(e) => updateAddr(i, { city: e.target.value })} required />
                      <input className="input" placeholder="State" value={a.state} onChange={(e) => updateAddr(i, { state: e.target.value })} />
                      <input className="input" placeholder="PIN" value={a.pincode} onChange={(e) => updateAddr(i, { pincode: e.target.value })} />
                    </div>
                  ))}
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="label mb-0">Phone numbers</span>
                    <button type="button" className="text-xs font-semibold text-olive-500" onClick={() => setPhones((p) => [...p, ""])}>
                      + Add phone
                    </button>
                  </div>
                  {phones.map((p, i) => (
                    <input
                      key={i}
                      className="input mb-2"
                      placeholder="Phone"
                      value={p}
                      onChange={(e) => setPhones((prev) => prev.map((x, idx) => (idx === i ? e.target.value : x)))}
                      required={i === 0}
                    />
                  ))}
                </div>
              </>
            )}
            <label className="flex items-center gap-2 text-sm text-olive-600">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-4 w-4 accent-olive-500"
              />
              Remember me
            </label>
            <p className="text-xs text-olive-400">
              With Remember me, you will stay signed in on this connection (same IP) and will not see this screen again.
            </p>
            {error && <p className="text-sm text-red-700">{error}</p>}
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? "Please wait…" : mode === "login" ? "Login" : "Sign Up"}
            </button>
          </form>
          <p className="mt-6 text-center text-xs text-olive-400">
            Demo customer: <span className="font-mono">demo / demo123</span> · Demo retailer:{" "}
            <span className="font-mono">OLV7K2 / retailer123</span>
          </p>
        </div>
      </div>
    </div>
  );
}

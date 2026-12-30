import { Link, NavLink, Outlet } from "react-router-dom";
import { Bell, Heart, ShoppingBag, Store } from "lucide-react";
import { useAuth } from "../AuthContext";
import { useEffect, useState } from "react";
import { api } from "../api";
import type { ShopNotification } from "../types";

export default function Layout() {
  const { user, logout } = useAuth();
  const isRetailer = user?.role === "retailer";
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!isRetailer) return;
    const tick = () => {
      api
        .notifications()
        .then((notes) => {
          const list = notes as ShopNotification[];
          setUnread(list.filter((n) => !n.read).length);
        })
        .catch(() => {});
    };
    tick();
    const id = setInterval(tick, 8000);
    return () => clearInterval(id);
  }, [isRetailer]);

  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? "bg-olive-500 text-cream-50" : "text-olive-600 hover:bg-cream-200"}`;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-olive-500/15 bg-cream-50/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="font-display text-xl text-olive-700">
            Olive Grove
          </Link>
          <nav className="flex flex-wrap items-center gap-1">
            {isRetailer ? (
              <>
                <NavLink to="/retailer" end className={link}>
                  Catalog
                </NavLink>
                <NavLink to="/retailer/orders" className={link}>
                  Orders
                </NavLink>
                <NavLink to="/retailer/notifications" className={link}>
                  <span className="inline-flex items-center gap-1">
                    <Bell size={16} />
                    Alerts
                    {unread > 0 && (
                      <span className="rounded-full bg-olive-500 px-1.5 text-[10px] text-cream-50">{unread}</span>
                    )}
                  </span>
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to="/" end className={link}>
                  Shop
                </NavLink>
                <NavLink to="/wishlist" className={link}>
                  <span className="inline-flex items-center gap-1">
                    <Heart size={16} /> Wishlist
                  </span>
                </NavLink>
                <NavLink to="/cart" className={link}>
                  <span className="inline-flex items-center gap-1">
                    <ShoppingBag size={16} /> Cart
                  </span>
                </NavLink>
                <NavLink to="/orders" className={link}>
                  Orders
                </NavLink>
                <NavLink to="/account" className={link}>
                  Account
                </NavLink>
              </>
            )}
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-olive-500 sm:inline">
              {isRetailer ? (
                <span className="inline-flex items-center gap-1">
                  <Store size={14} /> {(user as { shopName: string }).shopName} ·{" "}
                  <span className="font-mono">{(user as { retailerId: string }).retailerId}</span>
                </span>
              ) : (
                (user as { name: string }).name
              )}
            </span>
            <button type="button" className="btn-ghost py-1.5" onClick={() => void logout()}>
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

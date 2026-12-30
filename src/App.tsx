import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext";
import Layout from "./components/Layout";
import AuthGate from "./pages/AuthGate";
import ShopPage from "./pages/ShopPage";
import ProductPage from "./pages/ProductPage";
import CartPage from "./pages/CartPage";
import WishlistPage from "./pages/WishlistPage";
import CheckoutPage from "./pages/CheckoutPage";
import OrdersPage from "./pages/OrdersPage";
import AccountPage from "./pages/AccountPage";
import RetailerCatalogPage from "./pages/RetailerCatalogPage";
import RetailerOrdersPage from "./pages/RetailerOrdersPage";
import RetailerNotificationsPage from "./pages/RetailerNotificationsPage";

function CustomerOnly({ children }: { children: React.ReactElement }) {
  const { user } = useAuth();
  if (user?.role !== "customer") return <Navigate to="/retailer" replace />;
  return children;
}

function RetailerOnly({ children }: { children: React.ReactElement }) {
  const { user } = useAuth();
  if (user?.role !== "retailer") return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream-100 text-olive-500">
        Opening the grove…
      </div>
    );
  }

  if (!user) return <AuthGate />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route
          path="/"
          element={
            user.role === "retailer" ? (
              <Navigate to="/retailer" replace />
            ) : (
              <ShopPage />
            )
          }
        />
        <Route
          path="/product/:id"
          element={
            <CustomerOnly>
              <ProductPage />
            </CustomerOnly>
          }
        />
        <Route
          path="/cart"
          element={
            <CustomerOnly>
              <CartPage />
            </CustomerOnly>
          }
        />
        <Route
          path="/wishlist"
          element={
            <CustomerOnly>
              <WishlistPage />
            </CustomerOnly>
          }
        />
        <Route
          path="/checkout"
          element={
            <CustomerOnly>
              <CheckoutPage />
            </CustomerOnly>
          }
        />
        <Route
          path="/orders"
          element={
            <CustomerOnly>
              <OrdersPage />
            </CustomerOnly>
          }
        />
        <Route
          path="/account"
          element={
            <CustomerOnly>
              <AccountPage />
            </CustomerOnly>
          }
        />
        <Route
          path="/retailer"
          element={
            <RetailerOnly>
              <RetailerCatalogPage />
            </RetailerOnly>
          }
        />
        <Route
          path="/retailer/orders"
          element={
            <RetailerOnly>
              <RetailerOrdersPage />
            </RetailerOnly>
          }
        />
        <Route
          path="/retailer/notifications"
          element={
            <RetailerOnly>
              <RetailerNotificationsPage />
            </RetailerOnly>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

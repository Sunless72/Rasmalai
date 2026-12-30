async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: "include",
    ...init,
    headers: {
      ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data as T;
}

export const api = {
  me: () => request("/api/me"),
  meta: () => request<{ types: string[]; locations: string[] }>("/api/meta"),
  login: (body: object) => request("/api/login", { method: "POST", body: JSON.stringify(body) }),
  signupCustomer: (body: object) =>
    request("/api/signup/customer", { method: "POST", body: JSON.stringify(body) }),
  signupRetailer: (body: object) =>
    request("/api/signup/retailer", { method: "POST", body: JSON.stringify(body) }),
  logout: () => request("/api/logout", { method: "POST" }),
  products: (params: Record<string, string>) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) q.set(k, v);
    });
    return request(`/api/products?${q.toString()}`);
  },
  product: (id: string) => request(`/api/products/${id}`),
  cart: () => request("/api/cart"),
  addCart: (productId: string, qty = 1) =>
    request("/api/cart", { method: "POST", body: JSON.stringify({ productId, qty }) }),
  updateCart: (productId: string, qty: number) =>
    request(`/api/cart/${productId}`, { method: "PUT", body: JSON.stringify({ qty }) }),
  wishlist: () => request("/api/wishlist"),
  addWish: (productId: string) =>
    request("/api/wishlist", { method: "POST", body: JSON.stringify({ productId }) }),
  removeWish: (productId: string) =>
    request(`/api/wishlist/${productId}`, { method: "DELETE" }),
  checkout: (addressId: string) =>
    request("/api/checkout", { method: "POST", body: JSON.stringify({ addressId }) }),
  orders: () => request("/api/orders"),
  updateAccount: (body: object) =>
    request("/api/account", { method: "PUT", body: JSON.stringify(body) }),
  retailerProducts: () => request("/api/retailer/products"),
  createProduct: (form: FormData) =>
    request("/api/retailer/products", { method: "POST", body: form }),
  updateProduct: (id: string, form: FormData) =>
    request(`/api/retailer/products/${id}`, { method: "PUT", body: form }),
  retailerOrders: () => request("/api/retailer/orders"),
  cancelOrder: (id: string) =>
    request(`/api/retailer/orders/${id}/cancel`, { method: "POST" }),
  deliverOrder: (id: string) =>
    request(`/api/retailer/orders/${id}/deliver`, { method: "POST" }),
  notifications: () => request("/api/retailer/notifications"),
  markNotesRead: () => request("/api/retailer/notifications/read", { method: "POST" }),
  pushKey: () => request<{ publicKey: string }>("/api/push/public-key"),
  pushSubscribe: (sub: PushSubscription) =>
    request("/api/retailer/push/subscribe", { method: "POST", body: JSON.stringify(sub) }),
};

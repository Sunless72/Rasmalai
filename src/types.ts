export type Role = "customer" | "retailer";

export type Address = {
  id?: string;
  label: string;
  line1: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
};

export type Phone = { id?: string; number: string };

export type Customer = {
  id: string;
  loginId: string;
  name: string;
  addresses: Address[];
  phones: Phone[];
  role: "customer";
};

export type Retailer = {
  id: string;
  retailerId: string;
  shopName: string;
  contact: string;
  role: "retailer";
};

export type User = Customer | Retailer;

export type Product = {
  id: string;
  retailerId: string;
  shopName?: string;
  name: string;
  description: string;
  type: string;
  price: number;
  stock: number;
  imageUrl: string;
  deliveryLocations: string[];
};

export type CartItem = {
  productId: string;
  qty: number;
  product: Product;
};

export type Order = {
  id: string;
  customerId: string;
  customerName: string;
  retailerId: string;
  items: { productId: string; name: string; price: number; qty: number; imageUrl: string }[];
  address: Address;
  paymentMethod: "cash";
  status: "pending" | "delivered" | "cancelled";
  total: number;
  createdAt: string;
  updatedAt: string;
};

export type ShopNotification = {
  id: string;
  title: string;
  body: string;
  orderId: string | null;
  read: boolean;
  createdAt: string;
};

import { getDb, saveStore, uid } from "./store.js";
import { hashPassword } from "./auth.js";

export function seedIfEmpty() {
  const db = getDb();
  if (db.retailers.length) return;

  const retailer = {
    id: uid("r_"),
    retailerId: "OLV7K2",
    passwordHash: hashPassword("retailer123"),
    shopName: "Grove Pantry & Goods",
    contact: "9800000001",
    rememberToken: null,
    rememberIp: null,
    pushSubscriptions: [],
    createdAt: new Date().toISOString(),
  };
  db.retailers.push(retailer);

  const customer = {
    id: uid("c_"),
    loginId: "demo",
    passwordHash: hashPassword("demo123"),
    name: "Asha Verma",
    addresses: [
      {
        id: uid("a_"),
        label: "Home",
        line1: "14 Olive Lane",
        area: "Koramangala",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560034",
      },
      {
        id: uid("a_"),
        label: "Office",
        line1: "88 MG Road",
        area: "Connaught Place",
        city: "New Delhi",
        state: "Delhi",
        pincode: "110001",
      },
    ],
    phones: [
      { id: uid("p_"), number: "9876543210" },
      { id: uid("p_"), number: "9123456780" },
    ],
    rememberToken: null,
    rememberIp: null,
    createdAt: new Date().toISOString(),
  };
  db.customers.push(customer);

  const catalog = [
    {
      name: "Cold-pressed olive oil 500ml",
      description: "Single-estate extra virgin oil, peppery finish.",
      type: "Grocery",
      price: 649,
      stock: 40,
      imageUrl: "/products/oil.svg",
      deliveryLocations: ["Koramangala", "Indiranagar", "Whitefield", "Connaught Place"],
    },
    {
      name: "Linen shirt — sage",
      description: "Breathable linen, relaxed fit, olive-dyed.",
      type: "Clothing",
      price: 1899,
      stock: 18,
      imageUrl: "/products/shirt.svg",
      deliveryLocations: ["Koramangala", "Indiranagar", "Connaught Place", "Bandra"],
    },
    {
      name: "Ceramic pour-over set",
      description: "Hand-glazed cream dripper with olive speckles.",
      type: "Home",
      price: 1299,
      stock: 12,
      imageUrl: "/products/ceramic.svg",
      deliveryLocations: ["Koramangala", "Whitefield", "HSR Layout"],
    },
    {
      name: "Wireless earbuds",
      description: "24-hour case, olive charging shell.",
      type: "Electronics",
      price: 2499,
      stock: 25,
      imageUrl: "/products/earbuds.svg",
      deliveryLocations: ["Koramangala", "Indiranagar", "Whitefield", "Connaught Place", "Bandra"],
    },
    {
      name: "Trail running shoes",
      description: "Grip sole for monsoon paths.",
      type: "Sports",
      price: 3299,
      stock: 10,
      imageUrl: "/products/shoes.svg",
      deliveryLocations: ["Koramangala", "Indiranagar", "Bandra"],
    },
    {
      name: "Garden botanical journal",
      description: "Cream pages, olive cloth cover.",
      type: "Books",
      price: 499,
      stock: 50,
      imageUrl: "/products/journal.svg",
      deliveryLocations: ["Koramangala", "Indiranagar", "Whitefield", "Connaught Place", "HSR Layout", "Bandra"],
    },
    {
      name: "Olive leaf face serum",
      description: "Antioxidant serum in a glass dropper.",
      type: "Beauty",
      price: 899,
      stock: 22,
      imageUrl: "/products/serum.svg",
      deliveryLocations: ["Koramangala", "Connaught Place", "Bandra"],
    },
    {
      name: "Cast-iron skillet 10\"",
      description: "Pre-seasoned, stovetop and oven safe.",
      type: "Home",
      price: 2199,
      stock: 8,
      imageUrl: "/products/skillet.svg",
      deliveryLocations: ["Whitefield", "HSR Layout", "Koramangala"],
    },
  ];

  for (const p of catalog) {
    db.products.push({
      id: uid("pr_"),
      retailerId: retailer.id,
      ...p,
      createdAt: new Date().toISOString(),
    });
  }

  saveStore();
}

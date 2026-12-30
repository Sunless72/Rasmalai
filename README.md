# Olive Grove Market

Cream-and-olive online shop with **customer** and **retailer** accounts, cash-only checkout, area-based delivery, live stock, and purchase alerts.

## What it does

**Customers** sign up with a login ID, password, name, multiple addresses, and multiple phones. They search and filter products, save a wishlist, add to cart, and pay **cash on delivery**. An order is accepted only if every item delivers to the chosen address area. Order history splits **yet to be delivered** vs **delivered**.

**Retailers** get a unique **6-character alphanumeric ID** plus a password they choose. They list products (image, price, stock, delivery areas), cancel orders (stock is restored), mark orders delivered, and receive **in-app alerts** plus **browser push notifications** when a customer buys.

**Remember me** stores a session cookie bound to the visitor’s IP. Returning from the same IP skips the Login / Sign Up screen. A different IP is asked to authenticate again.

Stock falls when an order is placed and rises when a retailer cancels it.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The API runs on port 3001.

Demo accounts (seeded on first run):

| Role | ID | Password |
| --- | --- | --- |
| Customer | `demo` | `demo123` |
| Retailer | `OLV7K2` | `retailer123` |

Demo customer addresses include **Koramangala** (most items deliver there).

## Production deploy (Render)

This app needs a **single Node process** (not static GitHub Pages) so the API, uploads, and JSON store stay together.

1. Push the repo to GitHub.
2. Create a **Web Service** on [Render](https://render.com) (or use `render.yaml`).
3. Build: `npm install && npm run build`
4. Start: `node server/index.js`
5. Set `NODE_ENV=production` and a strong `JWT_SECRET`.

The server serves the Vite `dist` folder and `/api`.

### Docker

```bash
docker build -t olive-grove .
docker run -p 3000:3000 -e JWT_SECRET=your-secret -e NODE_ENV=production olive-grove
```

Push notifications need **HTTPS** (Render provides this). Allow notifications when prompted in the retailer dashboard.

## Data

Accounts, catalog, carts, and orders persist in `data/store.json`. Product photos go to `uploads/`.

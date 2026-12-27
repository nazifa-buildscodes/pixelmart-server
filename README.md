# PixelMart — Multi-Vendor Digital Product Marketplace

**PixelMart** is a full-stack multi-vendor digital marketplace I built from the ground up to let independent creators sell templates, Figma UI kits, source code, 3D illustrations, e-books, and pitch decks—while buyers browse, compare, pay in **৳ (BDT)**, and get instant license keys, invoices, and version updates.

## Live Links & Repository
- **Client (Vercel):** `https://pixelmart-client-ntkp.vercel.app`
- **Server (Render):** `https://pixelmart-server-3d64.onrender.com`
- **Server Repo:** `https://github.com/nazifa-buildscodes/pixelmart-server`
- **Client Repo:** `https://github.com/nazifa-buildscodes/pixelmart-client`

## Demo Credentials & Coupons (After `npm run seed`)
- **Admin:** `nowsin.edu@gmail.com` / `adminme9123!`
- **Seller:** `seller@pixelmart.dev` / `Seller123`
- **Buyer:** `buyer@pixelmart.dev` / `Buyer123`
- **Coupons:** `WELCOME10` (10% off), `PIXEL20` (20% off)

## What I Built & Key Features
- **Auth & RBAC (Better Auth + First-Party Proxy):** Google OAuth and email/password flows routed through Next.js rewrites to keep cookies first-party across `/dashboard/*`, with server-side session checks and `admin` / `seller` / `buyer` guards plus account-blocking enforcement.
- **MongoDB Architecture (6 Collections):** `users` (profile, role, status, wishlist, seller verification), `categories` (including platform coupon config), `products` (moderation states, private file keys, version changelogs), `orders` (server-calculated 10% platform / 90% seller split, per-item license keys, order chat), `payments` (audit logs), and `reviews` (unique `{ productId, buyerId }` index).
- **Discovery, Search & Aggregation:** URL-synced search, filters, sorting, backend pagination, and MongoDB aggregation pipelines for Buyer, Seller, and Admin analytics.
- **AI Product Finder & Listing Assistant:** Gemini-powered recommendations (`gemini-2.5-flash` with `gemini-2.5-flash-lite` fallback, short caching/timeouts, and catalog fallback so `503` spikes don't break UX), paired with a floating assistant, quick prompts, skeleton loaders, and section motion.
- **Commerce & Creator Tools:** Stripe sandbox checkout, coupon validation, wishlist, up-to-3 product comparison, printable PDF invoices, seller verification badges, product update alerts, and light/dark mode.

## Local Setup
### Server (`pixelmart-server`)
```bash
cd pixelmart-server
npm install
cp .env.example .env   # Windows CMD: copy .env.example .env
npm run seed
npm run dev

# 🍽️ Raja's Foods – Luxury Urban Diner & Delivery Platform

> **"Cravings Solved."**

Raja's Foods is a full-stack food discovery, online food ordering, and table reservation platform with an obsidian dark-mode aesthetic (`#121212`), fiery orange (`#FF5722`) and gold (`#FFC107`) highlights, real-time cart calculations, JWT authentication, and an interactive **Admin Console**.

---

## 🏗️ Architecture & Technology Stack

- **Frontend**: React 18 + Vite, Tailwind CSS, Lucide Icons, Canvas Confetti.
- **Cloud Database**: **Supabase (PostgreSQL)** with Row Level Security (RLS) & Realtime publication.
- **Backend / Fallback**: Node.js + Express.js REST APIs with high-speed in-memory engine fallback.
- **Authentication**: JWT (JSON Web Tokens) with bcrypt password hashing and role-based access control (`customer` vs `admin`).

---

## ⚡ Supabase (PostgreSQL) Integration

Raja Foods connects directly to **Supabase** for real-time cloud data persistence:
- **`menu_items`**: 35 restaurant dishes with portion variants (JSONB), spice tags, and high-res imagery.
- **`orders`**: Live customer checkout orders, order tracking, and live revenue analytics.
- **`reservations`**: Instant table reservations with reference codes and guest requests.
- **`subscribers`**: Newsletter email subscribers list.

### Setup Steps:
1. Run the ready-made migration script `supabase/schema.sql` in your Supabase project's **SQL Editor**.
2. Add your Supabase credentials to `.env`:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
3. Restart Vite (`npm run fullstack` or `npm run dev`).

---

## ⚡ Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Both Frontend and Backend Concurrently
```bash
npm run fullstack
```
- **Backend API**: [http://localhost:5000](http://localhost:5000)
- **Frontend App**: [http://localhost:5173](http://localhost:5173)

### 3. Alternative Individual Commands
```bash
# Start backend server only
npm run server

# Start frontend dev server only
npm run dev

# Build production bundle
npm run build
```

---

## 🔑 Demo Accounts & Admin Credentials

| Role | Email | Password | Access Capabilities |
|------|-------|----------|---------------------|
| **Admin** | `admin@rajafoods.in` | `admin123` | Full Admin Console, live order dispatching, status changer, revenue stats, table reservations |
| **Customer** | `customer@rajafoods.in` | `customer123` | Online ordering, cart checkout, table booking, profile tracking |

*(You can also use the one-click quick login buttons inside the Sign In modal).*

---

## 🌐 Backend REST APIs

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| `GET` | `/api/health` | Server health check | No |
| `POST` | `/api/auth/register` | Register new customer | No |
| `POST` | `/api/auth/login` | Sign in & receive JWT | No |
| `GET` | `/api/auth/me` | Fetch authenticated profile | Bearer Token |
| `GET` | `/api/menu` | List dishes (category, veg, search) | No |
| `POST` | `/api/menu` | Add new dish to menu | Admin |
| `POST` | `/api/orders` | Create online food order | No |
| `GET` | `/api/orders` | Retrieve orders list | No |
| `PUT` | `/api/orders/:id/status` | Change order status | Admin |
| `POST` | `/api/reservations` | Reserve a dining table | No |
| `GET` | `/api/reservations` | List all table bookings | No |
| `POST` | `/api/coupons/verify` | Validate `RAJA50` or `TASTY20` | No |
| `GET` | `/api/admin/stats` | Live revenue & order counts | Admin |

---

## 📱 Core Highlights

1. **Sticky Glassmorphic Navigation**:
   - Brand logo with luxury metallic cloche and neon flame icon
   - Smooth-scrolling anchors (*Home, Menu, Specials, Reserve, Reviews, Contact*)
   - User account avatar and one-click Admin Console trigger
   - Live cart drawer trigger with counter badge

2. **Appetizing Hero Section**:
   - High-res culinary photography with obsidian gradient overlays
   - Dual CTAs (*"Explore Menu & Order"* & *"Book a Table"*)
   - Live trust metrics: 4.9/5 Rating, 25-Min Hot Delivery, 100% Fresh Daily

3. **Chef's Specials & Trending Combos**:
   - Curated feast boxes (*Raja's Foods Signature Feast*, *Royal Biryani Dum Bucket*, *Veg Royale Feast Box*)
   - Direct add-to-cart with celebratory toast

4. **Categorized Menu & Instant Search**:
   - Filter pills: Biryani Items, Special Mix Ghee Biryani, Dry Items
   - Dietary filter toggles: *All*, *Pure Veg*, *Non-Veg*
   - Interactive portion selectors (`Single / Regular / Family` and `Half / Full`) dynamically updating price

5. **Slide-Out Cart & Checkout**:
   - Delivery vs. Dine-in / Takeaway toggle
   - Coupon promo engine (`RAJA50` for 50% off, `TASTY20` for 20% off)
   - Real-time billing: Subtotal, Discount, Delivery fee (Free > ₹499), 5% GST, Grand Total
   - UPI / Cards / Cash on Delivery payment simulation

6. **Order Confirmation & Tracker**:
   - Confetti burst animation via `canvas-confetti`
   - Generated Order ID (`RF-XXXXX`)
   - 4-stage live order status (*Received ➔ In Kitchen ➔ On the Way ➔ Delivered*)

7. **Table Reservation System**:
   - Form with Date, Time Slot, Guests, Occasion, Special Requests
   - Instant booking reference code (`TBL-XXXX`)

8. **Admin Dashboard Console**:
   - Overview metrics: Total Revenue, Total Orders, Active Orders, Table Bookings
   - Live status changer dropdown for dispatching orders
   - Real-time customer contact and reservation details viewer

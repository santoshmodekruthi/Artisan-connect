# Artisan Connect — AI-Powered Voice-Enabled Artisan Marketplace

**Empowering Artisans. Connecting Traditions.**

Artisan Connect is a multilingual, voice-first handmade crafts marketplace built on top of the existing Next.js 14 App Router codebase (`roots-hands`). It connects traditional Indian artisans directly with customers and enables users who cannot read or type comfortably to browse, discover nearby artisans, register as vendors, and start listing products using voice in **English, Telugu (తెలుగు), and Hindi (हिंदी)**.

---

## Key Features Implemented

### 1. ARTI — Your Smart Artisan Assistant (Voice AI Agent)
- Always-accessible floating microphone button (**Ask ARTI**) across every page.
- Live Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) with waveform animation, honest error handling (denied permission / unsupported browser / no speech), and full manual text + quick-prompt alternatives.
- Spoken responses via `speechSynthesis` in English (`en-IN`), Telugu (`te-IN`), and Hindi (`hi-IN`), with mute/replay controls.
- Connected directly to the live marketplace database (`/api/arti`):
  - **Multilingual product search**: e.g., `"నాకు హ్యాండ్ మేడ్ బ్యాగ్స్ కావాలి"` → Handmade Bags, `"నాకు మట్టి కుండలు కావాలి"` → Clay Pots, `"मुझे मिट्टी के बर्तन चाहिए"` → Clay Pots.
  - **Location-based artisan discovery**: e.g., `"Find artisans near Visakhapatnam"`.
  - **Voice-guided Vendor Registration** (asks one question at a time and always requires explicit confirmation before submitting).
  - **Voice-guided Product Upload** (collects name, category, price, stock, description and pre-fills the vendor upload form so photos can be attached before publishing).
  - Optional **Google Gemini** enhancement when `GEMINI_API_KEY` is configured; deterministic multilingual intent engine works without any key.

### 2. Three Separate Role-Based Portals (Protected Routes & APIs)
- **Customer** (`/register?role=customer`, `/login?role=customer`, `/customer/dashboard`):
  - Register with Full Name, Email, Mobile, Password, State/District/City, and Preferred Language.
  - Browse, search, filter (category, state, district, price range, availability, sort), wishlist, cart & checkout, order history, enquiries, reviews, and profile editing.
- **Artisan / Vendor** (`/register?role=vendor`, `/login?role=vendor`, `/vendor/dashboard`):
  - Dedicated Vendor registration including Shop Name, Full Address, Craft Category, Description, Years of Experience, Profile Photo upload, and public phone/WhatsApp consent toggle.
  - Large accessible buttons & voice-upload assist.
  - Add, edit, delete, pause/resume products; upload multiple images; view orders & update statuses; reply to customer enquiries; sales statistics; shop profile management.
- **Admin** (`/login?role=admin`, `/admin/dashboard`):
  - KPI dashboard (customers, vendors, pending approvals, products, orders, open reports).
  - Approve or reject vendors, search vendors by location, hide/remove product listings, manage customers, moderate reported products, view marketplace activity log.

### 3. Marketplace, Product Details & Vendor Profiles
- **10 Craft Categories**: Handmade Pottery, Wooden Handicrafts, Handmade Jewellery, Handloom and Textiles, Traditional Paintings, Bamboo Crafts, Handmade Bags, Home Decor, Traditional Toys, Eco-friendly Products.
- **24 Unique Demonstration Products** with **distinct, relevant local photos** (no duplicates or broken external links).
- Pre-seeded sample artisans, products, and reviews are clearly labeled **"Sample Demo"**.
- Dedicated product detail page (`/product/[id]`) with image gallery, heritage story, materials, availability, reviews, report listing, direct enquiry, WhatsApp link (only when consented), cart, wishlist, and similar products.
- Dedicated artisan shop page (`/shop/[id]`) and location discovery directory (`/artisans`).

### 4. Security, Authentication & Persistence
- Password hashing using Node's `crypto.scryptSync` with random 16-byte salt and `timingSafeEqual` verification (never plain text).
- Signed **HS256 JWT** stored in `HttpOnly`, `SameSite=Lax` cookies (`ac_token`), with Bearer token support.
- Server-side role checks on all protected endpoints (`/api/products`, `/api/orders`, `/api/wishlist`, `/api/reviews`, `/api/enquiries`, `/api/admin/overview`, `/api/upload`).
- **Atomic persistent local database** (`data/artisan-db.json`) with all 10 collections (`users`, `vendors`, `categories`, `products`, `orders`, `reviews`, `wishlists`, `enquiries`, `reports`, `activity`) — works out of the box locally with zero external setup!
- **MongoDB Atlas** scaffold (`lib/db/mongo.ts`) ready when `MONGODB_URI` is configured.
- **Image upload API** (`/api/upload`): validates MIME type & size (5 MB max, up to 5 images); uploads to **Cloudinary** when configured, or stores locally in `public/uploads/`.

---

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Customer | `customer@demo.in` | `Demo@123` |
| Vendor (Visakhapatnam Demo) | `vendor@demo.in` | `Demo@123` |
| Vendor (Jaipur Demo) | `meera@demo.in` | `Demo@123` |
| Vendor (Pending Approval Demo) | `kavita@demo.in` | `Demo@123` |
| Admin | `admin@demo.in` | `Admin@123` |

*(Quick "Auto-fill" buttons are also provided on `/login` for demonstration convenience.)*

---

## Run Locally

```bash
cd roots-hands
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### Build & Lint
```bash
npm run build
npm run start
```

---

## Optional External Services & API Keys

Copy `.env.example` to `.env.local` and configure any of the following:
1. **`JWT_SECRET`** (recommended for production): Any random 32+ character string used to sign session JWT cookies.
2. **`GEMINI_API_KEY`**: Google AI Studio Gemini API key for natural conversational replies inside ARTI. (Falls back cleanly to the built-in multilingual intent engine when omitted.)
3. **`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`**: Cloud image hosting for uploaded product & profile photos. (Falls back cleanly to validated local disk storage in `public/uploads/` when omitted.)
4. **`MONGODB_URI` & `MONGODB_DB_NAME`**: MongoDB Atlas connection string for cloud database persistence. (Falls back cleanly to atomic local JSON persistence in `data/artisan-db.json` when omitted.)

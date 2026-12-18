# AlphaTails.in — Organized Page Structure

Every page is separated into its own folder with its own markup/JS (`.jsx`) and stylesheet (`.css`) so you can edit any page directly on GitHub or locally.

| Page | Markup & JS | CSS Styles |
| :--- | :--- | :--- |
| **Shared HTML Shell** | `index.html` | `src/styles/global.css` |
| **Header, Drawer, Footer & Mobile Nav** | `src/components/Layout.jsx` | `src/styles/layout.css` |
| **Cart Drawer** | `src/components/CartDrawer.jsx` | `src/styles/cart.css` |
| **Home Page** | `src/pages/home/HomePage.jsx` | `src/pages/home/home.css` |
| **Shop Page** | `src/pages/shop/ShopPage.jsx` | `src/pages/shop/shop.css` |
| **Appointment Page** | `src/pages/appointment/AppointmentPage.jsx` | `src/pages/appointment/appointment.css` |
| **About Page** | `src/pages/about/AboutPage.jsx` | `src/pages/about/about.css` |
| **Contact Page** | `src/pages/contact/ContactPage.jsx` | `src/pages/contact/contact.css` |
| **Account (Login / Signup / Profile)** | `src/pages/account/AccountPage.jsx` | `src/pages/account/account.css` |
| **Admin Panel** | `src/pages/admin/AdminPage.jsx` | `src/pages/admin/admin.css` |

## Backend & Data
- **Default Seed Data & Pricing:** `shared/defaultData.js`
- **Auth & Password Hashing:** `shared/auth.js`
- **Cloudflare Worker Entry:** `worker.js` + `wrangler.jsonc`
- **Cloudflare API (KV Storage):** `functions/api/[[route]].js`
- **Local Express Server:** `server/index.js` + `server/db.js`

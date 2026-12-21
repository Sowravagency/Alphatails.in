# AlphaTails — Supabase Migration Guide

AlphaTails is now ready to run **100% on Supabase (PostgreSQL)** with Row Level Security (RLS) enabled on every table.

## Step 1: Create Your Tables in Supabase
1. Open your **Supabase Dashboard** → **SQL Editor** → **New Query**.
2. Copy the full contents of [`supabase/schema.sql`](./schema.sql) and paste it into the editor.
3. Click **Run**.
   - This creates all 13 tables (`settings`, `users`, `sessions`, `categories`, `services`, `schedule`, `products`, `coupons`, `offers`, `orders`, `bookings`, `messages`, `rate_limits`), enables **RLS** on every table (so customer data is locked down), and seeds the default AlphaTails data.

## Step 2: Copy Your Supabase Keys
In Supabase Dashboard → **Project Settings** → **API**:
- Copy your **Project URL** (looks like `https://xxxxxxxx.supabase.co`).
- Copy your **`service_role` secret key** (NOT the `anon` key!).
  > **Security note:** Never put `service_role` in frontend code or GitHub. It goes ONLY into Cloudflare Worker Secrets.

## Step 3: Add Secrets to Cloudflare Worker
In Cloudflare Dashboard → **Workers & Pages** → **`alphatails-in`** → **Settings** → **Variables and Secrets**:
Add these two encrypted **Secrets**:
- `SUPABASE_URL` = `https://xxxxxxxx.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY` = `your-service-role-key`

Click **Save and Deploy**.

## Automatic Safe Fallback
- As soon as `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set, AlphaTails automatically reads and writes **100% to Supabase PostgreSQL**.
- Before those secrets are added, it safely continues using Cloudflare KV (`ALPHATAILS_KV`) so your live website never breaks!

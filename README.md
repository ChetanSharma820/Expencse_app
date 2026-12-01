# Personal Expense Tracker

Monthly expenses track karna, unused/wasteful subscriptions pakadna, aur category-wise budget manage karna — kahin se bhi access.

## Features
- **Authentication & Multi-User Isolation**: Supabase Auth (Email + Password) with Row Level Security (RLS) and automatic `profiles` sync.
- **Dashboard**: Summary stat cards (Spent this month, Budget left, Unused/month, Top category), 80%+ budget alerts, Category Pie Chart, 6-Month Bar Chart, and 50/30/20 Need/Want/Subscription split.
- **Unused Subscription Detector**: Flags recurring expenses unused for 15 / 30 / 60 days, calculates monthly & yearly savings, and includes a 1-click **Used today** reset.
- **Monthly Expense Sheet**: Add, Edit, Delete, Search, Month filter, and CSV Export.
- **Category Budgets**: Set, update, and remove monthly limits with color-coded progress bars (green <80%, amber 80-100%, red >100%).
- **Production Ready**: SPA `_redirects` for Cloudflare Pages, GitHub Actions CI build check, and weekly Supabase keep-alive ping.

## Tech Stack
- **Frontend**: React 18 + Vite + React Router + Recharts
- **Database & Auth**: Supabase (Postgres + Row Level Security)
- **Hosting**: Cloudflare Pages (or Vercel)
- **CI/CD**: GitHub Actions

## Local Setup (Run on Your Machine)

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://kgsxknlrkmwawerfpbjz.supabase.co
   VITE_SUPABASE_ANON_KEY=your_publishable_or_anon_key
   ```

3. **Set up Supabase Database**
   - Open Supabase Dashboard -> **SQL Editor** -> **New query**
   - Copy and run the full contents of `supabase/schema.sql`
   - Go to **Authentication** -> **Users** -> **Add user** (tick **Auto Confirm User**) to create your account(s).
   - Once accounts are created, turn off public signups under **Authentication** -> **Providers / Settings** -> **Allow new users to sign up** (OFF).

4. **Start local dev server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173`.

5. **Production build check**
   ```bash
   npm run build
   npm run preview
   ```

## Production Deployment (Cloudflare Pages)

1. Push this repo to GitHub (`main` branch).
2. In Cloudflare Dashboard -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git** -> select `Expencse_app`.
3. Build settings:
   - **Framework preset**: Vite
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Add **Environment variables** in Cloudflare Pages Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. After deploy, copy your live `*.pages.dev` URL and add it to **Supabase -> Authentication -> URL Configuration** (`Site URL` and `Redirect URLs`).
6. In GitHub repo **Settings -> Secrets and variables -> Actions**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` so GitHub Actions (`build.yml` and `keepalive.yml`) can run.

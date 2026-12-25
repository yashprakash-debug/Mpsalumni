# Mother's Public School Alumni Network — Deployment & Setup Guide

**Independent Alumni Networking Initiative**  
Badaun Road, Maheshpura Crossing, Bareilly, Uttar Pradesh, India  
*One School. Every Generation. Connected Forever.*

---

## 1. Prerequisites
- A [Supabase](https://supabase.com) account and project (PostgreSQL + Auth + Storage + Realtime)
- Node.js 20+ for local development or running `server.ts`
- A [Vercel](https://vercel.com) account for deployment

---

## 2. Database Setup (Supabase SQL Migrations)
1. Open your Supabase Dashboard → **SQL Editor**.
2. Copy the contents of `supabase/migrations/001_initial_schema.sql` and click **Run**.
3. Verify that all tables were created with Row Level Security enabled:
   - `profiles` (minimum passing year `2016`)
   - `admin_users`
   - `connection_requests`
   - `connections`
   - `conversations`
   - `conversation_members`
   - `messages`
   - `alumni_updates`
   - `content_reports`
   - `contact_messages`
4. Verify Storage buckets `avatars` and `memories` exist under **Storage**.

---

## 3. Authentication Configuration (Google OAuth Only)
1. In Google Cloud Console → **APIs & Services → Credentials**, create an OAuth 2.0 Client ID (Web application).
2. Add `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` as an Authorized Redirect URI.
3. In Supabase Dashboard → **Authentication → Providers → Google**, enable Google and paste your Client ID and Client Secret. Disable the **Email** provider so only Google Sign-In is active.
4. In Supabase Dashboard → **Authentication → URL Configuration**, add your app domain (`https://your-app-domain/**`) to **Redirect URLs**.
5. After signing in with Google, students complete a simple 5-field profile form on `/join` (auto-filled with their Google name and optional photo) and enter `PENDING` status until approved by an admin.

---

## 4. Environment Variables
Copy `.env.example` to `.env` locally (never commit `.env` to Git):

```env
# Safe browser-side public values
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_PUBLIC_KEY"

# Server-only secrets (NEVER add VITE_ prefix to SERVICE_ROLE!)
SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_PUBLIC_KEY"
SUPABASE_SERVICE_ROLE_KEY="YOUR_SUPABASE_SERVICE_ROLE_KEY"
PORT="3000"
```

---

## 5. Creating the First Super-Admin Securely
1. Open the app, click **Join Network**, sign in with Google, and submit your basic school details.
2. Open Supabase Dashboard → **SQL Editor**.
3. Run `supabase/migrations/002_bootstrap_super_admin.sql` after replacing `YOUR_ADMIN_EMAIL@gmail.com` with your exact Google email.
4. Refresh the site—**Admin** appears in the top navigation bar so you can approve or reject student registrations.

---

## 6. Security Summary
- Row Level Security (RLS) is enabled on all 10 tables.
- Authentication uses Google OAuth via Supabase Auth only (no passwords stored or collected anywhere).
- Database trigger `trg_protect_profile_cols` prevents non-admins from changing `status`, `is_featured`, or review fields.
- `SUPABASE_SERVICE_ROLE_KEY` stays strictly on the server inside `server.ts`.

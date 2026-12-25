export function SetupGuidePage() {
  return (
    <div className="animate-fade-in max-w-4xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
      <p className="text-xs font-semibold text-[#7D6122]">Deployment &amp; Configuration</p>
      <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold text-[#0F213B]">
        Supabase &amp; Google Sign-In Setup Guide
      </h1>
      <p className="mt-4 text-sm sm:text-base text-[#526072] leading-relaxed">
        Follow these steps to connect your Supabase PostgreSQL database, enable Google OAuth
        sign-in, create your super-admin account, and deploy to Vercel.
      </p>

      <div className="mt-10 space-y-10 border-t border-[#E2E6EC] pt-10 text-sm text-[#2E3C4F] leading-relaxed">
        <section>
          <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
            1. Run the Database Schema
          </h2>
          <ol className="mt-3 list-decimal list-inside space-y-2">
            <li>Open your Supabase Dashboard → <strong>SQL Editor</strong>.</li>
            <li>Paste the contents of <code className="font-mono text-xs bg-[#F5F6F8] px-1.5 py-0.5">supabase/migrations/001_initial_schema.sql</code> and click <strong>Run</strong>.</li>
            <li>This creates all tables, Row Level Security policies, Realtime publication, and Storage buckets (<code className="font-mono text-xs">avatars</code>, <code className="font-mono text-xs">memories</code>).</li>
          </ol>
        </section>

        <section>
          <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
            2. Enable Google Sign-In Only
          </h2>
          <ol className="mt-3 list-decimal list-inside space-y-2">
            <li>In Google Cloud Console → <strong>APIs &amp; Services → Credentials</strong>, create an <strong>OAuth 2.0 Client ID</strong> (Web application).</li>
            <li>Add your Supabase callback URL as an <strong>Authorized redirect URI</strong>: <code className="font-mono text-xs bg-[#F5F6F8] px-1.5 py-0.5">https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback</code>.</li>
            <li>In Supabase Dashboard → <strong>Authentication → Providers → Google</strong>, enable Google and paste your Client ID and Client Secret. (You can disable the <strong>Email</strong> provider so only Google Sign-In is active.)</li>
            <li>In Supabase Dashboard → <strong>Authentication → URL Configuration</strong>, set your <strong>Site URL</strong> and add your app URLs with <code className="font-mono text-xs">/**</code> under <strong>Redirect URLs</strong> (e.g., <code className="font-mono text-xs">https://your-app-domain/**</code>).</li>
          </ol>
        </section>

        <section>
          <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
            3. Configure Environment Variables
          </h2>
          <p className="mt-2">
            In AI Studio, open <strong>Settings → Secrets</strong> (or copy <code className="font-mono text-xs bg-[#F5F6F8] px-1.5 py-0.5">.env.example</code> to <code className="font-mono text-xs bg-[#F5F6F8] px-1.5 py-0.5">.env</code> locally / add them in Vercel Environment Variables) and set these keys from <strong>Supabase Dashboard → Project Settings → API</strong>:
          </p>
          <pre className="mt-3 p-4 bg-[#0F213B] text-[#E4E9F0] text-xs font-mono overflow-x-auto leading-relaxed">
{`SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
SUPABASE_ANON_KEY="your-anon-public-key"
SUPABASE_SERVICE_ROLE_KEY="your-server-only-service-role-key"`}
          </pre>
          <p className="mt-2 text-xs text-[#526072]">
            The app also accepts <code className="font-mono">VITE_SUPABASE_URL</code> and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>. Never prefix <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> with <code className="font-mono">VITE_</code>—it is used strictly inside <code className="font-mono">server.ts</code> for privileged admin actions.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
            4. Create the First Super-Admin Account
          </h2>
          <ol className="mt-3 list-decimal list-inside space-y-2">
            <li>Open the app, click <strong>Join Network</strong>, sign in with your Google account, and submit the 5 basic school details.</li>
            <li>In Supabase SQL Editor, run <code className="font-mono text-xs bg-[#F5F6F8] px-1.5 py-0.5">supabase/migrations/002_bootstrap_super_admin.sql</code> after replacing <code className="font-mono text-xs">YOUR_ADMIN_EMAIL@gmail.com</code> with your exact Google email.</li>
            <li>Refresh the site—you now have access to <strong>Admin</strong> in the navigation bar to approve or reject registrations.</li>
          </ol>
        </section>

        <section>
          <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
            5. Deploy to Vercel
          </h2>
          <ol className="mt-3 list-decimal list-inside space-y-2">
            <li>Push this repository to GitHub and import it in Vercel.</li>
            <li>Add <code className="font-mono text-xs">VITE_SUPABASE_URL</code> and <code className="font-mono text-xs">VITE_SUPABASE_ANON_KEY</code> in Vercel Project Settings → Environment Variables, and redeploy.</li>
            <li>Add your final Vercel domain to Supabase <strong>Redirect URLs</strong> so Google Sign-In returns users cleanly to your site.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}

import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

let cachedAdminKey = '';
let cachedAdminClient: SupabaseClient | null = null;

function isConfiguredUrl(val: string): boolean {
  if (!val || val.includes('YOUR_PROJECT_REF')) return false;
  try {
    const u = new URL(val);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function getSupabaseAdmin(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const ready =
    isConfiguredUrl(url) &&
    Boolean(key) &&
    !key.includes('YOUR_SUPABASE_SERVICE_ROLE_KEY');

  if (!ready) {
    cachedAdminKey = '';
    cachedAdminClient = null;
    return null;
  }

  const fingerprint = `${url}|${key}`;
  if (!cachedAdminClient || cachedAdminKey !== fingerprint) {
    cachedAdminKey = fingerprint;
    cachedAdminClient = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return cachedAdminClient;
}

interface AdminRequest extends Request {
  authUser?: User;
  adminRole?: 'ADMIN' | 'SUPER_ADMIN';
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

async function requireAdmin(req: AdminRequest, res: Response, next: NextFunction): Promise<void> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.status(503).json({
      error: 'Server-side admin service is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.',
    });
    return;
  }
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication token required.' });
    return;
  }

  try {
    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData.user) {
      res.status(401).json({ error: 'Invalid or expired session token.' });
      return;
    }

    const { data: adminRow, error: adminErr } = await admin
      .from('admin_users')
      .select('role')
      .eq('user_id', userData.user.id)
      .maybeSingle();

    if (adminErr || !adminRow) {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }

    req.authUser = userData.user;
    req.adminRole = adminRow.role as 'ADMIN' | 'SUPER_ADMIN';
    next();
  } catch (err) {
    console.error('Admin verification failed:', err);
    res.status(500).json({ error: 'Unable to verify administrator privileges.' });
  }
}

function requireSuperAdmin(req: AdminRequest, res: Response, next: NextFunction): void {
  if (req.adminRole !== 'SUPER_ADMIN') {
    res.status(403).json({ error: 'Super-admin privileges required for role management.' });
    return;
  }
  next();
}

const statusUpdateSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'DEACTIVATED']),
  rejection_reason: z.string().trim().max(500).optional().nullable(),
  is_featured: z.boolean().optional(),
});

const roleGrantSchema = z.object({
  email: z.string().trim().email('Valid email address required.'),
  role: z.enum(['ADMIN', 'SUPER_ADMIN']),
  notes: z.string().trim().max(300).optional().default(''),
});

const uuidSchema = z.string().uuid();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Security headers for non-embedding iframe compatibility
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Public non-sensitive configuration readiness check
app.get('/api/config/status', (_req, res) => {
  const pubUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const pubKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
  res.json({
    supabasePublicConfigured:
      isConfiguredUrl(pubUrl) && Boolean(pubKey) && !pubKey.includes('YOUR_SUPABASE_ANON_PUBLIC_KEY'),
    adminServiceConfigured: Boolean(getSupabaseAdmin()),
  });
});

// Returns only the browser-safe public Supabase URL and anon key from runtime env.
// Never exposes SUPABASE_SERVICE_ROLE_KEY.
app.get('/api/config/public', (_req, res) => {
  const pubUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const pubKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  const valid =
    isConfiguredUrl(pubUrl) && Boolean(pubKey) && !pubKey.includes('YOUR_SUPABASE_ANON_PUBLIC_KEY');
  if (!valid) {
    res.json({ configured: false, url: null, anonKey: null });
    return;
  }
  res.json({ configured: true, url: pubUrl, anonKey: pubKey });
});

// Server-side verified admin dashboard overview & analytics
app.get('/api/admin/overview', requireAdmin, async (_req: AdminRequest, res: Response) => {
  try {
    const admin = getSupabaseAdmin()!;
    const [profilesRes, reportsRes, connectionsRes] = await Promise.all([
      admin.from('profiles').select('id, status, passing_year, is_featured'),
      admin.from('content_reports').select('id', { count: 'exact', head: true }).eq('status', 'OPEN'),
      admin.from('connections').select('id', { count: 'exact', head: true }),
    ]);

    if (profilesRes.error) {
      throw profilesRes.error;
    }

    const profiles = profilesRes.data || [];
    const batchCounts = new Map<number, number>();
    let approvedAlumni = 0;
    let pendingApplications = 0;
    let rejectedOrDeactivated = 0;

    for (const p of profiles) {
      if (p.status === 'APPROVED') {
        approvedAlumni += 1;
        batchCounts.set(p.passing_year, (batchCounts.get(p.passing_year) || 0) + 1);
      } else if (p.status === 'PENDING') {
        pendingApplications += 1;
      } else {
        rejectedOrDeactivated += 1;
      }
    }

    const batchBreakdown = Array.from(batchCounts.entries())
      .map(([year, count]) => ({ year, count }))
      .sort((a, b) => b.year - a.year)
      .slice(0, 12);

    res.json({
      totalUsers: profiles.length,
      approvedAlumni,
      pendingApplications,
      rejectedOrDeactivated,
      openReports: reportsRes.count ?? 0,
      totalConnections: connectionsRes.count ?? 0,
      batchBreakdown,
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Unable to load dashboard statistics.' });
  }
});

// Update profile approval/rejection/featured state (server-verified admin only)
app.patch('/api/admin/profiles/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
  const idCheck = uuidSchema.safeParse(req.params.id);
  if (!idCheck.success) {
    res.status(400).json({ error: 'Invalid profile ID.' });
    return;
  }
  const parsed = statusUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payload.' });
    return;
  }

  try {
    const updatePayload: Record<string, unknown> = {
      status: parsed.data.status,
      reviewed_by: req.authUser!.id,
      reviewed_at: new Date().toISOString(),
    };
    if (parsed.data.rejection_reason !== undefined) {
      updatePayload.rejection_reason = parsed.data.rejection_reason || null;
    }
    if (parsed.data.is_featured !== undefined) {
      updatePayload.is_featured = parsed.data.is_featured;
    }

    const { data, error } = await getSupabaseAdmin()!
      .from('profiles')
      .update(updatePayload)
      .eq('id', idCheck.data)
      .select('*')
      .single();

    if (error) throw error;
    res.json({ profile: data });
  } catch (err) {
    console.error('Admin profile update error:', err);
    res.status(500).json({ error: 'Unable to update alumni profile.' });
  }
});

// Delete a fake, duplicate, or inappropriate profile
app.delete('/api/admin/profiles/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
  const idCheck = uuidSchema.safeParse(req.params.id);
  if (!idCheck.success) {
    res.status(400).json({ error: 'Invalid profile ID.' });
    return;
  }
  if (idCheck.data === req.authUser!.id) {
    res.status(400).json({ error: 'You cannot delete your own administrator account.' });
    return;
  }

  try {
    const admin = getSupabaseAdmin()!;
    const { data: targetAdmin } = await admin
      .from('admin_users')
      .select('role')
      .eq('user_id', idCheck.data)
      .maybeSingle();

    if (targetAdmin && req.adminRole !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Only a super-admin can delete another administrator account.' });
      return;
    }

    const { error } = await admin.from('profiles').delete().eq('id', idCheck.data);
    if (error) throw error;
    res.json({ deleted: true });
  } catch (err) {
    console.error('Admin delete profile error:', err);
    res.status(500).json({ error: 'Unable to delete profile.' });
  }
});

// List admin users (with emails resolved safely server-side)
app.get('/api/admin/roles', requireAdmin, async (_req: AdminRequest, res: Response) => {
  try {
    const adminClient = getSupabaseAdmin()!;
    const { data: admins, error } = await adminClient
      .from('admin_users')
      .select('user_id, role, granted_by, notes, created_at')
      .order('created_at', { ascending: true });
    if (error) throw error;

    const userIds = (admins || []).map((a) => a.user_id);
    const { data: profiles } = userIds.length
      ? await adminClient.from('profiles').select('id, full_name').in('id', userIds)
      : { data: [] };

    const profileMap = new Map<string, string>();
    for (const p of profiles || []) {
      profileMap.set(p.id, p.full_name);
    }

    const enriched = await Promise.all(
      (admins || []).map(async (admin) => {
        const { data: userRes } = await adminClient.auth.admin.getUserById(admin.user_id);
        return {
          ...admin,
          email: userRes.user?.email || '',
          full_name: profileMap.get(admin.user_id) || 'Administrator',
        };
      })
    );

    res.json({ admins: enriched });
  } catch (err) {
    console.error('Admin list roles error:', err);
    res.status(500).json({ error: 'Unable to fetch administrator list.' });
  }
});

// Grant or update admin role (SUPER_ADMIN only)
app.post('/api/admin/roles', requireAdmin, requireSuperAdmin, async (req: AdminRequest, res: Response) => {
  const parsed = roleGrantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid role request.' });
    return;
  }

  try {
    const adminClient = getSupabaseAdmin()!;
    const { data: usersList, error: listErr } = await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listErr) throw listErr;

    const matchedUser = usersList.users.find(
      (u) => (u.email || '').toLowerCase() === parsed.data.email.toLowerCase()
    );
    if (!matchedUser) {
      res.status(404).json({
        error: 'No user account found with that email. They must register first before being granted admin access.',
      });
      return;
    }

    const { data, error } = await adminClient
      .from('admin_users')
      .upsert(
        {
          user_id: matchedUser.id,
          role: parsed.data.role,
          granted_by: req.authUser!.id,
          notes: parsed.data.notes,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single();

    if (error) throw error;
    res.json({ admin: data });
  } catch (err) {
    console.error('Grant admin role error:', err);
    res.status(500).json({ error: 'Unable to update administrator role.' });
  }
});

// Revoke admin role (SUPER_ADMIN only; cannot revoke self)
app.delete('/api/admin/roles/:userId', requireAdmin, requireSuperAdmin, async (req: AdminRequest, res: Response) => {
  const idCheck = uuidSchema.safeParse(req.params.userId);
  if (!idCheck.success) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }
  if (idCheck.data === req.authUser!.id) {
    res.status(400).json({ error: 'You cannot revoke your own super-admin access.' });
    return;
  }

  try {
    const { error } = await getSupabaseAdmin()!.from('admin_users').delete().eq('user_id', idCheck.data);
    if (error) throw error;
    res.json({ revoked: true });
  } catch (err) {
    console.error('Revoke admin role error:', err);
    res.status(500).json({ error: 'Unable to revoke administrator role.' });
  }
});

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mother's Public School Alumni Network running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

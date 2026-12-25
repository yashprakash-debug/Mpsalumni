import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Shield, Star, Trash2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { adminApiFetch } from '../lib/supabase.ts';
import {
  createAlumniUpdate,
  deleteAlumniUpdate,
  fetchAdminContactMessages,
  fetchAdminContentReports,
  fetchAllAlumniUpdates,
  fetchAllProfilesForAdmin,
  resolveContentReport,
  toggleContactMessageResolved,
} from '../lib/data.ts';
import type {
  AdminDashboardMetrics,
  AdminRole,
  AdminUserRecord,
  AlumniProfile,
  AlumniUpdate,
  ContactMessage,
  ContentReport,
  ProfileStatus,
  UpdateCategory,
} from '../types/alumni.ts';
import { Avatar } from '../components/Avatar.tsx';

interface AdminDashboardPageProps {
  onNavigate: (path: string) => void;
}

type AdminTab = 'pending' | 'alumni' | 'updates' | 'reports' | 'inquiries' | 'roles';

export function AdminDashboardPage({ onNavigate }: AdminDashboardPageProps) {
  const { user, adminRole, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<AdminTab>('pending');
  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [profiles, setProfiles] = useState<AlumniProfile[]>([]);
  const [updates, setUpdates] = useState<AlumniUpdate[]>([]);
  const [reports, setReports] = useState<ContentReport[]>([]);
  const [inquiries, setInquiries] = useState<ContactMessage[]>([]);
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Update composer
  const [updTitle, setUpdTitle] = useState('');
  const [updCategory, setUpdCategory] = useState<UpdateCategory>('Announcement');
  const [updSummary, setUpdSummary] = useState('');

  // Role grant form
  const [grantEmail, setGrantEmail] = useState('');
  const [grantRole, setGrantRole] = useState<AdminRole>('ADMIN');
  const [grantNotes, setGrantNotes] = useState('');

  const loadAll = useCallback(async () => {
    if (!user || !adminRole) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [allProfiles, allUpdates, allReports, allInquiries] = await Promise.all([
        fetchAllProfilesForAdmin(),
        fetchAllAlumniUpdates(true),
        fetchAdminContentReports(),
        fetchAdminContactMessages(),
      ]);
      setProfiles(allProfiles);
      setUpdates(allUpdates);
      setReports(allReports);
      setInquiries(allInquiries);

      // Try server-verified overview & admin list (requires SUPABASE_SERVICE_ROLE_KEY on server)
      try {
        const [ov, roleRes] = await Promise.all([
          adminApiFetch<AdminDashboardMetrics>('/api/admin/overview'),
          adminApiFetch<{ admins: AdminUserRecord[] }>('/api/admin/roles'),
        ]);
        setMetrics(ov);
        setAdmins(roleRes.admins || []);
      } catch {
        // Compute fallback summary directly from authorized RLS query
        const batchCounts = new Map<number, number>();
        let approved = 0;
        let pending = 0;
        let other = 0;
        for (const p of allProfiles) {
          if (p.status === 'APPROVED') {
            approved += 1;
            batchCounts.set(p.passing_year, (batchCounts.get(p.passing_year) || 0) + 1);
          } else if (p.status === 'PENDING') {
            pending += 1;
          } else {
            other += 1;
          }
        }
        setMetrics({
          totalUsers: allProfiles.length,
          approvedAlumni: approved,
          pendingApplications: pending,
          rejectedOrDeactivated: other,
          openReports: allReports.filter((r) => r.status === 'OPEN').length,
          totalConnections: 0,
          batchBreakdown: Array.from(batchCounts.entries())
            .map(([year, count]) => ({ year, count }))
            .sort((a, b) => b.year - a.year)
            .slice(0, 10),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console data.');
    } finally {
      setLoading(false);
    }
  }, [user, adminRole]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
        <div className="h-64 bg-[#F5F6F8] border border-[#E2E6EC] animate-pulse" />
      </div>
    );
  }

  if (!user || !adminRole) {
    return (
      <div className="max-w-xl mx-auto px-5 sm:px-8 py-20 text-center">
        <Shield className="w-8 h-8 text-[#7D6122] mx-auto" />
        <h1 className="mt-4 font-serif text-3xl font-semibold text-[#0F213B]">
          Administrator access required
        </h1>
        <p className="mt-2 text-sm text-[#526072]">
          This console is restricted to verified administrators listed in{' '}
          <code className="font-mono text-xs bg-[#F5F6F8] px-1.5 py-0.5">admin_users</code>.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {!user ? (
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="px-6 py-3 text-sm font-semibold bg-[#0F213B] text-white cursor-pointer"
            >
              Sign In
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onNavigate('/setup')}
            className="px-5 py-3 text-sm font-semibold border border-[#CBD3DE] text-[#0F213B] cursor-pointer"
          >
            First Super-Admin Setup Guide
          </button>
        </div>
      </div>
    );
  }

  const updateStatus = async (
    profileId: string,
    status: ProfileStatus,
    extra?: { is_featured?: boolean; rejection_reason?: string | null }
  ) => {
    setBusyId(profileId);
    setError(null);
    setNotice(null);
    try {
      await adminApiFetch(`/api/admin/profiles/${profileId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...extra }),
      });
      setNotice(`Profile updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setBusyId(null);
    }
  };

  const deleteProfile = async (profileId: string) => {
    setBusyId(profileId);
    setPendingDeleteId(null);
    setError(null);
    try {
      await adminApiFetch(`/api/admin/profiles/${profileId}`, { method: 'DELETE' });
      setNotice('Profile permanently removed.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete profile.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    try {
      await createAlumniUpdate(user.id, {
        title: updTitle.trim(),
        category: updCategory,
        summary: updSummary.trim(),
        is_published: true,
      });
      setUpdTitle('');
      setUpdSummary('');
      setNotice('Update published to the homepage.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish update.');
    }
  };

  const handleGrantRole = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await adminApiFetch('/api/admin/roles', {
        method: 'POST',
        body: JSON.stringify({
          email: grantEmail.trim(),
          role: grantRole,
          notes: grantNotes.trim(),
        }),
      });
      setGrantEmail('');
      setGrantNotes('');
      setNotice('Administrator role saved.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to grant role.');
    }
  };

  const handleRevokeRole = async (userId: string) => {
    setError(null);
    try {
      await adminApiFetch(`/api/admin/roles/${userId}`, { method: 'DELETE' });
      setNotice('Administrator role revoked.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke role.');
    }
  };

  const pendingList = profiles.filter((p) => p.status === 'PENDING');
  const filteredAll = profiles.filter((p) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      p.full_name.toLowerCase().includes(q) ||
      String(p.passing_year).includes(q) ||
      p.current_city.toLowerCase().includes(q) ||
      p.status.toLowerCase().includes(q)
    );
  });

  const maxBatch = Math.max(1, ...(metrics?.batchBreakdown.map((b) => b.count) || [1]));

  return (
    <div className="animate-fade-in max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
        <div>
          <p className="text-xs font-semibold text-[#7D6122]">
            Administration
            <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
            <span className="text-[#526072] font-normal">{adminRole === 'SUPER_ADMIN' ? 'Super Admin' : 'Moderator'}</span>
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#0F213B]">
            Admin Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="px-4 py-2 text-xs font-semibold border border-[#CBD3DE] text-[#0F213B] hover:border-[#0F213B] cursor-pointer"
        >
          Refresh data
        </button>
      </div>

      {/* KPI Strip */}
      <div className="mt-8 grid grid-cols-2 lg:grid-cols-5 border border-[#E2E6EC] divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EC] bg-white">
        {[
          { label: 'Registered Users', val: metrics?.totalUsers ?? 0 },
          { label: 'Approved Alumni', val: metrics?.approvedAlumni ?? 0 },
          { label: 'Pending Review', val: metrics?.pendingApplications ?? 0 },
          { label: 'Open Reports', val: metrics?.openReports ?? 0 },
          { label: 'Total Connections', val: metrics?.totalConnections ?? 0 },
        ].map((kpi) => (
          <div key={kpi.label} className="p-5">
            <p className="text-xs text-[#526072]">{kpi.label}</p>
            <p className="mt-1 font-serif text-3xl font-semibold text-[#0F213B] tabular-nums">
              {loading ? '—' : kpi.val.toLocaleString('en-IN')}
            </p>
          </div>
        ))}
      </div>

      {/* Batch Analytics */}
      {metrics && metrics.batchBreakdown.length > 0 ? (
        <div className="mt-6 bg-[#F5F6F8] border border-[#E2E6EC] p-6">
          <h2 className="font-serif text-xl font-semibold text-[#0F213B] mb-4">
            Approved Alumni by Passing Year
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
            {metrics.batchBreakdown.map((b) => (
              <div key={b.year}>
                <div className="flex justify-between text-xs text-[#2E3C4F] tabular-nums mb-1">
                  <span className="font-medium">{b.year}</span>
                  <span>{b.count}</span>
                </div>
                <div className="h-2 bg-[#DCE1E9] overflow-hidden">
                  <div
                    className="h-full bg-[#0F213B]"
                    style={{ width: `${Math.max(8, Math.round((b.count / maxBatch) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="mt-6 px-4 py-3 text-sm text-[#8B1E1E] bg-[#FDF2F2] border border-[#EBC7C7]">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="mt-6 px-4 py-3 text-sm text-[#1E4620] bg-[#F2F8F3] border border-[#C6DFC8]">
          {notice}
        </div>
      ) : null}

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-1 p-1 bg-[#F5F6F8] border border-[#E2E6EC] w-fit">
        {(
          [
            { key: 'pending', label: `Pending (${pendingList.length})` },
            { key: 'alumni', label: `All Profiles (${profiles.length})` },
            { key: 'updates', label: `Updates (${updates.length})` },
            { key: 'reports', label: `Reports (${reports.length})` },
            { key: 'inquiries', label: `Inquiries (${inquiries.length})` },
            { key: 'roles', label: 'Admin Roles' },
          ] as Array<{ key: AdminTab; label: string }>
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-2 text-xs font-semibold tabular-nums cursor-pointer whitespace-nowrap ${
              tab === t.key ? 'bg-white text-[#0F213B] shadow-xs' : 'text-[#526072] hover:text-[#0F213B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {tab === 'pending' ? (
          pendingList.length > 0 ? (
            <div className="divide-y divide-[#E2E6EC] border border-[#E2E6EC] bg-white">
              {pendingList.map((p) => (
                <div key={p.id} className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="flex items-start gap-4 min-w-0">
                    <Avatar name={p.full_name} src={p.avatar_url} size="md" />
                    <div className="min-w-0">
                      <p className="font-serif text-xl font-semibold text-[#0F213B]">
                        {p.full_name}
                      </p>
                      <p className="text-xs text-[#526072] tabular-nums">
                        Batch of {p.passing_year} · {p.class_name} · {p.current_city}, {p.country}
                      </p>
                      <p className="mt-1 text-xs text-[#3E4C5E]">
                        {[p.profession, p.college, p.current_education].filter(Boolean).join(' · ')}
                      </p>
                      {p.bio ? <p className="mt-2 text-xs text-[#526072] max-w-2xl">{p.bio}</p> : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => updateStatus(p.id, 'APPROVED', { rejection_reason: null })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F213B] text-white cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() =>
                        updateStatus(p.id, 'REJECTED', {
                          rejection_reason: 'Unable to verify school batch details. Please contact us.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#CBD3DE] text-[#8B1E1E] hover:border-[#8B1E1E] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="border border-[#E2E6EC] bg-[#F5F6F8] p-12 text-center text-sm text-[#526072]">
              No pending alumni applications waiting for review.
            </div>
          )
        ) : null}

        {tab === 'alumni' ? (
          <div className="space-y-4">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, passing year, city, or status..."
              className="w-full max-w-md px-3.5 py-2.5 text-sm border border-[#CBD3DE] bg-white focus:border-[#0F213B] focus:outline-none"
            />
            <div className="overflow-x-auto border border-[#E2E6EC] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F5F6F8] border-b border-[#E2E6EC] text-xs font-semibold text-[#526072]">
                  <tr>
                    <th className="px-4 py-3">Alumnus</th>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFF4]">
                  {filteredAll.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-medium text-[#0F213B]">{p.full_name}</td>
                      <td className="px-4 py-3 tabular-nums text-[#526072]">{p.passing_year}</td>
                      <td className="px-4 py-3 text-[#526072]">{p.current_city}</td>
                      <td className="px-4 py-3 text-xs font-medium text-[#2E3C4F]">
                        {p.status}
                        {p.is_featured ? ' · Featured' : ''}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateStatus(p.id, p.status, { is_featured: !p.is_featured })
                            }
                            className="p-1.5 text-[#7D6122] hover:bg-[#FBF8F1] cursor-pointer"
                            title={p.is_featured ? 'Unfeature' : 'Feature on homepage'}
                          >
                            <Star className={`w-4 h-4 ${p.is_featured ? 'fill-[#B08D3E]' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateStatus(p.id, p.status === 'APPROVED' ? 'DEACTIVATED' : 'APPROVED')
                            }
                            className="px-2.5 py-1 text-xs border border-[#CBD3DE] text-[#0F213B] cursor-pointer"
                          >
                            {p.status === 'APPROVED' ? 'Deactivate' : 'Approve'}
                          </button>
                          {pendingDeleteId === p.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() => deleteProfile(p.id)}
                                className="px-2 py-1 text-xs font-semibold bg-[#8B1E1E] text-white cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(null)}
                                className="px-2 py-1 text-xs border border-[#CBD3DE] text-[#526072] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(p.id)}
                              className="p-1.5 text-[#8B1E1E] hover:bg-[#FDF2F2] cursor-pointer"
                              title="Delete profile"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {tab === 'updates' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handlePublishUpdate}
              className="lg:col-span-5 bg-white border border-[#E2E6EC] p-6 space-y-4 h-fit"
            >
              <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">Publish Update</h2>
              <input
                type="text"
                required
                value={updTitle}
                onChange={(e) => setUpdTitle(e.target.value)}
                placeholder="Announcement title"
                className="w-full px-3.5 py-2.5 text-sm border border-[#CBD3DE]"
              />
              <select
                value={updCategory}
                onChange={(e) => setUpdCategory(e.target.value as UpdateCategory)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#CBD3DE] bg-white"
              >
                <option value="Announcement">Announcement</option>
                <option value="Reunion">Reunion</option>
                <option value="Milestone">Milestone</option>
                <option value="Memory">Memory</option>
              </select>
              <textarea
                rows={4}
                required
                value={updSummary}
                onChange={(e) => setUpdSummary(e.target.value)}
                placeholder="Write a concise update for alumni..."
                className="w-full px-3.5 py-2.5 text-sm border border-[#CBD3DE]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white cursor-pointer"
              >
                Publish Update
              </button>
            </form>

            <div className="lg:col-span-7 divide-y divide-[#E2E6EC] border border-[#E2E6EC] bg-white">
              {updates.length > 0 ? (
                updates.map((u) => (
                  <div key={u.id} className="p-5 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#7D6122] font-medium">
                        {u.category} · {new Date(u.created_at).toLocaleDateString('en-IN')}
                      </p>
                      <h3 className="mt-1 font-serif text-xl font-semibold text-[#0F213B]">
                        {u.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#526072]">{u.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteAlumniUpdate(u.id);
                        loadAll();
                      }}
                      className="p-1.5 text-[#8B1E1E] hover:bg-[#FDF2F2] cursor-pointer"
                      title="Delete update"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              ) : (
                <div className="p-10 text-center text-sm text-[#526072]">No updates published yet.</div>
              )}
            </div>
          </div>
        ) : null}

        {tab === 'reports' ? (
          <div className="divide-y divide-[#E2E6EC] border border-[#E2E6EC] bg-white">
            {reports.length > 0 ? (
              reports.map((r) => (
                <div key={r.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#7D6122]">
                      {r.status} · {new Date(r.created_at).toLocaleDateString('en-IN')}
                    </p>
                    <p className="mt-1 text-sm text-[#122033]">{r.reason}</p>
                  </div>
                  {r.status === 'OPEN' ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await resolveContentReport(r.id, 'RESOLVED');
                          loadAll();
                        }}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-[#0F213B] text-white cursor-pointer"
                      >
                        Mark Resolved
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await resolveContentReport(r.id, 'DISMISSED');
                          loadAll();
                        }}
                        className="px-3.5 py-1.5 text-xs border border-[#CBD3DE] text-[#526072] cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  ) : null}
                </div>
              ))
            ) : (
              <div className="p-10 text-center text-sm text-[#526072]">No content reports submitted.</div>
            )}
          </div>
        ) : null}

        {tab === 'inquiries' ? (
          <div className="divide-y divide-[#E2E6EC] border border-[#E2E6EC] bg-white">
            {inquiries.length > 0 ? (
              inquiries.map((m) => (
                <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#7D6122] font-medium">
                      {m.resolved ? 'Resolved' : 'Open'} · {new Date(m.created_at).toLocaleDateString('en-IN')}
                    </p>
                    <h3 className="mt-1 text-sm font-semibold text-[#0F213B]">{m.subject}</h3>
                    <p className="text-xs text-[#526072]">
                      {m.name} ({m.email}){m.passing_year ? ` · Batch ${m.passing_year}` : ''}
                    </p>
                    <p className="mt-2 text-sm text-[#2E3C4F]">{m.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleContactMessageResolved(m.id, !m.resolved);
                      loadAll();
                    }}
                    className="px-3.5 py-1.5 text-xs border border-[#CBD3DE] text-[#0F213B] cursor-pointer shrink-0"
                  >
                    {m.resolved ? 'Reopen' : 'Mark Resolved'}
                  </button>
                </div>
              ))
            ) : (
              <div className="p-10 text-center text-sm text-[#526072]">No contact messages received.</div>
            )}
          </div>
        ) : null}

        {tab === 'roles' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 border border-[#E2E6EC] bg-white divide-y divide-[#ECEFF4]">
              {admins.length > 0 ? (
                admins.map((a) => (
                  <div key={a.user_id} className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#0F213B]">
                        {a.full_name} · <span className="text-[#7D6122]">{a.role}</span>
                      </p>
                      <p className="text-xs text-[#526072]">{a.email || a.user_id}</p>
                    </div>
                    {adminRole === 'SUPER_ADMIN' && a.user_id !== user.id ? (
                      <button
                        type="button"
                        onClick={() => handleRevokeRole(a.user_id)}
                        className="px-3 py-1.5 text-xs border border-[#CBD3DE] text-[#8B1E1E] cursor-pointer"
                      >
                        Revoke
                      </button>
                    ) : null}
                  </div>
                ))
              ) : (
                <div className="p-6 text-xs text-[#526072]">
                  Configure <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> on the server
                  to view and manage administrator roles.
                </div>
              )}
            </div>

            {adminRole === 'SUPER_ADMIN' ? (
              <form
                onSubmit={handleGrantRole}
                className="lg:col-span-5 bg-white border border-[#E2E6EC] p-6 space-y-4 h-fit"
              >
                <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">Grant Admin Role</h2>
                <p className="text-xs text-[#526072]">
                  The alumnus must register first before being granted administrator privileges.
                </p>
                <input
                  type="email"
                  required
                  value={grantEmail}
                  onChange={(e) => setGrantEmail(e.target.value)}
                  placeholder="Account email address"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#CBD3DE]"
                />
                <select
                  value={grantRole}
                  onChange={(e) => setGrantRole(e.target.value as AdminRole)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#CBD3DE] bg-white"
                >
                  <option value="ADMIN">ADMIN (Moderator)</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                </select>
                <input
                  type="text"
                  value={grantNotes}
                  onChange={(e) => setGrantNotes(e.target.value)}
                  placeholder="Note (optional)"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#CBD3DE]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white cursor-pointer"
                >
                  Assign Role
                </button>
              </form>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

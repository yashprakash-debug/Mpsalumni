import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Flag, MessageSquare, UserCheck, UserMinus, UserPlus, X } from 'lucide-react';
import {
  acceptConnectionRequest,
  fetchPeerRelationship,
  fetchPublicProfile,
  removeConnection,
  sendConnectionRequest,
  submitReport,
  updateConnectionRequestStatus,
  type PeerRelationship,
} from '../lib/data.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { Avatar } from '../components/Avatar.tsx';
import type { AlumniProfile } from '../types/alumni.ts';

interface ProfileDetailPageProps {
  profileId: string;
  onNavigate: (path: string) => void;
}

export function ProfileDetailPage({ profileId, onNavigate }: ProfileDetailPageProps) {
  const { user, profile: myProfile } = useAuth();
  const [alumni, setAlumni] = useState<AlumniProfile | null>(null);
  const [relationship, setRelationship] = useState<PeerRelationship>({ state: 'none' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');

  const isApprovedMember = myProfile?.status === 'APPROVED';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicProfile(profileId);
      setAlumni(data);
      if (data && user && isApprovedMember) {
        const rel = await fetchPeerRelationship(user.id, data.id);
        setRelationship(rel);
      } else if (user && user.id === profileId) {
        setRelationship({ state: 'self' });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load alumni profile.');
    } finally {
      setLoading(false);
    }
  }, [profileId, user, isApprovedMember]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (action: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(successMessage);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReportSubmit = async () => {
    if (!user || !alumni) return;
    if (reportReason.trim().length < 5) {
      setError('Please describe the concern (at least 5 characters).');
      return;
    }
    await handleAction(async () => {
      await submitReport(user.id, reportReason, { profileId: alumni.id });
      setReportOpen(false);
      setReportReason('');
    }, 'Report submitted for administrator review.');
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-16">
        <div className="h-64 bg-[#F5F6F8] border border-[#E2E6EC] animate-pulse" />
      </div>
    );
  }

  if (!alumni) {
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#0F213B]">Profile not found</h1>
        <p className="mt-2 text-sm text-[#526072]">
          This alumni profile may still be pending review, deactivated, or removed.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/directory')}
          className="mt-6 px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white cursor-pointer"
        >
          Return to directory
        </button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <button
        type="button"
        onClick={() => onNavigate('/directory')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526072] hover:text-[#0F213B] mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Alumni Directory
      </button>

      {error ? (
        <div className="mb-6 px-4 py-3 text-sm text-[#8B1E1E] bg-[#FDF2F2] border border-[#EBC7C7]">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="mb-6 px-4 py-3 text-sm text-[#1E4620] bg-[#F2F8F3] border border-[#C6DFC8]">
          {notice}
        </div>
      ) : null}

      {/* Header Card */}
      <div className="bg-white border border-[#E2E6EC] p-6 sm:p-10">
        <div className="flex flex-col sm:flex-row sm:items-start gap-6 sm:gap-8">
          <Avatar name={alumni.full_name} src={alumni.avatar_url} size="xl" />

          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#7D6122] tabular-nums">
              Batch of {alumni.passing_year}
              <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
              <span className="text-[#526072] font-normal">{alumni.class_name}</span>
              <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
              <span className="text-[#526072] font-normal tabular-nums">
                {alumni.connection_count ?? 0} {(alumni.connection_count ?? 0) === 1 ? 'connection' : 'connections'}
              </span>
            </p>
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B] leading-tight">
              {alumni.full_name}
            </h1>
            {alumni.profession || alumni.industry ? (
              <p className="mt-1.5 text-base text-[#2E3C4F]">
                {[alumni.profession, alumni.industry].filter(Boolean).join(' · ')}
              </p>
            ) : null}
            <p className="mt-1 text-sm text-[#526072]">
              {[alumni.current_city, alumni.country].filter(Boolean).join(', ')}
            </p>

            {/* Action Buttons */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {relationship.state === 'self' ? (
                <button
                  type="button"
                  onClick={() => onNavigate('/edit-profile')}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors cursor-pointer"
                >
                  Edit my profile
                </button>
              ) : isApprovedMember && user ? (
                <>
                  {relationship.state === 'none' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction(async () => {
                          await sendConnectionRequest(user.id, alumni.id);
                        }, 'Connection request sent.')
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Connect
                    </button>
                  ) : null}

                  {relationship.state === 'outgoing_pending' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction(async () => {
                          await updateConnectionRequestStatus(relationship.requestId, 'CANCELLED');
                        }, 'Connection request cancelled.')
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold border border-[#CBD3DE] text-[#0F213B] hover:border-[#8B1E1E] hover:text-[#8B1E1E] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel pending request
                    </button>
                  ) : null}

                  {relationship.state === 'incoming_pending' ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(async () => {
                            await acceptConnectionRequest(relationship.requestId);
                          }, 'Connection accepted.')
                        }
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Accept request
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(async () => {
                            await updateConnectionRequestStatus(relationship.requestId, 'REJECTED');
                          }, 'Request declined.')
                        }
                        className="px-4 py-2.5 text-xs font-semibold border border-[#CBD3DE] text-[#526072] hover:border-[#8B1E1E] hover:text-[#8B1E1E] cursor-pointer"
                      >
                        Decline
                      </button>
                    </>
                  ) : null}

                  {relationship.state === 'connected' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/messages/${alumni.id}`)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Message
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(async () => {
                            await removeConnection(relationship.connectionId);
                          }, 'Connection removed.')
                        }
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[#CBD3DE] text-[#526072] hover:border-[#8B1E1E] hover:text-[#8B1E1E] cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        Remove connection
                      </button>
                    </>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => setReportOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs text-[#6B7A8F] hover:text-[#8B1E1E] cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Report
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate(user ? '/status' : '/join')}
                  className="px-5 py-2.5 text-xs font-semibold border border-[#0F213B] text-[#0F213B] hover:bg-[#0F213B] hover:text-white transition-colors cursor-pointer"
                >
                  {user ? 'Pending approval to connect' : 'Join to connect & message'}
                </button>
              )}
            </div>
          </div>
        </div>

        {reportOpen ? (
          <div className="mt-6 pt-6 border-t border-[#E2E6EC]">
            <label htmlFor="report_reason" className="block text-xs font-semibold text-[#0F213B] mb-2">
              Report an issue with this profile
            </label>
            <textarea
              id="report_reason"
              rows={2}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Explain why an administrator should review this profile..."
              className="w-full px-3.5 py-2 text-sm border border-[#CBD3DE] focus:border-[#0F213B] focus:outline-none"
            />
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleReportSubmit}
                className="px-4 py-2 text-xs font-semibold bg-[#8B1E1E] text-white cursor-pointer"
              >
                Submit report
              </button>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="text-xs text-[#526072] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {/* Details Grid */}
        <div className="mt-10 pt-8 border-t border-[#E2E6EC] grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-7">
            <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">About</h2>
            <p className="mt-3 text-sm text-[#3E4C5E] leading-relaxed whitespace-pre-line">
              {alumni.bio || 'This alumnus has not added a biography yet.'}
            </p>
          </div>

          <dl className="md:col-span-5 space-y-4 text-sm border-t md:border-t-0 md:border-l border-[#E2E6EC] pt-6 md:pt-0 md:pl-8">
            <div>
              <dt className="text-xs text-[#6B7A8F]">Education</dt>
              <dd className="mt-0.5 text-[#0F213B] font-medium">
                {alumni.current_education || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6B7A8F]">College / University</dt>
              <dd className="mt-0.5 text-[#0F213B] font-medium">{alumni.college || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6B7A8F]">Industry</dt>
              <dd className="mt-0.5 text-[#0F213B] font-medium">{alumni.industry || '—'}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

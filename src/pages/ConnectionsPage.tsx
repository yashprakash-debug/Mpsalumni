import { useCallback, useEffect, useState } from 'react';
import { MessageSquare, UserCheck, UserMinus, X } from 'lucide-react';
import {
  acceptConnectionRequest,
  fetchMyConnectionsData,
  removeConnection,
  updateConnectionRequestStatus,
} from '../lib/data.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { Avatar } from '../components/Avatar.tsx';
import type { ConnectionRecord, ConnectionRequest } from '../types/alumni.ts';

interface ConnectionsPageProps {
  onNavigate: (path: string) => void;
}

type TabKey = 'connected' | 'incoming' | 'outgoing';

export function ConnectionsPage({ onNavigate }: ConnectionsPageProps) {
  const { user, profile, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<TabKey>('connected');
  const [connections, setConnections] = useState<ConnectionRecord[]>([]);
  const [incoming, setIncoming] = useState<ConnectionRequest[]>([]);
  const [outgoing, setOutgoing] = useState<ConnectionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isApproved = profile?.status === 'APPROVED';

  const load = useCallback(async () => {
    if (!user || !isApproved) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyConnectionsData(user.id);
      setConnections(data.connections);
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load connections.');
    } finally {
      setLoading(false);
    }
  }, [user, isApproved]);

  useEffect(() => {
    load();
  }, [load]);

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16">
        <div className="h-48 bg-[#F5F6F8] border border-[#E2E6EC] animate-pulse" />
      </div>
    );
  }

  if (!user || !isApproved) {
    return (
      <div className="max-w-xl mx-auto px-5 sm:px-8 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#0F213B]">Approved members only</h1>
        <p className="mt-2 text-sm text-[#526072]">
          Connections are available only to approved alumni of Mother&apos;s Public School.
        </p>
        <button
          type="button"
          onClick={() => onNavigate(user ? '/status' : '/join')}
          className="mt-6 px-6 py-3 text-sm font-semibold bg-[#0F213B] text-white cursor-pointer"
        >
          {user ? 'View application status' : 'Join Alumni Network'}
        </button>
      </div>
    );
  }

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    setError(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="animate-fade-in max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
        <div>
          <p className="text-xs font-semibold text-[#7D6122]">Member Network</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#0F213B]">My Connections</h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/directory')}
          className="px-5 py-2.5 text-xs font-semibold border border-[#CBD3DE] text-[#0F213B] hover:border-[#0F213B] cursor-pointer whitespace-nowrap shrink-0"
        >
          Find alumni
        </button>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1 p-1 bg-[#F5F6F8] border border-[#E2E6EC] w-fit">
        {(
          [
            { key: 'connected', label: `Connected (${connections.length})` },
            { key: 'incoming', label: `Requests (${incoming.length})` },
            { key: 'outgoing', label: `Sent (${outgoing.length})` },
          ] as Array<{ key: TabKey; label: string }>
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
              tab === t.key
                ? 'bg-white text-[#0F213B] shadow-xs'
                : 'text-[#526072] hover:text-[#0F213B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="mt-6 px-4 py-3 text-sm text-[#8B1E1E] bg-[#FDF2F2] border border-[#EBC7C7]">
          {error}
        </div>
      ) : null}

      <div className="mt-8">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 bg-[#F5F6F8] border border-[#E2E6EC] animate-pulse" />
            ))}
          </div>
        ) : tab === 'connected' ? (
          connections.length > 0 ? (
            <div className="divide-y divide-[#E2E6EC] border border-[#E2E6EC] bg-white">
              {connections.map((c) => {
                const peer = c.other_profile;
                if (!peer) return null;
                return (
                  <div
                    key={c.id}
                    className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(`/alumni/${peer.id}`)}
                      className="flex items-center gap-4 text-left min-w-0 cursor-pointer group"
                    >
                      <Avatar name={peer.full_name} src={peer.avatar_url} size="md" />
                      <div className="min-w-0">
                        <p className="font-serif text-xl font-semibold text-[#0F213B] group-hover:text-[#7D6122] truncate">
                          {peer.full_name}
                        </p>
                        <p className="text-xs text-[#526072] tabular-nums truncate">
                          Batch of {peer.passing_year}
                          <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
                          {peer.profession || peer.current_city}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/messages/${peer.id}`)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Message
                      </button>
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => runAction(c.id, () => removeConnection(c.id))}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#CBD3DE] text-[#526072] hover:border-[#8B1E1E] hover:text-[#8B1E1E] cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyBox
              title="No connections yet"
              body="Explore the Alumni Directory and send connection requests to classmates and fellow graduates."
              actionLabel="Browse Directory"
              onAction={() => onNavigate('/directory')}
            />
          )
        ) : tab === 'incoming' ? (
          incoming.length > 0 ? (
            <div className="divide-y divide-[#E2E6EC] border border-[#E2E6EC] bg-white">
              {incoming.map((req) => {
                const sender = req.sender;
                if (!sender) return null;
                return (
                  <div
                    key={req.id}
                    className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(`/alumni/${sender.id}`)}
                      className="flex items-center gap-4 text-left min-w-0 cursor-pointer"
                    >
                      <Avatar name={sender.full_name} src={sender.avatar_url} size="md" />
                      <div className="min-w-0">
                        <p className="font-serif text-xl font-semibold text-[#0F213B] truncate">
                          {sender.full_name}
                        </p>
                        <p className="text-xs text-[#526072] tabular-nums">
                          Batch of {sender.passing_year}
                          <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
                          {sender.current_city}, {sender.country}
                        </p>
                        {req.note ? (
                          <p className="mt-1 text-xs text-[#3E4C5E] italic">&ldquo;{req.note}&rdquo;</p>
                        ) : null}
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          runAction(req.id, async () => {
                            await acceptConnectionRequest(req.id);
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F213B] text-white cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          runAction(req.id, () => updateConnectionRequestStatus(req.id, 'REJECTED'))
                        }
                        className="px-3.5 py-2 text-xs font-medium border border-[#CBD3DE] text-[#526072] hover:border-[#8B1E1E] hover:text-[#8B1E1E] cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyBox
              title="No pending incoming requests"
              body="When fellow alumni send you a connection request, it will appear here for your review."
            />
          )
        ) : outgoing.length > 0 ? (
          <div className="divide-y divide-[#E2E6EC] border border-[#E2E6EC] bg-white">
            {outgoing.map((req) => {
              const receiver = req.receiver;
              if (!receiver) return null;
              return (
                <div
                  key={req.id}
                  className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(`/alumni/${receiver.id}`)}
                    className="flex items-center gap-4 text-left min-w-0 cursor-pointer"
                  >
                    <Avatar name={receiver.full_name} src={receiver.avatar_url} size="md" />
                    <div className="min-w-0">
                      <p className="font-serif text-xl font-semibold text-[#0F213B] truncate">
                        {receiver.full_name}
                      </p>
                      <p className="text-xs text-[#526072] tabular-nums">
                        Batch of {receiver.passing_year}
                        <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
                        Pending response
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() =>
                      runAction(req.id, () => updateConnectionRequestStatus(req.id, 'CANCELLED'))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#CBD3DE] text-[#526072] hover:border-[#8B1E1E] hover:text-[#8B1E1E] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    Cancel request
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyBox
            title="No outgoing pending requests"
            body="Requests you send to other alumni appear here until accepted or cancelled."
          />
        )}
      </div>
    </div>
  );
}

function EmptyBox({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-[#F5F6F8] border border-[#E2E6EC] p-12 text-center">
      <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">{title}</h2>
      <p className="mt-2 text-sm text-[#526072] max-w-md mx-auto">{body}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white cursor-pointer"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

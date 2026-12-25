import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import {
  fetchConversations,
  fetchMessages,
  getOrCreateConversation,
  markConversationRead,
  sendMessage,
} from '../lib/data.ts';
import { supabase } from '../lib/supabase.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { Avatar } from '../components/Avatar.tsx';
import type { ConversationSummary, MessageRecord } from '../types/alumni.ts';

interface MessagesPageProps {
  peerId?: string;
  onNavigate: (path: string) => void;
}

export function MessagesPage({ peerId, onNavigate }: MessagesPageProps) {
  const { user, profile, loading: authLoading } = useAuth();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const isApproved = profile?.status === 'APPROVED';

  const loadConversations = useCallback(async () => {
    if (!user || !isApproved) {
      setLoadingList(false);
      return;
    }
    try {
      const list = await fetchConversations(user.id);
      setConversations(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversations.');
    } finally {
      setLoadingList(false);
    }
  }, [user, isApproved]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // If navigated directly to /messages/:peerId, open or create that conversation safely
  useEffect(() => {
    if (!user || !isApproved || !peerId) return;
    let active = true;
    setError(null);
    getOrCreateConversation(peerId)
      .then(async (convId) => {
        if (!active) return;
        await loadConversations();
        if (active) setActiveConvId(convId);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to start conversation.');
      });
    return () => {
      active = false;
    };
  }, [peerId, user, isApproved, loadConversations]);

  // Load messages for active conversation & subscribe via Supabase Realtime
  useEffect(() => {
    if (!activeConvId || !user || !supabase) return;
    let active = true;
    setLoadingMsgs(true);
    fetchMessages(activeConvId)
      .then((rows) => {
        if (!active) return;
        setMessages(rows);
        markConversationRead(activeConvId, user.id);
        setConversations((prev) =>
          prev.map((c) => (c.id === activeConvId ? { ...c, unread_count: 0 } : c))
        );
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load messages.');
      })
      .finally(() => {
        if (active) setLoadingMsgs(false);
      });

    const channel = supabase
      .channel(`conv:${activeConvId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeConvId}`,
        },
        (payload) => {
          const incoming = payload.new as MessageRecord;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
          if (incoming.sender_id !== user.id) {
            markConversationRead(activeConvId, user.id);
          }
          loadConversations();
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase?.removeChannel(channel);
    };
  }, [activeConvId, user, loadConversations]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConvId || !user || !draft.trim()) return;
    setSending(true);
    setError(null);
    const body = draft.trim();
    try {
      const saved = await sendMessage(activeConvId, user.id, body);
      setDraft('');
      setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16">
        <div className="h-96 bg-[#F5F6F8] border border-[#E2E6EC] animate-pulse" />
      </div>
    );
  }

  if (!user || !isApproved) {
    return (
      <div className="max-w-xl mx-auto px-5 sm:px-8 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#0F213B]">Private messaging</h1>
        <p className="mt-2 text-sm text-[#526072]">
          Messaging is strictly reserved for approved alumni who are connected with each other.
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

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;

  return (
    <div className="animate-fade-in max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
      <div className="mb-6">
        <p className="text-xs font-semibold text-[#7D6122]">Private Correspondence</p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B]">
          Messages
        </h1>
      </div>

      {error ? (
        <div className="mb-4 px-4 py-3 text-sm text-[#8B1E1E] bg-[#FDF2F2] border border-[#EBC7C7]">
          {error}
        </div>
      ) : null}

      <div className="border border-[#E2E6EC] bg-white grid grid-cols-1 md:grid-cols-12 min-h-[540px] max-h-[72vh]">
        {/* Conversation List */}
        <aside
          className={`md:col-span-4 border-b md:border-b-0 md:border-r border-[#E2E6EC] flex flex-col overflow-hidden ${
            activeConvId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="px-4 py-3 border-b border-[#E2E6EC] bg-[#F5F6F8] text-xs font-semibold text-[#526072]">
            Conversations ({conversations.length})
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-[#ECEFF4]">
            {loadingList ? (
              <div className="p-6 text-xs text-[#6B7A8F]">Loading conversations...</div>
            ) : conversations.length > 0 ? (
              conversations.map((conv) => {
                const selected = conv.id === activeConvId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveConvId(conv.id)}
                    className={`w-full text-left p-4 flex items-start gap-3 transition-colors cursor-pointer ${
                      selected ? 'bg-[#F4F6F9]' : 'hover:bg-[#FAFBFD]'
                    }`}
                  >
                    <Avatar
                      name={conv.other_profile.full_name}
                      src={conv.other_profile.avatar_url}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0F213B] truncate">
                          {conv.other_profile.full_name}
                        </p>
                        {conv.unread_count > 0 ? (
                          <span className="text-[11px] font-semibold bg-[#0F213B] text-white px-1.5 py-0.5 tabular-nums shrink-0">
                            {conv.unread_count}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-[#526072] truncate">
                        {conv.last_message?.body || `Batch of ${conv.other_profile.passing_year}`}
                      </p>
                      <p className="mt-1 text-[11px] text-[#8391A5] tabular-nums">
                        {new Date(conv.last_message_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </p>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-6 text-xs text-[#526072] leading-relaxed">
                No conversations yet. Visit{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/connections')}
                  className="underline font-semibold text-[#0F213B] cursor-pointer"
                >
                  My Connections
                </button>{' '}
                to message an accepted connection.
              </div>
            )}
          </div>
        </aside>

        {/* Active Thread */}
        <section
          className={`md:col-span-8 flex flex-col overflow-hidden ${
            !activeConvId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {activeConv ? (
            <>
              <div className="px-5 py-3.5 border-b border-[#E2E6EC] flex items-center gap-3 bg-white">
                <button
                  type="button"
                  onClick={() => setActiveConvId(null)}
                  className="md:hidden p-1 text-[#526072] cursor-pointer"
                  aria-label="Back to conversation list"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <Avatar
                  name={activeConv.other_profile.full_name}
                  src={activeConv.other_profile.avatar_url}
                  size="sm"
                />
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/alumni/${activeConv.other_profile.id}`)}
                    className="text-sm font-semibold text-[#0F213B] hover:text-[#7D6122] truncate cursor-pointer"
                  >
                    {activeConv.other_profile.full_name}
                  </button>
                  <p className="text-xs text-[#526072] tabular-nums">
                    Batch of {activeConv.other_profile.passing_year}
                    <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
                    {activeConv.other_profile.current_city}
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto scrollbar-thin p-5 space-y-4 bg-[#FAFBFD]">
                {loadingMsgs ? (
                  <p className="text-xs text-[#6B7A8F]">Loading messages...</p>
                ) : messages.length > 0 ? (
                  messages.map((msg) => {
                    const isMine = msg.sender_id === user.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[78%] px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                            isMine
                              ? 'bg-[#0F213B] text-white'
                              : 'bg-white text-[#122033] border border-[#E2E6EC]'
                          }`}
                        >
                          {msg.body}
                        </div>
                        <span className="mt-1 text-[11px] text-[#8391A5] tabular-nums">
                          {new Date(msg.created_at).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-[#6B7A8F] text-center py-10">
                    Start your conversation with {activeConv.other_profile.full_name}.
                  </p>
                )}
                <div ref={endRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="p-4 border-t border-[#E2E6EC] bg-white flex items-center gap-3"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={4000}
                  placeholder="Write a message..."
                  className="flex-1 px-3.5 py-2.5 text-sm border border-[#CBD3DE] focus:border-[#0F213B] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-10 text-center">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
                  Select a conversation
                </h2>
                <p className="mt-1 text-sm text-[#526072]">
                  Messages are end-to-end access-controlled to connected alumni only.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

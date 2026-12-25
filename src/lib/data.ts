import { requireSupabase, supabase } from './supabase.ts';
import type {
  AlumniProfile,
  AlumniUpdate,
  ConnectionRecord,
  ConnectionRequest,
  ContactMessage,
  ContentReport,
  ConversationSummary,
  DirectoryFilters,
  MessageRecord,
  UpdateCategory,
} from '../types/alumni.ts';
import type { ContactFormInput, ProfileFormInput } from './validation.ts';

export interface HomepageSnapshot {
  totalApproved: number;
  recentAlumni: AlumniProfile[];
  featuredAlumni: AlumniProfile[];
  latestUpdates: AlumniUpdate[];
}

export async function fetchHomepageSnapshot(): Promise<HomepageSnapshot> {
  if (!supabase) {
    return {
      totalApproved: 0,
      recentAlumni: [],
      featuredAlumni: [],
      latestUpdates: [],
    };
  }

  const [countRes, recentRes, featuredRes, updatesRes] = await Promise.all([
    supabase.from('public_alumni_directory').select('id', { count: 'exact', head: true }),
    supabase
      .from('public_alumni_directory')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('public_alumni_directory')
      .select('*')
      .eq('is_featured', true)
      .order('passing_year', { ascending: true })
      .limit(4),
    supabase
      .from('alumni_updates')
      .select('*')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .limit(3),
  ]);

  if (countRes.error) throw new Error('Unable to load alumni count.');

  return {
    totalApproved: countRes.count ?? 0,
    recentAlumni: (recentRes.data as AlumniProfile[]) || [],
    featuredAlumni: (featuredRes.data as AlumniProfile[]) || [],
    latestUpdates: (updatesRes.data as AlumniUpdate[]) || [],
  };
}

export async function fetchDirectory(
  filters: DirectoryFilters,
  page: number,
  pageSize = 12
): Promise<{ items: AlumniProfile[]; total: number }> {
  if (!supabase) return { items: [], total: 0 };

  let query = supabase
    .from('public_alumni_directory')
    .select('*', { count: 'exact' });

  const q = filters.query.trim();
  if (q) {
    const safe = q.replace(/[%_,()]/g, '');
    if (safe) {
      query = query.or(
        `full_name.ilike.%${safe}%,profession.ilike.%${safe}%,college.ilike.%${safe}%,current_city.ilike.%${safe}%`
      );
    }
  }
  if (filters.passingYear.trim()) {
    const yr = Number(filters.passingYear);
    if (Number.isInteger(yr)) query = query.eq('passing_year', yr);
  }
  if (filters.className.trim()) {
    query = query.eq('class_name', filters.className.trim());
  }
  if (filters.city.trim()) {
    query = query.ilike('current_city', `%${filters.city.trim().replace(/[%_]/g, '')}%`);
  }
  if (filters.country.trim()) {
    query = query.ilike('country', `%${filters.country.trim().replace(/[%_]/g, '')}%`);
  }
  if (filters.profession.trim()) {
    query = query.ilike('profession', `%${filters.profession.trim().replace(/[%_]/g, '')}%`);
  }
  if (filters.industry.trim()) {
    query = query.eq('industry', filters.industry.trim());
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count, error } = await query
    .order('passing_year', { ascending: false })
    .order('full_name', { ascending: true })
    .range(from, to);

  if (error) {
    console.error('Directory fetch failed:', error);
    throw new Error('Unable to load the alumni directory right now.');
  }

  return {
    items: (data as AlumniProfile[]) || [],
    total: count ?? 0,
  };
}

export async function fetchPublicProfile(id: string): Promise<AlumniProfile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('public_alumni_directory')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('Profile fetch failed:', error);
    throw new Error('Unable to load this alumni profile.');
  }
  return (data as AlumniProfile) || null;
}

export async function uploadImageToBucket(
  bucket: 'avatars' | 'memories',
  userId: string,
  file: File
): Promise<string> {
  const client = requireSupabase();
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be smaller than 5 MB.');
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `${userId}/${Date.now()}.${ext}`;

  const { error } = await client.storage.from(bucket).upload(filePath, file, {
    cacheControl: '3600',
    upsert: true,
    contentType: file.type,
  });

  if (error) {
    console.error('Storage upload failed:', error);
    throw new Error('Unable to upload image. Please check storage permissions and try again.');
  }

  const { data } = client.storage.from(bucket).getPublicUrl(filePath);
  return data.publicUrl;
}

export async function upsertOwnProfile(
  userId: string,
  payload: ProfileFormInput,
  avatarUrl: string | null,
  isNew: boolean
): Promise<AlumniProfile> {
  const client = requireSupabase();
  const record: Record<string, unknown> = {
    full_name: payload.full_name.trim(),
    passing_year: payload.passing_year,
    class_name: payload.class_name,
    current_city: payload.current_city.trim(),
    country: payload.country.trim(),
    current_education: (payload.current_education || '').trim(),
    college: (payload.college || '').trim(),
    profession: (payload.profession || '').trim(),
    industry: (payload.industry || '').trim(),
    bio: (payload.bio || '').trim(),
    avatar_url: avatarUrl || null,
  };

  if (isNew) {
    const { data, error } = await client
      .from('profiles')
      .insert({ id: userId, ...record, status: 'PENDING' })
      .select('*')
      .single();
    if (error) {
      // If a duplicate click or refresh already inserted the profile, return it cleanly
      if (error.code === '23505') {
        const { data: existing } = await client
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        if (existing) return existing as AlumniProfile;
        throw new Error('An alumni application already exists for this Google account.');
      }
      if (error.code === '23514') {
        throw new Error('Passing year must be 2016 or later. Please check your details.');
      }
      if (error.code === '42501') {
        throw new Error('Permission denied. Please sign out and sign in with Google again.');
      }
      console.error('Create profile failed:', error);
      throw new Error(error.message || 'Could not submit your alumni application. Please try again.');
    }
    return data as AlumniProfile;
  }

  const { data, error } = await client
    .from('profiles')
    .update(record)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23514') {
      throw new Error('Passing year must be 2016 or later. Please check your details.');
    }
    console.error('Update profile failed:', error);
    throw new Error(error.message || 'Could not save profile changes. Please try again.');
  }
  return data as AlumniProfile;
}

export type PeerRelationship =
  | { state: 'self' }
  | { state: 'none' }
  | { state: 'connected'; connectionId: string }
  | { state: 'outgoing_pending'; requestId: string }
  | { state: 'incoming_pending'; requestId: string };

export async function fetchPeerRelationship(
  meId: string,
  peerId: string
): Promise<PeerRelationship> {
  if (meId === peerId) return { state: 'self' };
  const client = requireSupabase();
  const [a, b] = meId < peerId ? [meId, peerId] : [peerId, meId];

  const [connRes, reqRes] = await Promise.all([
    client
      .from('connections')
      .select('id')
      .eq('user_a', a)
      .eq('user_b', b)
      .maybeSingle(),
    client
      .from('connection_requests')
      .select('id, sender_id, receiver_id, status')
      .eq('status', 'PENDING')
      .or(`and(sender_id.eq.${meId},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${meId})`)
      .maybeSingle(),
  ]);

  if (connRes.data?.id) {
    return { state: 'connected', connectionId: connRes.data.id };
  }
  if (reqRes.data?.id) {
    if (reqRes.data.sender_id === meId) {
      return { state: 'outgoing_pending', requestId: reqRes.data.id };
    }
    return { state: 'incoming_pending', requestId: reqRes.data.id };
  }
  return { state: 'none' };
}

export async function sendConnectionRequest(
  senderId: string,
  receiverId: string,
  note = ''
): Promise<ConnectionRequest> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('connection_requests')
    .insert({ sender_id: senderId, receiver_id: receiverId, note: note.trim(), status: 'PENDING' })
    .select('*')
    .single();
  if (error) {
    if (error.code === '23505') {
      throw new Error('A pending connection request already exists between you two.');
    }
    console.error('Send connection request error:', error);
    throw new Error('Unable to send connection request.');
  }
  return data as ConnectionRequest;
}

export async function acceptConnectionRequest(requestId: string): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('accept_connection_request', {
    p_request_id: requestId,
  });
  if (error) {
    console.error('Accept connection request failed:', error);
    throw new Error(error.message || 'Unable to accept connection request.');
  }
  return data as string;
}

export async function updateConnectionRequestStatus(
  requestId: string,
  status: 'REJECTED' | 'CANCELLED'
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('connection_requests')
    .update({ status })
    .eq('id', requestId);
  if (error) {
    console.error('Update connection request failed:', error);
    throw new Error('Unable to update connection request.');
  }
}

export async function removeConnection(connectionId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('connections').delete().eq('id', connectionId);
  if (error) {
    console.error('Remove connection failed:', error);
    throw new Error('Unable to remove connection.');
  }
}

export async function fetchMyConnectionsData(meId: string): Promise<{
  connections: ConnectionRecord[];
  incoming: ConnectionRequest[];
  outgoing: ConnectionRequest[];
}> {
  const client = requireSupabase();
  const [connRes, reqRes] = await Promise.all([
    client
      .from('connections')
      .select('id, user_a, user_b, created_at')
      .or(`user_a.eq.${meId},user_b.eq.${meId}`)
      .order('created_at', { ascending: false }),
    client
      .from('connection_requests')
      .select('*')
      .eq('status', 'PENDING')
      .or(`sender_id.eq.${meId},receiver_id.eq.${meId}`)
      .order('created_at', { ascending: false }),
  ]);

  if (connRes.error) throw new Error('Unable to load connections.');
  if (reqRes.error) throw new Error('Unable to load pending requests.');

  const relatedIds = new Set<string>();
  for (const c of connRes.data || []) {
    relatedIds.add(c.user_a === meId ? c.user_b : c.user_a);
  }
  for (const r of reqRes.data || []) {
    relatedIds.add(r.sender_id === meId ? r.receiver_id : r.sender_id);
  }

  const profileMap = new Map<string, AlumniProfile>();
  if (relatedIds.size > 0) {
    const { data: profiles } = await client
      .from('public_alumni_directory')
      .select('*')
      .in('id', Array.from(relatedIds));
    for (const p of (profiles as AlumniProfile[]) || []) {
      profileMap.set(p.id, p);
    }
  }

  const connections: ConnectionRecord[] = (connRes.data || []).map((c) => {
    const otherId = c.user_a === meId ? c.user_b : c.user_a;
    return {
      ...c,
      other_profile: profileMap.get(otherId),
    };
  });

  const incoming: ConnectionRequest[] = [];
  const outgoing: ConnectionRequest[] = [];
  for (const r of (reqRes.data as ConnectionRequest[]) || []) {
    if (r.receiver_id === meId) {
      incoming.push({ ...r, sender: profileMap.get(r.sender_id) });
    } else {
      outgoing.push({ ...r, receiver: profileMap.get(r.receiver_id) });
    }
  }

  return { connections, incoming, outgoing };
}

export async function getOrCreateConversation(peerId: string): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_or_create_conversation', {
    p_other_user_id: peerId,
  });
  if (error) {
    console.error('Get or create conversation failed:', error);
    throw new Error(error.message || 'Unable to start conversation.');
  }
  return data as string;
}

export async function fetchConversations(meId: string): Promise<ConversationSummary[]> {
  const client = requireSupabase();
  const { data: myMemberships, error: memErr } = await client
    .from('conversation_members')
    .select('conversation_id, last_read_at')
    .eq('user_id', meId);

  if (memErr) throw new Error('Unable to load conversations.');
  if (!myMemberships || myMemberships.length === 0) return [];

  const convIds = myMemberships.map((m) => m.conversation_id);
  const readMap = new Map(myMemberships.map((m) => [m.conversation_id, m.last_read_at]));

  const [convsRes, allMembersRes, messagesRes] = await Promise.all([
    client
      .from('conversations')
      .select('id, last_message_at')
      .in('id', convIds)
      .order('last_message_at', { ascending: false }),
    client
      .from('conversation_members')
      .select('conversation_id, user_id')
      .in('conversation_id', convIds)
      .neq('user_id', meId),
    client
      .from('messages')
      .select('*')
      .in('conversation_id', convIds)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  if (convsRes.error) throw new Error('Unable to load conversations.');

  const otherUserIds = Array.from(new Set((allMembersRes.data || []).map((m) => m.user_id)));
  const { data: profiles } = otherUserIds.length
    ? await client.from('public_alumni_directory').select('*').in('id', otherUserIds)
    : { data: [] };

  const profileMap = new Map<string, AlumniProfile>();
  for (const p of (profiles as AlumniProfile[]) || []) {
    profileMap.set(p.id, p);
  }

  const peerByConv = new Map<string, AlumniProfile>();
  for (const m of allMembersRes.data || []) {
    const profile = profileMap.get(m.user_id);
    if (profile) peerByConv.set(m.conversation_id, profile);
  }

  const lastMsgMap = new Map<string, MessageRecord>();
  const unreadMap = new Map<string, number>();

  for (const msg of (messagesRes.data as MessageRecord[]) || []) {
    if (!lastMsgMap.has(msg.conversation_id)) {
      lastMsgMap.set(msg.conversation_id, msg);
    }
    const lastRead = readMap.get(msg.conversation_id);
    if (
      msg.sender_id !== meId &&
      (!lastRead || new Date(msg.created_at).getTime() > new Date(lastRead).getTime())
    ) {
      unreadMap.set(msg.conversation_id, (unreadMap.get(msg.conversation_id) || 0) + 1);
    }
  }

  const summaries: ConversationSummary[] = [];
  for (const conv of convsRes.data || []) {
    const other = peerByConv.get(conv.id);
    if (!other) continue;
    summaries.push({
      id: conv.id,
      last_message_at: conv.last_message_at,
      other_profile: other,
      last_message: lastMsgMap.get(conv.id) ?? null,
      unread_count: unreadMap.get(conv.id) || 0,
    });
  }
  return summaries;
}

export async function fetchMessages(conversationId: string): Promise<MessageRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(500);

  if (error) {
    console.error('Fetch messages failed:', error);
    throw new Error('Unable to load messages.');
  }
  return (data as MessageRecord[]) || [];
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  body: string
): Promise<MessageRecord> {
  const client = requireSupabase();
  const trimmed = body.trim();
  if (!trimmed) throw new Error('Message cannot be empty.');
  const { data, error } = await client
    .from('messages')
    .insert({ conversation_id: conversationId, sender_id: senderId, body: trimmed })
    .select('*')
    .single();
  if (error) {
    console.error('Send message failed:', error);
    throw new Error('Unable to send message. You can only message connected alumni.');
  }
  return data as MessageRecord;
}

export async function markConversationRead(conversationId: string, userId: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('conversation_members')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
}

export async function submitContactMessage(payload: ContactFormInput): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('contact_messages').insert({
    name: payload.name,
    email: payload.email,
    passing_year: payload.passing_year || null,
    subject: payload.subject,
    message: payload.message,
  });
  if (error) {
    console.error('Submit contact failed:', error);
    throw new Error('Could not send your message. Please try again later.');
  }
}

export async function submitReport(
  reporterId: string,
  reason: string,
  target: { profileId?: string; updateId?: string }
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('content_reports').insert({
    reporter_id: reporterId,
    reported_profile_id: target.profileId || null,
    reported_update_id: target.updateId || null,
    reason: reason.trim(),
    status: 'OPEN',
  });
  if (error) {
    console.error('Submit report failed:', error);
    throw new Error('Unable to submit report.');
  }
}

export async function fetchAllAlumniUpdates(includeUnpublished = false): Promise<AlumniUpdate[]> {
  if (!supabase) return [];
  let query = supabase
    .from('alumni_updates')
    .select('*')
    .order('created_at', { ascending: false });
  if (!includeUnpublished) query = query.eq('is_published', true);
  const { data, error } = await query;
  if (error) throw new Error('Unable to load alumni updates.');
  return (data as AlumniUpdate[]) || [];
}

export async function createAlumniUpdate(
  authorId: string,
  input: { title: string; category: UpdateCategory; summary: string; image_url?: string | null; is_published?: boolean }
): Promise<AlumniUpdate> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('alumni_updates')
    .insert({
      author_id: authorId,
      title: input.title,
      category: input.category,
      summary: input.summary,
      image_url: input.image_url || null,
      is_published: input.is_published ?? true,
    })
    .select('*')
    .single();
  if (error) throw new Error('Unable to publish alumni update.');
  return data as AlumniUpdate;
}

export async function deleteAlumniUpdate(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('alumni_updates').delete().eq('id', id);
  if (error) throw new Error('Unable to delete update.');
}

export async function fetchAdminContentReports(): Promise<ContentReport[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('content_reports')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error('Unable to load reports.');
  return (data as ContentReport[]) || [];
}

export async function resolveContentReport(
  id: string,
  status: 'REVIEWED' | 'RESOLVED' | 'DISMISSED',
  adminNote = ''
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('content_reports')
    .update({ status, admin_note: adminNote })
    .eq('id', id);
  if (error) throw new Error('Unable to update report status.');
}

export async function fetchAdminContactMessages(): Promise<ContactMessage[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('contact_messages')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error('Unable to load contact inquiries.');
  return (data as ContactMessage[]) || [];
}

export async function toggleContactMessageResolved(id: string, resolved: boolean): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('contact_messages').update({ resolved }).eq('id', id);
  if (error) throw new Error('Unable to update message state.');
}

export async function fetchAllProfilesForAdmin(): Promise<AlumniProfile[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error('Unable to load alumni applications.');
  return (data as AlumniProfile[]) || [];
}

export type ProfileStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'DEACTIVATED';
export type AdminRole = 'ADMIN' | 'SUPER_ADMIN';
export type ConnectionRequestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
export type ReportStatus = 'OPEN' | 'REVIEWED' | 'RESOLVED' | 'DISMISSED';
export type UpdateCategory = 'Announcement' | 'Reunion' | 'Milestone' | 'Memory';

export interface AlumniProfile {
  id: string;
  full_name: string;
  passing_year: number;
  class_name: string;
  avatar_url: string | null;
  current_city: string;
  country: string;
  current_education: string;
  college: string;
  profession: string;
  industry: string;
  bio: string;
  linkedin_url: string | null;
  website_url: string | null;
  twitter_url: string | null;
  status: ProfileStatus;
  is_featured: boolean;
  rejection_reason?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  updated_at?: string;
  connection_count?: number;
}

export interface AdminUserRecord {
  user_id: string;
  role: AdminRole;
  granted_by: string | null;
  notes: string;
  created_at: string;
  email?: string;
  full_name?: string;
}

export interface ConnectionRequest {
  id: string;
  sender_id: string;
  receiver_id: string;
  note: string;
  status: ConnectionRequestStatus;
  created_at: string;
  updated_at: string;
  sender?: AlumniProfile;
  receiver?: AlumniProfile;
}

export interface ConnectionRecord {
  id: string;
  user_a: string;
  user_b: string;
  created_at: string;
  other_profile?: AlumniProfile;
}

export interface ConversationSummary {
  id: string;
  last_message_at: string;
  other_profile: AlumniProfile;
  last_message?: MessageRecord | null;
  unread_count: number;
}

export interface MessageRecord {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface AlumniUpdate {
  id: string;
  author_id: string | null;
  title: string;
  category: UpdateCategory;
  summary: string;
  image_url: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface ContentReport {
  id: string;
  reporter_id: string;
  reported_profile_id: string | null;
  reported_update_id: string | null;
  reason: string;
  status: ReportStatus;
  admin_note: string;
  created_at: string;
  reporter?: { full_name: string };
  reported_profile?: { full_name: string; passing_year: number };
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  passing_year: string | null;
  subject: string;
  message: string;
  resolved: boolean;
  created_at: string;
}

export interface DirectoryFilters {
  query: string;
  passingYear: string;
  className: string;
  city: string;
  country: string;
  profession: string;
  industry: string;
}

export interface AdminDashboardMetrics {
  totalUsers: number;
  approvedAlumni: number;
  pendingApplications: number;
  rejectedOrDeactivated: number;
  openReports: number;
  totalConnections: number;
  batchBreakdown: Array<{ year: number; count: number }>;
}

export type AppRoute =
  | { name: 'home' }
  | { name: 'about' }
  | { name: 'directory' }
  | { name: 'profile'; id: string }
  | { name: 'join' }
  | { name: 'status' }
  | { name: 'login' }
  | { name: 'connections' }
  | { name: 'messages'; peerId?: string }
  | { name: 'edit-profile' }
  | { name: 'admin' }
  | { name: 'privacy' }
  | { name: 'contact' }
  | { name: 'setup' };

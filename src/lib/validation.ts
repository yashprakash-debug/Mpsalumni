import { z } from 'zod';

const safeHttpsUrl = z
  .string()
  .trim()
  .max(300, 'URL must be under 300 characters.')
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'Please enter a valid http:// or https:// URL.' }
  )
  .optional()
  .or(z.literal(''));

export const currentYear = new Date().getFullYear();

export const profileFormSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must be under 120 characters.'),
  passing_year: z.coerce
    .number()
    .int('Passing year must be a whole number.')
    .min(2016, 'Passing year must be 2016 or later.')
    .max(currentYear + 1, `Passing year cannot exceed ${currentYear + 1}.`),
  class_name: z
    .string()
    .trim()
    .min(1, 'Please select your last attended class.')
    .max(40, 'Class name is too long.'),
  current_city: z
    .string()
    .trim()
    .min(1, 'Current city is required.')
    .max(100, 'City name is too long.'),
  country: z
    .string()
    .trim()
    .min(1, 'Country is required.')
    .max(100, 'Country name is too long.'),
  current_education: z.string().trim().max(160, 'Education must be under 160 characters.').default(''),
  college: z.string().trim().max(180, 'College/university must be under 180 characters.').default(''),
  profession: z.string().trim().max(140, 'Profession must be under 140 characters.').default(''),
  industry: z.string().trim().max(100, 'Industry must be under 100 characters.').default(''),
  bio: z.string().trim().max(1500, 'Bio must be under 1500 characters.').default(''),
});

export type ProfileFormInput = z.infer<typeof profileFormSchema>;

export const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Name is required.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  passing_year: z.string().trim().max(12).optional().or(z.literal('')),
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters.').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(3000),
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;

export const alumniUpdateSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(180),
  category: z.enum(['Announcement', 'Reunion', 'Milestone', 'Memory']),
  summary: z.string().trim().min(10, 'Summary must be at least 10 characters.').max(2000),
  image_url: safeHttpsUrl,
  is_published: z.boolean().default(true),
});

export function sanitizeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const CLASS_OPTIONS = [
  'Class XII - Science',
  'Class XII - Commerce',
  'Class XII - Humanities',
  'Class X',
  'Class IX',
  'Class VIII',
  'Earlier Class',
] as const;

export const INDUSTRY_OPTIONS = [
  'Technology & Software',
  'Healthcare & Medicine',
  'Engineering & Manufacturing',
  'Education & Research',
  'Finance & Banking',
  'Law & Public Policy',
  'Civil Services & Government',
  'Business & Entrepreneurship',
  'Media, Design & Arts',
  'Architecture & Real Estate',
  'Defence & Aviation',
  'Other',
] as const;

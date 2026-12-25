import { useRef, useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, Upload } from 'lucide-react';
import {
  CLASS_OPTIONS,
  INDUSTRY_OPTIONS,
  currentYear,
  profileFormSchema,
  type ProfileFormInput,
} from '../lib/validation.ts';
import { uploadImageToBucket } from '../lib/data.ts';
import type { AlumniProfile } from '../types/alumni.ts';
import { Avatar } from './Avatar.tsx';

interface ProfileFormProps {
  userId: string;
  initialProfile?: AlumniProfile | null;
  defaultName?: string;
  defaultAvatar?: string | null;
  submitLabel: string;
  compactOptionalDefault?: boolean;
  onSubmit: (data: ProfileFormInput, avatarUrl: string | null) => Promise<void>;
}

export function ProfileForm({
  userId,
  initialProfile,
  defaultName = '',
  defaultAvatar = null,
  submitLabel,
  compactOptionalDefault = false,
  onSubmit,
}: ProfileFormProps) {
  const [fullName, setFullName] = useState(initialProfile?.full_name || defaultName);
  const [passingYear, setPassingYear] = useState(
    initialProfile?.passing_year ? String(initialProfile.passing_year) : String(Math.max(2016, currentYear - 1))
  );
  const [className, setClassName] = useState(initialProfile?.class_name || CLASS_OPTIONS[0]);
  const [currentCity, setCurrentCity] = useState(initialProfile?.current_city || '');
  const [country, setCountry] = useState(initialProfile?.country || 'India');
  const [currentEducation, setCurrentEducation] = useState(initialProfile?.current_education || '');
  const [college, setCollege] = useState(initialProfile?.college || '');
  const [profession, setProfession] = useState(initialProfile?.profession || '');
  const [industry, setIndustry] = useState(initialProfile?.industry || '');
  const [bio, setBio] = useState(initialProfile?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialProfile?.avatar_url || defaultAvatar);

  const hasExistingOptional = Boolean(
    initialProfile?.current_education ||
      initialProfile?.college ||
      initialProfile?.profession ||
      initialProfile?.industry ||
      initialProfile?.bio
  );
  const [showOptional, setShowOptional] = useState(!compactOptionalDefault || hasExistingOptional);

  const [uploading, setUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadNotice(null);
    setUploading(true);
    try {
      const publicUrl = await uploadImageToBucket('avatars', userId, file);
      setAvatarUrl(publicUrl);
    } catch (err) {
      // Never block form submission if an optional photo upload fails
      setUploadNotice(
        err instanceof Error
          ? `${err.message} You can still submit your registration without a photo.`
          : 'Could not upload photo right now. You can still submit without a photo.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = profileFormSchema.safeParse({
      full_name: fullName,
      passing_year: passingYear,
      class_name: className,
      current_city: currentCity,
      country,
      current_education: currentEducation,
      college,
      profession,
      industry,
      bio,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check the required fields.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(parsed.data, avatarUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm text-[#122033] bg-white border border-[#CBD3DE] focus:border-[#0F213B] focus:outline-none transition-colors';
  const labelCls = 'block text-xs font-semibold text-[#2E3C4F] mb-1.5';

  return (
    <form onSubmit={handleFormSubmit} className="space-y-8" noValidate>
      {error ? (
        <div
          role="alert"
          className="px-4 py-3 text-sm text-[#8B1E1E] bg-[#FDF2F2] border border-[#EBC7C7]"
        >
          {error}
        </div>
      ) : null}

      {/* Required Basics */}
      <div>
        <h3 className="font-serif text-xl font-semibold text-[#0F213B] mb-1">
          Basic Alumni Details
        </h3>
        <p className="text-xs text-[#526072] mb-5">
          Only these 5 fields are required to submit your registration.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label htmlFor="full_name" className={labelCls}>
              Full Name <span className="text-[#8B1E1E]">*</span>
            </label>
            <input
              id="full_name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name as known at school"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="passing_year" className={labelCls}>
              Passing Year (2016 onward) <span className="text-[#8B1E1E]">*</span>
            </label>
            <input
              id="passing_year"
              type="number"
              required
              min={2016}
              max={currentYear + 1}
              value={passingYear}
              onChange={(e) => setPassingYear(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="class_name" className={labelCls}>
              Last Class Attended <span className="text-[#8B1E1E]">*</span>
            </label>
            <select
              id="class_name"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              className={inputCls}
            >
              {CLASS_OPTIONS.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="current_city" className={labelCls}>
              Current City <span className="text-[#8B1E1E]">*</span>
            </label>
            <input
              id="current_city"
              type="text"
              required
              value={currentCity}
              onChange={(e) => setCurrentCity(e.target.value)}
              placeholder="e.g., Bareilly, Delhi, Bengaluru"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="country" className={labelCls}>
              Country <span className="text-[#8B1E1E]">*</span>
            </label>
            <input
              id="country"
              type="text"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="India"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Optional Profile Photo */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-5 pt-6 border-t border-[#E2E6EC]">
        <Avatar name={fullName || 'Alumnus'} src={avatarUrl} size="lg" />
        <div className="flex-1">
          <h3 className="font-serif text-lg font-semibold text-[#0F213B]">
            Profile Photograph (Optional)
          </h3>
          <p className="mt-0.5 text-xs text-[#526072]">
            Using your Google photo by default when available. Upload a JPG, PNG, or WebP (max 5 MB) or leave blank.
          </p>
          {uploadNotice ? (
            <p className="mt-2 text-xs text-[#7D6122] bg-[#FBF8F1] border border-[#E4D3A7] px-3 py-2">
              {uploadNotice}
            </p>
          ) : null}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handlePhotoChange(e.target.files?.[0])}
          />
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#CBD3DE] text-[#0F213B] hover:border-[#0F213B] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Uploading...' : avatarUrl ? 'Change photo' : 'Upload photo'}
            </button>
            {avatarUrl ? (
              <button
                type="button"
                onClick={() => setAvatarUrl(null)}
                className="text-xs text-[#526072] hover:text-[#8B1E1E] cursor-pointer"
              >
                Remove
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Optional Education, Work & Bio */}
      <div className="pt-6 border-t border-[#E2E6EC]">
        <button
          type="button"
          onClick={() => setShowOptional((prev) => !prev)}
          className="w-full flex items-center justify-between text-left cursor-pointer group"
        >
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#0F213B] group-hover:text-[#7D6122] transition-colors">
              Education, Work &amp; Bio (Optional)
            </h3>
            <p className="text-xs text-[#526072]">
              You can skip these now and add them anytime after approval.
            </p>
          </div>
          {showOptional ? (
            <ChevronUp className="w-4 h-4 text-[#526072] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#526072] shrink-0" />
          )}
        </button>

        {showOptional ? (
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="current_education" className={labelCls}>
                Degree / Qualification
              </label>
              <input
                id="current_education"
                type="text"
                value={currentEducation}
                onChange={(e) => setCurrentEducation(e.target.value)}
                placeholder="e.g., B.Tech, MBBS, B.Com"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="college" className={labelCls}>
                College / University
              </label>
              <input
                id="college"
                type="text"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                placeholder="Institution name"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="profession" className={labelCls}>
                Current Role / Profession
              </label>
              <input
                id="profession"
                type="text"
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                placeholder="e.g., Student, Engineer, Doctor"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="industry" className={labelCls}>
                Industry
              </label>
              <select
                id="industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className={inputCls}
              >
                <option value="">Select industry (optional)</option>
                {INDUSTRY_OPTIONS.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="bio" className={labelCls}>
                Short Biography
              </label>
              <textarea
                id="bio"
                rows={3}
                maxLength={1500}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share a short note about your time at Mother's Public School and what you are doing today."
                className={inputCls}
              />
              <p className="mt-1 text-xs text-[#6B7A8F] tabular-nums text-right">
                {bio.length} / 1500
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs text-[#6B7A8F]">
          Your profile stays private until approved by an administrator.
        </p>
        <button
          type="submit"
          disabled={submitting || uploading}
          className="px-7 py-3 text-sm font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {submitting ? 'Submitting...' : submitLabel}
        </button>
      </div>
    </form>
  );
}

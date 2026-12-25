import type { AlumniProfile } from '../types/alumni.ts';
import { Avatar } from './Avatar.tsx';

interface AlumniCardProps {
  profile: AlumniProfile;
  onOpen: (id: string) => void;
}

export function AlumniCard({ profile, onOpen }: AlumniCardProps) {
  const subtitle = [profile.profession, profile.college].filter(Boolean)[0] || profile.industry || profile.class_name;
  const location = [profile.current_city, profile.country].filter(Boolean).join(', ');

  return (
    <button
      type="button"
      onClick={() => onOpen(profile.id)}
      className="group w-full text-left bg-white border border-[#E2E6EC] hover:border-[#0F213B] transition-colors duration-200 p-6 flex flex-col gap-5 cursor-pointer"
    >
      <div className="flex items-start gap-4">
        <Avatar name={profile.full_name} src={profile.avatar_url} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="text-xs text-[#7D6122] font-medium tabular-nums tracking-wide">
            Batch of {profile.passing_year}
            <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
            <span className="text-[#526072] font-normal">{profile.class_name}</span>
          </div>
          <h3 className="mt-1 font-serif text-xl font-semibold text-[#0F213B] leading-snug truncate group-hover:text-[#7D6122] transition-colors">
            {profile.full_name}
          </h3>
          <p className="mt-0.5 text-sm text-[#3E4C5E] truncate">{subtitle}</p>
        </div>
      </div>

      {profile.bio ? (
        <p className="text-sm text-[#526072] leading-relaxed line-clamp-2">{profile.bio}</p>
      ) : null}

      <div className="mt-auto pt-4 border-t border-[#ECEFF4] flex items-center justify-between gap-4 text-xs text-[#526072]">
        <span className="truncate">{location}</span>
        <span className="whitespace-nowrap shrink-0 font-medium text-[#0F213B] group-hover:underline underline-offset-4">
          View profile
        </span>
      </div>
    </button>
  );
}

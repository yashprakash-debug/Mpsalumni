import { useEffect, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { fetchHomepageSnapshot, type HomepageSnapshot } from '../lib/data.ts';
import { AlumniCard } from '../components/AlumniCard.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { sanitizeExternalUrl } from '../lib/validation.ts';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

const HERO_IMG = '/src/assets/images/hero_campus_courtyard_1798200094660.jpg';
const HALL_IMG = '/src/assets/images/assembly_hall_interior_1798200096163.jpg';
const PATHWAY_IMG = '/src/assets/images/bareilly_heritage_pathway_1798200095463.jpg';

export function HomePage({ onNavigate }: HomePageProps) {
  const { isConfigured } = useAuth();
  const [snapshot, setSnapshot] = useState<HomepageSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(isConfigured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!isConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchHomepageSnapshot()
      .then((data) => {
        if (active) setSnapshot(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load alumni overview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isConfigured]);

  const approvedCount = snapshot?.totalApproved ?? 0;

  return (
    <div className="animate-fade-in">
      {/* Hero Section */}
      <section className="relative bg-[#0F213B] text-white overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={HERO_IMG}
            alt="School courtyard representative photograph"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-45"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#081220]/95 via-[#0F213B]/75 to-[#0F213B]/60"
            aria-hidden="true"
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-20 pb-20 lg:pt-28 lg:pb-24">
          <div className="max-w-3xl">
            <p className="text-xs sm:text-sm tracking-wide text-[#DFC486] font-medium">
              Badaun Road, Maheshpura Crossing · Bareilly, Uttar Pradesh
            </p>
            <h1 className="mt-4 font-serif text-[clamp(2.5rem,5vw,4.25rem)] font-semibold leading-[1.06] tracking-tight text-white">
              Mother&apos;s Public School Alumni Network
            </h1>
            <p className="mt-5 text-lg sm:text-xl text-[#E4E9F0] font-normal max-w-2xl leading-relaxed">
              One School. Every Generation. Connected Forever.
            </p>
            <p className="mt-3 text-sm sm:text-base text-[#BAC6D6] max-w-2xl leading-relaxed">
              An independent community portal uniting former students from the earliest graduating
              batches to the latest—verified by alumni moderators, free from noise, and built for
              lasting connection.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/directory')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold bg-[#B08D3E] text-[#081220] hover:bg-[#C8A961] transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
                Search Alumni
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/join')}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold border border-white/40 text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                Join Alumni Network
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Operational & Live Counter Ribbon */}
      <section className="bg-[#F5F6F8] border-b border-[#E2E6EC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 divide-y sm:divide-y-0 sm:divide-x divide-[#DCE1E9]">
          <div className="pt-2 sm:pt-0">
            <p className="text-xs font-medium text-[#526072]">Verified Alumni Members</p>
            <p className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B] tabular-nums">
              {loading ? '—' : approvedCount.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-xs text-[#6B7A8F]">
              {isConfigured
                ? approvedCount === 0
                  ? 'Accepting founding alumni registrations'
                  : 'Admin-approved former students'
                : 'Live count populates once database is connected'}
            </p>
          </div>

          <div className="pt-6 sm:pt-0 sm:pl-8">
            <p className="text-xs font-medium text-[#526072]">Founded 2016</p>
            <p className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B]">
              Since 2016
            </p>
            <p className="mt-1 text-xs text-[#6B7A8F]">
              Uniting all former students from the founding year onward
            </p>
          </div>

          <div className="pt-6 sm:pt-0 sm:pl-8">
            <p className="text-xs font-medium text-[#526072]">Access &amp; Privacy</p>
            <p className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B]">
              Moderated Network
            </p>
            <p className="mt-1 text-xs text-[#6B7A8F]">
              Direct registration with admin approval before member messaging
            </p>
          </div>
        </div>
      </section>

      {error ? (
        <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-8">
          <div className="px-4 py-3 text-sm text-[#8B1E1E] bg-[#FDF2F2] border border-[#EBC7C7]">
            {error}
          </div>
        </div>
      ) : null}

      {/* Featured & Recently Joined Alumni (strictly real DB records) */}
      <section className="bg-[#F5F6F8] border-y border-[#E2E6EC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-16">
          {/* Featured Alumni */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold text-[#7D6122] tracking-wide">
                  Community Spotlight
                </p>
                <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B]">
                  Featured Alumni Profiles
                </h2>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-48 bg-white border border-[#E2E6EC] animate-pulse" />
                ))}
              </div>
            ) : snapshot && snapshot.featuredAlumni.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {snapshot.featuredAlumni.map((profile) => (
                  <AlumniCard
                    key={profile.id}
                    profile={profile}
                    onOpen={(id) => onNavigate(`/alumni/${id}`)}
                  />
                ))}
              </div>
            ) : (
              <div className="bg-white border border-[#E2E6EC] p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="max-w-xl">
                  <h3 className="font-serif text-2xl font-semibold text-[#0F213B]">
                    No featured profiles published yet
                  </h3>
                  <p className="mt-2 text-sm text-[#526072] leading-relaxed">
                    This network never displays fictional placeholder members. Real alumni profiles
                    appear here automatically once former students register and administrators mark
                    them as featured.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(isConfigured ? '/join' : '/setup')}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isConfigured ? 'Be the first to join' : 'View setup checklist'}
                </button>
              </div>
            )}
          </div>

          {/* Recently Joined */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold text-[#7D6122] tracking-wide">
                  Newly Approved
                </p>
                <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B]">
                  Recently Joined Alumni
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/directory')}
                className="text-sm font-medium text-[#0F213B] hover:text-[#7D6122] inline-flex items-center gap-1.5 cursor-pointer"
              >
                Explore directory
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-44 bg-white border border-[#E2E6EC] animate-pulse" />
                ))}
              </div>
            ) : snapshot && snapshot.recentAlumni.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {snapshot.recentAlumni.map((profile) => (
                  <AlumniCard
                    key={profile.id}
                    profile={profile}
                    onOpen={(id) => onNavigate(`/alumni/${id}`)}
                  />
                ))}
              </div>
            ) : (
              <div className="bg-white border border-[#E2E6EC] p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                <div>
                  <h3 className="font-serif text-2xl font-semibold text-[#0F213B]">
                    Building Bareilly&apos;s permanent alumni register
                  </h3>
                  <p className="mt-2 text-sm text-[#526072] leading-relaxed">
                    Approved alumni who register and complete their school profile will appear here
                    in chronological order of joining.
                  </p>
                </div>
                <div className="aspect-[16/10] overflow-hidden bg-[#EBF0F6] border border-[#E2E6EC]">
                  <img
                    src={PATHWAY_IMG}
                    alt="Sunlit brick school campus pathway"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Latest Alumni Updates */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col">
            <p className="text-xs font-semibold text-[#7D6122] tracking-wide">
              News &amp; Reunions
            </p>
            <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B]">
              Latest Alumni Updates
            </h2>
            <p className="mt-3 text-sm text-[#526072] leading-relaxed">
              Reunion announcements, milestones shared by former classmates, and network notices
              curated by volunteer alumni administrators.
            </p>
            <div className="mt-6 flex-1 min-h-[220px] overflow-hidden bg-[#EBF0F6] border border-[#E2E6EC]">
              <img
                src={HALL_IMG}
                alt="Auditorium prepared for an alumni gathering"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between">
            {snapshot && snapshot.latestUpdates.length > 0 ? (
              <div className="divide-y divide-[#E2E6EC] border-y border-[#E2E6EC]">
                {snapshot.latestUpdates.map((item) => {
                  const img = sanitizeExternalUrl(item.image_url);
                  return (
                    <article key={item.id} className="py-7 flex flex-col sm:flex-row gap-5">
                      {img ? (
                        <img
                          src={img}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full sm:w-36 h-24 object-cover shrink-0 bg-[#EBF0F6] border border-[#E2E6EC]"
                        />
                      ) : null}
                      <div>
                        <p className="text-xs text-[#7D6122] font-medium">
                          {item.category}
                          <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
                          <span className="text-[#526072] font-normal tabular-nums">
                            {new Date(item.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </p>
                        <h3 className="mt-1.5 font-serif text-2xl font-semibold text-[#0F213B]">
                          {item.title}
                        </h3>
                        <p className="mt-2 text-sm text-[#526072] leading-relaxed">
                          {item.summary}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="border-y border-[#E2E6EC] divide-y divide-[#E2E6EC]">
                <div className="py-7">
                  <p className="text-xs font-medium text-[#7D6122]">
                    Founding Phase
                    <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
                    <span className="text-[#526072] font-normal">Bareilly Chapter</span>
                  </p>
                  <h3 className="mt-1.5 font-serif text-2xl font-semibold text-[#0F213B]">
                    Open Call for Batch Representatives
                  </h3>
                  <p className="mt-2 text-sm text-[#526072] leading-relaxed">
                    Former students from every graduating year since 2016 are invited to register
                    and help verify classmates so our directory grows authentically.
                  </p>
                </div>
                <div className="py-7">
                  <p className="text-xs font-medium text-[#7D6122]">
                    Independent Initiative
                    <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
                    <span className="text-[#526072] font-normal">Privacy Notice</span>
                  </p>
                  <h3 className="mt-1.5 font-serif text-2xl font-semibold text-[#0F213B]">
                    Verified Member-Only Messaging
                  </h3>
                  <p className="mt-2 text-sm text-[#526072] leading-relaxed">
                    Direct messaging is strictly limited to approved alumni who have accepted each
                    other&apos;s connection request. Private contact details are never exposed.
                  </p>
                </div>
              </div>
            )}

            <div className="pt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/join')}
                className="px-6 py-3 text-sm font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors cursor-pointer"
              >
                Register Now
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className="text-sm font-medium text-[#0F213B] hover:text-[#7D6122] underline underline-offset-4 cursor-pointer"
              >
                Read about the network
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

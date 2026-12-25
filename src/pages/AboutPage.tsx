interface AboutPageProps {
  onNavigate: (path: string) => void;
}

const LIBRARY_IMG = '/src/assets/images/about_library_hall_1798200096078.jpg';
const PATHWAY_IMG = '/src/assets/images/bareilly_heritage_pathway_1798200095463.jpg';

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="animate-fade-in">
      {/* Header */}
      <section className="bg-[#F5F6F8] border-b border-[#E2E6EC]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <p className="text-xs font-semibold text-[#7D6122] tracking-wide">
            About the Network
          </p>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-semibold text-[#0F213B] leading-tight">
            One School. Every Generation. Connected Forever.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[#3E4C5E] leading-relaxed max-w-3xl">
            The Mother&apos;s Public School Alumni Network brings together former students of
            Mother&apos;s Public School, Badaun Road, Maheshpura Crossing, Bareilly, Uttar Pradesh
            in a calm, trustworthy, and enduring digital directory.
          </p>
        </div>
      </section>

      {/* Editorial Body */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 py-16 space-y-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
          <div className="md:col-span-7 space-y-5 text-[15px] leading-[1.75] text-[#2E3C4F]">
            <h2 className="font-serif text-3xl font-semibold text-[#0F213B]">
              Why this initiative exists
            </h2>
            <p>
              Years after graduating from Bareilly, classmates naturally scatter across cities,
              universities, and professions. Scattered messaging groups fade out and contact
              numbers change, making it difficult for older and younger batches to discover one
              another.
            </p>
            <p>
              This platform offers a permanent, searchable home where former students can keep a
              simple public profile, reconnect with batchmates, welcome younger graduates into
              higher education and careers, and share milestone updates—without the clutter of
              algorithmic social feeds.
            </p>
            <div className="pt-4 border-t border-[#E2E6EC]">
              <p className="text-xs font-semibold text-[#7D6122] tracking-wide mb-1.5">
                Independent Alumni Disclaimer
              </p>
              <p className="text-sm text-[#526072] leading-relaxed">
                This website is an independent alumni networking initiative managed by former
                students. It is not an officially affiliated website of Mother&apos;s Public School
                administration and does not publish or invent any official school crest or emblem.
              </p>
            </div>
          </div>

          <div className="md:col-span-5 space-y-3">
            <div className="aspect-[4/3] overflow-hidden bg-[#EBF0F6] border border-[#E2E6EC]">
              <img
                src={LIBRARY_IMG}
                alt="Classic school library reading hall"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-xs font-serif italic text-[#6B7A8F]">
              Representative academic photography celebrating lifelong scholarship and fellowship.
            </p>
          </div>
        </div>

        {/* How Membership Works */}
        <div className="pt-12 border-t border-[#E2E6EC]">
          <h2 className="font-serif text-3xl font-semibold text-[#0F213B] mb-8">
            How membership &amp; verification work
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <p className="font-serif text-2xl font-semibold text-[#7D6122] tabular-nums">01</p>
              <h3 className="mt-2 font-serif text-xl font-semibold text-[#0F213B]">
                Sign in with Google
              </h3>
              <p className="mt-2 text-sm text-[#526072] leading-relaxed">
                Verify your account in one click with Google—no passwords or separate email
                verification required.
              </p>
            </div>
            <div>
              <p className="font-serif text-2xl font-semibold text-[#7D6122] tabular-nums">02</p>
              <h3 className="mt-2 font-serif text-xl font-semibold text-[#0F213B]">
                Submit 5 school details
              </h3>
              <p className="mt-2 text-sm text-[#526072] leading-relaxed">
                Enter your name, passing year (2016 onward), class, city, and country. Optional
                career details and photo can be added anytime.
              </p>
            </div>
            <div>
              <p className="font-serif text-2xl font-semibold text-[#7D6122] tabular-nums">03</p>
              <h3 className="mt-2 font-serif text-xl font-semibold text-[#0F213B]">
                Connect &amp; message safely
              </h3>
              <p className="mt-2 text-sm text-[#526072] leading-relaxed">
                Once approved by an alumnus administrator, you join the public directory and can
                send connection requests and private messages to connected members.
              </p>
            </div>
          </div>
        </div>

        {/* School Location */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pt-12 border-t border-[#E2E6EC] items-center">
          <div className="md:col-span-5 aspect-[4/3] overflow-hidden bg-[#EBF0F6] border border-[#E2E6EC]">
            <img
              src={PATHWAY_IMG}
              alt="Peaceful brick pathway on school grounds"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-7">
            <h2 className="font-serif text-3xl font-semibold text-[#0F213B]">
              Rooted in Bareilly
            </h2>
            <p className="mt-3 text-sm text-[#526072] leading-relaxed">
              Mother&apos;s Public School<br />
              Badaun Road, Maheshpura Crossing<br />
              Bareilly, Uttar Pradesh, India
            </p>
            <div className="mt-6 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/join')}
                className="px-6 py-3 text-sm font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors cursor-pointer"
              >
                Join Alumni Network
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="px-6 py-3 text-sm font-semibold border border-[#CBD3DE] text-[#0F213B] hover:border-[#0F213B] transition-colors cursor-pointer"
              >
                Contact Coordinators
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

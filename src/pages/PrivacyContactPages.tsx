import { useState, type FormEvent } from 'react';
import { contactFormSchema } from '../lib/validation.ts';
import { submitContactMessage } from '../lib/data.ts';
import { useAuth } from '../contexts/AuthContext.tsx';

export function PrivacyPage() {
  return (
    <div className="animate-fade-in max-w-4xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
      <p className="text-xs font-semibold text-[#7D6122]">Governance</p>
      <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold text-[#0F213B]">
        Privacy Policy
      </h1>
      <p className="mt-3 text-xs text-[#6B7A8F]">
        Mother&apos;s Public School Alumni Network · Bareilly, Uttar Pradesh
      </p>

      <div className="mt-10 space-y-8 text-[15px] text-[#2E3C4F] leading-[1.75] border-t border-[#E2E6EC] pt-10">
        <section>
          <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
            1. Independent Community Platform
          </h2>
          <p className="mt-2">
            This portal is an independent alumni networking initiative run by former students of
            Mother&apos;s Public School, Badaun Road, Maheshpura Crossing, Bareilly. It is not an
            officially affiliated school website.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
            2. Information Collected &amp; Public Visibility
          </h2>
          <p className="mt-2">
            When you sign in with Google, we authenticate your account securely through Supabase
            Auth and Google OAuth. Your private email address, OAuth tokens, and internal account
            identifiers are never shown on the public alumni directory or profile pages. Only the
            profile fields you voluntarily submit—name, passing year, class, current city, country,
            education, college, profession, industry, biography, and optional photo—become visible
            after administrator approval.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
            3. Connections &amp; Private Messaging
          </h2>
          <p className="mt-2">
            Private messaging is strictly limited to approved alumni who have accepted each
            other&apos;s connection request. Database Row Level Security ensures that only members
            of a conversation can read or write messages inside it.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
            4. Moderation, Corrections &amp; Deletion
          </h2>
          <p className="mt-2">
            Approved alumni may update their profile details at any time from the Edit Profile page.
            To request full account deletion or report inaccurate information, please contact the
            volunteer alumni administrators through the Contact page.
          </p>
        </section>
      </div>
    </div>
  );
}

export function ContactPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { isConfigured } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [passingYear, setPassingYear] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = contactFormSchema.safeParse({
      name,
      email,
      passing_year: passingYear,
      subject,
      message,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please complete all required fields.');
      return;
    }
    setBusy(true);
    try {
      await submitContactMessage(parsed.data);
      setSent(true);
      setName('');
      setEmail('');
      setPassingYear('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD3DE] focus:border-[#0F213B] focus:outline-none text-[#122033]';

  return (
    <div className="animate-fade-in max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-semibold text-[#7D6122]">Get in Touch</p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-[#0F213B]">
            Contact Coordinators
          </h1>
          <p className="mt-4 text-sm text-[#526072] leading-relaxed">
            Reach out with verification questions, batch reunion notices, account removal requests,
            or feedback about the alumni network.
          </p>

          <dl className="mt-8 pt-6 border-t border-[#E2E6EC] space-y-4 text-sm">
            <div>
              <dt className="text-xs text-[#6B7A8F]">School Location</dt>
              <dd className="mt-0.5 text-[#0F213B] font-medium">
                Mother&apos;s Public School<br />
                Badaun Road, Maheshpura Crossing<br />
                Bareilly, Uttar Pradesh, India
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6B7A8F]">Affiliation Notice</dt>
              <dd className="mt-0.5 text-[#526072]">
                Independent alumni networking initiative; not an official school office desk.
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] p-6 sm:p-10">
          {sent ? (
            <div className="py-10 text-center">
              <h2 className="font-serif text-3xl font-semibold text-[#0F213B]">
                Message received
              </h2>
              <p className="mt-2 text-sm text-[#526072]">
                Thank you for reaching out. An alumni administrator will review your inquiry.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-6 px-5 py-2.5 text-xs font-semibold border border-[#CBD3DE] text-[#0F213B] cursor-pointer"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {!isConfigured ? (
                <div className="p-4 bg-[#FBF8F1] border border-[#E4D3A7] text-xs text-[#5E4716]">
                  Connect your Supabase database to persist contact inquiries. See the{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('/setup')}
                    className="underline font-semibold cursor-pointer"
                  >
                    Setup Guide
                  </button>
                  .
                </div>
              ) : null}

              {error ? (
                <div className="px-4 py-3 text-sm text-[#8B1E1E] bg-[#FDF2F2] border border-[#EBC7C7]">
                  {error}
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c_name" className="block text-xs font-semibold text-[#2E3C4F] mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="c_name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="c_email" className="block text-xs font-semibold text-[#2E3C4F] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="c_email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c_year" className="block text-xs font-semibold text-[#2E3C4F] mb-1.5">
                    Passing Year (optional)
                  </label>
                  <input
                    id="c_year"
                    type="text"
                    value={passingYear}
                    onChange={(e) => setPassingYear(e.target.value)}
                    placeholder="e.g. 2020"
                    className={`${inputCls} tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="c_subject" className="block text-xs font-semibold text-[#2E3C4F] mb-1.5">
                    Subject
                  </label>
                  <input
                    id="c_subject"
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="c_message" className="block text-xs font-semibold text-[#2E3C4F] mb-1.5">
                  Message
                </label>
                <textarea
                  id="c_message"
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="px-6 py-3 text-sm font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

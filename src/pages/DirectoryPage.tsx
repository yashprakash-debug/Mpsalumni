import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { fetchDirectory } from '../lib/data.ts';
import { CLASS_OPTIONS, INDUSTRY_OPTIONS } from '../lib/validation.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { AlumniCard } from '../components/AlumniCard.tsx';
import type { AlumniProfile, DirectoryFilters } from '../types/alumni.ts';

interface DirectoryPageProps {
  onNavigate: (path: string) => void;
}

const PAGE_SIZE = 12;

const EMPTY_FILTERS: DirectoryFilters = {
  query: '',
  passingYear: '',
  className: '',
  city: '',
  country: '',
  profession: '',
  industry: '',
};

export function DirectoryPage({ onNavigate }: DirectoryPageProps) {
  const { isConfigured } = useAuth();
  const [filters, setFilters] = useState<DirectoryFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<DirectoryFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AlumniProfile[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(isConfigured);
  const [error, setError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const load = useCallback(
    async (f: DirectoryFilters, p: number) => {
      if (!isConfigured) {
        setLoading(false);
        setItems([]);
        setTotal(0);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fetchDirectory(f, p, PAGE_SIZE);
        setItems(res.items);
        setTotal(res.total);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load alumni directory.');
      } finally {
        setLoading(false);
      }
    },
    [isConfigured]
  );

  useEffect(() => {
    load(applied, page);
  }, [applied, page, load]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setApplied({ ...filters });
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const inputCls =
    'w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD3DE] focus:border-[#0F213B] focus:outline-none text-[#122033]';

  return (
    <div className="animate-fade-in">
      <section className="bg-[#F5F6F8] border-b border-[#E2E6EC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
          <p className="text-xs font-semibold text-[#7D6122] tracking-wide">
            Public Register
          </p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold text-[#0F213B]">
            Alumni Directory
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#526072] max-w-2xl">
            Browse verified former students across batches, cities, and professions. Public profiles
            are visible without signing in; private emails are never displayed.
          </p>

          {/* Search & Filter Form */}
          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6B7A8F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Search alumni by name, profession, college, or city"
                  value={filters.query}
                  onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
                  placeholder="Search by name, profession, college, or city..."
                  className={`${inputCls} pl-10`}
                />
              </div>
              <input
                type="number"
                aria-label="Passing year"
                min={2016}
                max={new Date().getFullYear() + 1}
                value={filters.passingYear}
                onChange={(e) => setFilters((prev) => ({ ...prev, passingYear: e.target.value }))}
                placeholder="Year (e.g. 2022)"
                className={`${inputCls} md:w-44 tabular-nums`}
              />
              <button
                type="submit"
                className="px-6 py-2.5 text-sm font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="px-4 py-2.5 text-sm font-medium border border-[#CBD3DE] bg-white text-[#0F213B] hover:border-[#0F213B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showAdvanced ? 'Hide filters' : 'More filters'}
              </button>
            </div>

            {showAdvanced ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
                <select
                  aria-label="Class filter"
                  value={filters.className}
                  onChange={(e) => setFilters((prev) => ({ ...prev, className: e.target.value }))}
                  className={inputCls}
                >
                  <option value="">All classes</option>
                  {CLASS_OPTIONS.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label="Current city filter"
                  value={filters.city}
                  onChange={(e) => setFilters((prev) => ({ ...prev, city: e.target.value }))}
                  placeholder="City"
                  className={inputCls}
                />
                <input
                  type="text"
                  aria-label="Country filter"
                  value={filters.country}
                  onChange={(e) => setFilters((prev) => ({ ...prev, country: e.target.value }))}
                  placeholder="Country"
                  className={inputCls}
                />
                <input
                  type="text"
                  aria-label="Profession filter"
                  value={filters.profession}
                  onChange={(e) => setFilters((prev) => ({ ...prev, profession: e.target.value }))}
                  placeholder="Profession"
                  className={inputCls}
                />
                <select
                  aria-label="Industry filter"
                  value={filters.industry}
                  onChange={(e) => setFilters((prev) => ({ ...prev, industry: e.target.value }))}
                  className={inputCls}
                >
                  <option value="">All industries</option>
                  {INDUSTRY_OPTIONS.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </form>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12">
        <div className="flex items-center justify-between gap-4 pb-6 mb-8 border-b border-[#E2E6EC] text-sm text-[#526072]">
          <p className="tabular-nums">
            {loading
              ? 'Loading directory...'
              : `${total.toLocaleString('en-IN')} approved ${total === 1 ? 'alumnus' : 'alumni'} found`}
          </p>
          {(applied.query ||
            applied.passingYear ||
            applied.className ||
            applied.city ||
            applied.country ||
            applied.profession ||
            applied.industry) ? (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F213B] hover:text-[#7D6122] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset filters
            </button>
          ) : null}
        </div>

        {error ? (
          <div className="px-4 py-3 text-sm text-[#8B1E1E] bg-[#FDF2F2] border border-[#EBC7C7] mb-8">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-48 bg-[#F5F6F8] border border-[#E2E6EC] animate-pulse" />
            ))}
          </div>
        ) : items.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((profile) => (
                <AlumniCard
                  key={profile.id}
                  profile={profile}
                  onOpen={(id) => onNavigate(`/alumni/${id}`)}
                />
              ))}
            </div>

            {totalPages > 1 ? (
              <div className="mt-12 flex items-center justify-center gap-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#CBD3DE] text-[#0F213B] hover:border-[#0F213B] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>
                <span className="text-xs text-[#526072] tabular-nums">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#CBD3DE] text-[#0F213B] hover:border-[#0F213B] disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="border border-[#E2E6EC] bg-[#F5F6F8] p-12 text-center max-w-2xl mx-auto">
            <h2 className="font-serif text-2xl font-semibold text-[#0F213B]">
              {isConfigured ? 'No matching alumni profiles yet' : 'Connect your Supabase database to browse live profiles'}
            </h2>
            <p className="mt-2 text-sm text-[#526072] leading-relaxed">
              {isConfigured
                ? 'Try clearing your search filters, or encourage batchmates to register and join the alumni network.'
                : 'No mock or sample alumni accounts are shown here. Once Supabase environment variables are configured, all approved alumni appear immediately.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {isConfigured ? (
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-5 py-2.5 text-xs font-semibold border border-[#CBD3DE] bg-white text-[#0F213B] hover:border-[#0F213B] cursor-pointer"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('/setup')}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] cursor-pointer"
                >
                  Open setup guide
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('/join')}
                className="px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] cursor-pointer"
              >
                Join Alumni Network
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

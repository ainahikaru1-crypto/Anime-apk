import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { AnimeCard } from '../components/AnimeCard';
import { ArtworkCard } from '../components/ArtworkCard';
import { PageHeader } from '../components/PageHeader';
import {
  DEFAULT_SEARCH_FILTERS,
  filterAndSortAnime,
  getAnimeTitleSuggestions,
  type AnimeLanguageFilter,
  type AnimeSearchFilters,
  type AnimeSortOption,
} from '../utils/animeSearch';
import type { PageRoute } from '../types';

const SEARCH_HISTORY_KEY = 'kairo_search_history_v1';
const MAX_HISTORY_ITEMS = 8;

function loadSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())).slice(0, MAX_HISTORY_ITEMS)
      : [];
  } catch {
    return [];
  }
}

function persistSearchHistory(items: string[]): void {
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota issues
  }
}

interface SearchPageProps {
  initialQuery?: string;
  onSelectAnime: (id: string) => void;
  onNavigate?: (page: PageRoute) => void;
  bookmarks: string[];
  onToggleBookmark: (id: string) => void;
}

export const SearchPage: React.FC<SearchPageProps> = ({
  initialQuery = '',
  onSelectAnime,
  onNavigate,
  bookmarks,
  onToggleBookmark,
}) => {
  const { data } = useKairoData();

  const [filters, setFilters] = useState<AnimeSearchFilters>(() => ({
    ...DEFAULT_SEARCH_FILTERS,
    query: initialQuery,
  }));
  const [searchHistory, setSearchHistory] = useState<string[]>(() => loadSearchHistory());
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFilters((prev) => ({ ...prev, query: initialQuery }));
  }, [initialQuery]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const publishedCatalog = useMemo(
    () => data.animeCatalog.filter((a) => a.published !== false),
    [data.animeCatalog]
  );

  const genres = useMemo(() => {
    const set = new Set<string>();
    publishedCatalog.forEach((a) => a.genres.forEach((g) => set.add(g)));
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [publishedCatalog]);

  const releaseYears = useMemo(() => {
    const set = new Set<number>();
    publishedCatalog.forEach((a) => set.add(a.releaseYear));
    return ['All', ...Array.from(set).sort((a, b) => b - a).map(String)];
  }, [publishedCatalog]);

  const studios = useMemo(() => {
    const set = new Set<string>();
    publishedCatalog.forEach((a) => {
      if (a.animationStudio) set.add(a.animationStudio);
    });
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [publishedCatalog]);

  const suggestions = useMemo(
    () => getAnimeTitleSuggestions(publishedCatalog, filters.query, 6),
    [publishedCatalog, filters.query]
  );

  const results = useMemo(
    () => filterAndSortAnime(publishedCatalog, filters),
    [publishedCatalog, filters]
  );

  const recordSearchTerm = (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    setSearchHistory((prev) => {
      const next = [
        trimmed,
        ...prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase()),
      ].slice(0, MAX_HISTORY_ITEMS);
      persistSearchHistory(next);
      return next;
    });
  };

  const removeHistoryItem = (term: string) => {
    setSearchHistory((prev) => {
      const next = prev.filter((item) => item !== term);
      persistSearchHistory(next);
      return next;
    });
  };

  const clearAllHistory = () => {
    setSearchHistory([]);
    persistSearchHistory([]);
  };

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (filters.query.trim()) {
      recordSearchTerm(filters.query);
    }
    setSuggestionsOpen(false);
  };

  const handleClearSearch = () => {
    setFilters((prev) => ({ ...prev, query: '' }));
    setSuggestionsOpen(false);
  };

  const handleResetFilters = () => {
    setFilters({ ...DEFAULT_SEARCH_FILTERS });
    setSuggestionsOpen(false);
  };

  const activeFilterPills = useMemo(() => {
    const items: { key: keyof AnimeSearchFilters; label: string }[] = [];
    if (filters.query.trim()) items.push({ key: 'query', label: `Query: “${filters.query.trim()}”` });
    if (filters.genre !== 'All') items.push({ key: 'genre', label: `Genre: ${filters.genre}` });
    if (filters.year !== 'All') items.push({ key: 'year', label: `Year: ${filters.year}` });
    if (filters.status !== 'All') items.push({ key: 'status', label: `Status: ${filters.status}` });
    if (filters.language !== 'All') items.push({ key: 'language', label: `Language: ${filters.language}` });
    if (filters.dubStatus !== 'All') items.push({ key: 'dubStatus', label: `Hindi Dub: ${filters.dubStatus}` });
    if (filters.studio !== 'All') items.push({ key: 'studio', label: `Studio: ${filters.studio}` });
    if (filters.format !== 'All') items.push({ key: 'format', label: `Format: ${filters.format}` });
    return items;
  }, [filters]);

  const activeNonQueryCount = activeFilterPills.filter((i) => i.key !== 'query').length;
  const hasAnyFilterOrNonDefaultSort =
    activeFilterPills.length > 0 || filters.sortBy !== DEFAULT_SEARCH_FILTERS.sortBy;

  const clearSingleFilter = (key: keyof AnimeSearchFilters) => {
    setFilters((prev) => ({
      ...prev,
      [key]: key === 'query' ? '' : 'All',
    }));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
      <PageHeader
        kicker="Catalog Discovery"
        title="Advanced Anime Search"
        description="Search across English, Japanese, and Hindi titles with multi-criteria filters for genre, release year, status, language, Hindi dubbing, and animation studio."
        onBackHome={onNavigate}
        action={
          onNavigate ? (
            <button
              type="button"
              onClick={() => onNavigate('directory')}
              className="min-h-[42px] rounded-xl border border-[#F5EFE6]/18 bg-[#221712] px-4 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55]"
            >
              Browse Curated Directory
            </button>
          ) : undefined
        }
      />

      {/* Search Bar + Live Suggestions + Search History */}
      <section className="rounded-3xl border border-[#F5EFE6]/12 bg-[#201510] p-5 sm:p-6 space-y-4">
        <div ref={searchContainerRef} className="relative">
          <form onSubmit={handleSubmitSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C88A55]" />
              <input
                type="text"
                value={filters.query}
                onFocus={() => setSuggestionsOpen(true)}
                onChange={(e) => {
                  setFilters((prev) => ({ ...prev, query: e.target.value }));
                  setSuggestionsOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSuggestionsOpen(false);
                  }
                }}
                placeholder="Search English, Japanese (e.g. Akane Cha), or Hindi titles (e.g. लाल चाय)..."
                aria-label="Search anime by English, Japanese, or Hindi title"
                className="w-full min-h-[48px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] pl-11 pr-11 py-3 text-sm sm:text-base text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
              />
              {filters.query && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search query"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#B39B83] hover:bg-[#261A14] hover:text-[#F5EFE6]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex gap-2.5 shrink-0">
              <button
                type="submit"
                className="min-h-[48px] flex-1 sm:flex-none rounded-xl bg-[#C88A55] px-6 py-3 text-sm font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors whitespace-nowrap"
              >
                Search Anime
              </button>
              {filters.query && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="min-h-[48px] rounded-xl border border-[#F5EFE6]/18 bg-[#17100C] px-4 py-3 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55] whitespace-nowrap"
                >
                  Clear Search
                </button>
              )}
            </div>
          </form>

          {/* Live Search Suggestions Dropdown */}
          {suggestionsOpen && filters.query.trim().length > 0 && (
            <div
              role="listbox"
              aria-label="Live anime search suggestions"
              className="absolute left-0 right-0 z-30 mt-2 rounded-2xl border border-[#C88A55]/35 bg-[#1B120E] p-3 shadow-2xl"
            >
              {suggestions.length === 0 ? (
                <div className="px-3 py-3 text-xs text-[#B39B83]">
                  No quick title matches for “{filters.query.trim()}”. Press Search or try resetting active filters below.
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="px-3 py-1 text-[11px] font-mono text-[#C88A55]">
                    Live Title Suggestions
                  </div>
                  {suggestions.map(({ anime, matchedField }) => (
                    <button
                      key={anime.id}
                      type="button"
                      onClick={() => {
                        recordSearchTerm(anime.title);
                        setSuggestionsOpen(false);
                        onSelectAnime(anime.id);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#271B15] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 shrink-0 overflow-hidden rounded-lg border border-[#F5EFE6]/12">
                          <ArtworkCard
                            imageUrl={anime.imageUrl}
                            motif={anime.posterMotif}
                            title={anime.title}
                            aspectClass="aspect-[3/4]"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#F5EFE6] truncate">
                            {anime.title}
                          </div>
                          <div className="text-xs text-[#A8927B] truncate">
                            {anime.japaneseTitle}
                            {anime.hindiTitle ? ` · ${anime.hindiTitle}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-right">
                        <div className="hidden sm:block">
                          <div className="text-[11px] font-mono text-[#E6B88A]">
                            {matchedField}
                          </div>
                          <div className="text-[11px] font-mono text-[#9E8872] tabular-nums">
                            {anime.releaseYear} · {anime.hindiDubStatus}
                          </div>
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-[#C88A55]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Search History Bar */}
        {searchHistory.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F5EFE6]/8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#A8927B]">
                <Clock className="h-3.5 w-3.5 text-[#C88A55]" />
                <span>Recent Searches:</span>
              </span>
              {searchHistory.map((term) => (
                <div
                  key={term}
                  className="inline-flex items-center rounded-xl border border-[#F5EFE6]/12 bg-[#160F0C] text-xs text-[#E6D9C7]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setFilters((prev) => ({ ...prev, query: term }));
                      setSuggestionsOpen(false);
                    }}
                    className="min-h-[34px] pl-3 pr-1.5 py-1 hover:text-[#E6B88A] transition-colors"
                  >
                    {term}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeHistoryItem(term)}
                    aria-label={`Remove ${term} from search history`}
                    className="min-h-[34px] pr-2 pl-1 text-[#8A745F] hover:text-[#E89B74]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={clearAllHistory}
              className="inline-flex items-center gap-1 text-xs font-mono text-[#B39B83] hover:text-[#E89B74]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear History</span>
            </button>
          </div>
        )}
      </section>

      {/* Multi-Filter Deck (Responsive for Mobile, Android Tablets & Desktop) */}
      <section className="rounded-3xl border border-[#F5EFE6]/12 bg-[#201510] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-[#C88A55]" />
            <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#F5EFE6]">
              Filters & Sorting
            </h2>
            <span className="text-xs font-mono text-[#B39B83] tabular-nums">
              ({results.length} {results.length === 1 ? 'Match' : 'Matches'})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              className="lg:hidden min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#F5EFE6]/18 bg-[#160F0C] px-4 py-2 text-xs font-semibold text-[#F5EFE6] hover:border-[#C88A55]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#C88A55]" />
              <span>
                {mobileFiltersOpen ? 'Hide Filters' : 'Filters'}
                {activeNonQueryCount > 0 ? ` (${activeNonQueryCount})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={handleResetFilters}
              disabled={!hasAnyFilterOrNonDefaultSort}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#C88A55]/45 bg-[#18100C] px-4 py-2 text-xs font-semibold text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C] disabled:opacity-45 disabled:hover:bg-[#18100C] disabled:hover:text-[#E6B88A] transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filters</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Grid (Always shown on desktop; toggleable on mobile/tablet; quick sort always accessible) */}
        <div className={`${mobileFiltersOpen ? 'grid' : 'hidden lg:grid'} gap-3 sm:grid-cols-2 lg:grid-cols-4`}>
          <div>
            <label htmlFor="filter-genre" className="block text-xs font-mono text-[#A8927B] mb-1.5">
              Genre
            </label>
            <select
              id="filter-genre"
              value={filters.genre}
              onChange={(e) => setFilters((prev) => ({ ...prev, genre: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g === 'All' ? 'All Genres' : g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-year" className="block text-xs font-mono text-[#A8927B] mb-1.5">
              Release Year
            </label>
            <select
              id="filter-year"
              value={filters.year}
              onChange={(e) => setFilters((prev) => ({ ...prev, year: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] font-mono tabular-nums focus:border-[#C88A55] focus:outline-none"
            >
              {releaseYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr === 'All' ? 'All Years' : yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-status" className="block text-xs font-mono text-[#A8927B] mb-1.5">
              Anime Status
            </label>
            <select
              id="filter-status"
              value={filters.status}
              onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Ongoing">Ongoing</option>
              <option value="Completed">Completed</option>
              <option value="Upcoming">Upcoming</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-language" className="block text-xs font-mono text-[#A8927B] mb-1.5">
              Audio / Release Language
            </label>
            <select
              id="filter-language"
              value={filters.language}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  language: e.target.value as AnimeLanguageFilter,
                }))
              }
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              <option value="All">All Languages</option>
              <option value="Japanese">Japanese</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi (Dub Live)</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-dub-status" className="block text-xs font-mono text-[#A8927B] mb-1.5">
              Hindi Dub Status
            </label>
            <select
              id="filter-dub-status"
              value={filters.dubStatus}
              onChange={(e) => setFilters((prev) => ({ ...prev, dubStatus: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              <option value="All">All Dub Statuses</option>
              <option value="Available">Available</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Announced">Announced</option>
              <option value="Not Available">Not Available</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-studio" className="block text-xs font-mono text-[#A8927B] mb-1.5">
              Animation Studio
            </label>
            <select
              id="filter-studio"
              value={filters.studio}
              onChange={(e) => setFilters((prev) => ({ ...prev, studio: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              {studios.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Studios' : s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-format" className="block text-xs font-mono text-[#A8927B] mb-1.5">
              Format
            </label>
            <select
              id="filter-format"
              value={filters.format}
              onChange={(e) => setFilters((prev) => ({ ...prev, format: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              <option value="All">All Formats</option>
              <option value="TV Series">TV Series</option>
              <option value="Feature Film">Feature Film</option>
              <option value="ONA">ONA</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-sort" className="block text-xs font-mono text-[#A8927B] mb-1.5">
              Sort Order
            </label>
            <select
              id="filter-sort"
              value={filters.sortBy}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, sortBy: e.target.value as AnimeSortOption }))
              }
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="alpha-asc">Alphabetical (A–Z)</option>
              <option value="alpha-desc">Alphabetical (Z–A)</option>
              <option value="popularity">Most Popular</option>
              <option value="score">Highest Rated</option>
            </select>
          </div>
        </div>

        {/* Always-visible Sort bar on Mobile/Tablet when filter drawer is collapsed */}
        {!mobileFiltersOpen && (
          <div className="grid gap-3 sm:grid-cols-2 lg:hidden pt-1">
            <div>
              <label htmlFor="mobile-language" className="block text-xs font-mono text-[#A8927B] mb-1">
                Language
              </label>
              <select
                id="mobile-language"
                value={filters.language}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    language: e.target.value as AnimeLanguageFilter,
                  }))
                }
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
              >
                <option value="All">All Languages</option>
                <option value="Japanese">Japanese</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi (Dub Live)</option>
              </select>
            </div>
            <div>
              <label htmlFor="mobile-sort" className="block text-xs font-mono text-[#A8927B] mb-1">
                Sort Order
              </label>
              <select
                id="mobile-sort"
                value={filters.sortBy}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, sortBy: e.target.value as AnimeSortOption }))
                }
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="alpha-asc">Alphabetical (A–Z)</option>
                <option value="alpha-desc">Alphabetical (Z–A)</option>
                <option value="popularity">Most Popular</option>
                <option value="score">Highest Rated</option>
              </select>
            </div>
          </div>
        )}

        {/* Active Filter Criteria Strip */}
        {activeFilterPills.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F5EFE6]/8">
            <span className="text-xs font-mono text-[#A8927B]">Active Filters:</span>
            {activeFilterPills.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => clearSingleFilter(item.key)}
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-xl border border-[#C88A55]/45 bg-[#291B14] px-3 py-1 text-xs font-medium text-[#F5EFE6] hover:border-[#E89B74]"
              >
                <span>{item.label}</span>
                <X className="h-3.5 w-3.5 text-[#E6B88A]" />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Search Results Grid or Helpful Empty State */}
      {results.length === 0 ? (
        <div className="rounded-3xl border border-[#F5EFE6]/12 bg-[#201510] p-8 sm:p-12 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C88A55]/15 text-[#C88A55]">
            <Search className="h-6 w-6" />
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
              No matching anime found
            </h2>
            <p className="text-sm leading-relaxed text-[#C7B5A1]">
              {filters.query.trim()
                ? `We couldn’t find any anime matching “${filters.query.trim()}” with your current filter combination.`
                : 'No anime titles match all selected filters at once.'}{' '}
              Try broadening the release year, switching language back to All, or resetting your filters.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {filters.query.trim() && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="min-h-[44px] rounded-xl border border-[#F5EFE6]/20 bg-[#17100C] px-5 py-2.5 text-xs font-semibold text-[#F5EFE6] hover:border-[#C88A55]"
              >
                Clear Search Query
              </button>
            )}
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[44px] rounded-xl bg-[#C88A55] px-6 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
            >
              Reset All Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {results.map((anime) => (
            <AnimeCard
              key={anime.id}
              anime={anime}
              onSelect={onSelectAnime}
              isBookmarked={bookmarks.includes(anime.id)}
              onToggleBookmark={onToggleBookmark}
              showExtendedMeta
            />
          ))}
        </div>
      )}
    </div>
  );
};

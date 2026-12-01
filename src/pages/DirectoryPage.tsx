import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { AnimeCard } from '../components/AnimeCard';
import { PageHeader } from '../components/PageHeader';
import { AdPlacement } from '../components/AdPlacement';
import { PageRoute } from '../types';
import { getActiveAdsForSlot } from '../utils/ads';
import { isAdFreeUser } from '../utils/membership';

interface DirectoryPageProps {
  initialQuery?: string;
  onSelectAnime: (id: string) => void;
  onNavigate?: (page: PageRoute) => void;
  bookmarks: string[];
  onToggleBookmark: (id: string) => void;
}

const CATEGORIES = [
  'All Categories',
  'Action & Historical',
  'Slice of Life & Music',
  'Mystery & Sci-Fi',
  'Upcoming 2027',
] as const;

export const DirectoryPage: React.FC<DirectoryPageProps> = ({
  initialQuery = '',
  onSelectAnime,
  onNavigate,
  bookmarks,
  onToggleBookmark,
}) => {
  const { data, user, adConfig } = useKairoData();
  const showDesktopSidebar = Boolean(
    onNavigate && !isAdFreeUser(user) && getActiveAdsForSlot(adConfig, 'desktop_sidebar').length > 0
  );
  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>('All Categories');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedDubStatus, setSelectedDubStatus] = useState('All');
  const [selectedFormat, setSelectedFormat] = useState('All');
  const [sortBy, setSortBy] = useState<'popularity' | 'newest' | 'score' | 'title'>('popularity');
  const [hindiOnly, setHindiOnly] = useState(false);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const publishedCatalog = useMemo(
    () => data.animeCatalog.filter((a) => a.published !== false),
    [data.animeCatalog]
  );

  const genres = useMemo(() => {
    const set = new Set<string>();
    publishedCatalog.forEach((a) => a.genres.forEach((g) => set.add(g)));
    return ['All', ...Array.from(set).sort()];
  }, [publishedCatalog]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = publishedCatalog.filter((item) => {
      if (q) {
        const hay = `${item.title} ${item.japaneseTitle} ${item.hindiTitle || ''} ${item.animationStudio} ${item.genres.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (selectedCategory === 'Action & Historical') {
        if (!item.genres.some((g) => g === 'Action' || g === 'Historical' || g === 'Adventure')) return false;
      } else if (selectedCategory === 'Slice of Life & Music') {
        if (!item.genres.some((g) => g === 'Slice of Life' || g === 'Music')) return false;
      } else if (selectedCategory === 'Mystery & Sci-Fi') {
        if (!item.genres.some((g) => g === 'Mystery' || g === 'Sci-Fi' || g === 'Seinen')) return false;
      } else if (selectedCategory === 'Upcoming 2027') {
        if (item.status !== 'Upcoming' && !item.isUpcoming) return false;
      }
      if (selectedGenre !== 'All' && !item.genres.includes(selectedGenre)) return false;
      if (selectedStatus !== 'All' && item.status !== selectedStatus) return false;
      if (selectedDubStatus !== 'All' && item.hindiDubStatus !== selectedDubStatus) return false;
      if (selectedFormat !== 'All' && item.format !== selectedFormat) return false;
      if (hindiOnly && item.hindiDubStatus === 'Not Available') return false;
      if (bookmarkedOnly && !bookmarks.includes(item.id)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'newest') {
        if (b.releaseYear !== a.releaseYear) return b.releaseYear - a.releaseYear;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      }
      if (sortBy === 'score') return b.score - a.score;
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      const popA = (a.popularity ?? Math.round(a.score * 10)) + (a.isTrending ? 15 : 0);
      const popB = (b.popularity ?? Math.round(b.score * 10)) + (b.isTrending ? 15 : 0);
      return popB - popA || b.score - a.score;
    });
  }, [
    publishedCatalog,
    query,
    selectedCategory,
    selectedGenre,
    selectedStatus,
    selectedDubStatus,
    selectedFormat,
    sortBy,
    hindiOnly,
    bookmarkedOnly,
    bookmarks,
  ]);

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('All Categories');
    setSelectedGenre('All');
    setSelectedStatus('All');
    setSelectedDubStatus('All');
    setSelectedFormat('All');
    setSortBy('popularity');
    setHindiOnly(false);
    setBookmarkedOnly(false);
  };

  const hasActiveFilters =
    Boolean(query) ||
    selectedCategory !== 'All Categories' ||
    selectedGenre !== 'All' ||
    selectedStatus !== 'All' ||
    selectedDubStatus !== 'All' ||
    selectedFormat !== 'All' ||
    hindiOnly ||
    bookmarkedOnly;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
      <PageHeader
        kicker="Curated Catalog"
        title="Anime Directory"
        description="Browse licensed series and theatrical features tracked across India, filterable by genre, anime status, Hindi dub availability, and popularity."
        onBackHome={onNavigate}
        action={
          onNavigate ? (
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#C88A55]/45 bg-[#201510] px-4 py-2 text-xs font-semibold text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C] transition-colors"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Advanced Search & Filters</span>
            </button>
          ) : undefined
        }
      />

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-[#C88A55] text-[#160F0C]'
                : 'border border-[#F5EFE6]/15 bg-[#201510] text-[#E6D9C7] hover:border-[#C88A55]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-4 sm:p-5 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8927B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search English, Japanese, Hindi title, or studio..."
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] pl-10 pr-4 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              aria-label="Filter by genre"
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              {genres.map((g) => (
                <option key={g} value={g}>
                  Genre: {g}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              aria-label="Filter by anime status"
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              <option value="All">Status: All</option>
              <option value="Ongoing">Ongoing</option>
              <option value="Completed">Completed</option>
              <option value="Upcoming">Upcoming</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={selectedDubStatus}
              onChange={(e) => setSelectedDubStatus(e.target.value)}
              aria-label="Filter by Hindi dub status"
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              <option value="All">Hindi Dub: All</option>
              <option value="Available">Available</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Announced">Announced</option>
              <option value="Not Available">Not Available</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'popularity' | 'newest' | 'score' | 'title')}
              aria-label="Sort anime"
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              <option value="popularity">Sort: Popularity</option>
              <option value="newest">Sort: Newest</option>
              <option value="score">Sort: Top Rated</option>
              <option value="title">Sort: Title A–Z</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F5EFE6]/8">
          <div className="flex flex-wrap items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#C88A55] mr-1" />
            {['All', 'TV Series', 'Feature Film', 'ONA'].map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setSelectedFormat(fmt)}
                className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedFormat === fmt
                    ? 'bg-[#9E6B43] text-[#F5EFE6]'
                    : 'text-[#B39B83] hover:text-[#F5EFE6]'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setHindiOnly((p) => !p)}
              className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                hindiOnly
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'border border-[#F5EFE6]/15 bg-[#150E0B] text-[#E6D9C7] hover:border-[#C88A55]'
              }`}
            >
              Hindi Audio Tracked
            </button>
            <button
              type="button"
              onClick={() => setBookmarkedOnly((p) => !p)}
              className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                bookmarkedOnly
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'border border-[#F5EFE6]/15 bg-[#150E0B] text-[#E6D9C7] hover:border-[#C88A55]'
              }`}
            >
              Favourites ({bookmarks.length})
            </button>
            <span className="ml-2 text-xs font-mono text-[#B39B83] tabular-nums">
              {filtered.length} Results
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] inline-flex items-center gap-1 px-2 text-xs font-mono text-[#E6B88A] hover:text-[#F5EFE6]"
              >
                <X className="h-3.5 w-3.5" /> Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {onNavigate && <AdPlacement placement="directory" onNavigate={onNavigate} />}

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-12 text-center space-y-3">
          <p className="font-editorial text-2xl text-[#F5EFE6]">No matching titles in this filter.</p>
          <p className="text-sm text-[#B39B83]">Try clearing your search query or viewing all categories.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-2 rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C]"
          >
            Show All Anime
          </button>
        </div>
      ) : showDesktopSidebar && onNavigate ? (
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          <div className="lg:col-span-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((anime) => (
              <AnimeCard
                key={anime.id}
                anime={anime}
                onSelect={onSelectAnime}
                isBookmarked={bookmarks.includes(anime.id)}
                onToggleBookmark={onToggleBookmark}
              />
            ))}
          </div>
          <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-24">
            <AdPlacement placement="desktop_sidebar" variant="sidebar" onNavigate={onNavigate} />
          </aside>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((anime) => (
            <AnimeCard
              key={anime.id}
              anime={anime}
              onSelect={onSelectAnime}
              isBookmarked={bookmarks.includes(anime.id)}
              onToggleBookmark={onToggleBookmark}
            />
          ))}
        </div>
      )}
    </div>
  );
};

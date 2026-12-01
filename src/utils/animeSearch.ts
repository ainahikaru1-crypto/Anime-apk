import type { AnimeItem } from '../types';

export type AnimeLanguageFilter = 'All' | 'Japanese' | 'English' | 'Hindi';

export type AnimeSortOption =
  | 'newest'
  | 'oldest'
  | 'alpha-asc'
  | 'alpha-desc'
  | 'popularity'
  | 'score';

export interface AnimeSearchFilters {
  query: string;
  genre: string;
  year: string;
  status: string;
  language: AnimeLanguageFilter;
  dubStatus: string;
  studio: string;
  format: string;
  sortBy: AnimeSortOption;
}

export const DEFAULT_SEARCH_FILTERS: AnimeSearchFilters = {
  query: '',
  genre: 'All',
  year: 'All',
  status: 'All',
  language: 'All',
  dubStatus: 'All',
  studio: 'All',
  format: 'All',
  sortBy: 'newest',
};

export function getAnimeLanguages(anime: AnimeItem): ('Japanese' | 'English' | 'Hindi')[] {
  const langs: ('Japanese' | 'English' | 'Hindi')[] = [];
  if (anime.japaneseTitle?.trim()) {
    langs.push('Japanese');
  }
  if (anime.title?.trim()) {
    langs.push('English');
  }
  if (anime.hindiDubStatus === 'Available') {
    langs.push('Hindi');
  }
  return langs;
}

export function matchesTitleOrMetaQuery(anime: AnimeItem, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const searchable = [
    anime.title,
    anime.japaneseTitle,
    anime.hindiTitle || '',
    anime.animationStudio,
    anime.genres.join(' '),
    anime.tagline,
  ]
    .join(' ')
    .toLowerCase();

  return searchable.includes(q);
}

export function filterAndSortAnime(
  catalog: AnimeItem[],
  filters: AnimeSearchFilters
): AnimeItem[] {
  const filtered = catalog.filter((item) => {
    if (item.published === false) return false;

    if (!matchesTitleOrMetaQuery(item, filters.query)) {
      return false;
    }

    if (filters.genre !== 'All' && !item.genres.includes(filters.genre)) {
      return false;
    }

    if (filters.year !== 'All' && String(item.releaseYear) !== filters.year) {
      return false;
    }

    if (filters.status !== 'All' && item.status !== filters.status) {
      return false;
    }

    if (filters.language !== 'All') {
      const langs = getAnimeLanguages(item);
      if (!langs.includes(filters.language)) {
        return false;
      }
    }

    if (filters.dubStatus !== 'All' && item.hindiDubStatus !== filters.dubStatus) {
      return false;
    }

    if (filters.studio !== 'All' && item.animationStudio !== filters.studio) {
      return false;
    }

    if (filters.format !== 'All' && item.format !== filters.format) {
      return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'newest': {
        if (b.releaseYear !== a.releaseYear) return b.releaseYear - a.releaseYear;
        const createdCmp = (b.createdAt || '').localeCompare(a.createdAt || '');
        if (createdCmp !== 0) return createdCmp;
        return a.title.localeCompare(b.title);
      }
      case 'oldest': {
        if (a.releaseYear !== b.releaseYear) return a.releaseYear - b.releaseYear;
        const createdCmp = (a.createdAt || '').localeCompare(b.createdAt || '');
        if (createdCmp !== 0) return createdCmp;
        return a.title.localeCompare(b.title);
      }
      case 'alpha-asc':
        return a.title.localeCompare(b.title);
      case 'alpha-desc':
        return b.title.localeCompare(a.title);
      case 'score':
        return b.score - a.score || a.title.localeCompare(b.title);
      case 'popularity':
      default: {
        const popA = (a.popularity ?? Math.round(a.score * 10)) + (a.isTrending ? 15 : 0);
        const popB = (b.popularity ?? Math.round(b.score * 10)) + (b.isTrending ? 15 : 0);
        return popB - popA || b.score - a.score;
      }
    }
  });
}

export interface SearchSuggestion {
  anime: AnimeItem;
  matchedField: 'English Title' | 'Japanese Title' | 'Hindi Title' | 'Studio & Genre';
}

export function getAnimeTitleSuggestions(
  catalog: AnimeItem[],
  rawQuery: string,
  limit = 6
): SearchSuggestion[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const published = catalog.filter((a) => a.published !== false);
  const scored: { suggestion: SearchSuggestion; rank: number }[] = [];

  for (const anime of published) {
    const en = anime.title.toLowerCase();
    const jp = anime.japaneseTitle.toLowerCase();
    const hi = (anime.hindiTitle || '').toLowerCase();
    const studio = anime.animationStudio.toLowerCase();
    const genres = anime.genres.join(' ').toLowerCase();

    if (en.includes(q)) {
      scored.push({
        suggestion: { anime, matchedField: 'English Title' },
        rank: en.startsWith(q) ? 100 : 80,
      });
    } else if (jp.includes(q)) {
      scored.push({
        suggestion: { anime, matchedField: 'Japanese Title' },
        rank: jp.startsWith(q) ? 95 : 75,
      });
    } else if (hi && hi.includes(q)) {
      scored.push({
        suggestion: { anime, matchedField: 'Hindi Title' },
        rank: hi.startsWith(q) ? 95 : 75,
      });
    } else if (studio.includes(q) || genres.includes(q)) {
      scored.push({
        suggestion: { anime, matchedField: 'Studio & Genre' },
        rank: 50,
      });
    }
  }

  return scored
    .sort((a, b) => b.rank - a.rank || a.suggestion.anime.title.localeCompare(b.suggestion.anime.title))
    .slice(0, limit)
    .map((entry) => entry.suggestion);
}

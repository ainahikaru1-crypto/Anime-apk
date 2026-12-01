import type {
  AnimeItem,
  HindiDubEntry,
  UpcomingReleaseDate,
  WatchlistEntry,
} from '../types';

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface CountdownResult {
  isPast: boolean;
  isToday: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  label: string;
}

export interface MonthGridCell {
  isoKey: string;
  dayOfMonth: number;
  inMonth: boolean;
}

export interface EnrichedUpcomingRelease extends UpcomingReleaseDate {
  anime?: AnimeItem;
  linkedDub?: HindiDubEntry;
  resolvedGenres: string[];
  effectiveDateStatus: 'Confirmed' | 'Estimated';
  officialHindiDubConfirmed: boolean;
  confirmedHindiDubDate?: string;
  targetMs: number | null;
  isoDayKey: string | null;
  year: number | null;
  monthIndex: number | null;
}

export interface RecommendedAnimeResult {
  anime: AnimeItem;
  score: number;
  reasons: string[];
}

export function parseReleaseTimestamp(rel: Pick<UpcomingReleaseDate, 'isoDate' | 'releaseDate'>): number | null {
  if (rel.isoDate && rel.isoDate.trim()) {
    const parsed = Date.parse(rel.isoDate.trim());
    if (!Number.isNaN(parsed)) return parsed;
  }

  const raw = (rel.releaseDate || '').trim();
  if (!raw || /tba/i.test(raw)) return null;

  // Clean qualifiers like "(Est.)"
  const cleaned = raw.replace(/\(est\.?[^)]*\)/gi, '').trim();
  // Try parsing date strings like "Dec 05, 2026" at 20:00 IST
  const match = /^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/.exec(cleaned);
  if (match) {
    const monthToken = match[1].toLowerCase().slice(0, 3);
    const mIdx = SHORT_MONTH_NAMES.findIndex((m) => m.toLowerCase() === monthToken);
    if (mIdx >= 0) {
      const day = String(Number(match[2])).padStart(2, '0');
      const month = String(mIdx + 1).padStart(2, '0');
      const iso = `${match[3]}-${month}-${day}T20:00:00+05:30`;
      const ts = Date.parse(iso);
      if (!Number.isNaN(ts)) return ts;
    }
  }

  const fallback = Date.parse(cleaned);
  return Number.isNaN(fallback) ? null : fallback;
}

export function toIstDayKey(timestampMs: number): string {
  // Shift UTC ms by +05:30 to extract IST calendar YYYY-MM-DD deterministically
  const ist = new Date(timestampMs + 330 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getEffectiveDateStatus(rel: UpcomingReleaseDate): 'Confirmed' | 'Estimated' {
  if (rel.dateStatus === 'Estimated') return 'Estimated';
  if (rel.dateStatus === 'Confirmed') return 'Confirmed';
  if (/\best\b|estimated|window|tba|tentative/i.test(`${rel.releaseDate} ${rel.note}`)) {
    return 'Estimated';
  }
  return 'Confirmed';
}

export function computeCountdown(targetMs: number | null, nowMs: number = Date.now()): CountdownResult {
  if (targetMs === null || Number.isNaN(targetMs)) {
    return {
      isPast: false,
      isToday: false,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      label: 'Window Announced',
    };
  }

  const diff = targetMs - nowMs;
  const targetDayKey = toIstDayKey(targetMs);
  const nowDayKey = toIstDayKey(nowMs);
  const isSameDay = targetDayKey === nowDayKey;

  if (diff <= 0) {
    return {
      isPast: true,
      isToday: isSameDay,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      label: isSameDay ? 'Airing Today' : 'Released',
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  if (days === 0) {
    return {
      isPast: false,
      isToday: isSameDay || days === 0,
      days,
      hours,
      minutes,
      seconds,
      label: `${isSameDay ? 'Today · ' : ''}${hh}h ${mm}m ${ss}s`,
    };
  }

  return {
    isPast: false,
    isToday: false,
    days,
    hours,
    minutes,
    seconds,
    label: `${days}d ${hh}h ${mm}m ${ss}s`,
  };
}

/**
 * Builds a Monday-start 7-column calendar grid for the given year & 0-indexed month.
 */
export function buildMonthGrid(year: number, monthIndex: number): MonthGridCell[] {
  const firstDayUtc = new Date(Date.UTC(year, monthIndex, 1));
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const jsDay = firstDayUtc.getUTCDay();
  const leadingEmpty = (jsDay + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((leadingEmpty + daysInMonth) / 7) * 7;

  const cells: MonthGridCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const dayOffset = i - leadingEmpty + 1;
    const cellDate = new Date(Date.UTC(year, monthIndex, dayOffset));
    const y = cellDate.getUTCFullYear();
    const m = String(cellDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(cellDate.getUTCDate()).padStart(2, '0');
    cells.push({
      isoKey: `${y}-${m}-${d}`,
      dayOfMonth: cellDate.getUTCDate(),
      inMonth: cellDate.getUTCMonth() === monthIndex && cellDate.getUTCFullYear() === year,
    });
  }
  return cells;
}

export function enrichUpcomingReleases(
  upcomingReleases: UpcomingReleaseDate[],
  animeCatalog: AnimeItem[],
  hindiDubs: HindiDubEntry[]
): EnrichedUpcomingRelease[] {
  const publishedAnime = animeCatalog.filter((a) => a.published !== false);
  const animeById = new Map(publishedAnime.map((a) => [a.id, a]));
  const dubByAnimeId = new Map<string, HindiDubEntry>();
  for (const dub of hindiDubs) {
    if (dub.published === false) continue;
    if (dub.animeId && !dubByAnimeId.has(dub.animeId)) {
      dubByAnimeId.set(dub.animeId, dub);
    }
  }

  return upcomingReleases
    .map((rel) => {
      const anime = animeById.get(rel.animeId);
      const linkedDub = dubByAnimeId.get(rel.animeId);
      const targetMs = parseReleaseTimestamp(rel);
      const isoDayKey = targetMs !== null ? toIstDayKey(targetMs) : null;
      let year: number | null = null;
      let monthIndex: number | null = null;

      if (isoDayKey) {
        year = Number(isoDayKey.slice(0, 4));
        monthIndex = Number(isoDayKey.slice(5, 7)) - 1;
      } else {
        const yearMatch = /\b(20\d{2})\b/.exec(`${rel.monthLabel} ${rel.releaseDate}`);
        if (yearMatch) year = Number(yearMatch[1]);
        const mIdx = MONTH_NAMES.findIndex((m) =>
          `${rel.monthLabel} ${rel.releaseDate}`.toLowerCase().includes(m.toLowerCase())
        );
        if (mIdx >= 0) monthIndex = mIdx;
      }

      const resolvedGenres = Array.from(
        new Set([...(rel.genres || []), ...(anime?.genres || [])].filter(Boolean))
      );

      // Strictly guard Hindi dub confirmation against unconfirmed tracker entries
      const trackerUnconfirmed = linkedDub?.status === 'Unconfirmed';
      const officialHindiDubConfirmed = Boolean(rel.hindiDubConfirmed && !trackerUnconfirmed);

      let confirmedHindiDubDate: string | undefined;
      if (officialHindiDubConfirmed) {
        if (rel.hindiDubReleaseDate && rel.hindiDubReleaseDate.trim()) {
          confirmedHindiDubDate = rel.hindiDubReleaseDate.trim();
        } else if (linkedDub?.expectedReleaseConfirmed && linkedDub.expectedReleaseDate) {
          confirmedHindiDubDate = linkedDub.expectedReleaseDate;
        }
      }

      return {
        ...rel,
        anime,
        linkedDub,
        resolvedGenres,
        effectiveDateStatus: getEffectiveDateStatus(rel),
        officialHindiDubConfirmed,
        confirmedHindiDubDate,
        targetMs,
        isoDayKey,
        year,
        monthIndex,
      };
    })
    .sort((a, b) => {
      if (a.targetMs !== null && b.targetMs !== null) return a.targetMs - b.targetMs;
      if (a.targetMs !== null) return -1;
      if (b.targetMs !== null) return 1;
      return a.animeTitle.localeCompare(b.animeTitle);
    });
}

export interface ReleaseFilterCriteria {
  year: string; // 'All' or '2026' | '2027'
  month: string; // 'All' or '0'..'11'
  genre: string; // 'All' or genre name
  dateStatus: 'All' | 'Confirmed' | 'Estimated';
  hindiDubOnly: boolean;
}

export function filterUpcomingReleases(
  releases: EnrichedUpcomingRelease[],
  filters: ReleaseFilterCriteria
): EnrichedUpcomingRelease[] {
  return releases.filter((rel) => {
    if (filters.year !== 'All' && String(rel.year ?? '') !== filters.year) {
      return false;
    }
    if (filters.month !== 'All' && String(rel.monthIndex ?? '') !== filters.month) {
      return false;
    }
    if (filters.genre !== 'All' && !rel.resolvedGenres.includes(filters.genre)) {
      return false;
    }
    if (filters.dateStatus !== 'All' && rel.effectiveDateStatus !== filters.dateStatus) {
      return false;
    }
    if (filters.hindiDubOnly && !rel.officialHindiDubConfirmed) {
      return false;
    }
    return true;
  });
}

export interface UpcomingSeasonGroup {
  seasonLabel: string;
  anime: AnimeItem[];
}

export function groupUpcomingSeasons(animeCatalog: AnimeItem[]): UpcomingSeasonGroup[] {
  const upcoming = animeCatalog.filter(
    (a) => a.published !== false && (a.status === 'Upcoming' || a.isUpcoming)
  );
  const map = new Map<string, AnimeItem[]>();
  for (const anime of upcoming) {
    const label = anime.season?.trim() || `${anime.releaseYear} TBA`;
    const list = map.get(label) || [];
    list.push(anime);
    map.set(label, list);
  }
  return Array.from(map.entries()).map(([seasonLabel, anime]) => ({
    seasonLabel,
    anime,
  }));
}

/* -------------------------------------------------------------------------- */
/* Smart Recommendation Engine                                                */
/* -------------------------------------------------------------------------- */

export interface PersonalizedRecommendationInput {
  animeCatalog: AnimeItem[];
  favorites: string[];
  watchlist: WatchlistEntry[];
  userFavoriteGenre?: string;
  likedAnimeIds?: string[];
  dislikedAnimeIds?: string[];
  hindiDubOnly?: boolean;
}

function tokenizePreferenceString(value?: string): string[] {
  if (!value) return [];
  return value
    .split(/[&,/\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 3);
}

export function buildPersonalizedRecommendations(
  input: PersonalizedRecommendationInput
): RecommendedAnimeResult[] {
  const published = input.animeCatalog.filter((a) => a.published !== false);
  const animeById = new Map(published.map((a) => [a.id, a]));
  const likedSet = new Set(input.likedAnimeIds || []);
  const dislikedSet = new Set(input.dislikedAnimeIds || []);
  const favSet = new Set(input.favorites || []);
  const watchlistById = new Map((input.watchlist || []).map((w) => [w.animeId, w]));

  const genreWeights = new Map<string, number>();
  const studioWeights = new Map<string, number>();
  const moodWeights = new Map<string, number>();
  const genreSourceLabels = new Map<string, string>();
  const studioSourceLabels = new Map<string, string>();

  const addSignal = (
    anime: AnimeItem | undefined,
    weight: number,
    sourceDescription: string
  ) => {
    if (!anime) return;
    for (const g of anime.genres) {
      genreWeights.set(g, (genreWeights.get(g) || 0) + weight);
      if (weight > 0 && !genreSourceLabels.has(g)) {
        genreSourceLabels.set(g, sourceDescription);
      }
    }
    if (anime.animationStudio) {
      studioWeights.set(
        anime.animationStudio,
        (studioWeights.get(anime.animationStudio) || 0) + weight * 0.75
      );
      if (weight > 0 && !studioSourceLabels.has(anime.animationStudio)) {
        studioSourceLabels.set(anime.animationStudio, anime.title);
      }
    }
    if (anime.recommendedMood) {
      moodWeights.set(
        anime.recommendedMood,
        (moodWeights.get(anime.recommendedMood) || 0) + weight * 0.6
      );
    }
  };

  for (const id of favSet) {
    if (dislikedSet.has(id)) continue;
    addSignal(animeById.get(id), 3.0, 'your Favourites');
  }

  for (const entry of input.watchlist || []) {
    if (dislikedSet.has(entry.animeId)) continue;
    const anime = animeById.get(entry.animeId);
    if (!anime) continue;
    const statusWeight =
      entry.status === 'Watching'
        ? 3.5
        : entry.status === 'Completed'
          ? 3.0
          : entry.status === 'Plan to Watch'
            ? 2.2
            : entry.status === 'On Hold'
              ? 1.0
              : -2.0;
    addSignal(anime, statusWeight, `${anime.title} (${entry.status})`);
  }

  for (const id of likedSet) {
    if (dislikedSet.has(id)) continue;
    const anime = animeById.get(id);
    if (anime) addSignal(anime, 4.0, `your Like on ${anime.title}`);
  }

  for (const id of dislikedSet) {
    addSignal(animeById.get(id), -3.5, 'disliked');
  }

  const prefTokens = tokenizePreferenceString(input.userFavoriteGenre);

  const hasUserHistory =
    favSet.size > 0 || (input.watchlist || []).length > 0 || likedSet.size > 0;

  const scored: RecommendedAnimeResult[] = [];

  for (const anime of published) {
    if (dislikedSet.has(anime.id)) continue;
    if (input.hindiDubOnly && anime.hindiDubStatus !== 'Available') continue;

    let score = 0;
    const reasons: string[] = [];

    // 1. Genre affinity from favourites, watchlist, likes
    const matchedFavGenres: string[] = [];
    for (const g of anime.genres) {
      const w = genreWeights.get(g) || 0;
      if (w > 0) {
        score += w * 2.2;
        matchedFavGenres.push(g);
      } else if (w < 0) {
        score += w * 1.1;
      }
      if (prefTokens.some((tok) => g.toLowerCase().includes(tok))) {
        score += 2.5;
        if (!matchedFavGenres.includes(g)) matchedFavGenres.push(g);
      }
    }

    if (matchedFavGenres.length > 0) {
      reasons.push(`Matches preferred genres: ${matchedFavGenres.slice(0, 2).join(', ')}`);
    }

    // 2. Watchlist / Liked anime direct similarity
    const watchSeedMatches = (input.watchlist || [])
      .filter((w) => w.animeId !== anime.id && w.status !== 'Dropped')
      .map((w) => animeById.get(w.animeId))
      .filter((seed): seed is AnimeItem => Boolean(seed))
      .filter((seed) => seed.genres.some((g) => anime.genres.includes(g)));

    if (watchSeedMatches.length > 0) {
      score += 4.0;
      reasons.push(`Based on Watchlist: ${watchSeedMatches[0].title}`);
    }

    const likedSeedMatches = Array.from(likedSet)
      .filter((id) => id !== anime.id)
      .map((id) => animeById.get(id))
      .filter((seed): seed is AnimeItem => Boolean(seed))
      .filter((seed) => seed.genres.some((g) => anime.genres.includes(g)));

    if (likedSeedMatches.length > 0) {
      score += 5.0;
      reasons.push(`Because you liked ${likedSeedMatches[0].title}`);
    }

    // 3. Studio & Mood affinity
    const studioW = studioWeights.get(anime.animationStudio) || 0;
    if (studioW > 0) {
      score += studioW * 1.5;
      const src = studioSourceLabels.get(anime.animationStudio);
      if (src && src !== anime.title) {
        reasons.push(`Same studio as ${src}`);
      }
    }
    if (anime.recommendedMood) {
      const mw = moodWeights.get(anime.recommendedMood) || 0;
      if (mw > 0) score += mw;
    }

    // 4. Boosts for Hindi Dub, Trending, Discovery freshness & Score
    if (anime.hindiDubStatus === 'Available') {
      score += 2.0;
      reasons.push('Hindi Dub Available');
    } else if (anime.hindiDubStatus === 'Announced' || anime.hindiDubStatus === 'Upcoming') {
      score += 0.8;
    }

    if (anime.isTrending && anime.trendingRank) {
      score += Math.max(1, 5 - anime.trendingRank);
      reasons.push(`Trending #${anime.trendingRank} in India`);
    }

    score += (anime.score - 7.5) * 1.6;
    if (likedSet.has(anime.id)) {
      score += 3.0;
    }

    // Novelty adjustment: push Completed/Dropped down unless already sparse, elevate Plan to Watch slightly
    const watchEntry = watchlistById.get(anime.id);
    if (watchEntry?.status === 'Completed' || watchEntry?.status === 'Dropped') {
      score -= 10;
    } else if (!favSet.has(anime.id) && !watchEntry) {
      score += hasUserHistory ? 2.5 : 0;
    }

    if (reasons.length === 0) {
      if (anime.isRecommended && anime.recommendedMood) {
        reasons.push(`Editorial Pick · ${anime.recommendedMood}`);
      } else {
        reasons.push(`Top-rated ${anime.genres[0] || 'Anime'} (${anime.score.toFixed(1)}★)`);
      }
    }

    scored.push({
      anime,
      score: Number(score.toFixed(2)),
      reasons: reasons.slice(0, 3),
    });
  }

  return scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.anime.score - a.anime.score;
  });
}

export function buildSimilarAnime(
  targetAnime: AnimeItem | undefined,
  animeCatalog: AnimeItem[],
  dislikedAnimeIds: string[] = [],
  hindiDubOnly = false
): RecommendedAnimeResult[] {
  if (!targetAnime) return [];
  const dislikedSet = new Set(dislikedAnimeIds);
  const published = animeCatalog.filter(
    (a) =>
      a.published !== false &&
      a.id !== targetAnime.id &&
      !dislikedSet.has(a.id) &&
      (!hindiDubOnly || a.hindiDubStatus === 'Available')
  );

  return published
    .map((candidate) => {
      let score = 0;
      const reasons: string[] = [];

      const sharedGenres = candidate.genres.filter((g) => targetAnime.genres.includes(g));
      if (sharedGenres.length > 0) {
        score += sharedGenres.length * 4;
        reasons.push(`Shares ${sharedGenres.slice(0, 2).join(' & ')}`);
      }
      if (candidate.animationStudio === targetAnime.animationStudio) {
        score += 3;
        reasons.push(`Same studio: ${candidate.animationStudio}`);
      }
      if (
        candidate.recommendedMood &&
        targetAnime.recommendedMood &&
        candidate.recommendedMood === targetAnime.recommendedMood
      ) {
        score += 2.5;
        reasons.push(`Same mood: ${candidate.recommendedMood}`);
      }
      if (candidate.format === targetAnime.format) {
        score += 1;
      }
      if (candidate.hindiDubStatus === 'Available') {
        score += 1.2;
        reasons.push('Hindi Dub Available');
      }
      score += (candidate.score - 7.5) * 0.5;

      if (reasons.length === 0) {
        reasons.push(`${candidate.format} · ${candidate.genres.slice(0, 2).join(', ')}`);
      }

      return {
        anime: candidate,
        score: Number(score.toFixed(2)),
        reasons: reasons.slice(0, 3),
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.anime.score - a.anime.score;
    });
}

export function getTrendingAnime(animeCatalog: AnimeItem[], hindiDubOnly = false): AnimeItem[] {
  return animeCatalog
    .filter(
      (a) =>
        a.published !== false &&
        (a.isTrending || typeof a.trendingRank === 'number') &&
        (!hindiDubOnly || a.hindiDubStatus === 'Available')
    )
    .sort((a, b) => (a.trendingRank ?? 99) - (b.trendingRank ?? 99));
}

export function getPopularAnime(animeCatalog: AnimeItem[], hindiDubOnly = false): AnimeItem[] {
  return animeCatalog
    .filter((a) => a.published !== false && (!hindiDubOnly || a.hindiDubStatus === 'Available'))
    .sort((a, b) => {
      const popA = a.popularity ?? Math.round(a.score * 10);
      const popB = b.popularity ?? Math.round(b.score * 10);
      if (popB !== popA) return popB - popA;
      return b.score - a.score;
    });
}

export function pickSurpriseRecommendation(
  candidates: RecommendedAnimeResult[],
  previousAnimeId?: string | null,
  randomFn: () => number = Math.random
): RecommendedAnimeResult | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  const pool = previousAnimeId
    ? candidates.filter((c) => c.anime.id !== previousAnimeId)
    : candidates;
  const topPool = pool.slice(0, Math.min(pool.length, 5));
  const index = Math.floor(Math.max(0, Math.min(0.9999, randomFn())) * topPool.length);
  return topPool[index] || pool[0] || candidates[0];
}

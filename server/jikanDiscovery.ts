import type {
  AnimeItem,
  DiscoveredAnimeEntry,
  DiscoveryBucket,
  DiscoveryRefreshStats,
  DiscoveryState,
  PosterMotif,
} from '../src/types.ts';

const DEFAULT_JIKAN_BASE = 'https://api.jikan.moe/v4';
const REQUEST_GAP_MS = 600;
const REFRESH_COOLDOWN_MS = 15_000;
const FETCH_TIMEOUT_MS = 8_000;

const MOTIF_CYCLE: PosterMotif[] = [
  'lantern',
  'mountain',
  'observatory',
  'violin',
  'locomotive',
  'studio',
  'teahouse',
  'lotus',
  'clockwork',
  'monsoon',
];

export interface JikanRawAnime {
  mal_id?: number;
  url?: string;
  title?: string;
  title_english?: string | null;
  title_japanese?: string | null;
  synopsis?: string | null;
  type?: string | null;
  status?: string | null;
  episodes?: number | null;
  score?: number | null;
  members?: number | null;
  rating?: string | null;
  year?: number | null;
  season?: string | null;
  aired?: {
    from?: string | null;
    prop?: {
      from?: {
        year?: number | null;
      };
    };
  };
  studios?: { name?: string | null }[];
  genres?: { name?: string | null }[];
  themes?: { name?: string | null }[];
  images?: {
    jpg?: {
      image_url?: string | null;
      large_image_url?: string | null;
    };
    webp?: {
      image_url?: string | null;
      large_image_url?: string | null;
    };
  };
}

interface JikanListResponse {
  data?: JikanRawAnime[];
  status?: number;
  message?: string;
  error?: string;
}

export function createInitialDiscoveryState(): DiscoveryState {
  return {
    lastSuccessfulAt: null,
    lastAttemptAt: null,
    lastError: null,
    lastStats: null,
    items: [],
  };
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(host) || /^10\./.test(host) || /^169\.254\./.test(host) || /^192\.168\./.test(host)) {
    return true;
  }
  const match172 = /^172\.(\d+)\./.exec(host);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function getJikanBaseUrl(): string {
  const configured = (process.env.JIKAN_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!configured) return DEFAULT_JIKAN_BASE;
  try {
    const parsed = new URL(configured);
    if (parsed.protocol !== 'https:' || isPrivateOrLocalHostname(parsed.hostname)) {
      return DEFAULT_JIKAN_BASE;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return DEFAULT_JIKAN_BASE;
  }
}

export function normalizeTitleKey(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, '')
    .trim();
}

export function isDuplicateAnimeCandidate(
  candidate: { malId?: number; title?: string; japaneseTitle?: string },
  catalog: AnimeItem[],
  discoveryItems: DiscoveredAnimeEntry[]
): boolean {
  const candTitle = normalizeTitleKey(candidate.title);
  const candJp = normalizeTitleKey(candidate.japaneseTitle);

  for (const existing of catalog) {
    if (
      typeof candidate.malId === 'number' &&
      candidate.malId > 0 &&
      existing.malId === candidate.malId
    ) {
      return true;
    }
    if (candTitle && normalizeTitleKey(existing.title) === candTitle) {
      return true;
    }
    if (
      candJp.length >= 2 &&
      existing.japaneseTitle &&
      normalizeTitleKey(existing.japaneseTitle) === candJp
    ) {
      return true;
    }
  }

  for (const entry of discoveryItems) {
    if (
      typeof candidate.malId === 'number' &&
      candidate.malId > 0 &&
      entry.malId === candidate.malId
    ) {
      return true;
    }
    if (candTitle && normalizeTitleKey(entry.animeDraft.title) === candTitle) {
      return true;
    }
    if (
      candJp.length >= 2 &&
      entry.animeDraft.japaneseTitle &&
      normalizeTitleKey(entry.animeDraft.japaneseTitle) === candJp
    ) {
      return true;
    }
  }

  return false;
}

function isSafeRemoteImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      !isPrivateOrLocalHostname(parsed.hostname)
    ) {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function pickAnimeYear(raw: JikanRawAnime, bucket: DiscoveryBucket): number {
  const currentYear = new Date().getUTCFullYear();
  const candidates = [
    raw.year,
    raw.aired?.prop?.from?.year,
    raw.aired?.from ? new Date(raw.aired.from).getUTCFullYear() : null,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate >= 1960 && candidate <= 2035) {
      return Math.round(candidate);
    }
  }
  return bucket === 'upcoming' ? currentYear + 1 : currentYear;
}

function formatSeasonLabel(rawSeason: string | null | undefined, year: number): string {
  if (typeof rawSeason === 'string' && rawSeason.trim()) {
    const clean = rawSeason.trim();
    return `${clean.charAt(0).toUpperCase()}${clean.slice(1).toLowerCase()} ${year}`;
  }
  return `Season ${year}`;
}

function mapFormat(rawType: string | null | undefined): AnimeItem['format'] {
  const lower = (rawType || '').toLowerCase();
  if (lower.includes('movie') || lower.includes('film')) return 'Feature Film';
  if (lower.includes('ona') || lower.includes('ova') || lower.includes('special')) return 'ONA';
  return 'TV Series';
}

function mapStatus(rawStatus: string | null | undefined, bucket: DiscoveryBucket): AnimeItem['status'] {
  const lower = (rawStatus || '').toLowerCase();
  if (lower.includes('not yet aired') || bucket === 'upcoming') return 'Upcoming';
  if (lower.includes('currently airing') || bucket === 'airing') return 'Ongoing';
  if (lower.includes('finished airing') || bucket === 'recent') return 'Completed';
  return 'Ongoing';
}

function deriveTagline(synopsis: string, title: string): string {
  const cleaned = synopsis
    .replace(/\[Written by MAL Rewrite\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return `Newly discovered anime entry for ${title}.`;
  }
  const firstSentenceMatch = /^(.{24,180}?[.!?])(?:\s|$)/.exec(cleaned);
  if (firstSentenceMatch) {
    return firstSentenceMatch[1].slice(0, 180);
  }
  return cleaned.length > 160 ? `${cleaned.slice(0, 157)}...` : cleaned;
}

function mapRating(rawRating: string | null | undefined): string {
  const r = (rawRating || '').trim();
  if (!r) return 'PG-13';
  if (r.startsWith('G')) return 'U';
  if (r.startsWith('PG-13')) return 'PG-13';
  if (r.startsWith('PG')) return 'PG';
  if (r.startsWith('R - 17')) return 'R-17+';
  if (r.startsWith('R+')) return '18+';
  return r.slice(0, 16);
}

export function mapJikanAnimeToDraft(
  raw: JikanRawAnime,
  bucket: DiscoveryBucket,
  discoveredAt: string
): DiscoveredAnimeEntry | null {
  const malId = Number(raw.mal_id);
  if (!Number.isFinite(malId) || malId <= 0) return null;

  const englishTitle = (raw.title_english || raw.title || '').trim().slice(0, 140);
  const fallbackTitle = (raw.title || '').trim().slice(0, 140);
  const title = englishTitle || fallbackTitle;
  if (!title) return null;

  const japaneseTitle = (raw.title_japanese || fallbackTitle || title).trim().slice(0, 140);
  const rawSynopsis = (raw.synopsis || '')
    .replace(/\[Written by MAL Rewrite\]/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 2800);
  const synopsis =
    rawSynopsis || `${title} (${japaneseTitle}) discovered via MyAnimeList / Jikan seasonal tracking.`;
  const tagline = deriveTagline(synopsis, title);

  const genreSet = new Set<string>();
  for (const g of [...(raw.genres || []), ...(raw.themes || [])]) {
    if (g?.name && typeof g.name === 'string') {
      const clean = g.name.trim().slice(0, 40);
      if (clean) genreSet.add(clean);
    }
  }
  const genres = genreSet.size > 0 ? Array.from(genreSet).slice(0, 5) : ['Anime', 'Drama'];

  const releaseYear = pickAnimeYear(raw, bucket);
  const status = mapStatus(raw.status, bucket);
  const format = mapFormat(raw.type);
  const episodes =
    typeof raw.episodes === 'number' && Number.isFinite(raw.episodes) && raw.episodes >= 1
      ? Math.min(5000, Math.round(raw.episodes))
      : format === 'Feature Film'
        ? 1
        : 12;

  const score =
    typeof raw.score === 'number' && Number.isFinite(raw.score) && raw.score >= 1 && raw.score <= 10
      ? Number(raw.score.toFixed(1))
      : 8.2;

  const studio =
    raw.studios?.find((s) => typeof s?.name === 'string' && s.name.trim())?.name?.trim().slice(0, 120) ||
    'TBA Studio';

  const imageUrl =
    isSafeRemoteImageUrl(raw.images?.webp?.large_image_url) ||
    isSafeRemoteImageUrl(raw.images?.jpg?.large_image_url) ||
    isSafeRemoteImageUrl(raw.images?.webp?.image_url) ||
    isSafeRemoteImageUrl(raw.images?.jpg?.image_url);

  const malUrl = isSafeRemoteImageUrl(raw.url);
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

  const animeDraft: AnimeItem = {
    id: `${slug || 'jikan'}-mal-${malId}`,
    malId,
    source: 'jikan',
    title,
    japaneseTitle,
    hindiTitle: '',
    tagline,
    synopsis,
    genres,
    format,
    status,
    releaseYear,
    season: formatSeasonLabel(raw.season, releaseYear),
    episodes,
    score,
    popularity:
      typeof raw.members === 'number' && raw.members > 0
        ? Math.min(1000000, Math.round(raw.members / 100))
        : Math.round(score * 10),
    ageRating: mapRating(raw.rating),
    animationStudio: studio,
    hindiDubStatus: 'Not Available',
    legalPlatforms: ['Crunchyroll India'],
    imageUrl,
    posterMotif: MOTIF_CYCLE[malId % MOTIF_CYCLE.length],
    accentTone: '#C88A55',
    isFeatured: false,
    isTrending: bucket === 'airing',
    isRecommended: false,
    isUpcoming: status === 'Upcoming',
    published: false,
    createdAt: discoveredAt,
    introStartSec: 8,
    introEndSec: 28,
    previewDurationSec: 90,
    cast: [],
    episodeGuide: [],
    reviews: [],
  };

  return {
    id: `jikan-${malId}`,
    malId,
    bucket,
    discoveryStatus: 'pending',
    discoveredAt,
    malUrl,
    animeDraft,
  };
}

function getEndpointForBucket(baseUrl: string, bucket: DiscoveryBucket): string {
  switch (bucket) {
    case 'upcoming':
      return `${baseUrl}/seasons/upcoming?sfw=true&limit=10`;
    case 'airing':
      return `${baseUrl}/seasons/now?sfw=true&limit=10`;
    case 'recent':
      return `${baseUrl}/anime?status=complete&order_by=start_date&sort=desc&sfw=true&limit=10`;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runJikanDiscovery(options: {
  existingCatalog: AnimeItem[];
  currentDiscovery: DiscoveryState;
  buckets?: DiscoveryBucket[];
  respectCooldown?: boolean;
}): Promise<{
  ok: boolean;
  statusCode: number;
  error?: string;
  discovery: DiscoveryState;
  stats: DiscoveryRefreshStats;
}> {
  const { existingCatalog, currentDiscovery } = options;
  const respectCooldown = options.respectCooldown !== false;
  const requestedBuckets: DiscoveryBucket[] =
    options.buckets && options.buckets.length > 0
      ? options.buckets
      : ['upcoming', 'airing', 'recent'];

  if (respectCooldown && currentDiscovery.lastSuccessfulAt) {
    const elapsedMs = Date.now() - new Date(currentDiscovery.lastSuccessfulAt).getTime();
    if (Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < REFRESH_COOLDOWN_MS) {
      const remaining = Math.ceil((REFRESH_COOLDOWN_MS - elapsedMs) / 1000);
      const cachedStats: DiscoveryRefreshStats = {
        fetched: 0,
        added: 0,
        skippedDuplicates: 0,
        cached: true,
        cooldownSecondsRemaining: remaining,
        endpointsSucceeded: [],
        endpointsFailed: [],
      };
      return {
        ok: true,
        statusCode: 200,
        discovery: {
          ...currentDiscovery,
          lastStats: cachedStats,
        },
        stats: cachedStats,
      };
    }
  }

  const baseUrl = getJikanBaseUrl();
  const attemptAt = new Date().toISOString();
  const endpointsSucceeded: DiscoveryBucket[] = [];
  const endpointsFailed: { bucket: DiscoveryBucket; reason: string }[] = [];
  const newlyDiscovered: DiscoveredAnimeEntry[] = [];
  let fetchedCount = 0;
  let skippedDuplicates = 0;
  let rateLimited = false;

  for (let idx = 0; idx < requestedBuckets.length; idx++) {
    const bucket = requestedBuckets[idx];
    if (idx > 0) {
      await sleep(REQUEST_GAP_MS);
    }

    const endpoint = getEndpointForBucket(baseUrl, bucket);
    try {
      const response = await fetch(endpoint, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'KairoAnimeIndia/1.0 (+https://kairoanime.in)',
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (response.status === 429) {
        rateLimited = true;
        endpointsFailed.push({
          bucket,
          reason: 'Jikan API rate limit reached (HTTP 429). Please wait 15 seconds and retry.',
        });
        break;
      }

      if (!response.ok) {
        endpointsFailed.push({
          bucket,
          reason: `Jikan returned HTTP ${response.status} (${response.statusText || 'Error'})`,
        });
        continue;
      }

      const payload = (await response.json()) as JikanListResponse;
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      endpointsSucceeded.push(bucket);

      for (const row of rows) {
        fetchedCount++;
        const mapped = mapJikanAnimeToDraft(row, bucket, attemptAt);
        if (!mapped) continue;

        const isDup = isDuplicateAnimeCandidate(
          {
            malId: mapped.malId,
            title: mapped.animeDraft.title,
            japaneseTitle: mapped.animeDraft.japaneseTitle,
          },
          existingCatalog,
          [...currentDiscovery.items, ...newlyDiscovered]
        );

        if (isDup) {
          skippedDuplicates++;
          continue;
        }

        newlyDiscovered.push(mapped);
      }
    } catch (err) {
      const detail =
        err instanceof Error && err.name === 'TimeoutError'
          ? 'Connection to Jikan API timed out'
          : err instanceof Error
            ? err.message
            : 'Unable to reach Jikan API';
      endpointsFailed.push({ bucket, reason: detail });
    }
  }

  const stats: DiscoveryRefreshStats = {
    fetched: fetchedCount,
    added: newlyDiscovered.length,
    skippedDuplicates,
    cached: false,
    endpointsSucceeded,
    endpointsFailed,
  };

  if (endpointsSucceeded.length === 0) {
    const combinedReason =
      endpointsFailed[0]?.reason || 'Could not reach Jikan API. Please add anime manually or retry later.';
    const failedDiscovery: DiscoveryState = {
      ...currentDiscovery,
      lastAttemptAt: attemptAt,
      lastError: combinedReason,
      lastStats: stats,
    };
    return {
      ok: false,
      statusCode: rateLimited ? 429 : 502,
      error: combinedReason,
      discovery: failedDiscovery,
      stats,
    };
  }

  const partialWarning =
    endpointsFailed.length > 0
      ? `Partial refresh: ${endpointsFailed.map((f) => `${f.bucket} (${f.reason})`).join('; ')}`
      : null;

  const updatedDiscovery: DiscoveryState = {
    lastSuccessfulAt: attemptAt,
    lastAttemptAt: attemptAt,
    lastError: partialWarning,
    lastStats: stats,
    items: [...newlyDiscovered, ...currentDiscovery.items].slice(0, 120),
  };

  return {
    ok: true,
    statusCode: 200,
    error: partialWarning || undefined,
    discovery: updatedDiscovery,
    stats,
  };
}

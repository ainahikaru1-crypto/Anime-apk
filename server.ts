import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createInitialDatabaseState } from './src/data/kairoData.ts';
import type {
  AdBannerItem,
  AdLabelType,
  AdManagementConfig,
  AdNetworkEntry,
  AdPlacementSlot,
  AdminMembershipOverview,
  AnimeItem,
  BillingCycle,
  CastMember,
  DiscoveryBucket,
  DiscoveryState,
  EpisodeGuideItem,
  HindiDubCategoryStatus,
  HindiDubEntry,
  HindiDubVoiceCredit,
  KairoDatabaseState,
  MembershipConfigState,
  MembershipPlanConfig,
  MembershipPromotion,
  MembershipSubscriberSummary,
  MembershipTierId,
  PageRoute,
  PaidMembershipTierId,
  PosterAsset,
  PosterMotif,
  ProfileThemeId,
  UserAccount,
  UserMembershipState,
  UserNotificationPrefs,
  UserRequestItem,
  WatchlistEntry,
  WatchlistStatus,
} from './src/types.ts';
import {
  DEFAULT_MEMBERSHIP_CONFIG,
  PROFILE_THEMES,
  canUseProfileTheme,
  computeExpiryIso,
  createDefaultFreeMembership,
  getEffectiveMembershipTier,
  isValidPaidTier,
} from './src/utils/membership.ts';
import {
  AD_PLACEMENT_OPTIONS,
  DEFAULT_AD_CONFIG,
  SAFE_INTERNAL_AD_ROUTES,
  doesHostnameMatchDomain,
  getAdBannerLifecycleStatus,
  hasMisleadingAdCta,
  isValidIsoDateString,
  validateVerifiedAdUrl,
} from './src/utils/ads.ts';
import {
  createInitialDiscoveryState,
  isDuplicateAnimeCandidate,
  runJikanDiscovery,
} from './server/jikanDiscovery.ts';

const PORT = 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, '.kairo-data');
const STORE_FILE = path.resolve(DATA_DIR, 'kairo-store.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface StoredUserRecord extends UserAccount {
  salt: string;
  passwordHash: string;
  resetCodeHash?: string;
  resetCodeExpiresAt?: number;
  tokensInvalidBefore?: number;
}

interface PersistedServerStore {
  adminCreds: { salt: string; hash: string } | null;
  users: StoredUserRecord[];
  discovery: DiscoveryState;
  data: KairoDatabaseState;
}

const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const USER_SESSION_SECRET = process.env.USER_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// In-memory revoked token registry (keyed by SHA-256 of bearer token -> expiry ms)
const revokedTokens = new Map<string, number>();

function hashTokenKey(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function revokeToken(token: string | undefined, expiresAtMs?: number): void {
  if (!token) return;
  const now = Date.now();
  if (revokedTokens.size > 500) {
    for (const [key, exp] of revokedTokens.entries()) {
      if (exp <= now) revokedTokens.delete(key);
    }
  }
  revokedTokens.set(hashTokenKey(token), expiresAtMs && expiresAtMs > now ? expiresAtMs : now + 1000 * 60 * 60 * 24 * 7);
}

function isTokenRevoked(token: string): boolean {
  const key = hashTokenKey(token);
  const exp = revokedTokens.get(key);
  if (!exp) return false;
  if (exp <= Date.now()) {
    revokedTokens.delete(key);
    return false;
  }
  return true;
}

function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message: string;
}) {
  const hits = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const cutoff = now - options.windowMs;
    const prev = (hits.get(clientIp) || []).filter((ts) => ts > cutoff);
    if (prev.length >= options.maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil(options.windowMs / 1000)));
      res.status(429).json({ error: options.message });
      return;
    }
    prev.push(now);
    hits.set(clientIp, prev);
    if (hits.size > 2000) {
      for (const [ip, list] of hits.entries()) {
        if (list.every((ts) => ts <= cutoff)) hits.delete(ip);
      }
    }
    next();
  };
}

function stripControlChars(raw: string): string {
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

function matchesImageMagicBytes(buf: Buffer, subtype: 'png' | 'jpeg' | 'webp'): boolean {
  if (subtype === 'png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (subtype === 'jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (subtype === 'webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function matchesVideoMagicBytes(buf: Buffer, subtype: 'mp4' | 'webm' | 'ogg'): boolean {
  if (subtype === 'mp4') {
    return buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (subtype === 'webm') {
    return (
      buf.length >= 4 &&
      buf[0] === 0x1a &&
      buf[1] === 0x45 &&
      buf[2] === 0xdf &&
      buf[3] === 0xa3
    );
  }
  if (subtype === 'ogg') {
    return buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'OggS';
  }
  return false;
}

const VALID_MOTIFS: PosterMotif[] = [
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

function normalizeAnimeStatus(raw: unknown): AnimeItem['status'] {
  if (raw === 'Completed' || raw === 'Upcoming' || raw === 'Ongoing') return raw;
  if (raw === 'Airing') return 'Ongoing';
  return 'Ongoing';
}

function normalizeHindiDubStatus(raw: unknown): AnimeItem['hindiDubStatus'] {
  if (raw === 'Available' || raw === 'Upcoming' || raw === 'Announced' || raw === 'Not Available') {
    return raw;
  }
  if (raw === 'SimulDub Airing') return 'Available';
  if (raw === 'Confirmed') return 'Announced';
  if (raw === 'Subbed Only') return 'Not Available';
  return 'Not Available';
}

function isSafeMediaRef(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('..')) return false;
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/samples/')
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateSafeVideoUrl(raw: unknown): { valid: boolean; value?: string } {
  if (raw === undefined || raw === null) return { valid: true, value: undefined };
  if (typeof raw !== 'string') return { valid: false };
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: undefined };
  if (
    (trimmed.startsWith('/samples/') || trimmed.startsWith('/uploads/')) &&
    !trimmed.includes('..')
  ) {
    return { valid: true, value: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false };
  }
}

function validateSafeHttpUrl(raw: unknown): { valid: boolean; value?: string } {
  if (raw === undefined || raw === null) return { valid: true, value: undefined };
  if (typeof raw !== 'string') return { valid: false };
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: undefined };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false };
  }
}

function sanitizeSlugId(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'anime'}-${Date.now().toString(36)}`;
}

function syncAnimeDiscoveryLinks(state: KairoDatabaseState, anime: AnimeItem): KairoDatabaseState {
  // Sync homepage featured list
  let featured = state.homepageBanner.featuredAnimeIds.filter((fid) => fid !== anime.id);
  if (anime.isFeatured) {
    featured = [anime.id, ...featured];
  }

  // Sync recommendations collections when isRecommended is toggled
  const targetMood = anime.recommendedMood || 'Hindi Dub Gateways';
  const nextRecs = state.recommendations.map((col) => {
    const cleaned = col.animeIds.filter((aid) => aid !== anime.id);
    if (anime.isRecommended && col.mood === targetMood) {
      return { ...col, animeIds: [anime.id, ...cleaned] };
    }
    return { ...col, animeIds: cleaned };
  });

  return {
    ...state,
    homepageBanner: {
      ...state.homepageBanner,
      featuredAnimeIds: featured,
    },
    recommendations: nextRecs,
  };
}

function normalizeExistingAnime(anime: AnimeItem, idx: number, featuredIds: string[]): AnimeItem {
  const status = normalizeAnimeStatus(anime.status);
  return {
    ...anime,
    status,
    hindiDubStatus: normalizeHindiDubStatus(anime.hindiDubStatus),
    isUpcoming: status === 'Upcoming' ? true : Boolean(anime.isUpcoming),
    isFeatured: anime.isFeatured ?? featuredIds.includes(anime.id),
    isTrending: anime.isTrending ?? Boolean(anime.trendingRank),
    isRecommended: anime.isRecommended ?? Boolean(anime.recommendedMood),
    published: anime.published ?? true,
    popularity: typeof anime.popularity === 'number' ? anime.popularity : Math.round((anime.score || 8.5) * 10),
    createdAt: anime.createdAt || new Date(Date.UTC(2026, 10, 28 - Math.min(idx, 20))).toISOString(),
  };
}

function validateAndBuildAnime(
  body: Record<string, unknown>,
  existing?: AnimeItem
): { error?: string; anime?: AnimeItem } {
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
  const japaneseTitle =
    typeof body.japaneseTitle === 'string' ? body.japaneseTitle.trim().slice(0, 140) : '';
  const hindiTitle =
    typeof body.hindiTitle === 'string' ? body.hindiTitle.trim().slice(0, 140) : undefined;
  const tagline = typeof body.tagline === 'string' ? body.tagline.trim().slice(0, 280) : '';
  const synopsis = typeof body.synopsis === 'string' ? body.synopsis.trim().slice(0, 3000) : '';
  const animationStudio =
    typeof body.animationStudio === 'string' ? body.animationStudio.trim().slice(0, 120) : '';
  const season = typeof body.season === 'string' ? body.season.trim().slice(0, 60) : '';

  if (!title) return { error: 'English title is required.' };
  if (!japaneseTitle) return { error: 'Japanese title is required.' };
  if (!tagline) return { error: 'Short description / tagline is required.' };
  if (!synopsis) return { error: 'Full synopsis is required.' };
  if (!animationStudio) return { error: 'Animation studio is required.' };
  if (!season) return { error: 'Season label is required (e.g., Winter 2027).' };

  const genres = Array.isArray(body.genres)
    ? body.genres
        .map((g) => (typeof g === 'string' ? g.trim().slice(0, 40) : ''))
        .filter(Boolean)
    : [];
  if (genres.length === 0) return { error: 'At least one genre is required.' };

  const releaseYear = Number(body.releaseYear);
  if (!Number.isFinite(releaseYear) || releaseYear < 1960 || releaseYear > 2035) {
    return { error: 'Release year must be between 1960 and 2035.' };
  }

  const episodes = Number(body.episodes);
  if (!Number.isFinite(episodes) || episodes < 1 || episodes > 5000) {
    return { error: 'Episodes count must be at least 1.' };
  }

  const rawScore = Number(body.score ?? 8.5);
  const score = Number.isFinite(rawScore) ? Math.min(10, Math.max(1, rawScore)) : 8.5;

  const rawPop = Number(body.popularity ?? Math.round(score * 10));
  const popularity = Number.isFinite(rawPop) ? Math.min(1000000, Math.max(1, Math.round(rawPop))) : 85;

  const trailerCheck = validateSafeHttpUrl(body.trailerUrl);
  if (!trailerCheck.valid) {
    return { error: 'Official trailer link must be a valid http:// or https:// URL.' };
  }

  const format: AnimeItem['format'] =
    body.format === 'Feature Film' || body.format === 'ONA' || body.format === 'TV Series'
      ? body.format
      : 'TV Series';
  const status = normalizeAnimeStatus(body.status);
  const hindiDubStatus = normalizeHindiDubStatus(body.hindiDubStatus);

  const imageUrl = isSafeMediaRef(body.imageUrl) ? body.imageUrl.trim() : undefined;
  const bannerImageUrl = isSafeMediaRef(body.bannerImageUrl) ? body.bannerImageUrl.trim() : undefined;

  const posterMotif = VALID_MOTIFS.includes(body.posterMotif as PosterMotif)
    ? (body.posterMotif as PosterMotif)
    : 'lantern';

  const legalPlatforms = Array.isArray(body.legalPlatforms)
    ? body.legalPlatforms.map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean)
    : ['Crunchyroll India'];

  const cast: CastMember[] = Array.isArray(body.cast)
    ? body.cast
        .map((c) => {
          if (!c || typeof c !== 'object') return null;
          const row = c as Record<string, unknown>;
          const character = typeof row.character === 'string' ? row.character.trim().slice(0, 100) : '';
          const hindiActor = typeof row.hindiActor === 'string' ? row.hindiActor.trim().slice(0, 100) : '';
          const japaneseActor =
            typeof row.japaneseActor === 'string' ? row.japaneseActor.trim().slice(0, 100) : '';
          if (!character || !hindiActor) return null;
          return {
            character,
            hindiActor,
            japaneseActor: japaneseActor || 'TBA',
            ...(typeof row.hindiActorId === 'string' && row.hindiActorId ? { hindiActorId: row.hindiActorId } : {}),
          };
        })
        .filter((item): item is CastMember => item !== null)
    : existing?.cast || [];

  const rawEpisodeGuide = Array.isArray(body.episodeGuide) ? body.episodeGuide : null;
  const parsedEpisodeGuide: EpisodeGuideItem[] = [];
  if (rawEpisodeGuide) {
    for (let idx = 0; idx < rawEpisodeGuide.length; idx++) {
      const ep = rawEpisodeGuide[idx];
      if (!ep || typeof ep !== 'object') continue;
      const row = ep as Record<string, unknown>;
      const epTitle = typeof row.title === 'string' ? row.title.trim().slice(0, 140) : '';
      if (!epTitle) continue;

      const videoCheck = validateSafeVideoUrl(row.videoUrl);
      if (!videoCheck.valid) {
        return {
          error: `Episode ${idx + 1} video URL must be an authorized /samples/, /uploads/, http://, or https:// link.`,
        };
      }

      const recapStartSec =
        row.recapStartSec !== undefined && row.recapStartSec !== ''
          ? Math.max(0, Number(row.recapStartSec) || 0)
          : undefined;
      const recapEndSec =
        row.recapEndSec !== undefined && row.recapEndSec !== ''
          ? Math.max(0, Number(row.recapEndSec) || 0)
          : undefined;
      if (
        recapStartSec !== undefined &&
        recapEndSec !== undefined &&
        (recapStartSec > 0 || recapEndSec > 0) &&
        recapEndSec <= recapStartSec
      ) {
        return { error: `Episode ${idx + 1}: Skip Recap end time must be greater than start time.` };
      }

      const epIntroStart =
        row.introStartSec !== undefined && row.introStartSec !== ''
          ? Math.max(0, Number(row.introStartSec) || 0)
          : undefined;
      const epIntroEnd =
        row.introEndSec !== undefined && row.introEndSec !== ''
          ? Math.max(0, Number(row.introEndSec) || 0)
          : undefined;
      if (
        epIntroStart !== undefined &&
        epIntroEnd !== undefined &&
        (epIntroStart > 0 || epIntroEnd > 0) &&
        epIntroEnd <= epIntroStart
      ) {
        return { error: `Episode ${idx + 1}: Skip Intro end time must be greater than start time.` };
      }

      const durationSec =
        row.durationSec !== undefined && Number(row.durationSec) > 0
          ? Math.min(18000, Number(row.durationSec))
          : undefined;

      parsedEpisodeGuide.push({
        number: Number.isFinite(Number(row.number)) ? Math.max(1, Number(row.number)) : idx + 1,
        title: epTitle,
        hindiTitle: typeof row.hindiTitle === 'string' ? row.hindiTitle.trim().slice(0, 140) : '',
        airDate: typeof row.airDate === 'string' ? row.airDate.trim().slice(0, 40) : 'TBA',
        hindiAvailable: Boolean(row.hindiAvailable),
        synopsis: typeof row.synopsis === 'string' ? row.synopsis.trim().slice(0, 600) : '',
        ...(videoCheck.value ? { videoUrl: videoCheck.value } : {}),
        ...(recapStartSec !== undefined ? { recapStartSec } : {}),
        ...(recapEndSec !== undefined ? { recapEndSec } : {}),
        ...(epIntroStart !== undefined ? { introStartSec: epIntroStart } : {}),
        ...(epIntroEnd !== undefined ? { introEndSec: epIntroEnd } : {}),
        ...(durationSec !== undefined ? { durationSec } : {}),
      });
    }
  }
  const episodeGuide: EpisodeGuideItem[] = rawEpisodeGuide ? parsedEpisodeGuide : existing?.episodeGuide || [];

  const previewDurationSec = Math.max(
    30,
    Math.min(18000, Number(body.previewDurationSec ?? existing?.previewDurationSec ?? 36) || 36)
  );
  const introStartSec = Math.max(
    0,
    Math.min(previewDurationSec - 1, Number(body.introStartSec ?? existing?.introStartSec ?? 8) || 0)
  );
  const introEndSec = Math.max(
    introStartSec + 1,
    Math.min(previewDurationSec, Number(body.introEndSec ?? existing?.introEndSec ?? 18) || 18)
  );
  const recapStartSec = Math.max(
    0,
    Number(body.recapStartSec ?? existing?.recapStartSec ?? 0) || 0
  );
  const rawSeriesRecapEnd = Number(body.recapEndSec ?? existing?.recapEndSec ?? 0) || 0;
  const recapEndSec =
    recapStartSec === 0 && rawSeriesRecapEnd === 0
      ? 0
      : Math.max(recapStartSec + 1, rawSeriesRecapEnd);

  const isFeatured = Boolean(body.isFeatured);
  const isTrending = Boolean(body.isTrending);
  const isRecommended = Boolean(body.isRecommended);
  const published = body.published === undefined ? true : Boolean(body.published);

  const id = existing
    ? existing.id
    : typeof body.id === 'string' && body.id.trim()
      ? body.id.trim().slice(0, 80)
      : sanitizeSlugId(title);

  const anime: AnimeItem = {
    id,
    title,
    japaneseTitle,
    hindiTitle: hindiTitle || undefined,
    tagline,
    synopsis,
    genres,
    format,
    status,
    releaseYear: Math.round(releaseYear),
    season,
    episodes: Math.round(episodes),
    score: Number(score.toFixed(1)),
    popularity,
    ageRating: typeof body.ageRating === 'string' && body.ageRating.trim() ? body.ageRating.trim().slice(0, 16) : 'PG-13',
    animationStudio,
    hindiDubStatus,
    dubbingStudio:
      typeof body.dubbingStudio === 'string' && body.dubbingStudio.trim()
        ? body.dubbingStudio.trim().slice(0, 120)
        : undefined,
    dubbingStudioId:
      typeof body.dubbingStudioId === 'string' && body.dubbingStudioId.trim()
        ? body.dubbingStudioId.trim().slice(0, 80)
        : undefined,
    legalPlatforms: legalPlatforms.length > 0 ? legalPlatforms : ['Crunchyroll India'],
    broadcastTimeIST:
      typeof body.broadcastTimeIST === 'string' && body.broadcastTimeIST.trim()
        ? body.broadcastTimeIST.trim().slice(0, 80)
        : undefined,
    imageUrl,
    bannerImageUrl,
    trailerUrl: trailerCheck.value,
    posterMotif,
    accentTone: typeof body.accentTone === 'string' && body.accentTone.trim() ? body.accentTone.trim() : '#C88A55',
    trendingRank: isTrending ? existing?.trendingRank ?? 1 : undefined,
    isFeatured,
    isTrending,
    isRecommended,
    isUpcoming: status === 'Upcoming',
    published,
    ...(typeof body.malId === 'number' && Number.isFinite(body.malId) && body.malId > 0
      ? { malId: Math.round(body.malId) }
      : existing?.malId
        ? { malId: existing.malId }
        : {}),
    ...(body.source === 'jikan' || body.source === 'manual'
      ? { source: body.source }
      : existing?.source
        ? { source: existing.source }
        : {}),
    createdAt: existing?.createdAt || new Date().toISOString(),
    recommendedMood:
      typeof body.recommendedMood === 'string' && body.recommendedMood.trim()
        ? body.recommendedMood.trim()
        : 'Hindi Dub Gateways',
    introStartSec,
    introEndSec,
    recapStartSec,
    recapEndSec,
    previewDurationSec,
    cast,
    episodeGuide,
    reviews: existing?.reviews || [],
  };

  return { anime };
}

function normalizeHindiDubEntry(dub: HindiDubEntry): HindiDubEntry {
  const validStatuses: HindiDubCategoryStatus[] = [
    'Released',
    'Upcoming',
    'Announced',
    'In Production',
    'Unconfirmed',
  ];
  const status: HindiDubCategoryStatus = validStatuses.includes(dub.status) ? dub.status : 'Announced';
  const verificationStatus: 'Verified' | 'Unverified' =
    status === 'Unconfirmed'
      ? 'Unverified'
      : dub.verificationStatus === 'Unverified'
        ? 'Unverified'
        : 'Verified';
  const credits: HindiDubVoiceCredit[] = Array.isArray(dub.voiceActorCredits)
    ? dub.voiceActorCredits
    : Array.isArray(dub.leadCast) && dub.leadCast.length > 0 && status !== 'Unconfirmed'
      ? dub.leadCast.map((actor) => ({
          character: 'Voice Cast',
          actorName: actor,
          verified: verificationStatus === 'Verified',
        }))
      : [];

  return {
    ...dub,
    status,
    verificationStatus,
    studioVerified: dub.studioVerified ?? (status !== 'Unconfirmed' && Boolean(dub.dubbingStudio)),
    castVerified: dub.castVerified ?? credits.some((c) => c.verified),
    voiceActorCredits: credits,
    expectedReleaseConfirmed: dub.expectedReleaseConfirmed ?? (status === 'Released' || status === 'Upcoming'),
    published: dub.published ?? true,
    updatedAt: dub.updatedAt || new Date().toISOString(),
  };
}

function validateAndBuildHindiDub(
  body: Record<string, unknown>,
  catalog: AnimeItem[],
  existing?: HindiDubEntry
): { error?: string; dub?: HindiDubEntry } {
  const animeId = typeof body.animeId === 'string' ? body.animeId.trim().slice(0, 80) : '';
  const linkedAnime = catalog.find((a) => a.id === animeId);
  const animeTitle =
    (typeof body.animeTitle === 'string' ? body.animeTitle.trim().slice(0, 140) : '') ||
    linkedAnime?.title ||
    '';
  if (!animeTitle) return { error: 'Anime title or linked anime is required.' };

  const hindiTitle =
    typeof body.hindiTitle === 'string' && body.hindiTitle.trim()
      ? body.hindiTitle.trim().slice(0, 140)
      : linkedAnime?.hindiTitle || animeTitle;

  const validStatuses: HindiDubCategoryStatus[] = [
    'Released',
    'Upcoming',
    'Announced',
    'In Production',
    'Unconfirmed',
  ];
  const status: HindiDubCategoryStatus = validStatuses.includes(body.status as HindiDubCategoryStatus)
    ? (body.status as HindiDubCategoryStatus)
    : 'Announced';

  const validPlatforms: HindiDubEntry['platform'][] = [
    'Crunchyroll India',
    'Netflix India',
    'Sony YAY!',
    'Muse India',
    'Cartoon Network India',
    'TBA',
  ];
  const platform: HindiDubEntry['platform'] = validPlatforms.includes(
    body.platform as HindiDubEntry['platform']
  )
    ? (body.platform as HindiDubEntry['platform'])
    : status === 'Unconfirmed'
      ? 'TBA'
      : 'Crunchyroll India';

  const totalEpisodes = Math.max(
    1,
    Math.min(5000, Math.round(Number(body.totalEpisodes ?? linkedAnime?.episodes ?? 12) || 12))
  );
  const episodesDubbed = Math.max(
    0,
    Math.min(totalEpisodes, Math.round(Number(body.episodesDubbed ?? 0) || 0))
  );

  const sourceUrlCheck = validateSafeHttpUrl(body.officialSourceUrl);
  if (!sourceUrlCheck.valid) {
    return { error: 'Official source link must be a valid http:// or https:// URL.' };
  }

  const verificationStatus: 'Verified' | 'Unverified' =
    status === 'Unconfirmed'
      ? 'Unverified'
      : body.verificationStatus === 'Unverified'
        ? 'Unverified'
        : 'Verified';

  const rawCredits = Array.isArray(body.voiceActorCredits) ? body.voiceActorCredits : [];
  const voiceActorCredits: HindiDubVoiceCredit[] = rawCredits
    .map((c) => {
      if (!c || typeof c !== 'object') return null;
      const row = c as Record<string, unknown>;
      const actorName = typeof row.actorName === 'string' ? row.actorName.trim().slice(0, 100) : '';
      const character = typeof row.character === 'string' ? row.character.trim().slice(0, 100) : '';
      if (!actorName) return null;
      const verified = status === 'Unconfirmed' ? false : Boolean(row.verified);
      return {
        character: character || 'Featured Role',
        actorName,
        ...(typeof row.actorId === 'string' && row.actorId.trim()
          ? { actorId: row.actorId.trim().slice(0, 80) }
          : {}),
        verified,
      };
    })
    .filter((item): item is HindiDubVoiceCredit => item !== null);

  const verifiedActorNames = voiceActorCredits.filter((c) => c.verified).map((c) => c.actorName);
  const fallbackLeadCast = Array.isArray(body.leadCast)
    ? body.leadCast
        .map((x) => (typeof x === 'string' ? x.trim().slice(0, 100) : ''))
        .filter(Boolean)
    : [];

  const dubbingStudio =
    typeof body.dubbingStudio === 'string' && body.dubbingStudio.trim()
      ? body.dubbingStudio.trim().slice(0, 120)
      : status === 'Unconfirmed'
        ? 'Unconfirmed / No Studio Assigned'
        : 'TBA Studio';

  const studioVerified =
    status === 'Unconfirmed' ? false : Boolean(body.studioVerified ?? dubbingStudio !== 'TBA Studio');

  const expectedReleaseConfirmed =
    status === 'Unconfirmed' ? false : Boolean(body.expectedReleaseConfirmed);

  const imageUrl = isSafeMediaRef(body.imageUrl)
    ? body.imageUrl.trim()
    : linkedAnime?.imageUrl || existing?.imageUrl;

  const posterMotif = VALID_MOTIFS.includes(body.posterMotif as PosterMotif)
    ? (body.posterMotif as PosterMotif)
    : linkedAnime?.posterMotif || existing?.posterMotif || 'lantern';

  const id = existing
    ? existing.id
    : typeof body.id === 'string' && body.id.trim()
      ? body.id.trim().slice(0, 80)
      : `dub-${sanitizeSlugId(animeTitle)}`;

  const dub: HindiDubEntry = {
    id,
    animeId: animeId || existing?.animeId || '',
    animeTitle,
    hindiTitle,
    platform,
    status,
    episodesDubbed: status === 'Unconfirmed' || status === 'Announced' ? 0 : episodesDubbed,
    totalEpisodes,
    releaseSchedule:
      typeof body.releaseSchedule === 'string' && body.releaseSchedule.trim()
        ? body.releaseSchedule.trim().slice(0, 140)
        : status === 'Unconfirmed'
          ? 'Hindi Dub Unconfirmed'
          : 'Schedule TBA',
    dubbingStudio,
    dubbingStudioId:
      typeof body.dubbingStudioId === 'string' ? body.dubbingStudioId.trim().slice(0, 80) : '',
    studioVerified,
    leadCast:
      status === 'Unconfirmed'
        ? []
        : verifiedActorNames.length > 0
          ? verifiedActorNames
          : voiceActorCredits.length > 0
            ? voiceActorCredits.map((c) => c.actorName)
            : fallbackLeadCast,
    castVerified:
      status === 'Unconfirmed'
        ? false
        : Boolean(body.castVerified ?? verifiedActorNames.length > 0),
    voiceActorCredits,
    synopsis:
      typeof body.synopsis === 'string' && body.synopsis.trim()
        ? body.synopsis.trim().slice(0, 2000)
        : undefined,
    officialAnnouncementDate:
      typeof body.officialAnnouncementDate === 'string' && body.officialAnnouncementDate.trim()
        ? body.officialAnnouncementDate.trim().slice(0, 80)
        : undefined,
    expectedReleaseDate:
      typeof body.expectedReleaseDate === 'string' && body.expectedReleaseDate.trim()
        ? body.expectedReleaseDate.trim().slice(0, 80)
        : undefined,
    expectedReleaseConfirmed,
    officialSourceUrl: sourceUrlCheck.value,
    officialSourceLabel:
      typeof body.officialSourceLabel === 'string' && body.officialSourceLabel.trim()
        ? body.officialSourceLabel.trim().slice(0, 140)
        : undefined,
    verificationStatus,
    verificationNote:
      typeof body.verificationNote === 'string' && body.verificationNote.trim()
        ? body.verificationNote.trim().slice(0, 400)
        : undefined,
    published: body.published === undefined ? true : Boolean(body.published),
    updatedAt: new Date().toISOString(),
    audioQualityNote:
      typeof body.audioQualityNote === 'string' && body.audioQualityNote.trim()
        ? body.audioQualityNote.trim().slice(0, 200)
        : 'Standard Stereo / Localization Track',
    posterMotif,
    imageUrl,
  };

  return { dub };
}

function syncLinkedAnimeDubFields(state: KairoDatabaseState, dub: HindiDubEntry): KairoDatabaseState {
  if (!dub.animeId || dub.published === false) return state;
  const mappedAnimeDubStatus: AnimeItem['hindiDubStatus'] =
    dub.status === 'Released'
      ? 'Available'
      : dub.status === 'Upcoming'
        ? 'Upcoming'
        : dub.status === 'Unconfirmed'
          ? 'Not Available'
          : 'Announced';

  return {
    ...state,
    animeCatalog: state.animeCatalog.map((anime) => {
      if (anime.id !== dub.animeId) return anime;
      return {
        ...anime,
        hindiDubStatus: mappedAnimeDubStatus,
        ...(dub.studioVerified && dub.dubbingStudio ? { dubbingStudio: dub.dubbingStudio } : {}),
        ...(dub.dubbingStudioId ? { dubbingStudioId: dub.dubbingStudioId } : {}),
      };
    }),
  };
}

function loadStore(): PersistedServerStore {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedServerStore;
      if (parsed && parsed.data && Array.isArray(parsed.data.animeCatalog)) {
        const seedState = createInitialDatabaseState();
        const seedAnimeById = new Map(seedState.animeCatalog.map((a) => [a.id, a]));
        const featuredIds = parsed.data.homepageBanner?.featuredAnimeIds || [];
        parsed.data.animeCatalog = parsed.data.animeCatalog.map((item, idx) => {
          const normalized = normalizeExistingAnime(item, idx, featuredIds);
          const seedAnime = seedAnimeById.get(normalized.id);
          if (!seedAnime) return normalized;
          const seedEpByNumber = new Map(seedAnime.episodeGuide.map((ep) => [ep.number, ep]));
          const upgradedEpisodes = normalized.episodeGuide.map((ep) => {
            const seedEp = seedEpByNumber.get(ep.number);
            if (!seedEp) return ep;
            if (
              ep.videoUrl === undefined &&
              ep.introStartSec === undefined &&
              ep.recapStartSec === undefined
            ) {
              return {
                ...ep,
                ...(seedEp.videoUrl ? { videoUrl: seedEp.videoUrl } : {}),
                ...(seedEp.recapStartSec !== undefined ? { recapStartSec: seedEp.recapStartSec } : {}),
                ...(seedEp.recapEndSec !== undefined ? { recapEndSec: seedEp.recapEndSec } : {}),
                ...(seedEp.introStartSec !== undefined ? { introStartSec: seedEp.introStartSec } : {}),
                ...(seedEp.introEndSec !== undefined ? { introEndSec: seedEp.introEndSec } : {}),
                ...(seedEp.durationSec !== undefined ? { durationSec: seedEp.durationSec } : {}),
              };
            }
            return ep;
          });
          return {
            ...normalized,
            episodeGuide: upgradedEpisodes,
          };
        });
        const seedDubsById = new Map(
          seedState.hindiDubs.map((d) => [d.id, d])
        );
        parsed.data.hindiDubs = Array.isArray(parsed.data.hindiDubs)
          ? parsed.data.hindiDubs.map((dub) => {
              const seedMatch = !dub.verificationStatus ? seedDubsById.get(dub.id) : undefined;
              return normalizeHindiDubEntry(seedMatch ? { ...dub, ...seedMatch } : dub);
            })
          : [];
        const seedReleasesById = new Map(
          seedState.upcomingReleases.map((r) => [r.id, r])
        );
        parsed.data.upcomingReleases = Array.isArray(parsed.data.upcomingReleases)
          ? parsed.data.upcomingReleases.map((rel) => {
              const seedRel = !rel.dateStatus ? seedReleasesById.get(rel.id) : undefined;
              if (!seedRel) return rel;
              return {
                ...rel,
                isoDate: rel.isoDate || seedRel.isoDate,
                dateStatus: rel.dateStatus || seedRel.dateStatus,
                hindiDubConfirmed:
                  rel.id === 'rel-lotus-echoes' ? seedRel.hindiDubConfirmed : rel.hindiDubConfirmed,
                hindiDubReleaseDate: rel.hindiDubReleaseDate || seedRel.hindiDubReleaseDate,
                officialSourceLabel: rel.officialSourceLabel || seedRel.officialSourceLabel,
                officialSourceUrl: rel.officialSourceUrl || seedRel.officialSourceUrl,
                note: rel.id === 'rel-lotus-echoes' ? seedRel.note : rel.note,
              };
            })
          : seedState.upcomingReleases;
        parsed.users = Array.isArray(parsed.users) ? parsed.users : [];
        parsed.discovery =
          parsed.discovery && Array.isArray(parsed.discovery.items)
            ? parsed.discovery
            : createInitialDiscoveryState();
        parsed.data.membershipConfig =
          parsed.data.membershipConfig && Array.isArray(parsed.data.membershipConfig.plans)
            ? parsed.data.membershipConfig
            : {
                plans: DEFAULT_MEMBERSHIP_CONFIG.plans.map((p) => ({
                  ...p,
                  features: [...p.features],
                  unlockedThemes: [...p.unlockedThemes],
                })),
                promotions: DEFAULT_MEMBERSHIP_CONFIG.promotions.map((pr) => ({
                  ...pr,
                  applicableTiers: [...pr.applicableTiers],
                })),
                demoNotice: DEFAULT_MEMBERSHIP_CONFIG.demoNotice,
              };
        parsed.data.adConfig = normalizeAdConfig(parsed.data.adConfig);
        return parsed;
      }
    }
  } catch {
    // Fall back to clean seed state if store file is malformed
  }
  const initial: PersistedServerStore = {
    adminCreds: null,
    users: [],
    discovery: createInitialDiscoveryState(),
    data: createInitialDatabaseState(),
  };
  saveStore(initial);
  return initial;
}

function saveStore(store: PersistedServerStore): void {
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

const serverStore: PersistedServerStore = loadStore();

function hashPasscode(passcode: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function constantTimeMatch(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function verifyAdminPasscode(candidate: string): boolean {
  const envPass = getEnvPasscode();
  if (envPass.length > 0) {
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (!serverStore.adminCreds) return false;
  const computed = hashPasscode(candidate, serverStore.adminCreds.salt);
  return constantTimeMatch(computed.hash, serverStore.adminCreds.hash);
}

function signSessionToken(role: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      role,
      jti: crypto.randomUUID(),
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 12,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): boolean {
  if (!token || isTokenRevoked(token)) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | undefined {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return undefined;
  return auth.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Unauthorized admin session' });
    return;
  }
  next();
}

const DEFAULT_NOTIFICATION_PREFS: UserNotificationPrefs = {
  hindiDubAlerts: true,
  weeklyCalendarReminders: true,
  editorialNewsletter: true,
  communityReplyAlerts: true,
  watchPartyCityAlerts: false,
};

const VALID_WATCHLIST_STATUSES: WatchlistStatus[] = [
  'Plan to Watch',
  'Watching',
  'Completed',
  'On Hold',
  'Dropped',
];

function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase().slice(0, 140) : '';
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function validateUserPassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'Password is required.';
  if (raw.length < 8 || raw.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  if (!/[A-Za-z]/.test(raw) || !/[0-9]/.test(raw)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

function sanitizePublicUser(record: StoredUserRecord): UserAccount {
  return {
    id: record.id,
    role: 'user',
    isDemo: Boolean(record.isDemo),
    name: record.name,
    email: record.email,
    city: record.city,
    favoriteGenre: record.favoriteGenre,
    bio: record.bio || '',
    avatarUrl: record.avatarUrl,
    favorites: Array.isArray(record.favorites) ? record.favorites : [],
    watchlist: Array.isArray(record.watchlist) ? record.watchlist : [],
    savedNewsIds: Array.isArray(record.savedNewsIds) ? record.savedNewsIds : [],
    followedDubIds: Array.isArray(record.followedDubIds) ? record.followedDubIds : [],
    releaseReminders: Array.isArray(record.releaseReminders) ? record.releaseReminders : [],
    likedAnimeIds: Array.isArray(record.likedAnimeIds) ? record.likedAnimeIds : [],
    dislikedAnimeIds: Array.isArray(record.dislikedAnimeIds) ? record.dislikedAnimeIds : [],
    notificationPrefs: {
      ...DEFAULT_NOTIFICATION_PREFS,
      ...(record.notificationPrefs || {}),
    },
    membership: normalizeUserMembership(record.membership),
    createdAt: record.createdAt,
  };
}

function signUserToken(userId: string, isDemo: boolean): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'user',
      sub: userId,
      isDemo,
      jti: crypto.randomUUID(),
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', USER_SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyUserToken(
  token: string | undefined
): { userId: string; isDemo: boolean; iat: number } | null {
  if (!token || isTokenRevoked(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', USER_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      sub?: string;
      isDemo?: boolean;
      iat?: number;
      exp?: number;
    };
    if (
      decoded.role !== 'user' ||
      typeof decoded.sub !== 'string' ||
      !decoded.sub ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= Date.now()
    ) {
      return null;
    }
    return {
      userId: decoded.sub,
      isDemo: Boolean(decoded.isDemo),
      iat: typeof decoded.iat === 'number' ? decoded.iat : 0,
    };
  } catch {
    return null;
  }
}

function requireUser(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const claims = verifyUserToken(token);
  if (!claims) {
    res.status(401).json({ error: 'Please sign in to access your Kairo profile.' });
    return;
  }
  const userRecord = serverStore.users.find((u) => u.id === claims.userId);
  if (
    !userRecord ||
    (userRecord.tokensInvalidBefore && claims.iat < userRecord.tokensInvalidBefore)
  ) {
    res.status(401).json({ error: 'Member session is no longer valid. Please sign in again.' });
    return;
  }
  res.locals.userRecord = userRecord;
  next();
}

function findOrCreateDemoUser(): StoredUserRecord {
  const existing = serverStore.users.find((u) => u.id === 'user-demo-kairo');
  if (existing) {
    if (!existing.membership) {
      const started = new Date(Date.now() - 1000 * 60 * 60 * 24 * 18);
      existing.membership = {
        tier: 'plus',
        billingCycle: 'six_months',
        status: 'active_demo',
        startedAt: started.toISOString(),
        expiresAt: computeExpiryIso('six_months', started),
        autoRenew: true,
        isDemoOnly: true,
        appliedPromoCode: 'CHAI6M',
        profileTheme: 'saffron',
      };
      saveStore(serverStore);
    }
    return existing;
  }
  const { salt, hash } = hashPasscode(crypto.randomBytes(24).toString('hex'));
  const demoUser: StoredUserRecord = {
    id: 'user-demo-kairo',
    role: 'user',
    isDemo: true,
    name: 'Kabir Mehta',
    email: 'kabir.demo@kairoanime.in',
    city: 'Mumbai',
    favoriteGenre: 'Historical & Drama',
    bio: 'Exploring seasonal Hindi dub releases and weekend anime cinema screenings across Mumbai.',
    avatarUrl: '/src/assets/images/anime_crimson_chai_1796060154387.jpg',
    favorites: ['crimson-chai-chronicles', 'kagura-express'],
    watchlist: [
      {
        animeId: 'crimson-chai-chronicles',
        status: 'Watching',
        episodesWatched: 7,
        notes: 'Following the Sony YAY! Hindi simulcast every Saturday.',
        updatedAt: new Date().toISOString(),
      },
      {
        animeId: 'astral-monsoon',
        status: 'Plan to Watch',
        episodesWatched: 0,
        notes: 'Waiting for episode 4 Hindi dub batch.',
        updatedAt: new Date().toISOString(),
      },
    ],
    savedNewsIds: ['news-hindi-dub-wave', 'news-mumbai-con-2026'],
    followedDubIds: ['dub-crimson-chai', 'dub-monsoon-lantern'],
    releaseReminders: ['rel-crimson-19', 'rel-lantern-guild'],
    likedAnimeIds: ['crimson-chai-chronicles'],
    dislikedAnimeIds: [],
    notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
    membership: {
      tier: 'plus',
      billingCycle: 'six_months',
      status: 'active_demo',
      startedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 18).toISOString(),
      expiresAt: computeExpiryIso('six_months', new Date(Date.now() - 1000 * 60 * 60 * 24 * 18)),
      autoRenew: true,
      isDemoOnly: true,
      appliedPromoCode: 'CHAI6M',
      profileTheme: 'saffron',
    },
    createdAt: new Date().toISOString(),
    salt,
    passwordHash: hash,
  };
  serverStore.users.push(demoUser);
  saveStore(serverStore);
  return demoUser;
}

const VALID_THEME_IDS: ProfileThemeId[] = PROFILE_THEMES.map((t) => t.id);

function normalizeUserMembership(raw?: UserMembershipState | null): UserMembershipState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultFreeMembership();
  }
  const tier: MembershipTierId =
    raw.tier === 'basic' || raw.tier === 'plus' || raw.tier === 'pro' ? raw.tier : 'free';
  const billingCycle: BillingCycle =
    raw.billingCycle === 'six_months' || raw.billingCycle === 'yearly' ? raw.billingCycle : 'monthly';
  const rawTheme =
    typeof raw.profileTheme === 'string' && VALID_THEME_IDS.includes(raw.profileTheme as ProfileThemeId)
      ? (raw.profileTheme as ProfileThemeId)
      : 'espresso';
  if (tier === 'free') {
    return {
      tier: 'free',
      billingCycle,
      status: 'free',
      autoRenew: false,
      isDemoOnly: true,
      profileTheme: 'espresso',
    };
  }
  const status: UserMembershipState['status'] =
    raw.status === 'cancelled_demo' || raw.status === 'expired' ? raw.status : 'active_demo';
  const effectiveTier = status === 'expired' ? 'free' : tier;
  return {
    tier,
    billingCycle,
    status,
    startedAt: typeof raw.startedAt === 'string' ? raw.startedAt : new Date().toISOString(),
    expiresAt: typeof raw.expiresAt === 'string' ? raw.expiresAt : computeExpiryIso(billingCycle),
    autoRenew: status === 'active_demo' ? Boolean(raw.autoRenew) : false,
    ...(typeof raw.cancelledAt === 'string' ? { cancelledAt: raw.cancelledAt } : {}),
    isDemoOnly: true,
    ...(typeof raw.appliedPromoCode === 'string' && raw.appliedPromoCode
      ? { appliedPromoCode: raw.appliedPromoCode }
      : {}),
    profileTheme: canUseProfileTheme(effectiveTier, rawTheme) ? rawTheme : 'espresso',
  };
}

function validateMembershipConfigPayload(
  raw: Record<string, unknown>,
  prev: MembershipConfigState
): { error?: string; config?: MembershipConfigState } {
  const rawPlans = Array.isArray(raw.plans) ? raw.plans : prev.plans;
  const parsedPlans: MembershipPlanConfig[] = [];
  const seenIds = new Set<PaidMembershipTierId>();

  for (const item of rawPlans) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (!isValidPaidTier(row.id) || seenIds.has(row.id)) continue;
    seenIds.add(row.id);

    const prevPlan = prev.plans.find((p) => p.id === row.id) || DEFAULT_MEMBERSHIP_CONFIG.plans[0];
    const name = typeof row.name === 'string' && row.name.trim() ? stripControlChars(row.name).trim().slice(0, 30) : prevPlan.name;
    const badgeLabel = typeof row.badgeLabel === 'string' && row.badgeLabel.trim() ? stripControlChars(row.badgeLabel).trim().slice(0, 48) : prevPlan.badgeLabel;
    const tagline = typeof row.tagline === 'string' && row.tagline.trim() ? stripControlChars(row.tagline).trim().slice(0, 140) : prevPlan.tagline;
    const description = typeof row.description === 'string' && row.description.trim() ? stripControlChars(row.description).trim().slice(0, 500) : prevPlan.description;

    const monthlyPriceInr = Math.round(Number(row.monthlyPriceInr));
    const sixMonthPriceInr = Math.round(Number(row.sixMonthPriceInr));
    const yearlyPriceInr = Math.round(Number(row.yearlyPriceInr));
    if (
      !Number.isFinite(monthlyPriceInr) || monthlyPriceInr < 1 || monthlyPriceInr > 50000 ||
      !Number.isFinite(sixMonthPriceInr) || sixMonthPriceInr < 1 || sixMonthPriceInr > 250000 ||
      !Number.isFinite(yearlyPriceInr) || yearlyPriceInr < 1 || yearlyPriceInr > 500000
    ) {
      return { error: `Invalid INR price values for ${name} plan.` };
    }

    const features = Array.isArray(row.features)
      ? row.features
          .map((f) => (typeof f === 'string' ? stripControlChars(f).trim().slice(0, 140) : ''))
          .filter(Boolean)
          .slice(0, 10)
      : prevPlan.features;

    parsedPlans.push({
      id: row.id,
      name,
      badgeLabel,
      tagline,
      description,
      monthlyPriceInr,
      sixMonthPriceInr,
      yearlyPriceInr,
      features: features.length > 0 ? features : prevPlan.features,
      unlockedThemes: prevPlan.unlockedThemes,
      isActive: row.isActive === undefined ? true : Boolean(row.isActive),
      highlighted: row.highlighted === undefined ? prevPlan.highlighted : Boolean(row.highlighted),
    });
  }

  for (const fallback of prev.plans) {
    if (!seenIds.has(fallback.id)) {
      parsedPlans.push(fallback);
    }
  }
  const tierOrder: Record<PaidMembershipTierId, number> = { basic: 0, plus: 1, pro: 2 };
  parsedPlans.sort((a, b) => tierOrder[a.id] - tierOrder[b.id]);

  const rawPromos = Array.isArray(raw.promotions) ? raw.promotions : prev.promotions;
  const parsedPromos: MembershipPromotion[] = rawPromos
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .slice(0, 20)
    .map((row, idx) => {
      const code =
        typeof row.code === 'string' && row.code.trim()
          ? stripControlChars(row.code).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
          : `PROMO${idx + 1}`;
      const title =
        typeof row.title === 'string' && row.title.trim()
          ? stripControlChars(row.title).trim().slice(0, 90)
          : 'Kairo Demo Promotion';
      const description =
        typeof row.description === 'string'
          ? stripControlChars(row.description).trim().slice(0, 280)
          : '';
      const discountNote =
        typeof row.discountNote === 'string' && row.discountNote.trim()
          ? stripControlChars(row.discountNote).trim().slice(0, 80)
          : 'Demo bundle savings';
      const applicableTiers = Array.isArray(row.applicableTiers)
        ? row.applicableTiers.filter((t): t is PaidMembershipTierId => isValidPaidTier(t))
        : (['basic', 'plus', 'pro'] as PaidMembershipTierId[]);
      const validUntil =
        typeof row.validUntil === 'string' && row.validUntil.trim()
          ? stripControlChars(row.validUntil).trim().slice(0, 40)
          : 'Dec 31, 2027';
      return {
        id:
          typeof row.id === 'string' && row.id.trim()
            ? row.id.trim().slice(0, 60)
            : `promo-${Date.now().toString(36)}-${idx}`,
        code: code || `PROMO${idx + 1}`,
        title,
        description,
        discountNote,
        applicableTiers: applicableTiers.length > 0 ? applicableTiers : ['basic', 'plus', 'pro'],
        validUntil,
        active: row.active === undefined ? true : Boolean(row.active),
      };
    });

  const demoNotice =
    typeof raw.demoNotice === 'string' && raw.demoNotice.trim()
      ? stripControlChars(raw.demoNotice).trim().slice(0, 400)
      : prev.demoNotice;

  return {
    config: {
      plans: parsedPlans,
      promotions: parsedPromos,
      demoNotice,
    },
  };
}

function buildAdminMembershipOverview(): AdminMembershipOverview {
  const config = serverStore.data.membershipConfig || DEFAULT_MEMBERSHIP_CONFIG;
  const planById = new Map(config.plans.map((p) => [p.id, p]));

  const seededDemoRecords: MembershipSubscriberSummary[] = [
    {
      id: 'demo-cohort-rohan',
      name: 'Rohan Kulkarni (Sample)',
      email: 'rohan.sample@kairoanime.in',
      city: 'Pune',
      isDemoAccount: true,
      membership: {
        tier: 'basic',
        billingCycle: 'monthly',
        status: 'active_demo',
        startedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 11).toISOString(),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 19).toISOString(),
        autoRenew: true,
        isDemoOnly: true,
        profileTheme: 'amber',
      },
    },
    {
      id: 'demo-cohort-meera',
      name: 'Meera Krishnan (Sample)',
      email: 'meera.sample@kairoanime.in',
      city: 'Bengaluru',
      isDemoAccount: true,
      membership: {
        tier: 'pro',
        billingCycle: 'yearly',
        status: 'active_demo',
        startedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 40).toISOString(),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 325).toISOString(),
        autoRenew: true,
        isDemoOnly: true,
        appliedPromoCode: 'YEARLY20',
        profileTheme: 'darjeeling',
      },
    },
    {
      id: 'demo-cohort-tanvi',
      name: 'Tanvi Sharma (Sample)',
      email: 'tanvi.sample@kairoanime.in',
      city: 'Jaipur',
      isDemoAccount: true,
      membership: createDefaultFreeMembership(),
    },
  ];

  const liveUserRecords: MembershipSubscriberSummary[] = serverStore.users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    city: u.city,
    isDemoAccount: Boolean(u.isDemo),
    membership: normalizeUserMembership(u.membership),
  }));

  const hasDemoKabir = liveUserRecords.some((r) => r.id === 'user-demo-kairo');
  const combined: MembershipSubscriberSummary[] = [
    ...liveUserRecords,
    ...(hasDemoKabir
      ? []
      : [
          {
            id: 'user-demo-kairo',
            name: 'Kabir Mehta (Demo Member)',
            email: 'kabir.demo@kairoanime.in',
            city: 'Mumbai',
            isDemoAccount: true,
            membership: {
              tier: 'plus' as const,
              billingCycle: 'six_months' as const,
              status: 'active_demo' as const,
              startedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 18).toISOString(),
              expiresAt: computeExpiryIso('six_months', new Date(Date.now() - 1000 * 60 * 60 * 24 * 18)),
              autoRenew: true,
              isDemoOnly: true,
              appliedPromoCode: 'CHAI6M',
              profileTheme: 'saffron' as const,
            },
          },
        ]),
    ...seededDemoRecords,
  ];

  let freeCount = 0;
  let basicCount = 0;
  let plusCount = 0;
  let proCount = 0;
  let activeDemoCount = 0;
  let cancelledDemoCount = 0;
  let estimatedDemoMonthlyInr = 0;

  for (const sub of combined) {
    const m = sub.membership;
    if (m.tier === 'basic' && m.status !== 'expired') {
      basicCount++;
      estimatedDemoMonthlyInr += planById.get('basic')?.monthlyPriceInr ?? 49;
    } else if (m.tier === 'plus' && m.status !== 'expired') {
      plusCount++;
      estimatedDemoMonthlyInr += planById.get('plus')?.monthlyPriceInr ?? 99;
    } else if (m.tier === 'pro' && m.status !== 'expired') {
      proCount++;
      estimatedDemoMonthlyInr += planById.get('pro')?.monthlyPriceInr ?? 149;
    } else {
      freeCount++;
    }
    if (m.status === 'active_demo') activeDemoCount++;
    if (m.status === 'cancelled_demo') cancelledDemoCount++;
  }

  return {
    stats: {
      totalMembers: combined.length,
      freeCount,
      basicCount,
      plusCount,
      proCount,
      activeDemoCount,
      cancelledDemoCount,
      estimatedDemoMonthlyInr,
    },
    subscribers: combined,
    config,
  };
}

const VALID_AD_SLOTS = new Set<AdPlacementSlot>(AD_PLACEMENT_OPTIONS.map((p) => p.id));
const VALID_INTERNAL_AD_ROUTES = new Set<PageRoute>(SAFE_INTERNAL_AD_ROUTES.map((r) => r.value));

function cloneDefaultAdConfig(): AdManagementConfig {
  return {
    globalEnabled: DEFAULT_AD_CONFIG.globalEnabled,
    desktopSidebarEnabled: DEFAULT_AD_CONFIG.desktopSidebarEnabled,
    safetyNotice: DEFAULT_AD_CONFIG.safetyNotice,
    networks: DEFAULT_AD_CONFIG.networks.map((n) => ({ ...n })),
    banners: DEFAULT_AD_CONFIG.banners.map((b) => ({
      ...b,
      placements: [...b.placements],
    })),
  };
}

function normalizeAdConfig(raw?: Partial<AdManagementConfig> | null): AdManagementConfig {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.banners)) {
    return cloneDefaultAdConfig();
  }
  const networks: AdNetworkEntry[] = Array.isArray(raw.networks)
    ? raw.networks
        .filter((n): n is AdNetworkEntry => Boolean(n && typeof n === 'object' && typeof n.domain === 'string'))
        .map((n) => ({
          id: String(n.id || `net-${Date.now()}`).slice(0, 80),
          name: stripControlChars(String(n.name || 'Ad Partner')).trim().slice(0, 100),
          domain: String(n.domain || '').trim().toLowerCase().slice(0, 120),
          ...(typeof n.scriptOrTagUrl === 'string' && n.scriptOrTagUrl.trim()
            ? { scriptOrTagUrl: n.scriptOrTagUrl.trim().slice(0, 400) }
            : {}),
          verificationStatus:
            n.verificationStatus === 'verified' && n.verifiedByAdmin
              ? 'verified'
              : n.verificationStatus === 'rejected'
              ? 'rejected'
              : 'pending_review',
          verifiedByAdmin: Boolean(n.verifiedByAdmin && n.verificationStatus === 'verified'),
          ...(typeof n.verifiedAt === 'string' ? { verifiedAt: n.verifiedAt } : {}),
          notes: stripControlChars(String(n.notes || '')).trim().slice(0, 300),
          enabled: Boolean(n.enabled && n.verifiedByAdmin && n.verificationStatus === 'verified'),
          createdAt: String(n.createdAt || new Date().toISOString()),
        }))
    : cloneDefaultAdConfig().networks;

  const banners: AdBannerItem[] = raw.banners
    .filter((b): b is AdBannerItem => Boolean(b && typeof b === 'object' && typeof b.title === 'string'))
    .map((b) => {
      const placements = Array.isArray(b.placements)
        ? b.placements.filter((slot): slot is AdPlacementSlot => VALID_AD_SLOTS.has(slot))
        : (['home'] as AdPlacementSlot[]);
      return {
        id: String(b.id || `ad-${Date.now()}`).slice(0, 80),
        title: stripControlChars(String(b.title || '')).trim().slice(0, 120),
        sponsorName: stripControlChars(String(b.sponsorName || '')).trim().slice(0, 100),
        labelType: b.labelType === 'Advertisement' ? 'Advertisement' : 'Sponsored',
        description: stripControlChars(String(b.description || '')).trim().slice(0, 360),
        ...(isSafeMediaRef(b.bannerImageUrl) ? { bannerImageUrl: b.bannerImageUrl.trim() } : {}),
        ctaLabel: stripControlChars(String(b.ctaLabel || 'Learn More')).trim().slice(0, 48),
        targetType: b.targetType === 'external' ? 'external' : 'internal',
        internalRoute: VALID_INTERNAL_AD_ROUTES.has(b.internalRoute as PageRoute)
          ? b.internalRoute
          : 'directory',
        ...(typeof b.externalUrl === 'string' && b.externalUrl.trim()
          ? { externalUrl: b.externalUrl.trim() }
          : {}),
        ...(typeof b.networkId === 'string' && b.networkId.trim()
          ? { networkId: b.networkId.trim() }
          : {}),
        placements: placements.length > 0 ? placements : ['home'],
        enabled: Boolean(b.enabled),
        startDate: isValidIsoDateString(b.startDate) ? b.startDate : '2026-01-01',
        endDate: isValidIsoDateString(b.endDate) ? b.endDate : '2028-12-31',
        impressions: Math.max(0, Math.round(Number(b.impressions) || 0)),
        clicks: Math.max(0, Math.round(Number(b.clicks) || 0)),
        isDemo: b.isDemo !== false,
        createdAt: String(b.createdAt || new Date().toISOString()),
      };
    });

  return {
    globalEnabled: raw.globalEnabled === undefined ? true : Boolean(raw.globalEnabled),
    desktopSidebarEnabled:
      raw.desktopSidebarEnabled === undefined ? true : Boolean(raw.desktopSidebarEnabled),
    safetyNotice:
      typeof raw.safetyNotice === 'string' && raw.safetyNotice.trim()
        ? raw.safetyNotice.trim()
        : DEFAULT_AD_CONFIG.safetyNotice,
    networks,
    banners,
  };
}

function buildAdminAdOverview() {
  const config = normalizeAdConfig(serverStore.data.adConfig);
  serverStore.data.adConfig = config;
  let activeBanners = 0;
  let scheduledBanners = 0;
  let expiredBanners = 0;
  let disabledBanners = 0;
  let totalImpressions = 0;
  let totalClicks = 0;

  for (const banner of config.banners) {
    const status = getAdBannerLifecycleStatus(banner);
    if (status === 'Active') activeBanners++;
    else if (status === 'Scheduled') scheduledBanners++;
    else if (status === 'Expired') expiredBanners++;
    else disabledBanners++;
    totalImpressions += banner.impressions;
    totalClicks += banner.clicks;
  }

  return {
    config,
    stats: {
      totalBanners: config.banners.length,
      activeBanners,
      scheduledBanners,
      expiredBanners,
      disabledBanners,
      totalImpressions,
      totalClicks,
      verifiedNetworks: config.networks.filter(
        (n) => n.verifiedByAdmin && n.verificationStatus === 'verified'
      ).length,
      pendingNetworks: config.networks.filter((n) => n.verificationStatus === 'pending_review').length,
      globalEnabled: config.globalEnabled,
      desktopSidebarEnabled: config.desktopSidebarEnabled,
    },
  };
}

function validateAdBannerPayload(
  body: Record<string, unknown>,
  networks: AdNetworkEntry[],
  existing?: AdBannerItem
): { error?: string; banner?: AdBannerItem } {
  const title = stripControlChars(typeof body.title === 'string' ? body.title : '').trim().slice(0, 120);
  if (title.length < 3) return { error: 'Banner headline must be at least 3 characters.' };

  const sponsorName = stripControlChars(
    typeof body.sponsorName === 'string' ? body.sponsorName : ''
  )
    .trim()
    .slice(0, 100);
  if (sponsorName.length < 2) return { error: 'Sponsor or partner name is required.' };

  const labelType: AdLabelType = body.labelType === 'Advertisement' ? 'Advertisement' : 'Sponsored';
  const description = stripControlChars(
    typeof body.description === 'string' ? body.description : ''
  )
    .trim()
    .slice(0, 360);
  if (description.length < 10) return { error: 'Advertisement description must be at least 10 characters.' };

  const ctaLabel = stripControlChars(typeof body.ctaLabel === 'string' ? body.ctaLabel : '')
    .trim()
    .slice(0, 48);
  if (ctaLabel.length < 2) return { error: 'Button CTA label is required.' };
  if (hasMisleadingAdCta(ctaLabel)) {
    return {
      error:
        'Misleading download, install, APK/EXE, or fake play button labels are strictly prohibited by Kairo ad safety rules.',
    };
  }

  const rawPlacements = Array.isArray(body.placements) ? body.placements : [];
  const placements = Array.from(
    new Set(
      rawPlacements.filter((slot): slot is AdPlacementSlot => VALID_AD_SLOTS.has(slot as AdPlacementSlot))
    )
  );
  if (placements.length === 0) {
    return { error: 'Select at least one advertisement placement slot.' };
  }

  const startDate = typeof body.startDate === 'string' ? body.startDate.trim() : '';
  const endDate = typeof body.endDate === 'string' ? body.endDate.trim() : '';
  if (!isValidIsoDateString(startDate) || !isValidIsoDateString(endDate)) {
    return { error: 'Start date and end date must be valid YYYY-MM-DD dates.' };
  }
  if (endDate < startDate) {
    return { error: 'End date must be on or after the start date.' };
  }

  const rawImageUrl = typeof body.bannerImageUrl === 'string' ? body.bannerImageUrl.trim() : '';
  if (rawImageUrl && !isSafeMediaRef(rawImageUrl)) {
    return {
      error: 'Banner artwork must be a local Kairo asset, uploaded image, or valid HTTPS image reference.',
    };
  }

  const targetType = body.targetType === 'external' ? 'external' : 'internal';
  let internalRoute: PageRoute | undefined;
  let externalUrl: string | undefined;
  let networkId: string | undefined;

  if (targetType === 'internal') {
    const candidate = body.internalRoute as PageRoute;
    if (!VALID_INTERNAL_AD_ROUTES.has(candidate)) {
      return { error: 'Select a valid internal Kairo destination page.' };
    }
    internalRoute = candidate;
  } else {
    const netId = typeof body.networkId === 'string' ? body.networkId.trim() : '';
    const network = networks.find((n) => n.id === netId);
    if (
      !network ||
      !network.verifiedByAdmin ||
      network.verificationStatus !== 'verified' ||
      !network.enabled
    ) {
      return {
        error:
          'External advertisement URLs require an active, administrator-verified Ad Network.',
      };
    }
    const urlCheck = validateVerifiedAdUrl(body.externalUrl);
    if (!urlCheck.valid || !urlCheck.normalized || !urlCheck.hostname) {
      return { error: urlCheck.error || 'External advertisement URL failed safety checks.' };
    }
    if (!doesHostnameMatchDomain(urlCheck.hostname, network.domain)) {
      return {
        error: `External URL hostname "${urlCheck.hostname}" does not match the verified network domain "${network.domain}".`,
      };
    }
    networkId = network.id;
    externalUrl = urlCheck.normalized;
  }

  const banner: AdBannerItem = {
    id: existing?.id || `ad-${Date.now().toString(36)}`,
    title,
    sponsorName,
    labelType,
    description,
    ...(rawImageUrl ? { bannerImageUrl: rawImageUrl } : {}),
    ctaLabel,
    targetType,
    ...(internalRoute ? { internalRoute } : {}),
    ...(externalUrl ? { externalUrl } : {}),
    ...(networkId ? { networkId } : {}),
    placements,
    enabled: body.enabled === undefined ? true : Boolean(body.enabled),
    startDate,
    endDate,
    impressions: existing?.impressions ?? 0,
    clicks: existing?.clicks ?? 0,
    isDemo: true,
    createdAt: existing?.createdAt || new Date().toISOString(),
  };

  return { banner };
}

function sanitizeWatchlist(raw: unknown): WatchlistEntry[] {
  if (!Array.isArray(raw)) return [];
  const dedup = new Map<string, WatchlistEntry>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const animeId = typeof row.animeId === 'string' ? row.animeId.trim().slice(0, 80) : '';
    if (!animeId) continue;
    const status = VALID_WATCHLIST_STATUSES.includes(row.status as WatchlistStatus)
      ? (row.status as WatchlistStatus)
      : 'Plan to Watch';
    const episodesWatched = Math.max(0, Math.min(5000, Math.round(Number(row.episodesWatched) || 0)));
    const notes = typeof row.notes === 'string' ? row.notes.trim().slice(0, 240) : undefined;
    dedup.set(animeId, {
      animeId,
      status,
      episodesWatched,
      ...(notes ? { notes } : {}),
      updatedAt:
        typeof row.updatedAt === 'string' && row.updatedAt.trim()
          ? row.updatedAt.trim()
          : new Date().toISOString(),
    });
  }
  return Array.from(dedup.values());
}

function sanitizeNotificationPrefs(
  raw: unknown,
  fallback: UserNotificationPrefs
): UserNotificationPrefs {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  return {
    hindiDubAlerts:
      obj.hindiDubAlerts === undefined ? fallback.hindiDubAlerts : Boolean(obj.hindiDubAlerts),
    weeklyCalendarReminders:
      obj.weeklyCalendarReminders === undefined
        ? fallback.weeklyCalendarReminders
        : Boolean(obj.weeklyCalendarReminders),
    editorialNewsletter:
      obj.editorialNewsletter === undefined
        ? fallback.editorialNewsletter
        : Boolean(obj.editorialNewsletter),
    communityReplyAlerts:
      obj.communityReplyAlerts === undefined
        ? fallback.communityReplyAlerts
        : Boolean(obj.communityReplyAlerts),
    watchPartyCityAlerts:
      obj.watchPartyCityAlerts === undefined
        ? fallback.watchPartyCityAlerts
        : Boolean(obj.watchPartyCityAlerts),
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Baseline security headers (avoid X-Frame-Options to preserve preview iFrame compatibility)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (
      req.path.startsWith('/api/admin') ||
      req.path.startsWith('/api/auth') ||
      req.path.startsWith('/api/user')
    ) {
      res.setHeader('Cache-Control', 'private, no-store');
    }
    next();
  });

  const adminAuthLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 15,
    message: 'Too many admin authentication attempts. Please wait a few minutes and try again.',
  });
  const userAuthLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 25,
    message: 'Too many authentication attempts. Please wait a few minutes and try again.',
  });
  const requestSpamLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    maxRequests: 6,
    message: 'Please wait a few minutes before submitting another contact request.',
  });

  const defaultJsonParser = express.json({ limit: '4mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/admin/upload-video') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  // Serve validated uploaded posters/banners/videos and authorized sample test reels safely
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));
  app.use('/samples', express.static(path.resolve(ROOT_DIR, 'public/samples'), { maxAge: '7d' }));

  // Admin auth status
  app.get('/api/admin/status', (req, res) => {
    const envConfigured = getEnvPasscode().length > 0;
    const claimed = Boolean(serverStore.adminCreds);
    const authenticated = verifySessionToken(extractBearerToken(req));
    res.json({
      configured: envConfigured || claimed,
      mode: envConfigured || claimed ? 'login' : 'claim_required',
      authenticated,
    });
  });

  // One-time first-run admin passcode setup (locked once claimed or env set)
  app.post('/api/admin/claim', adminAuthLimiter, (req, res) => {
    if (getEnvPasscode().length > 0 || serverStore.adminCreds !== null) {
      res.status(409).json({ error: 'Admin passcode has already been configured.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 6 and 128 characters.' });
      return;
    }
    serverStore.adminCreds = hashPasscode(passcode);
    saveStore(serverStore);
    const token = signSessionToken('admin');
    res.json({ token, mode: 'login' });
  });

  // Admin login
  app.post('/api/admin/login', adminAuthLimiter, (req, res) => {
    const envConfigured = getEnvPasscode().length > 0;
    if (!envConfigured && !serverStore.adminCreds) {
      res.status(400).json({ error: 'Admin passcode not yet initialized.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode || !verifyAdminPasscode(passcode)) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }
    const token = signSessionToken('admin');
    res.json({ token });
  });

  // Admin logout (revokes current admin bearer token)
  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token && verifySessionToken(token)) {
      revokeToken(token, Date.now() + 1000 * 60 * 60 * 12);
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // Normal User Authentication & Profile Routes (Strictly separated from Admin)
  // =========================================================================

  app.post('/api/auth/signup', userAuthLimiter, (req, res) => {
    const name = typeof req.body?.name === 'string' ? stripControlChars(req.body.name).trim().slice(0, 80) : '';
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    const city = typeof req.body?.city === 'string' && req.body.city.trim() ? stripControlChars(req.body.city).trim().slice(0, 60) : 'Mumbai';
    const favoriteGenre =
      typeof req.body?.favoriteGenre === 'string' && req.body.favoriteGenre.trim()
        ? stripControlChars(req.body.favoriteGenre).trim().slice(0, 60)
        : 'Historical & Drama';

    if (name.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    if (!isValidEmailFormat(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const passwordError = validateUserPassword(password);
    if (passwordError) {
      res.status(400).json({ error: passwordError });
      return;
    }
    if (serverStore.users.some((u) => u.email === email && !u.isDemo)) {
      res.status(409).json({ error: 'An account with this email already exists. Try signing in.' });
      return;
    }

    const { salt, hash } = hashPasscode(password as string);
    const newUser: StoredUserRecord = {
      id: `user-${crypto.randomUUID()}`,
      role: 'user',
      isDemo: false,
      name,
      email,
      city,
      favoriteGenre,
      bio: '',
      avatarUrl: '/src/assets/images/anime_crimson_chai_1796060154387.jpg',
      favorites: [],
      watchlist: [],
      savedNewsIds: [],
      followedDubIds: [],
      releaseReminders: [],
      likedAnimeIds: [],
      dislikedAnimeIds: [],
      notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
      membership: createDefaultFreeMembership(),
      createdAt: new Date().toISOString(),
      salt,
      passwordHash: hash,
    };

    serverStore.users.push(newUser);
    saveStore(serverStore);

    const token = signUserToken(newUser.id, false);
    res.status(201).json({ token, user: sanitizePublicUser(newUser) });
  });

  app.post('/api/auth/login', userAuthLimiter, (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmailFormat(email) || !password) {
      res.status(400).json({ error: 'Please enter both a valid email address and password.' });
      return;
    }

    const userRecord = serverStore.users.find((u) => u.email === email && !u.isDemo);
    if (!userRecord) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const computed = hashPasscode(password, userRecord.salt);
    if (!constantTimeMatch(computed.hash, userRecord.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signUserToken(userRecord.id, false);
    res.json({ token, user: sanitizePublicUser(userRecord) });
  });

  app.post('/api/auth/demo', (_req, res) => {
    const demoUser = findOrCreateDemoUser();
    const token = signUserToken(demoUser.id, true);
    res.json({ token, user: sanitizePublicUser(demoUser) });
  });

  app.post('/api/auth/forgot-password', userAuthLimiter, (req, res) => {
    const email = normalizeEmail(req.body?.email);
    if (!isValidEmailFormat(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const userRecord = serverStore.users.find((u) => u.email === email && !u.isDemo);
    if (!userRecord) {
      res.json({
        ok: true,
        message: 'If a registered member account matches that email, a 6-character recovery code has been issued.',
      });
      return;
    }

    const code = crypto.randomBytes(3).toString('hex').toUpperCase();
    userRecord.resetCodeHash = crypto.createHash('sha256').update(code).digest('hex');
    userRecord.resetCodeExpiresAt = Date.now() + 15 * 60 * 1000;
    saveStore(serverStore);

    res.json({
      ok: true,
      message: 'Recovery code generated (valid for 15 minutes).',
      previewCode: code,
    });
  });

  app.post('/api/auth/reset-password', userAuthLimiter, (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const newPassword = req.body?.newPassword;

    if (!isValidEmailFormat(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!code || code.length < 4) {
      res.status(400).json({ error: 'Please enter the 6-character verification code.' });
      return;
    }
    const passwordError = validateUserPassword(newPassword);
    if (passwordError) {
      res.status(400).json({ error: passwordError });
      return;
    }

    const userRecord = serverStore.users.find((u) => u.email === email && !u.isDemo);
    if (!userRecord || !userRecord.resetCodeHash || !userRecord.resetCodeExpiresAt) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }
    if (userRecord.resetCodeExpiresAt < Date.now()) {
      userRecord.resetCodeHash = undefined;
      userRecord.resetCodeExpiresAt = undefined;
      saveStore(serverStore);
      res.status(400).json({ error: 'This verification code has expired. Please request a new one.' });
      return;
    }

    const candidateHash = crypto.createHash('sha256').update(code).digest('hex');
    if (!constantTimeMatch(candidateHash, userRecord.resetCodeHash)) {
      res.status(400).json({ error: 'Verification code does not match. Please double-check and try again.' });
      return;
    }

    const { salt, hash } = hashPasscode(newPassword as string);
    userRecord.salt = salt;
    userRecord.passwordHash = hash;
    userRecord.resetCodeHash = undefined;
    userRecord.resetCodeExpiresAt = undefined;
    userRecord.tokensInvalidBefore = Date.now();
    saveStore(serverStore);

    res.json({
      ok: true,
      message: 'Your password has been updated. Sign in with your new credentials.',
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token && verifyUserToken(token)) {
      revokeToken(token, Date.now() + 1000 * 60 * 60 * 24 * 7);
    }
    res.json({ ok: true });
  });

  app.get('/api/user/me', requireUser, (_req, res) => {
    const userRecord = res.locals.userRecord as StoredUserRecord;
    res.json({ user: sanitizePublicUser(userRecord) });
  });

  app.put('/api/user/profile', requireUser, (req, res) => {
    const userRecord = res.locals.userRecord as StoredUserRecord;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    if (typeof body.name === 'string') {
      const trimmed = body.name.trim().slice(0, 80);
      if (trimmed.length < 2) {
        res.status(400).json({ error: 'Display name must be at least 2 characters.' });
        return;
      }
      userRecord.name = trimmed;
    }

    if (typeof body.city === 'string' && body.city.trim()) {
      userRecord.city = body.city.trim().slice(0, 60);
    }

    if (typeof body.favoriteGenre === 'string' && body.favoriteGenre.trim()) {
      userRecord.favoriteGenre = body.favoriteGenre.trim().slice(0, 60);
    }

    if (typeof body.bio === 'string') {
      userRecord.bio = body.bio.trim().slice(0, 500);
    }

    if (body.avatarUrl !== undefined) {
      if (body.avatarUrl === '' || body.avatarUrl === null) {
        userRecord.avatarUrl = undefined;
      } else if (isSafeMediaRef(body.avatarUrl)) {
        userRecord.avatarUrl = body.avatarUrl.trim();
      } else {
        res.status(400).json({ error: 'Invalid avatar image reference.' });
        return;
      }
    }

    if (body.favorites !== undefined) {
      if (!Array.isArray(body.favorites)) {
        res.status(400).json({ error: 'Favorites must be an array of anime IDs.' });
        return;
      }
      userRecord.favorites = Array.from(
        new Set(
          body.favorites
            .map((id) => (typeof id === 'string' ? id.trim().slice(0, 80) : ''))
            .filter(Boolean)
        )
      );
    }

    if (body.watchlist !== undefined) {
      userRecord.watchlist = sanitizeWatchlist(body.watchlist);
    }

    if (body.savedNewsIds !== undefined) {
      if (!Array.isArray(body.savedNewsIds)) {
        res.status(400).json({ error: 'Saved news must be an array of article IDs.' });
        return;
      }
      userRecord.savedNewsIds = Array.from(
        new Set(
          body.savedNewsIds
            .map((id) => (typeof id === 'string' ? id.trim().slice(0, 80) : ''))
            .filter(Boolean)
        )
      );
    }

    if (body.followedDubIds !== undefined) {
      if (!Array.isArray(body.followedDubIds)) {
        res.status(400).json({ error: 'Followed dubs must be an array of dub entry IDs.' });
        return;
      }
      userRecord.followedDubIds = Array.from(
        new Set(
          body.followedDubIds
            .map((id) => (typeof id === 'string' ? id.trim().slice(0, 80) : ''))
            .filter(Boolean)
        )
      );
    }

    if (body.releaseReminders !== undefined) {
      if (!Array.isArray(body.releaseReminders)) {
        res.status(400).json({ error: 'Release reminders must be an array of release IDs.' });
        return;
      }
      userRecord.releaseReminders = Array.from(
        new Set(
          body.releaseReminders
            .map((id) => (typeof id === 'string' ? id.trim().slice(0, 80) : ''))
            .filter(Boolean)
        )
      );
    }

    if (body.likedAnimeIds !== undefined) {
      if (!Array.isArray(body.likedAnimeIds)) {
        res.status(400).json({ error: 'Liked anime must be an array of anime IDs.' });
        return;
      }
      userRecord.likedAnimeIds = Array.from(
        new Set(
          body.likedAnimeIds
            .map((id) => (typeof id === 'string' ? id.trim().slice(0, 80) : ''))
            .filter(Boolean)
        )
      );
      if (Array.isArray(userRecord.dislikedAnimeIds)) {
        const likedSet = new Set(userRecord.likedAnimeIds);
        userRecord.dislikedAnimeIds = userRecord.dislikedAnimeIds.filter((id) => !likedSet.has(id));
      }
    }

    if (body.dislikedAnimeIds !== undefined) {
      if (!Array.isArray(body.dislikedAnimeIds)) {
        res.status(400).json({ error: 'Disliked anime must be an array of anime IDs.' });
        return;
      }
      userRecord.dislikedAnimeIds = Array.from(
        new Set(
          body.dislikedAnimeIds
            .map((id) => (typeof id === 'string' ? id.trim().slice(0, 80) : ''))
            .filter(Boolean)
        )
      );
      if (Array.isArray(userRecord.likedAnimeIds)) {
        const dislikedSet = new Set(userRecord.dislikedAnimeIds);
        userRecord.likedAnimeIds = userRecord.likedAnimeIds.filter((id) => !dislikedSet.has(id));
      }
    }

    if (body.notificationPrefs !== undefined) {
      userRecord.notificationPrefs = sanitizeNotificationPrefs(
        body.notificationPrefs,
        userRecord.notificationPrefs || DEFAULT_NOTIFICATION_PREFS
      );
    }

    if (body.profileTheme !== undefined) {
      const requestedTheme = typeof body.profileTheme === 'string' ? body.profileTheme.trim() : '';
      if (!VALID_THEME_IDS.includes(requestedTheme as ProfileThemeId)) {
        res.status(400).json({ error: 'Invalid profile theme selected.' });
        return;
      }
      const normalizedMem = normalizeUserMembership(userRecord.membership);
      const effectiveTier = getEffectiveMembershipTier({
        ...sanitizePublicUser(userRecord),
        membership: normalizedMem,
      });
      if (!canUseProfileTheme(effectiveTier, requestedTheme as ProfileThemeId)) {
        res.status(403).json({
          error: 'This profile theme requires an active Basic, Plus, or Pro demo membership.',
        });
        return;
      }
      userRecord.membership = {
        ...normalizedMem,
        profileTheme: requestedTheme as ProfileThemeId,
      };
    }

    saveStore(serverStore);
    res.json({ user: sanitizePublicUser(userRecord) });
  });

  app.post('/api/user/upload-avatar', requireUser, (req, res) => {
    const userRecord = res.locals.userRecord as StoredUserRecord;
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';

    const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, or WEBP profile pictures are supported.' });
      return;
    }

    const subtype = match[1] as 'png' | 'jpeg' | 'webp';
    const ext = subtype === 'jpeg' ? 'jpg' : subtype;
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 2.5 * 1024 * 1024) {
      res.status(400).json({ error: 'Profile picture must be under 2.5 MB.' });
      return;
    }
    if (!matchesImageMagicBytes(buffer, subtype)) {
      res.status(400).json({ error: 'Uploaded file signature does not match PNG, JPEG, or WEBP.' });
      return;
    }

    const filename = `avatar-${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    const avatarUrl = `/uploads/${filename}`;
    userRecord.avatarUrl = avatarUrl;
    saveStore(serverStore);
    res.status(201).json({ avatarUrl, user: sanitizePublicUser(userRecord) });
  });

  // =========================================================================
  // Demo Membership Preview, Upgrade/Downgrade & Cancellation Routes (User-only)
  // Note: Strictly demo-only state. Never collects payment credentials or claims real payment.
  // =========================================================================

  app.post('/api/user/membership/preview', requireUser, (req, res) => {
    const userRecord = res.locals.userRecord as StoredUserRecord;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawTier = typeof body.tier === 'string' ? body.tier.trim().toLowerCase() : '';
    const rawCycle = typeof body.billingCycle === 'string' ? body.billingCycle.trim() : 'monthly';
    const rawPromo = typeof body.promoCode === 'string' ? body.promoCode.trim().toUpperCase().slice(0, 24) : '';

    if (rawTier !== 'free' && !isValidPaidTier(rawTier)) {
      res.status(400).json({ error: 'Selected membership tier must be Free, Basic, Plus, or Pro.' });
      return;
    }

    const billingCycle: BillingCycle =
      rawCycle === 'six_months' || rawCycle === 'yearly' ? rawCycle : 'monthly';

    if (rawTier === 'free') {
      userRecord.membership = createDefaultFreeMembership();
      saveStore(serverStore);
      res.json({
        user: sanitizePublicUser(userRecord),
        message: 'Switched to Free tier (ad-supported experience). No payment actions performed.',
      });
      return;
    }

    const config = serverStore.data.membershipConfig || DEFAULT_MEMBERSHIP_CONFIG;
    const targetPlan = config.plans.find((p) => p.id === rawTier);
    if (!targetPlan || !targetPlan.isActive) {
      res.status(400).json({ error: 'This membership plan is currently paused by Kairo Admin.' });
      return;
    }

    let validPromoCode: string | undefined;
    if (rawPromo) {
      const matchedPromo = config.promotions.find(
        (promo) =>
          promo.active &&
          promo.code.toUpperCase() === rawPromo &&
          promo.applicableTiers.includes(rawTier)
      );
      if (!matchedPromo) {
        res.status(400).json({ error: `Promo code "${rawPromo}" is inactive or not valid for ${targetPlan.name}.` });
        return;
      }
      validPromoCode = matchedPromo.code;
    }

    const prevMem = normalizeUserMembership(userRecord.membership);
    const defaultThemeForTier: ProfileThemeId =
      rawTier === 'pro' ? 'darjeeling' : rawTier === 'plus' ? 'saffron' : 'amber';
    const nextTheme =
      prevMem.profileTheme && canUseProfileTheme(rawTier, prevMem.profileTheme)
        ? prevMem.profileTheme
        : defaultThemeForTier;

    const now = new Date();
    userRecord.membership = {
      tier: rawTier,
      billingCycle,
      status: 'active_demo',
      startedAt: now.toISOString(),
      expiresAt: computeExpiryIso(billingCycle, now),
      autoRenew: true,
      isDemoOnly: true,
      ...(validPromoCode ? { appliedPromoCode: validPromoCode } : {}),
      profileTheme: nextTheme,
    };

    saveStore(serverStore);
    res.json({
      user: sanitizePublicUser(userRecord),
      message: `Demo preview updated to ${targetPlan.name} (${billingCycle.replace('_', ' ')}). No real payment was processed.`,
    });
  });

  app.post('/api/user/membership/cancel', requireUser, (req, res) => {
    const userRecord = res.locals.userRecord as StoredUserRecord;
    const immediate = Boolean(req.body?.immediate);
    const current = normalizeUserMembership(userRecord.membership);

    if (current.tier === 'free') {
      res.status(400).json({ error: 'Your account is already on the Free tier.' });
      return;
    }

    if (immediate) {
      userRecord.membership = createDefaultFreeMembership();
      saveStore(serverStore);
      res.json({
        user: sanitizePublicUser(userRecord),
        message: 'Demo membership cancelled immediately and reverted to Free tier.',
      });
      return;
    }

    userRecord.membership = {
      ...current,
      status: 'cancelled_demo',
      autoRenew: false,
      cancelledAt: new Date().toISOString(),
      isDemoOnly: true,
    };
    saveStore(serverStore);
    res.json({
      user: sanitizePublicUser(userRecord),
      message: 'Demo auto-renewal cancelled. Preview perks remain available until your demo expiry date.',
    });
  });

  app.post('/api/user/membership/resume', requireUser, (_req, res) => {
    const userRecord = res.locals.userRecord as StoredUserRecord;
    const current = normalizeUserMembership(userRecord.membership);
    if (current.tier === 'free') {
      res.status(400).json({ error: 'Select Basic, Plus, or Pro to start a demo preview first.' });
      return;
    }

    userRecord.membership = {
      ...current,
      status: 'active_demo',
      autoRenew: true,
      cancelledAt: undefined,
      isDemoOnly: true,
    };
    saveStore(serverStore);
    res.json({
      user: sanitizePublicUser(userRecord),
      message: 'Demo membership renewal status restored.',
    });
  });

  // Public site data (hides private userRequests & unpublished drafts unless authenticated admin)
  app.get('/api/kairo/data', (req, res) => {
    const isAdmin = verifySessionToken(extractBearerToken(req));
    res.setHeader(
      'Cache-Control',
      isAdmin ? 'private, no-store' : 'public, max-age=30, stale-while-revalidate=60'
    );
    res.json({
      ...serverStore.data,
      animeCatalog: isAdmin
        ? serverStore.data.animeCatalog
        : serverStore.data.animeCatalog.filter((a) => a.published !== false),
      hindiDubs: isAdmin
        ? serverStore.data.hindiDubs
        : serverStore.data.hindiDubs.filter((d) => d.published !== false),
      userRequests: isAdmin ? serverStore.data.userRequests : [],
    });
  });

  // Dedicated Hindi Dub Tracker endpoints (ready for permanent SQL/Firestore backend)
  app.get('/api/hindi-dubs', (req, res) => {
    const isAdmin = verifySessionToken(extractBearerToken(req));
    res.setHeader(
      'Cache-Control',
      isAdmin ? 'private, no-store' : 'public, max-age=30, stale-while-revalidate=60'
    );
    let items = serverStore.data.hindiDubs.filter((d) => (isAdmin ? true : d.published !== false));
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const platform = typeof req.query.platform === 'string' ? req.query.platform.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    if (status && status !== 'All') {
      items = items.filter((d) => d.status === status);
    }
    if (platform && platform !== 'All') {
      items = items.filter((d) => d.platform === platform);
    }
    if (q) {
      items = items.filter((d) =>
        `${d.animeTitle} ${d.hindiTitle} ${d.dubbingStudio} ${d.leadCast.join(' ')} ${d.synopsis || ''}`
          .toLowerCase()
          .includes(q)
      );
    }
    res.json({ items });
  });

  app.get('/api/hindi-dubs/:id', (req, res) => {
    const isAdmin = verifySessionToken(extractBearerToken(req));
    res.setHeader(
      'Cache-Control',
      isAdmin ? 'private, no-store' : 'public, max-age=30, stale-while-revalidate=60'
    );
    const found = serverStore.data.hindiDubs.find((d) => d.id === req.params.id);
    if (!found || (!isAdmin && found.published === false)) {
      res.status(404).json({ error: 'Hindi dub entry not found.' });
      return;
    }
    res.json({ dub: found });
  });

  app.post('/api/hindi-dubs', requireAdmin, (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const { error, dub } = validateAndBuildHindiDub(body, serverStore.data.animeCatalog);
    if (error || !dub) {
      res.status(400).json({ error: error || 'Invalid Hindi dub payload.' });
      return;
    }
    if (serverStore.data.hindiDubs.some((d) => d.id === dub.id)) {
      dub.id = `${dub.id}-${Date.now().toString(36)}`;
    }
    let nextState: KairoDatabaseState = {
      ...serverStore.data,
      hindiDubs: [dub, ...serverStore.data.hindiDubs],
    };
    nextState = syncLinkedAnimeDubFields(nextState, dub);
    serverStore.data = nextState;
    saveStore(serverStore);
    res.status(201).json({ dub, data: serverStore.data });
  });

  app.put('/api/hindi-dubs/:id', requireAdmin, (req, res) => {
    const existing = serverStore.data.hindiDubs.find((d) => d.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Hindi dub entry not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const { error, dub } = validateAndBuildHindiDub(body, serverStore.data.animeCatalog, existing);
    if (error || !dub) {
      res.status(400).json({ error: error || 'Invalid Hindi dub payload.' });
      return;
    }
    let nextState: KairoDatabaseState = {
      ...serverStore.data,
      hindiDubs: serverStore.data.hindiDubs.map((d) => (d.id === existing.id ? dub : d)),
    };
    nextState = syncLinkedAnimeDubFields(nextState, dub);
    serverStore.data = nextState;
    saveStore(serverStore);
    res.json({ dub, data: serverStore.data });
  });

  app.patch('/api/hindi-dubs/:id/publish', requireAdmin, (req, res) => {
    const existing = serverStore.data.hindiDubs.find((d) => d.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Hindi dub entry not found.' });
      return;
    }
    const nextPublished =
      req.body?.published === undefined ? existing.published === false : Boolean(req.body.published);
    const updated: HindiDubEntry = {
      ...existing,
      published: nextPublished,
      updatedAt: new Date().toISOString(),
    };
    let nextState: KairoDatabaseState = {
      ...serverStore.data,
      hindiDubs: serverStore.data.hindiDubs.map((d) => (d.id === existing.id ? updated : d)),
    };
    nextState = syncLinkedAnimeDubFields(nextState, updated);
    serverStore.data = nextState;
    saveStore(serverStore);
    res.json({ dub: updated, data: serverStore.data });
  });

  app.delete('/api/hindi-dubs/:id', requireAdmin, (req, res) => {
    const exists = serverStore.data.hindiDubs.some((d) => d.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'Hindi dub entry not found.' });
      return;
    }
    serverStore.data = {
      ...serverStore.data,
      hindiDubs: serverStore.data.hindiDubs.filter((d) => d.id !== req.params.id),
    };
    saveStore(serverStore);
    res.json({ ok: true, data: serverStore.data });
  });

  // Dedicated Anime CRUD endpoints (ready for SQL/Firestore migration)
  app.get('/api/anime', (req, res) => {
    const isAdmin = verifySessionToken(extractBearerToken(req));
    res.setHeader(
      'Cache-Control',
      isAdmin ? 'private, no-store' : 'public, max-age=30, stale-while-revalidate=60'
    );
    let items = serverStore.data.animeCatalog.filter((a) => (isAdmin ? true : a.published !== false));

    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const year = typeof req.query.year === 'string' ? req.query.year.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const language = typeof req.query.language === 'string' ? req.query.language.trim() : '';
    const dubStatus = typeof req.query.dubStatus === 'string' ? req.query.dubStatus.trim() : '';
    const studio = typeof req.query.studio === 'string' ? req.query.studio.trim() : '';
    const format = typeof req.query.format === 'string' ? req.query.format.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'newest';

    if (q) {
      items = items.filter((item) =>
        `${item.title} ${item.japaneseTitle} ${item.hindiTitle || ''} ${item.animationStudio} ${item.genres.join(' ')} ${item.tagline}`
          .toLowerCase()
          .includes(q)
      );
    }
    if (genre && genre !== 'All') {
      items = items.filter((item) => item.genres.includes(genre));
    }
    if (year && year !== 'All') {
      items = items.filter((item) => String(item.releaseYear) === year);
    }
    if (status && status !== 'All') {
      items = items.filter((item) => item.status === status);
    }
    if (language === 'Hindi') {
      items = items.filter((item) => item.hindiDubStatus === 'Available');
    } else if (language === 'Japanese') {
      items = items.filter((item) => Boolean(item.japaneseTitle?.trim()));
    } else if (language === 'English') {
      items = items.filter((item) => Boolean(item.title?.trim()));
    }
    if (dubStatus && dubStatus !== 'All') {
      items = items.filter((item) => item.hindiDubStatus === dubStatus);
    }
    if (studio && studio !== 'All') {
      items = items.filter((item) => item.animationStudio === studio);
    }
    if (format && format !== 'All') {
      items = items.filter((item) => item.format === format);
    }

    items = [...items].sort((a, b) => {
      if (sort === 'newest') {
        if (b.releaseYear !== a.releaseYear) return b.releaseYear - a.releaseYear;
        const createdCmp = (b.createdAt || '').localeCompare(a.createdAt || '');
        return createdCmp !== 0 ? createdCmp : a.title.localeCompare(b.title);
      }
      if (sort === 'oldest') {
        if (a.releaseYear !== b.releaseYear) return a.releaseYear - b.releaseYear;
        const createdCmp = (a.createdAt || '').localeCompare(b.createdAt || '');
        return createdCmp !== 0 ? createdCmp : a.title.localeCompare(b.title);
      }
      if (sort === 'rating' || sort === 'score') return b.score - a.score;
      if (sort === 'title' || sort === 'alpha-asc') return a.title.localeCompare(b.title);
      if (sort === 'alpha-desc') return b.title.localeCompare(a.title);
      return (b.popularity ?? Math.round(b.score * 10)) - (a.popularity ?? Math.round(a.score * 10));
    });

    res.json({ items });
  });

  app.get('/api/anime/:id', (req, res) => {
    const isAdmin = verifySessionToken(extractBearerToken(req));
    res.setHeader(
      'Cache-Control',
      isAdmin ? 'private, no-store' : 'public, max-age=30, stale-while-revalidate=60'
    );
    const found = serverStore.data.animeCatalog.find((a) => a.id === req.params.id);
    if (!found || (!isAdmin && found.published === false)) {
      res.status(404).json({ error: 'Anime not found.' });
      return;
    }
    res.json({ anime: found });
  });

  app.post('/api/anime', requireAdmin, (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const { error, anime } = validateAndBuildAnime(body);
    if (error || !anime) {
      res.status(400).json({ error: error || 'Invalid anime payload.' });
      return;
    }

    if (serverStore.data.animeCatalog.some((a) => a.id === anime.id)) {
      anime.id = `${anime.id}-${Date.now().toString(36)}`;
    }

    let nextState: KairoDatabaseState = {
      ...serverStore.data,
      animeCatalog: [anime, ...serverStore.data.animeCatalog],
    };
    nextState = syncAnimeDiscoveryLinks(nextState, anime);
    serverStore.data = nextState;
    saveStore(serverStore);
    res.status(201).json({ anime, data: serverStore.data });
  });

  app.put('/api/anime/:id', requireAdmin, (req, res) => {
    const existing = serverStore.data.animeCatalog.find((a) => a.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Anime not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const { error, anime } = validateAndBuildAnime(body, existing);
    if (error || !anime) {
      res.status(400).json({ error: error || 'Invalid anime payload.' });
      return;
    }

    let nextState: KairoDatabaseState = {
      ...serverStore.data,
      animeCatalog: serverStore.data.animeCatalog.map((a) => (a.id === existing.id ? anime : a)),
    };
    nextState = syncAnimeDiscoveryLinks(nextState, anime);
    serverStore.data = nextState;
    saveStore(serverStore);
    res.json({ anime, data: serverStore.data });
  });

  // Update per-episode playback metadata (videoUrl, Skip Intro, Skip Recap timestamps)
  app.put('/api/anime/:id/episodes', requireAdmin, (req, res) => {
    const existing = serverStore.data.animeCatalog.find((a) => a.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Anime not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (!Array.isArray(body.episodeGuide)) {
      res.status(400).json({ error: 'episodeGuide array is required.' });
      return;
    }

    const { error, anime } = validateAndBuildAnime(
      {
        ...existing,
        episodeGuide: body.episodeGuide,
        ...(body.introStartSec !== undefined ? { introStartSec: body.introStartSec } : {}),
        ...(body.introEndSec !== undefined ? { introEndSec: body.introEndSec } : {}),
        ...(body.recapStartSec !== undefined ? { recapStartSec: body.recapStartSec } : {}),
        ...(body.recapEndSec !== undefined ? { recapEndSec: body.recapEndSec } : {}),
      },
      existing
    );
    if (error || !anime) {
      res.status(400).json({ error: error || 'Invalid episode timestamp metadata.' });
      return;
    }

    serverStore.data = {
      ...serverStore.data,
      animeCatalog: serverStore.data.animeCatalog.map((a) => (a.id === existing.id ? anime : a)),
    };
    saveStore(serverStore);
    res.json({ anime, data: serverStore.data });
  });

  // Protected Admin test-video upload (MP4 / WebM / OGG <= 12MB) for authorized preview clips
  app.post('/api/admin/upload-video', express.json({ limit: '18mb' }), requireAdmin, (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:video\/(mp4|webm|ogg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only MP4, WebM, or OGG video files are permitted.' });
      return;
    }
    const subtype = match[1] as 'mp4' | 'webm' | 'ogg';
    const ext = subtype === 'ogg' ? 'ogv' : subtype;
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 12 * 1024 * 1024) {
      res.status(400).json({ error: 'Uploaded test video must be under 12 MB.' });
      return;
    }
    if (!matchesVideoMagicBytes(buffer, subtype)) {
      res.status(400).json({ error: 'Uploaded file signature does not match MP4, WebM, or OGG.' });
      return;
    }
    const filename = `video-${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ videoUrl: `/uploads/${filename}` });
  });

  app.delete('/api/anime/:id', requireAdmin, (req, res) => {
    const targetId = req.params.id;
    const exists = serverStore.data.animeCatalog.some((a) => a.id === targetId);
    if (!exists) {
      res.status(404).json({ error: 'Anime not found.' });
      return;
    }

    const remainingCatalog = serverStore.data.animeCatalog.filter((a) => a.id !== targetId);
    const nextSpotlight =
      serverStore.data.homepageBanner.heroSpotlightAnimeId === targetId
        ? remainingCatalog[0]?.id || ''
        : serverStore.data.homepageBanner.heroSpotlightAnimeId;

    serverStore.data = {
      ...serverStore.data,
      animeCatalog: remainingCatalog,
      homepageBanner: {
        ...serverStore.data.homepageBanner,
        heroSpotlightAnimeId: nextSpotlight,
        featuredAnimeIds: serverStore.data.homepageBanner.featuredAnimeIds.filter((fid) => fid !== targetId),
      },
      recommendations: serverStore.data.recommendations.map((col) => ({
        ...col,
        animeIds: col.animeIds.filter((aid) => aid !== targetId),
      })),
    };
    saveStore(serverStore);
    res.json({ ok: true, data: serverStore.data });
  });

  // Public Contact / Anime Request submission (rate-limited, honeypot + strict validation)
  app.post('/api/requests', requestSpamLimiter, (req, res) => {
    const honeypot = typeof req.body?.website === 'string' ? req.body.website.trim() : '';
    if (honeypot.length > 0) {
      res.status(400).json({ error: 'Submission rejected by spam filter.' });
      return;
    }

    const name =
      typeof req.body?.name === 'string'
        ? stripControlChars(req.body.name).trim().slice(0, 100)
        : '';
    const email = normalizeEmail(req.body?.email);
    const subject =
      typeof req.body?.subject === 'string' && req.body.subject.trim()
        ? stripControlChars(req.body.subject).trim().slice(0, 120)
        : 'General Inquiry';
    const message =
      typeof req.body?.message === 'string'
        ? stripControlChars(req.body.message).trim().slice(0, 2000)
        : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
      return;
    }
    if (!isValidEmailFormat(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (message.length < 10) {
      res.status(400).json({ error: 'Message must be at least 10 characters long.' });
      return;
    }

    const isDuplicate = serverStore.data.userRequests
      .slice(0, 10)
      .some((r) => r.email.toLowerCase() === email && r.message === message);
    if (isDuplicate) {
      res.status(429).json({ error: 'This exact message was already received recently.' });
      return;
    }

    const newReq: UserRequestItem = {
      id: `req-${Date.now()}`,
      name,
      email,
      subject,
      message,
      status: 'Pending',
      submittedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
    };

    serverStore.data.userRequests = [newReq, ...serverStore.data.userRequests];
    saveStore(serverStore);
    res.status(201).json({ ok: true, id: newReq.id });
  });

  // Protected Admin full state save (explicitly picks & validates allowed schema keys)
  app.put('/api/admin/data', requireAdmin, (req, res) => {
    const incoming = req.body as Record<string, unknown> | undefined;
    if (!incoming || typeof incoming !== 'object' || !Array.isArray(incoming.animeCatalog)) {
      res.status(400).json({ error: 'Invalid database payload.' });
      return;
    }

    const prev = serverStore.data;
    const rawBanner =
      incoming.homepageBanner && typeof incoming.homepageBanner === 'object'
        ? (incoming.homepageBanner as Record<string, unknown>)
        : null;

    const safeBanner = rawBanner
      ? {
          kicker:
            typeof rawBanner.kicker === 'string' && rawBanner.kicker.trim()
              ? stripControlChars(rawBanner.kicker).trim().slice(0, 100)
              : prev.homepageBanner.kicker,
          headline:
            typeof rawBanner.headline === 'string' && rawBanner.headline.trim()
              ? stripControlChars(rawBanner.headline).trim().slice(0, 160)
              : prev.homepageBanner.headline,
          subtitle:
            typeof rawBanner.subtitle === 'string' && rawBanner.subtitle.trim()
              ? stripControlChars(rawBanner.subtitle).trim().slice(0, 400)
              : prev.homepageBanner.subtitle,
          heroImageUrl: isSafeMediaRef(rawBanner.heroImageUrl)
            ? rawBanner.heroImageUrl.trim()
            : prev.homepageBanner.heroImageUrl,
          heroCaptionTitle:
            typeof rawBanner.heroCaptionTitle === 'string' && rawBanner.heroCaptionTitle.trim()
              ? stripControlChars(rawBanner.heroCaptionTitle).trim().slice(0, 120)
              : prev.homepageBanner.heroCaptionTitle,
          heroSpotlightAnimeId:
            typeof rawBanner.heroSpotlightAnimeId === 'string' && rawBanner.heroSpotlightAnimeId.trim()
              ? rawBanner.heroSpotlightAnimeId.trim().slice(0, 80)
              : prev.homepageBanner.heroSpotlightAnimeId,
          featuredAnimeIds: Array.isArray(rawBanner.featuredAnimeIds)
            ? rawBanner.featuredAnimeIds
                .map((id) => (typeof id === 'string' ? id.trim().slice(0, 80) : ''))
                .filter(Boolean)
            : prev.homepageBanner.featuredAnimeIds,
        }
      : prev.homepageBanner;

    if (rawBanner && rawBanner.heroImageUrl && !isSafeMediaRef(rawBanner.heroImageUrl)) {
      res.status(400).json({ error: 'Homepage hero image URL must be a safe http(s) or local upload path.' });
      return;
    }

    const sanitizedCatalog: AnimeItem[] = [];
    for (let idx = 0; idx < incoming.animeCatalog.length; idx++) {
      const item = incoming.animeCatalog[idx];
      if (!item || typeof item !== 'object') continue;
      const row = item as AnimeItem;
      const trailerCheck = validateSafeHttpUrl(row.trailerUrl);
      if (!trailerCheck.valid) {
        res.status(400).json({ error: `Invalid trailer URL on anime "${String(row.title || idx)}".` });
        return;
      }
      const normalized = normalizeExistingAnime(
        {
          ...row,
          imageUrl: isSafeMediaRef(row.imageUrl) ? row.imageUrl.trim() : undefined,
          bannerImageUrl: isSafeMediaRef(row.bannerImageUrl) ? row.bannerImageUrl.trim() : undefined,
          trailerUrl: trailerCheck.value,
        },
        idx,
        safeBanner.featuredAnimeIds
      );
      sanitizedCatalog.push(normalized);
    }

    const sanitizedNews = Array.isArray(incoming.newsArticles)
      ? incoming.newsArticles
          .filter((n): n is KairoDatabaseState['newsArticles'][number] => Boolean(n && typeof n === 'object'))
          .map((n) => ({
            ...n,
            title: stripControlChars(String(n.title || '')).trim().slice(0, 180),
            summary: stripControlChars(String(n.summary || '')).trim().slice(0, 500),
            imageUrl: isSafeMediaRef(n.imageUrl) ? n.imageUrl.trim() : undefined,
            posterMotif: VALID_MOTIFS.includes(n.posterMotif) ? n.posterMotif : 'lantern',
          }))
      : prev.newsArticles;

    const sanitizedDubs = Array.isArray(incoming.hindiDubs)
      ? incoming.hindiDubs
          .filter((d): d is HindiDubEntry => Boolean(d && typeof d === 'object'))
          .map((d) => {
            const urlCheck = validateSafeHttpUrl(d.officialSourceUrl);
            return normalizeHindiDubEntry({
              ...d,
              officialSourceUrl: urlCheck.valid ? urlCheck.value : undefined,
              imageUrl: isSafeMediaRef(d.imageUrl) ? d.imageUrl.trim() : undefined,
            });
          })
      : prev.hindiDubs;

    const sanitizedReleases = Array.isArray(incoming.upcomingReleases)
      ? incoming.upcomingReleases
          .filter((r): r is KairoDatabaseState['upcomingReleases'][number] => Boolean(r && typeof r === 'object'))
          .map((r) => {
            const urlCheck = validateSafeHttpUrl(r.officialSourceUrl);
            return {
              ...r,
              officialSourceUrl: urlCheck.valid ? urlCheck.value : undefined,
            };
          })
      : prev.upcomingReleases;

    const sanitizedStudios = Array.isArray(incoming.dubbingStudios)
      ? incoming.dubbingStudios
          .filter((s): s is KairoDatabaseState['dubbingStudios'][number] => Boolean(s && typeof s === 'object'))
          .map((s) => {
            const siteCheck = validateSafeHttpUrl(s.website);
            return {
              ...s,
              website: siteCheck.valid && siteCheck.value ? siteCheck.value : '',
            };
          })
      : prev.dubbingStudios;

    const sanitizedPosters = Array.isArray(incoming.posters)
      ? incoming.posters
          .filter(
            (p): p is PosterAsset =>
              Boolean(p && typeof p === 'object' && isSafeMediaRef((p as PosterAsset).imageUrl))
          )
          .map((p) => ({
            ...p,
            title: stripControlChars(String(p.title || 'Poster')).trim().slice(0, 120),
            imageUrl: p.imageUrl.trim(),
          }))
      : prev.posters;

    const validReqStatuses: UserRequestItem['status'][] = ['Pending', 'In Review', 'Approved', 'Resolved'];
    const sanitizedRequests = Array.isArray(incoming.userRequests)
      ? incoming.userRequests
          .filter((r): r is UserRequestItem => Boolean(r && typeof r === 'object'))
          .map((r) => ({
            id: String(r.id || `req-${Date.now()}`).slice(0, 80),
            name: stripControlChars(String(r.name || '')).trim().slice(0, 100),
            email: normalizeEmail(r.email),
            subject: stripControlChars(String(r.subject || 'General')).trim().slice(0, 120),
            message: stripControlChars(String(r.message || '')).trim().slice(0, 2000),
            status: validReqStatuses.includes(r.status) ? r.status : 'Pending',
            submittedAt: String(r.submittedAt || '').slice(0, 40),
            ...(typeof r.adminNote === 'string' && r.adminNote.trim()
              ? { adminNote: stripControlChars(r.adminNote).trim().slice(0, 500) }
              : {}),
          }))
      : prev.userRequests;

    serverStore.data = {
      animeCatalog: sanitizedCatalog,
      newsArticles: sanitizedNews,
      hindiDubs: sanitizedDubs,
      voiceActors: Array.isArray(incoming.voiceActors) ? incoming.voiceActors : prev.voiceActors,
      dubbingStudios: sanitizedStudios,
      upcomingReleases: sanitizedReleases,
      weeklyCalendar: Array.isArray(incoming.weeklyCalendar) ? incoming.weeklyCalendar : prev.weeklyCalendar,
      recommendations: Array.isArray(incoming.recommendations) ? incoming.recommendations : prev.recommendations,
      posters: sanitizedPosters,
      userRequests: sanitizedRequests,
      homepageBanner: safeBanner,
      membershipConfig: serverStore.data.membershipConfig || DEFAULT_MEMBERSHIP_CONFIG,
      adConfig: normalizeAdConfig(serverStore.data.adConfig),
    };
    saveStore(serverStore);
    res.json({ ok: true, data: serverStore.data });
  });

  // Public non-monetary demo ad event counter (no tracking cookies, no redirects, no downloads)
  const adEventLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 120,
    message: 'Too many ad telemetry updates.',
  });

  app.post('/api/ads/:id/event', adEventLimiter, (req, res) => {
    const config = normalizeAdConfig(serverStore.data.adConfig);
    const target = config.banners.find((b) => b.id === req.params.id);
    if (!target || !target.enabled) {
      res.status(404).json({ error: 'Advertisement banner not found.' });
      return;
    }
    const eventType = req.body?.type;
    if (eventType !== 'impression' && eventType !== 'click') {
      res.status(400).json({ error: 'Event type must be impression or click.' });
      return;
    }
    if (eventType === 'impression') {
      target.impressions = Math.min(10_000_000, target.impressions + 1);
    } else {
      target.clicks = Math.min(10_000_000, target.clicks + 1);
    }
    serverStore.data.adConfig = config;
    saveStore(serverStore);
    res.json({ ok: true, impressions: target.impressions, clicks: target.clicks });
  });

  // Protected Admin Advertisement Management & Network Verification Routes
  app.get('/api/admin/ads', requireAdmin, (_req, res) => {
    res.json(buildAdminAdOverview());
  });

  app.put('/api/admin/ads/settings', requireAdmin, (req, res) => {
    const config = normalizeAdConfig(serverStore.data.adConfig);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (body.globalEnabled !== undefined) {
      config.globalEnabled = Boolean(body.globalEnabled);
    }
    if (body.desktopSidebarEnabled !== undefined) {
      config.desktopSidebarEnabled = Boolean(body.desktopSidebarEnabled);
    }
    serverStore.data = { ...serverStore.data, adConfig: config };
    saveStore(serverStore);
    res.json({ ...buildAdminAdOverview(), data: serverStore.data });
  });

  app.post('/api/admin/ads/banners', requireAdmin, (req, res) => {
    const config = normalizeAdConfig(serverStore.data.adConfig);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const { error, banner } = validateAdBannerPayload(body, config.networks);
    if (error || !banner) {
      res.status(400).json({ error: error || 'Invalid advertisement banner payload.' });
      return;
    }
    config.banners.unshift(banner);
    serverStore.data = { ...serverStore.data, adConfig: config };
    saveStore(serverStore);
    res.status(201).json({ banner, ...buildAdminAdOverview(), data: serverStore.data });
  });

  app.put('/api/admin/ads/banners/:id', requireAdmin, (req, res) => {
    const config = normalizeAdConfig(serverStore.data.adConfig);
    const idx = config.banners.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Advertisement banner not found.' });
      return;
    }
    const existing = config.banners[idx];
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const { error, banner } = validateAdBannerPayload(body, config.networks, existing);
    if (error || !banner) {
      res.status(400).json({ error: error || 'Invalid advertisement banner payload.' });
      return;
    }
    config.banners[idx] = banner;
    serverStore.data = { ...serverStore.data, adConfig: config };
    saveStore(serverStore);
    res.json({ banner, ...buildAdminAdOverview(), data: serverStore.data });
  });

  app.patch('/api/admin/ads/banners/:id/toggle', requireAdmin, (req, res) => {
    const config = normalizeAdConfig(serverStore.data.adConfig);
    const target = config.banners.find((b) => b.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Advertisement banner not found.' });
      return;
    }
    target.enabled =
      req.body?.enabled === undefined ? !target.enabled : Boolean(req.body.enabled);
    serverStore.data = { ...serverStore.data, adConfig: config };
    saveStore(serverStore);
    res.json({ banner: target, ...buildAdminAdOverview(), data: serverStore.data });
  });

  app.delete('/api/admin/ads/banners/:id', requireAdmin, (req, res) => {
    const config = normalizeAdConfig(serverStore.data.adConfig);
    const nextBanners = config.banners.filter((b) => b.id !== req.params.id);
    if (nextBanners.length === config.banners.length) {
      res.status(404).json({ error: 'Advertisement banner not found.' });
      return;
    }
    config.banners = nextBanners;
    serverStore.data = { ...serverStore.data, adConfig: config };
    saveStore(serverStore);
    res.json({ ...buildAdminAdOverview(), data: serverStore.data });
  });

  app.post('/api/admin/ads/networks', requireAdmin, (req, res) => {
    const config = normalizeAdConfig(serverStore.data.adConfig);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const name = stripControlChars(typeof body.name === 'string' ? body.name : '')
      .trim()
      .slice(0, 100);
    const rawDomain = (typeof body.domain === 'string' ? body.domain : '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0]
      .replace(/:\d+$/, '');
    const notes = stripControlChars(typeof body.notes === 'string' ? body.notes : '')
      .trim()
      .slice(0, 300);

    if (name.length < 3) {
      res.status(400).json({ error: 'Network name must be at least 3 characters.' });
      return;
    }
    if (!rawDomain || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(rawDomain) || rawDomain.includes('localhost')) {
      res.status(400).json({ error: 'Provide a valid public partner domain (e.g. partners.example.com).' });
      return;
    }
    if (config.networks.some((n) => n.domain === rawDomain)) {
      res.status(409).json({ error: 'An ad network for this domain is already listed.' });
      return;
    }

    let scriptOrTagUrl: string | undefined;
    if (typeof body.scriptOrTagUrl === 'string' && body.scriptOrTagUrl.trim()) {
      const check = validateVerifiedAdUrl(body.scriptOrTagUrl);
      if (!check.valid || !check.normalized || !check.hostname) {
        res.status(400).json({ error: check.error || 'Invalid reference URL.' });
        return;
      }
      if (!doesHostnameMatchDomain(check.hostname, rawDomain)) {
        res.status(400).json({ error: 'Reference URL must belong to the submitted partner domain.' });
        return;
      }
      scriptOrTagUrl = check.normalized;
    }

    // Security safeguard: newly added networks ALWAYS start pending admin verification and disabled
    const entry: AdNetworkEntry = {
      id: `net-${Date.now().toString(36)}`,
      name,
      domain: rawDomain,
      ...(scriptOrTagUrl ? { scriptOrTagUrl } : {}),
      verificationStatus: 'pending_review',
      verifiedByAdmin: false,
      notes: notes || 'Submitted for administrator domain and safety verification.',
      enabled: false,
      createdAt: new Date().toISOString(),
    };

    config.networks.unshift(entry);
    serverStore.data = { ...serverStore.data, adConfig: config };
    saveStore(serverStore);
    res.status(201).json({ network: entry, ...buildAdminAdOverview(), data: serverStore.data });
  });

  app.post('/api/admin/ads/networks/:id/verify', requireAdmin, (req, res) => {
    const config = normalizeAdConfig(serverStore.data.adConfig);
    const network = config.networks.find((n) => n.id === req.params.id);
    if (!network) {
      res.status(404).json({ error: 'Ad network not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (
      !body.confirmedHttpsOnly ||
      !body.confirmedNoAutoRedirect ||
      !body.confirmedNoDownloads ||
      !body.confirmedNoNotifications
    ) {
      res.status(400).json({
        error:
          'Complete every safety verification checkbox (HTTPS-only, no auto-redirects/popups, no downloads, no notification requests) before verifying an ad network.',
      });
      return;
    }
    network.verificationStatus = 'verified';
    network.verifiedByAdmin = true;
    network.verifiedAt = new Date().toISOString();
    network.enabled = true;
    serverStore.data = { ...serverStore.data, adConfig: config };
    saveStore(serverStore);
    res.json({ network, ...buildAdminAdOverview(), data: serverStore.data });
  });

  app.post('/api/admin/ads/networks/:id/reject', requireAdmin, (req, res) => {
    const config = normalizeAdConfig(serverStore.data.adConfig);
    const network = config.networks.find((n) => n.id === req.params.id);
    if (!network) {
      res.status(404).json({ error: 'Ad network not found.' });
      return;
    }
    network.verificationStatus = 'rejected';
    network.verifiedByAdmin = false;
    network.enabled = false;
    config.banners = config.banners.map((b) =>
      b.networkId === network.id ? { ...b, enabled: false } : b
    );
    serverStore.data = { ...serverStore.data, adConfig: config };
    saveStore(serverStore);
    res.json({ network, ...buildAdminAdOverview(), data: serverStore.data });
  });

  app.delete('/api/admin/ads/networks/:id', requireAdmin, (req, res) => {
    const config = normalizeAdConfig(serverStore.data.adConfig);
    const nextNetworks = config.networks.filter((n) => n.id !== req.params.id);
    if (nextNetworks.length === config.networks.length) {
      res.status(404).json({ error: 'Ad network not found.' });
      return;
    }
    config.networks = nextNetworks;
    config.banners = config.banners.map((b) =>
      b.networkId === req.params.id ? { ...b, enabled: false } : b
    );
    serverStore.data = { ...serverStore.data, adConfig: config };
    saveStore(serverStore);
    res.json({ ...buildAdminAdOverview(), data: serverStore.data });
  });

  // Protected Admin Membership Overview, Plan Pricing & Promotions Management
  app.get('/api/admin/memberships', requireAdmin, (_req, res) => {
    res.json(buildAdminMembershipOverview());
  });

  app.put('/api/admin/memberships/config', requireAdmin, (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const prevConfig = serverStore.data.membershipConfig || DEFAULT_MEMBERSHIP_CONFIG;
    const { error, config } = validateMembershipConfigPayload(body, prevConfig);
    if (error || !config) {
      res.status(400).json({ error: error || 'Invalid membership configuration.' });
      return;
    }
    serverStore.data = {
      ...serverStore.data,
      membershipConfig: config,
    };
    saveStore(serverStore);
    res.json({
      ...buildAdminMembershipOverview(),
      data: serverStore.data,
    });
  });

  app.patch('/api/admin/memberships/users/:userId', requireAdmin, (req, res) => {
    const targetUser = serverStore.users.find((u) => u.id === req.params.userId);
    if (!targetUser) {
      res.status(404).json({
        error: 'Only registered or active demo-session accounts in the server store can be modified.',
      });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const prev = normalizeUserMembership(targetUser.membership);
    const nextTierRaw = typeof body.tier === 'string' ? body.tier : prev.tier;
    const nextTier: MembershipTierId =
      nextTierRaw === 'free' || isValidPaidTier(nextTierRaw) ? nextTierRaw : prev.tier;
    const nextCycle: BillingCycle =
      body.billingCycle === 'six_months' || body.billingCycle === 'yearly' || body.billingCycle === 'monthly'
        ? body.billingCycle
        : prev.billingCycle;

    if (nextTier === 'free') {
      targetUser.membership = createDefaultFreeMembership();
    } else {
      const nextStatus: UserMembershipState['status'] =
        body.status === 'cancelled_demo' || body.status === 'expired' || body.status === 'active_demo'
          ? body.status
          : 'active_demo';
      targetUser.membership = {
        ...prev,
        tier: nextTier,
        billingCycle: nextCycle,
        status: nextStatus,
        startedAt: prev.startedAt || new Date().toISOString(),
        expiresAt:
          typeof body.expiresAt === 'string' && body.expiresAt.trim()
            ? body.expiresAt.trim()
            : computeExpiryIso(nextCycle),
        autoRenew: nextStatus === 'active_demo',
        isDemoOnly: true,
      };
    }

    saveStore(serverStore);
    res.json(buildAdminMembershipOverview());
  });

  // Protected Admin poster/banner upload (PNG / JPEG / WEBP <= 2.5MB)
  app.post('/api/admin/upload-poster', requireAdmin, (req, res) => {
    const title = typeof req.body?.title === 'string' ? stripControlChars(req.body.title).trim().slice(0, 120) : 'Uploaded Image';
    const kind: 'Poster' | 'Banner' = req.body?.kind === 'Banner' ? 'Banner' : 'Poster';
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';

    const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, or WEBP image uploads are permitted.' });
      return;
    }

    const subtype = match[1] as 'png' | 'jpeg' | 'webp';
    const ext = subtype === 'jpeg' ? 'jpg' : subtype;
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 2.5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image file must be under 2.5 MB.' });
      return;
    }
    if (!matchesImageMagicBytes(buffer, subtype)) {
      res.status(400).json({ error: 'Uploaded image signature does not match PNG, JPEG, or WEBP.' });
      return;
    }

    const prefix = kind === 'Banner' ? 'banner' : 'poster';
    const filename = `${prefix}-${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);

    const asset: PosterAsset = {
      id: `${prefix}-${Date.now()}`,
      title: title || `Uploaded ${kind}`,
      imageUrl: `/uploads/${filename}`,
      kind,
      source: 'Uploaded',
      createdAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
    };

    serverStore.data.posters = [asset, ...serverStore.data.posters];
    saveStore(serverStore);
    res.status(201).json({ poster: asset });
  });

  // =========================================================================
  // Auto Anime Discovery Routes (Admin-only Jikan v4 integration & moderation)
  // Unapproved discovered entries are strictly isolated from public endpoints.
  // =========================================================================

  app.get('/api/admin/discovery', requireAdmin, (_req, res) => {
    res.json({ discovery: serverStore.discovery });
  });

  app.post('/api/admin/discovery/refresh', requireAdmin, async (req, res) => {
    const rawBuckets = Array.isArray(req.body?.buckets) ? req.body.buckets : [];
    const validBuckets = rawBuckets.filter(
      (b: unknown): b is DiscoveryBucket => b === 'upcoming' || b === 'airing' || b === 'recent'
    );

    const result = await runJikanDiscovery({
      existingCatalog: serverStore.data.animeCatalog,
      currentDiscovery: serverStore.discovery,
      buckets: validBuckets.length > 0 ? validBuckets : undefined,
      respectCooldown: true,
    });

    serverStore.discovery = result.discovery;
    saveStore(serverStore);

    if (!result.ok) {
      res.status(result.statusCode).json({
        error: result.error || 'Jikan discovery failed.',
        discovery: serverStore.discovery,
        stats: result.stats,
      });
      return;
    }

    res.json({
      discovery: serverStore.discovery,
      stats: result.stats,
      ...(result.error ? { warning: result.error } : {}),
    });
  });

  app.patch('/api/admin/discovery/:id', requireAdmin, (req, res) => {
    const entry = serverStore.discovery.items.find((item) => item.id === req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Discovered anime entry not found.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const merged: Record<string, unknown> = {
      ...entry.animeDraft,
      ...body,
      id: entry.animeDraft.id,
      malId: entry.malId,
      source: 'jikan',
      published: false,
    };

    const { error, anime } = validateAndBuildAnime(merged, entry.animeDraft);
    if (error || !anime) {
      res.status(400).json({ error: error || 'Invalid discovered anime draft.' });
      return;
    }

    entry.animeDraft = { ...anime, published: false, malId: entry.malId, source: 'jikan' };
    saveStore(serverStore);
    res.json({ entry, discovery: serverStore.discovery });
  });

  app.post('/api/admin/discovery/:id/approve', requireAdmin, (req, res) => {
    const entry = serverStore.discovery.items.find((item) => item.id === req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Discovered anime entry not found.' });
      return;
    }
    if (entry.discoveryStatus === 'approved') {
      res.status(409).json({ error: 'This discovered anime has already been approved and published.' });
      return;
    }

    const overrides =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const merged: Record<string, unknown> = {
      ...entry.animeDraft,
      ...overrides,
      malId: entry.malId,
      source: 'jikan',
      published: overrides.published === undefined ? true : Boolean(overrides.published),
    };

    const { error, anime } = validateAndBuildAnime(merged);
    if (error || !anime) {
      res.status(400).json({ error: error || 'Invalid anime details.' });
      return;
    }

    if (
      isDuplicateAnimeCandidate(
        { malId: entry.malId, title: anime.title, japaneseTitle: anime.japaneseTitle },
        serverStore.data.animeCatalog,
        []
      )
    ) {
      res.status(409).json({
        error: `"${anime.title}" already exists in the Kairo anime catalog. Duplicate entry prevented.`,
      });
      return;
    }

    if (serverStore.data.animeCatalog.some((a) => a.id === anime.id)) {
      anime.id = `${anime.id}-${Date.now().toString(36)}`;
    }

    let nextState: KairoDatabaseState = {
      ...serverStore.data,
      animeCatalog: [anime, ...serverStore.data.animeCatalog],
    };
    nextState = syncAnimeDiscoveryLinks(nextState, anime);
    serverStore.data = nextState;

    entry.animeDraft = { ...anime, published: false };
    entry.discoveryStatus = 'approved';
    entry.approvedAnimeId = anime.id;

    saveStore(serverStore);
    res.status(201).json({
      anime,
      discovery: serverStore.discovery,
      data: serverStore.data,
    });
  });

  app.post('/api/admin/discovery/:id/reject', requireAdmin, (req, res) => {
    const entry = serverStore.discovery.items.find((item) => item.id === req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Discovered anime entry not found.' });
      return;
    }
    entry.discoveryStatus = 'rejected';
    saveStore(serverStore);
    res.json({ entry, discovery: serverStore.discovery });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  // Global safe error handler — never expose internal stack traces or filesystem paths
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    const maybeEntityErr = err as { type?: string; status?: number };
    if (maybeEntityErr?.type === 'entity.too.large' || maybeEntityErr?.status === 413) {
      res.status(413).json({ error: 'Uploaded payload exceeds the allowed size limit.' });
      return;
    }
    res.status(500).json({ error: 'Something went wrong while processing your request.' });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KAIRO ANIME INDIA server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

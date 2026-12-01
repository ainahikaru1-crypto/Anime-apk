import type { AnimeItem, EpisodeGuideItem } from '../types';

export const PLAYBACK_SPEEDS = [0.5, 1, 1.25, 1.5, 2] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export type SkipSegmentType = 'intro' | 'recap';

export interface EpisodePlaybackTimestamps {
  recapStartSec: number;
  recapEndSec: number;
  introStartSec: number;
  introEndSec: number;
}

export function formatPlayerTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '00:00';
  }
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function isRangeActive(startSec?: number, endSec?: number): boolean {
  return (
    typeof startSec === 'number' &&
    typeof endSec === 'number' &&
    Number.isFinite(startSec) &&
    Number.isFinite(endSec) &&
    startSec >= 0 &&
    endSec > startSec
  );
}

/**
 * Returns true ONLY while currentTime is strictly inside [startSec, endSec).
 * Once currentTime reaches or passes endSec, the Skip button hides automatically.
 */
export function isWithinSkipWindow(
  currentTime: number,
  startSec?: number,
  endSec?: number,
  duration?: number
): boolean {
  if (!Number.isFinite(currentTime) || currentTime < 0) return false;
  if (!isRangeActive(startSec, endSec)) return false;
  const start = startSec as number;
  const end = endSec as number;
  if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0 && start >= duration) {
    return false;
  }
  return currentTime >= start && currentTime < end;
}

export function resolveEpisodeTimestamps(
  anime: Pick<AnimeItem, 'introStartSec' | 'introEndSec' | 'recapStartSec' | 'recapEndSec'>,
  episode?: Pick<
    EpisodeGuideItem,
    'introStartSec' | 'introEndSec' | 'recapStartSec' | 'recapEndSec'
  > | null
): EpisodePlaybackTimestamps {
  const hasEpisodeIntro =
    episode?.introStartSec !== undefined || episode?.introEndSec !== undefined;
  const introStartSec = Math.max(
    0,
    Number(hasEpisodeIntro ? episode?.introStartSec ?? 0 : anime.introStartSec ?? 8) || 0
  );
  const rawIntroEnd = Number(
    hasEpisodeIntro ? episode?.introEndSec ?? 0 : anime.introEndSec ?? 22
  );
  const introEndSec =
    introStartSec === 0 && rawIntroEnd === 0
      ? 0
      : Math.max(introStartSec, Number.isFinite(rawIntroEnd) ? rawIntroEnd : 0);

  const hasEpisodeRecap =
    episode?.recapStartSec !== undefined || episode?.recapEndSec !== undefined;
  const recapStartSec = Math.max(
    0,
    Number(hasEpisodeRecap ? episode?.recapStartSec ?? 0 : anime.recapStartSec ?? 0) || 0
  );
  const rawRecapEnd = Number(
    hasEpisodeRecap ? episode?.recapEndSec ?? 0 : anime.recapEndSec ?? 0
  );
  const recapEndSec =
    recapStartSec === 0 && rawRecapEnd === 0
      ? 0
      : Math.max(recapStartSec, Number.isFinite(rawRecapEnd) ? rawRecapEnd : 0);

  return {
    recapStartSec,
    recapEndSec,
    introStartSec,
    introEndSec,
  };
}

export function validateEpisodeTimestampConfig(
  cfg: Partial<EpisodePlaybackTimestamps>
): string | null {
  const recapStart = Number(cfg.recapStartSec ?? 0);
  const recapEnd = Number(cfg.recapEndSec ?? 0);
  const introStart = Number(cfg.introStartSec ?? 0);
  const introEnd = Number(cfg.introEndSec ?? 0);

  if (!Number.isFinite(recapStart) || !Number.isFinite(recapEnd) || recapStart < 0 || recapEnd < 0) {
    return 'Recap timestamps cannot be negative.';
  }
  if ((recapStart > 0 || recapEnd > 0) && recapEnd <= recapStart) {
    return 'Skip Recap end timestamp must be greater than start timestamp (or set both to 0 to disable).';
  }

  if (!Number.isFinite(introStart) || !Number.isFinite(introEnd) || introStart < 0 || introEnd < 0) {
    return 'Intro timestamps cannot be negative.';
  }
  if ((introStart > 0 || introEnd > 0) && introEnd <= introStart) {
    return 'Skip Intro end timestamp must be greater than start timestamp (or set both to 0 to disable).';
  }

  return null;
}

export interface ComputeSkipParams {
  segment: SkipSegmentType;
  currentTime: number;
  duration: number;
  timestamps: EpisodePlaybackTimestamps;
  nowMs: number;
  lastSkipAtMs: number;
  cooldownMs?: number;
  pendingTargetSec?: number | null;
}

export interface ComputeSkipResult {
  allowed: boolean;
  targetSec?: number;
  reason?: 'cooldown' | 'outside_window' | 'already_past' | 'pending_seek';
}

/**
 * Pure, deterministic skip guard preventing accidental double-skips on rapid taps
 * or async <video> seek frames before currentTime settles.
 */
export function computeSkipTarget(params: ComputeSkipParams): ComputeSkipResult {
  const {
    segment,
    currentTime,
    duration,
    timestamps,
    nowMs,
    lastSkipAtMs,
    cooldownMs = 900,
    pendingTargetSec = null,
  } = params;

  if (nowMs - lastSkipAtMs < cooldownMs) {
    return { allowed: false, reason: 'cooldown' };
  }

  const startSec = segment === 'intro' ? timestamps.introStartSec : timestamps.recapStartSec;
  const endSec = segment === 'intro' ? timestamps.introEndSec : timestamps.recapEndSec;

  if (!isWithinSkipWindow(currentTime, startSec, endSec, duration)) {
    return { allowed: false, reason: 'outside_window' };
  }

  const clampedTarget =
    Number.isFinite(duration) && duration > 0 ? Math.min(duration, endSec) : endSec;

  if (
    typeof pendingTargetSec === 'number' &&
    Math.abs(pendingTargetSec - clampedTarget) < 0.05 &&
    nowMs - lastSkipAtMs < 2000
  ) {
    return { allowed: false, reason: 'pending_seek' };
  }

  if (currentTime >= clampedTarget - 0.05) {
    return { allowed: false, reason: 'already_past' };
  }

  return {
    allowed: true,
    targetSec: clampedTarget,
  };
}

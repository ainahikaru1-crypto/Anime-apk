import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FastForward,
  FileVideo,
  HelpCircle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AnimeItem, EpisodeGuideItem } from '../types';
import {
  PLAYBACK_SPEEDS,
  computeSkipTarget,
  formatPlayerTime,
  isRangeActive,
  isWithinSkipWindow,
  resolveEpisodeTimestamps,
  validateEpisodeTimestampConfig,
  type EpisodePlaybackTimestamps,
  type PlaybackSpeed,
  type SkipSegmentType,
} from '../utils/playerTimestamps';

export interface SkipIntroPlayerProps {
  anime: AnimeItem;
  selectedEpisodeNumber?: number;
  onSelectEpisode?: (episodeNumber: number) => void;
  isAdmin?: boolean;
  previewMode?: boolean;
  externalTimestampsOverride?: Partial<EpisodePlaybackTimestamps>;
  externalVideoUrlOverride?: string;
  onSaveEpisodeTimestamps?: (
    animeId: string,
    episodeNumber: number,
    timestamps: EpisodePlaybackTimestamps
  ) => Promise<void>;
  onSaveIntroTimestamps?: (animeId: string, startSec: number, endSec: number) => Promise<void>;
}

export const SkipIntroPlayer: React.FC<SkipIntroPlayerProps> = ({
  anime,
  selectedEpisodeNumber,
  onSelectEpisode,
  isAdmin = false,
  previewMode = false,
  externalTimestampsOverride,
  externalVideoUrlOverride,
  onSaveEpisodeTimestamps,
  onSaveIntroTimestamps,
}) => {
  const episodes = useMemo(
    () => [...anime.episodeGuide].sort((a, b) => a.number - b.number),
    [anime.episodeGuide]
  );

  const [internalEpNum, setInternalEpNum] = useState<number>(() => episodes[0]?.number ?? 1);
  const activeEpNumber = selectedEpisodeNumber ?? internalEpNum;

  const activeEpisodeIndex = useMemo(() => {
    if (episodes.length === 0) return -1;
    const idx = episodes.findIndex((ep) => ep.number === activeEpNumber);
    return idx >= 0 ? idx : 0;
  }, [episodes, activeEpNumber]);

  const activeEpisode: EpisodeGuideItem | null =
    activeEpisodeIndex >= 0 ? episodes[activeEpisodeIndex] : null;

  useEffect(() => {
    if (episodes.length > 0 && selectedEpisodeNumber === undefined) {
      setInternalEpNum(episodes[0].number);
    }
  }, [anime.id, episodes, selectedEpisodeNumber]);

  const selectEpisodeNumber = useCallback(
    (num: number) => {
      if (onSelectEpisode) {
        onSelectEpisode(num);
      } else {
        setInternalEpNum(num);
      }
    },
    [onSelectEpisode]
  );

  const serverTimestamps = useMemo(
    () => resolveEpisodeTimestamps(anime, activeEpisode),
    [anime, activeEpisode]
  );

  const [draftTimestamps, setDraftTimestamps] = useState<EpisodePlaybackTimestamps>(serverTimestamps);
  const [localTestFileUrl, setLocalTestFileUrl] = useState<string | null>(null);
  const [localTestFileName, setLocalTestFileName] = useState<string>('');
  const [videoReady, setVideoReady] = useState<boolean>(false);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [bufferedEnd, setBufferedEnd] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [buffering, setBuffering] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.85);
  const [muted, setMuted] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState<number>(0);
  const [showConfig, setShowConfig] = useState<boolean>(previewMode);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);
  const [configError, setConfigError] = useState<string>('');
  const [saveMessage, setSaveMessage] = useState<string>('');
  const [skipNotice, setSkipNotice] = useState<string>('');

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastSkipAtRef = useRef<number>(0);
  const pendingSkipTargetRef = useRef<number | null>(null);

  // Sync draft timestamps when switching anime/episode or receiving external preview overrides
  useEffect(() => {
    const merged: EpisodePlaybackTimestamps = {
      recapStartSec: externalTimestampsOverride?.recapStartSec ?? serverTimestamps.recapStartSec,
      recapEndSec: externalTimestampsOverride?.recapEndSec ?? serverTimestamps.recapEndSec,
      introStartSec: externalTimestampsOverride?.introStartSec ?? serverTimestamps.introStartSec,
      introEndSec: externalTimestampsOverride?.introEndSec ?? serverTimestamps.introEndSec,
    };
    setDraftTimestamps(merged);
    setConfigError('');
  }, [serverTimestamps, externalTimestampsOverride]);

  // Clean up object URLs created for local test video files
  useEffect(() => {
    return () => {
      if (localTestFileUrl) {
        URL.revokeObjectURL(localTestFileUrl);
      }
    };
  }, [localTestFileUrl]);

  const configuredVideoUrl =
    localTestFileUrl ||
    (externalVideoUrlOverride !== undefined
      ? externalVideoUrlOverride.trim()
      : activeEpisode?.videoUrl?.trim() || '');

  // Reset playback state cleanly whenever source changes
  useEffect(() => {
    setVideoReady(false);
    setVideoDuration(0);
    setCurrentTime(0);
    setBufferedEnd(0);
    setPlaying(false);
    setBuffering(false);
    setVideoError(null);
    lastSkipAtRef.current = 0;
    pendingSkipTargetRef.current = null;
  }, [configuredVideoUrl, anime.id, activeEpisode?.number, retryCounter]);

  // Keep <video> volume, mute, and playback speed synchronized
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = muted;
  }, [volume, muted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = playbackSpeed;
  }, [playbackSpeed, configuredVideoUrl]);

  // Track browser fullscreen state
  useEffect(() => {
    const handleFsChange = () => {
      const activeEl = document.fullscreenElement;
      setIsFullscreen(Boolean(activeEl && containerRef.current && activeEl === containerRef.current));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const effectiveTimestamps = showConfig || previewMode ? draftTimestamps : serverTimestamps;
  const hasPlayableSource = Boolean(configuredVideoUrl) && !videoError;
  const effectiveDuration =
    videoDuration > 0 ? videoDuration : activeEpisode?.durationSec || anime.previewDurationSec || 0;

  const isInRecap =
    hasPlayableSource &&
    videoReady &&
    isWithinSkipWindow(
      currentTime,
      effectiveTimestamps.recapStartSec,
      effectiveTimestamps.recapEndSec,
      effectiveDuration
    );

  const isInIntro =
    hasPlayableSource &&
    videoReady &&
    isWithinSkipWindow(
      currentTime,
      effectiveTimestamps.introStartSec,
      effectiveTimestamps.introEndSec,
      effectiveDuration
    );

  const showSkipNotice = useCallback((label: string) => {
    setSkipNotice(label);
    window.setTimeout(() => {
      setSkipNotice((prev) => (prev === label ? '' : prev));
    }, 1800);
  }, []);

  const togglePlayPause = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !hasPlayableSource) return;
    if (video.paused || video.ended) {
      try {
        await video.play();
      } catch {
        // Autoplay or transient playback rejection handled silently via paused state
      }
    } else {
      video.pause();
    }
  }, [hasPlayableSource]);

  const seekToTime = useCallback(
    (nextTime: number, autoPlay = false) => {
      const video = videoRef.current;
      if (!video || !hasPlayableSource) return;
      const maxDur =
        Number.isFinite(video.duration) && video.duration > 0 ? video.duration : effectiveDuration;
      const clamped = Math.max(0, maxDur > 0 ? Math.min(maxDur, nextTime) : nextTime);
      video.currentTime = clamped;
      setCurrentTime(clamped);
      if (autoPlay && video.paused) {
        video.play().catch(() => {});
      }
    },
    [hasPlayableSource, effectiveDuration]
  );

  const handleSkipSegment = useCallback(
    (segment: SkipSegmentType) => {
      const video = videoRef.current;
      if (!video || !hasPlayableSource || !videoReady) return;
      const dur =
        Number.isFinite(video.duration) && video.duration > 0 ? video.duration : effectiveDuration;
      const nowMs = Date.now();
      const result = computeSkipTarget({
        segment,
        currentTime: video.currentTime,
        duration: dur,
        timestamps: effectiveTimestamps,
        nowMs,
        lastSkipAtMs: lastSkipAtRef.current,
        cooldownMs: 900,
        pendingTargetSec: pendingSkipTargetRef.current,
      });

      if (!result.allowed || result.targetSec === undefined) {
        return;
      }

      lastSkipAtRef.current = nowMs;
      pendingSkipTargetRef.current = result.targetSec;
      video.currentTime = result.targetSec;
      setCurrentTime(result.targetSec);
      if (video.paused) {
        video.play().catch(() => {});
      }
      showSkipNotice(
        segment === 'intro'
          ? `Skipped Intro → ${formatPlayerTime(result.targetSec)}`
          : `Skipped Recap → ${formatPlayerTime(result.targetSec)}`
      );
    },
    [hasPlayableSource, videoReady, effectiveDuration, effectiveTimestamps, showSkipNotice]
  );

  const handleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      containerRef.current.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const canGoPrevEpisode = activeEpisodeIndex > 0;
  const canGoNextEpisode = activeEpisodeIndex >= 0 && activeEpisodeIndex < episodes.length - 1;

  const handlePrevEpisode = useCallback(() => {
    if (!canGoPrevEpisode) return;
    selectEpisodeNumber(episodes[activeEpisodeIndex - 1].number);
  }, [canGoPrevEpisode, episodes, activeEpisodeIndex, selectEpisodeNumber]);

  const handleNextEpisode = useCallback(() => {
    if (!canGoNextEpisode) return;
    selectEpisodeNumber(episodes[activeEpisodeIndex + 1].number);
  }, [canGoNextEpisode, episodes, activeEpisodeIndex, selectEpisodeNumber]);

  // Keyboard shortcuts (ignored while typing inside form inputs)
  useEffect(() => {
    if (previewMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      switch (e.key) {
        case ' ':
        case 'k':
        case 'K':
          if (!hasPlayableSource) return;
          e.preventDefault();
          void togglePlayPause();
          break;
        case 'ArrowLeft':
          if (!hasPlayableSource) return;
          e.preventDefault();
          seekToTime((videoRef.current?.currentTime ?? currentTime) - 5);
          break;
        case 'j':
        case 'J':
          if (!hasPlayableSource) return;
          e.preventDefault();
          seekToTime((videoRef.current?.currentTime ?? currentTime) - 10);
          break;
        case 'ArrowRight':
          if (!hasPlayableSource) return;
          e.preventDefault();
          seekToTime((videoRef.current?.currentTime ?? currentTime) + 5);
          break;
        case 'l':
        case 'L':
          if (!hasPlayableSource) return;
          e.preventDefault();
          seekToTime((videoRef.current?.currentTime ?? currentTime) + 10);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setMuted(false);
          setVolume((v) => Math.min(1, Number((v + 0.1).toFixed(2))));
          break;
        case 'ArrowDown':
          e.preventDefault();
          setVolume((v) => {
            const next = Math.max(0, Number((v - 0.1).toFixed(2)));
            if (next === 0) setMuted(true);
            return next;
          });
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          setMuted((m) => !m);
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          handleFullscreen();
          break;
        case 's':
        case 'S':
          if (isInIntro) {
            e.preventDefault();
            handleSkipSegment('intro');
          } else if (isInRecap) {
            e.preventDefault();
            handleSkipSegment('recap');
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    previewMode,
    hasPlayableSource,
    togglePlayPause,
    seekToTime,
    currentTime,
    handleFullscreen,
    isInIntro,
    isInRecap,
    handleSkipSegment,
  ]);

  const handleLocalFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setVideoError('Please choose a valid MP4, WebM, or OGG video file.');
      return;
    }
    if (localTestFileUrl) {
      URL.revokeObjectURL(localTestFileUrl);
    }
    const objUrl = URL.createObjectURL(file);
    setLocalTestFileUrl(objUrl);
    setLocalTestFileName(file.name);
    setVideoError(null);
  };

  const handleClearLocalFile = () => {
    if (localTestFileUrl) {
      URL.revokeObjectURL(localTestFileUrl);
    }
    setLocalTestFileUrl(null);
    setLocalTestFileName('');
  };

  const handlePersistTimestamps = async () => {
    const err = validateEpisodeTimestampConfig(draftTimestamps);
    if (err) {
      setConfigError(err);
      return;
    }
    setConfigError('');
    if (onSaveEpisodeTimestamps && activeEpisode) {
      await onSaveEpisodeTimestamps(anime.id, activeEpisode.number, draftTimestamps);
      setSaveMessage('Episode timestamps saved');
      window.setTimeout(() => setSaveMessage(''), 2500);
      return;
    }
    if (onSaveIntroTimestamps) {
      await onSaveIntroTimestamps(
        anime.id,
        draftTimestamps.introStartSec,
        draftTimestamps.introEndSec
      );
      setSaveMessage('Saved to database');
      window.setTimeout(() => setSaveMessage(''), 2500);
    }
  };

  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;
  const bufferedPct =
    effectiveDuration > 0 ? Math.min(100, (bufferedEnd / effectiveDuration) * 100) : 0;

  const recapStartPct =
    effectiveDuration > 0 &&
    isRangeActive(effectiveTimestamps.recapStartSec, effectiveTimestamps.recapEndSec)
      ? Math.min(100, (effectiveTimestamps.recapStartSec / effectiveDuration) * 100)
      : 0;
  const recapWidthPct =
    effectiveDuration > 0 &&
    isRangeActive(effectiveTimestamps.recapStartSec, effectiveTimestamps.recapEndSec)
      ? Math.max(
          0,
          Math.min(
            100 - recapStartPct,
            ((effectiveTimestamps.recapEndSec - effectiveTimestamps.recapStartSec) /
              effectiveDuration) *
              100
          )
        )
      : 0;

  const introStartPct =
    effectiveDuration > 0 &&
    isRangeActive(effectiveTimestamps.introStartSec, effectiveTimestamps.introEndSec)
      ? Math.min(100, (effectiveTimestamps.introStartSec / effectiveDuration) * 100)
      : 0;
  const introWidthPct =
    effectiveDuration > 0 &&
    isRangeActive(effectiveTimestamps.introStartSec, effectiveTimestamps.introEndSec)
      ? Math.max(
          0,
          Math.min(
            100 - introStartPct,
            ((effectiveTimestamps.introEndSec - effectiveTimestamps.introStartSec) /
              effectiveDuration) *
              100
          )
        )
      : 0;

  return (
    <div
      ref={containerRef}
      data-testid="kairo-video-player"
      className={`rounded-3xl border border-[#F5EFE6]/12 bg-[#1B120E] overflow-hidden flex flex-col ${
        isFullscreen ? 'rounded-none border-0 h-screen justify-between bg-[#0E0907]' : ''
      }`}
    >
      {/* Top Episode & Source Context Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5EFE6]/10 bg-[#160F0C] px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="rounded-md bg-[#2A1C15] border border-[#C88A55]/30 px-2 py-0.5 font-mono text-[11px] text-[#E6B88A]">
            {activeEpisode
              ? `EP ${String(activeEpisode.number).padStart(2, '0')}`
              : anime.format === 'Feature Film'
                ? 'FEATURE'
                : 'PREVIEW'}
          </span>
          <span className="font-medium text-[#F5EFE6] truncate">
            {activeEpisode ? activeEpisode.title : anime.title}
          </span>
          {localTestFileName && (
            <span className="text-[11px] font-mono text-[#C88A55] truncate max-w-[180px]">
              · Local File: {localTestFileName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {localTestFileUrl ? (
            <button
              type="button"
              onClick={handleClearLocalFile}
              className="rounded-lg border border-[#F5EFE6]/15 bg-[#221712] px-2.5 py-1 text-[11px] text-[#E6D9C7] hover:border-[#C88A55]"
            >
              Use Episode Source
            </button>
          ) : (
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-[#F5EFE6]/15 bg-[#221712] px-2.5 py-1 text-[11px] text-[#E6D9C7] hover:border-[#C88A55]">
              <FileVideo className="h-3.5 w-3.5 text-[#C88A55]" />
              <span>Load Test Video</span>
              <input
                type="file"
                accept="video/mp4,video/webm,video/ogg"
                onChange={handleLocalFileSelect}
                className="hidden"
              />
            </label>
          )}

          {!previewMode && (
            <button
              type="button"
              onClick={() => setShowShortcuts((s) => !s)}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts"
              className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-[#F5EFE6]/15 bg-[#221712] text-[#D6C6B4] hover:border-[#C88A55] hover:text-[#F5EFE6]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Video Viewport */}
      <div
        className={`relative w-full bg-[#100A08] ${
          isFullscreen ? 'flex-1 min-h-0 flex items-center justify-center' : 'aspect-video'
        }`}
      >
        {hasPlayableSource ? (
          <>
            <video
              ref={videoRef}
              key={`${configuredVideoUrl}-${retryCounter}`}
              src={configuredVideoUrl}
              poster={anime.bannerImageUrl || anime.imageUrl}
              playsInline
              preload="metadata"
              onClick={() => void togglePlayPause()}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                setVideoDuration(Number.isFinite(v.duration) ? v.duration : 0);
                v.playbackRate = playbackSpeed;
                v.volume = volume;
                v.muted = muted;
                setVideoReady(true);
                setVideoError(null);
              }}
              onCanPlay={() => {
                setBuffering(false);
                setVideoReady(true);
              }}
              onWaiting={() => setBuffering(true)}
              onPlaying={() => setBuffering(false)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                setCurrentTime(v.currentTime);
                if (
                  pendingSkipTargetRef.current !== null &&
                  Math.abs(v.currentTime - pendingSkipTargetRef.current) < 0.35
                ) {
                  pendingSkipTargetRef.current = null;
                }
                if (v.buffered.length > 0) {
                  setBufferedEnd(v.buffered.end(v.buffered.length - 1));
                }
              }}
              onVolumeChange={(e) => {
                setMuted(e.currentTarget.muted);
                setVolume(e.currentTarget.volume);
              }}
              onError={() => {
                setPlaying(false);
                setVideoReady(false);
                setBuffering(false);
                setVideoError(
                  'Unable to load or play this authorized video source. Verify the MP4/WebM URL or load a local test video file.'
                );
              }}
              className="h-full w-full object-contain cursor-pointer bg-black"
            />

            {/* Center Play CTA when paused */}
            {!playing && !buffering && (
              <button
                type="button"
                onClick={() => void togglePlayPause()}
                aria-label="Play video"
                className="absolute inset-0 flex items-center justify-center bg-[#160F0C]/30 hover:bg-[#160F0C]/15 transition-colors"
              >
                <span className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-[#C88A55] text-[#160F0C] shadow-2xl border border-[#F5EFE6]/30">
                  <Play className="h-8 w-8 ml-1 fill-current" />
                </span>
              </button>
            )}

            {/* Buffering badge */}
            {buffering && (
              <div className="pointer-events-none absolute top-4 left-4 rounded-xl bg-[#160F0C]/85 border border-[#F5EFE6]/15 px-3 py-1.5 text-xs font-mono text-[#E6B88A]">
                Buffering video stream...
              </div>
            )}

            {/* Feedback toast on skip */}
            {skipNotice && (
              <div
                role="status"
                className="pointer-events-none absolute top-4 right-4 rounded-xl bg-[#160F0C]/90 border border-[#C88A55]/50 px-3 py-1.5 text-xs font-mono text-[#E6B88A] shadow-lg"
              >
                {skipNotice}
              </div>
            )}

            {/* MX Player-Inspired Skip Recap & Skip Intro Overlays */}
            {(isInRecap || isInIntro) && (
              <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 z-20 flex flex-col items-end gap-2">
                {isInRecap && (
                  <button
                    type="button"
                    data-testid="skip-recap-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSkipSegment('recap');
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2.5 rounded-xl border-2 border-[#C88A55]/80 bg-[#160F0C]/92 px-5 py-2.5 text-xs sm:text-sm font-semibold tracking-wide text-[#F5EFE6] shadow-2xl backdrop-blur-sm hover:bg-[#C88A55] hover:text-[#160F0C] active:scale-[0.98] transition-all"
                  >
                    <FastForward className="h-4 w-4 text-[#E6B88A]" />
                    <span>Skip Recap</span>
                    <span className="font-mono text-[11px] opacity-85">
                      {formatPlayerTime(effectiveTimestamps.recapEndSec)}
                    </span>
                  </button>
                )}

                {isInIntro && (
                  <button
                    type="button"
                    data-testid="skip-intro-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSkipSegment('intro');
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2.5 rounded-xl border-2 border-[#E6B88A] bg-[#160F0C]/95 px-5 py-2.5 text-xs sm:text-sm font-semibold tracking-wide text-[#F5EFE6] shadow-2xl backdrop-blur-sm hover:bg-[#C88A55] hover:text-[#160F0C] hover:border-[#C88A55] active:scale-[0.98] transition-all"
                  >
                    <FastForward className="h-4 w-4 text-[#E6B88A]" />
                    <span>Skip Intro</span>
                    <span className="font-mono text-[11px] opacity-85">
                      {formatPlayerTime(effectiveTimestamps.introEndSec)}
                    </span>
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          /* Honest Empty / Error State — NEVER simulates playback */
          <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#1D130F] to-[#120C09]">
            <div className="max-w-md space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C88A55]/30 bg-[#251A14] text-[#E6B88A]">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                {videoError ? 'Video Source Failed to Load' : 'No Authorized Video Attached'}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed text-[#C7B5A1]">
                {videoError ||
                  `Episode ${activeEpisode?.number ?? 1} does not have an authorized MP4/WebM test source linked yet. Playback is disabled until a valid video source is attached.`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                {videoError && configuredVideoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setVideoError(null);
                      setRetryCounter((c) => c + 1);
                    }}
                    className="min-h-[44px] rounded-xl border border-[#F5EFE6]/20 bg-[#241813] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
                  >
                    Retry Source
                  </button>
                )}
                <label className="min-h-[44px] cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]">
                  <FileVideo className="h-4 w-4" />
                  <span>Load Local Test Video (.mp4 / .webm)</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/ogg"
                    onChange={handleLocalFileSelect}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Keyboard Shortcuts Popover */}
        {showShortcuts && (
          <div className="absolute top-3 right-3 z-30 w-64 rounded-2xl border border-[#F5EFE6]/20 bg-[#160F0C]/95 p-4 text-xs text-[#E6D9C7] shadow-2xl space-y-2">
            <div className="flex items-center justify-between border-b border-[#F5EFE6]/10 pb-1.5">
              <span className="font-mono text-[11px] text-[#C88A55]">KEYBOARD SHORTCUTS</span>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="text-[#A8927B] hover:text-[#F5EFE6]"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-y-1 text-[11px]">
              <span className="font-mono text-[#E6B88A]">Space / K</span>
              <span>Play or Pause</span>
              <span className="font-mono text-[#E6B88A]">S</span>
              <span>Skip Intro / Recap</span>
              <span className="font-mono text-[#E6B88A]">← / →</span>
              <span>Seek -5s / +5s</span>
              <span className="font-mono text-[#E6B88A]">J / L</span>
              <span>Seek -10s / +10s</span>
              <span className="font-mono text-[#E6B88A]">↑ / ↓</span>
              <span>Volume ±10%</span>
              <span className="font-mono text-[#E6B88A]">M / F</span>
              <span>Mute / Fullscreen</span>
            </div>
          </div>
        )}
      </div>

      {/* Transport & Seek Controls */}
      <div className="border-t border-[#F5EFE6]/10 bg-[#160F0C] p-3.5 sm:p-4 space-y-3">
        {/* Progress Scrubber with Recap & Intro Highlights */}
        <div className="space-y-1.5">
          <div className="relative flex items-center h-5">
            <div className="pointer-events-none absolute inset-x-0 h-2.5 rounded-full bg-[#2B1D16] overflow-hidden">
              {bufferedPct > 0 && (
                <div
                  className="absolute top-0 bottom-0 left-0 bg-[#F5EFE6]/15"
                  style={{ width: `${bufferedPct}%` }}
                />
              )}
              {recapWidthPct > 0 && (
                <div
                  className="absolute top-0 bottom-0 bg-[#D99B66]/45"
                  style={{ left: `${recapStartPct}%`, width: `${recapWidthPct}%` }}
                  title={`Recap: ${formatPlayerTime(effectiveTimestamps.recapStartSec)} – ${formatPlayerTime(effectiveTimestamps.recapEndSec)}`}
                />
              )}
              {introWidthPct > 0 && (
                <div
                  className="absolute top-0 bottom-0 bg-[#E6B88A]/70"
                  style={{ left: `${introStartPct}%`, width: `${introWidthPct}%` }}
                  title={`Intro: ${formatPlayerTime(effectiveTimestamps.introStartSec)} – ${formatPlayerTime(effectiveTimestamps.introEndSec)}`}
                />
              )}
              <div
                className="absolute top-0 bottom-0 left-0 bg-[#C88A55]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={effectiveDuration > 0 ? effectiveDuration : 1}
              step={0.1}
              disabled={!hasPlayableSource || !videoReady}
              value={Math.min(currentTime, effectiveDuration > 0 ? effectiveDuration : 1)}
              onChange={(e) => seekToTime(Number(e.target.value))}
              aria-label="Seek video timeline"
              className="relative z-10 w-full cursor-pointer appearance-none bg-transparent accent-[#C88A55] h-5 disabled:cursor-not-allowed"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#A8927B]">
            <div className="flex flex-wrap items-center gap-3">
              {isRangeActive(effectiveTimestamps.recapStartSec, effectiveTimestamps.recapEndSec) && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#D99B66]" />
                  Recap {formatPlayerTime(effectiveTimestamps.recapStartSec)}–
                  {formatPlayerTime(effectiveTimestamps.recapEndSec)}
                </span>
              )}
              {isRangeActive(effectiveTimestamps.introStartSec, effectiveTimestamps.introEndSec) && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#E6B88A]" />
                  Intro {formatPlayerTime(effectiveTimestamps.introStartSec)}–
                  {formatPlayerTime(effectiveTimestamps.introEndSec)}
                </span>
              )}
            </div>
            <span className="tabular-nums text-[#E6D9C7]">
              {formatPlayerTime(currentTime)} / {formatPlayerTime(effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Main Responsive Transport Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Play/Pause, Restart, Volume, Episode Prev/Next */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hasPlayableSource}
              onClick={() => void togglePlayPause()}
              aria-label={playing ? 'Pause' : 'Play'}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#C88A55] px-4 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              disabled={!hasPlayableSource}
              onClick={() => seekToTime(0, true)}
              aria-label="Restart episode"
              className="min-h-[44px] w-11 inline-flex items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#221712] text-[#F5EFE6] hover:border-[#C88A55] disabled:opacity-45"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            {/* Volume Toggle & Slider */}
            <div className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#F5EFE6]/15 bg-[#221712] px-2.5">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute video' : 'Mute video'}
                className="inline-flex h-8 w-8 items-center justify-center text-[#F5EFE6] hover:text-[#E6B88A]"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4 text-[#E89B74]" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const nextVol = Number(e.target.value);
                  setVolume(nextVol);
                  setMuted(nextVol === 0);
                }}
                aria-label="Volume"
                className="w-16 sm:w-20 cursor-pointer accent-[#C88A55]"
              />
            </div>

            {episodes.length > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!canGoPrevEpisode}
                  onClick={handlePrevEpisode}
                  aria-label="Previous Episode"
                  className="min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-[#F5EFE6]/15 bg-[#221712] px-3 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Prev Ep</span>
                </button>
                <button
                  type="button"
                  disabled={!canGoNextEpisode}
                  onClick={handleNextEpisode}
                  aria-label="Next Episode"
                  className="min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-[#F5EFE6]/15 bg-[#221712] px-3 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="hidden sm:inline">Next Ep</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Right: Speed Selector, Admin Timestamp Config, Fullscreen */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Playback Speed 0.5x - 2x */}
            <div
              role="group"
              aria-label="Playback speed"
              className="min-h-[44px] inline-flex items-center rounded-xl border border-[#F5EFE6]/15 bg-[#221712] p-1 gap-0.5"
            >
              {PLAYBACK_SPEEDS.map((spd) => {
                const active = playbackSpeed === spd;
                return (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setPlaybackSpeed(spd)}
                    className={`min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-mono transition-colors ${
                      active
                        ? 'bg-[#C88A55] text-[#160F0C] font-semibold'
                        : 'text-[#C7B5A1] hover:text-[#F5EFE6]'
                    }`}
                  >
                    {spd}x
                  </button>
                );
              })}
            </div>

            {(isAdmin || previewMode) && (
              <button
                type="button"
                onClick={() => setShowConfig((s) => !s)}
                className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                  showConfig
                    ? 'border-[#C88A55] bg-[#C88A55]/15 text-[#F5EFE6]'
                    : 'border-[#F5EFE6]/15 bg-[#221712] text-[#E6D9C7] hover:border-[#C88A55]'
                }`}
              >
                <Settings2 className="h-3.5 w-3.5 text-[#C88A55]" />
                <span>Timestamps</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="min-h-[44px] w-11 inline-flex items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#221712] text-[#F5EFE6] hover:border-[#C88A55]"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Episode Quick Switcher Strip (if multiple episodes exist) */}
        {episodes.length > 0 && !previewMode && (
          <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-0.5">
            <span className="text-[11px] font-mono text-[#A8927B] shrink-0">Episodes:</span>
            {episodes.map((ep) => {
              const selected = ep.number === activeEpisode?.number;
              const epHasSource = Boolean(ep.videoUrl);
              return (
                <button
                  key={ep.number}
                  type="button"
                  onClick={() => selectEpisodeNumber(ep.number)}
                  className={`min-h-[38px] shrink-0 rounded-xl border px-3 py-1.5 text-xs font-mono transition-colors ${
                    selected
                      ? 'border-[#C88A55] bg-[#C88A55] text-[#160F0C] font-semibold'
                      : epHasSource
                        ? 'border-[#F5EFE6]/15 bg-[#221712] text-[#E6D9C7] hover:border-[#C88A55]'
                        : 'border-[#F5EFE6]/10 bg-[#1B120E] text-[#8A745F] hover:border-[#C88A55]/40'
                  }`}
                >
                  Ep {String(ep.number).padStart(2, '0')}
                  {!epHasSource ? ' (No Video)' : ''}
                </button>
              );
            })}
          </div>
        )}

        {/* Admin / Preview Per-Episode Timestamp Configurator */}
        {(isAdmin || previewMode) && showConfig && (
          <div className="rounded-2xl border border-[#F5EFE6]/12 bg-[#221712] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono text-[#C88A55]">
                  {activeEpisode
                    ? `EPISODE ${String(activeEpisode.number).padStart(2, '0')} TIMESTAMPS`
                    : 'SERIES TIMESTAMPS'}
                </p>
                <p className="text-xs text-[#C7B5A1]">
                  Configure Intro & Recap ranges (set both to 0 to disable a segment for this episode).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isRangeActive(draftTimestamps.recapStartSec, draftTimestamps.recapEndSec) && (
                  <button
                    type="button"
                    disabled={!hasPlayableSource}
                    onClick={() => seekToTime(draftTimestamps.recapStartSec, true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#F5EFE6]/15 bg-[#160F0C] px-3 py-1.5 text-xs text-[#E6B88A] hover:border-[#C88A55] disabled:opacity-45"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    <span>Preview Recap</span>
                  </button>
                )}
                {isRangeActive(draftTimestamps.introStartSec, draftTimestamps.introEndSec) && (
                  <button
                    type="button"
                    disabled={!hasPlayableSource}
                    onClick={() => seekToTime(draftTimestamps.introStartSec, true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#F5EFE6]/15 bg-[#160F0C] px-3 py-1.5 text-xs text-[#E6B88A] hover:border-[#C88A55] disabled:opacity-45"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    <span>Preview Intro</span>
                  </button>
                )}
              </div>
            </div>

            {configError && (
              <p className="text-xs text-[#E89B74] font-medium">{configError}</p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-mono text-[#C88A55] mb-1">
                  Recap Start (sec)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draftTimestamps.recapStartSec}
                  onChange={(e) =>
                    setDraftTimestamps((p) => ({
                      ...p,
                      recapStartSec: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2 text-xs font-mono text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-[#C88A55] mb-1">
                  Recap End (sec)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draftTimestamps.recapEndSec}
                  onChange={(e) =>
                    setDraftTimestamps((p) => ({
                      ...p,
                      recapEndSec: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2 text-xs font-mono text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-[#C88A55] mb-1">
                  Intro Start (sec)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draftTimestamps.introStartSec}
                  onChange={(e) =>
                    setDraftTimestamps((p) => ({
                      ...p,
                      introStartSec: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2 text-xs font-mono text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-[#C88A55] mb-1">
                  Intro End (sec)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draftTimestamps.introEndSec}
                  onChange={(e) =>
                    setDraftTimestamps((p) => ({
                      ...p,
                      introEndSec: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2 text-xs font-mono text-[#F5EFE6]"
                />
              </div>
            </div>

            {isAdmin && (onSaveEpisodeTimestamps || onSaveIntroTimestamps) && !previewMode && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handlePersistTimestamps()}
                  className="min-h-[40px] rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
                >
                  {saveMessage || 'Save Episode Timestamps'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

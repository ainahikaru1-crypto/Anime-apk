import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, Building2, Check, ExternalLink, ListChecks, Mic, Play, Star, Tv } from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { AnimeReview, PageRoute, UserAccount, WatchlistStatus } from '../types';
import { ArtworkCard } from '../components/ArtworkCard';
import { AnimeCard } from '../components/AnimeCard';
import { SkipIntroPlayer } from '../components/SkipIntroPlayer';
import { AdPlacement } from '../components/AdPlacement';
import { isRangeActive, resolveEpisodeTimestamps, type EpisodePlaybackTimestamps } from '../utils/playerTimestamps';
import { sanitizeExternalUrl } from '../utils/urlSafety';

interface AnimeDetailsPageProps {
  animeId: string;
  onNavigate: (page: PageRoute) => void;
  onSelectAnime: (id: string) => void;
  onSelectDub?: (dubId: string) => void;
  bookmarks: string[];
  onToggleBookmark: (id: string) => void;
  user: UserAccount | null;
}

export const AnimeDetailsPage: React.FC<AnimeDetailsPageProps> = ({
  animeId,
  onNavigate,
  onSelectAnime,
  onSelectDub,
  bookmarks,
  onToggleBookmark,
  user,
}) => {
  const { data, adminToken, saveAnimeEpisodes, watchlist, upsertWatchlistEntry, removeWatchlistEntry } =
    useKairoData();
  const publishedCatalog = useMemo(
    () => data.animeCatalog.filter((a) => a.published !== false),
    [data.animeCatalog]
  );
  const anime =
    publishedCatalog.find((a) => a.id === animeId) ||
    (adminToken ? data.animeCatalog.find((a) => a.id === animeId) : undefined);

  const playerSectionRef = useRef<HTMLElement>(null);
  const [selectedEpisodeNumber, setSelectedEpisodeNumber] = useState<number>(
    () => anime?.episodeGuide[0]?.number ?? 1
  );

  useEffect(() => {
    setSelectedEpisodeNumber(anime?.episodeGuide[0]?.number ?? 1);
  }, [anime?.id, anime?.episodeGuide]);

  const [localReviews, setLocalReviews] = useState<AnimeReview[]>(() => anime?.reviews ?? []);
  useEffect(() => {
    setLocalReviews(anime?.reviews ?? []);
  }, [anime?.id, anime?.reviews]);

  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(9);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  const activeEpisode = useMemo(() => {
    if (!anime) return null;
    return anime.episodeGuide.find((ep) => ep.number === selectedEpisodeNumber) || anime.episodeGuide[0] || null;
  }, [anime, selectedEpisodeNumber]);

  const activeTimestamps = useMemo(() => {
    if (!anime) return { recapStartSec: 0, recapEndSec: 0, introStartSec: 0, introEndSec: 0 };
    return resolveEpisodeTimestamps(anime, activeEpisode);
  }, [anime, activeEpisode]);

  const safeTrailerUrl = useMemo(
    () => sanitizeExternalUrl(anime?.trailerUrl),
    [anime?.trailerUrl]
  );

  const relatedAnime = useMemo(() => {
    if (!anime) return [];
    return publishedCatalog
      .filter(
        (item) =>
          item.id !== anime.id &&
          (item.genres.some((g) => anime.genres.includes(g)) ||
            item.animationStudio === anime.animationStudio)
      )
      .slice(0, 3);
  }, [anime, publishedCatalog]);

  if (!anime) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 text-center space-y-5">
        <p className="text-xs font-mono text-[#C88A55]">Kairo Catalog Lookup</p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
          Anime Title Not Found
        </h1>
        <p className="text-sm text-[#C7B5A1] max-w-lg mx-auto">
          The requested series or film is unavailable or currently unpublished. Browse our curated catalog or use Advanced Search to find another title.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('directory')}
            className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
          >
            Browse Directory
          </button>
          <button
            type="button"
            onClick={() => onNavigate('search')}
            className="min-h-[44px] rounded-xl border border-[#F5EFE6]/18 bg-[#221712] px-5 py-2.5 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
          >
            Open Advanced Search
          </button>
        </div>
      </div>
    );
  }

  const dubRecord = data.hindiDubs.find(
    (d) => d.animeId === anime.id && (adminToken || d.published !== false)
  );
  const isSaved = bookmarks.includes(anime.id);
  const watchlistEntry = watchlist.find((w) => w.animeId === anime.id);

  const handleSaveEpisodeTimestamps = async (
    id: string,
    epNumber: number,
    timestamps: EpisodePlaybackTimestamps
  ) => {
    const nextGuide = anime.episodeGuide.map((ep) =>
      ep.number === epNumber
        ? {
            ...ep,
            recapStartSec: timestamps.recapStartSec,
            recapEndSec: timestamps.recapEndSec,
            introStartSec: timestamps.introStartSec,
            introEndSec: timestamps.introEndSec,
          }
        : ep
    );
    await saveAnimeEpisodes(id, nextGuide, {
      introStartSec: timestamps.introStartSec,
      introEndSec: timestamps.introEndSec,
      recapStartSec: timestamps.recapStartSec,
      recapEndSec: timestamps.recapEndSec,
    });
  };

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim()) return;
    const formattedDate = new Date().toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const newRev: AnimeReview = {
      id: `rev-${Date.now()}`,
      author: user ? user.name : 'Guest Reader',
      city: user ? user.city : 'India',
      rating: reviewRating,
      date: formattedDate,
      text: reviewText.trim(),
    };
    setLocalReviews((prev) => [newRev, ...prev]);
    setReviewText('');
    setReviewSubmitted(true);
    setTimeout(() => setReviewSubmitted(false), 3000);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('directory')}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#E6B88A] hover:text-[#F5EFE6] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Anime Directory</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('calendar')}
          className="text-xs font-mono text-[#C88A55] hover:text-[#E6B88A] transition-colors"
        >
          View IST Release Calendar →
        </button>
      </div>

      {/* Optional Widescreen Anime Banner */}
      {anime.bannerImageUrl && (
        <div className="relative h-44 sm:h-56 lg:h-64 overflow-hidden rounded-3xl border border-[#F5EFE6]/12 bg-[#1B120E]">
          <img
            src={anime.bannerImageUrl}
            alt={`${anime.title} banner`}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160F0C] via-[#160F0C]/35 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-[#E6B88A]">
                {anime.season} · {anime.animationStudio}
              </p>
              <p className="font-editorial text-xl sm:text-2xl font-semibold text-[#F5EFE6]">
                {anime.tagline}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Hero Split */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-4">
          <div className="overflow-hidden rounded-3xl border border-[#F5EFE6]/12 bg-[#221712]">
            <ArtworkCard
              imageUrl={anime.imageUrl}
              motif={anime.posterMotif}
              title={anime.title}
              aspectClass="aspect-[3/4]"
            />
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#C88A55]">
              <span>{anime.format}</span>
              <span aria-hidden="true">·</span>
              <span>{anime.releaseYear}</span>
              <span aria-hidden="true">·</span>
              <span>{anime.season}</span>
              <span aria-hidden="true">·</span>
              <span>{anime.status}</span>
            </div>
            <h1 className="mt-2 font-editorial text-4xl sm:text-5xl font-semibold text-[#F5EFE6] leading-tight">
              {anime.title}
            </h1>
            <p className="mt-1 text-sm text-[#B39B83]">
              {anime.japaneseTitle}
              {anime.hindiTitle ? ` · ${anime.hindiTitle}` : ''}
            </p>
            <p className="mt-2 text-xs font-mono text-[#E6B88A]">
              Genres: {anime.genres.join(' · ')}
            </p>
          </div>

          <p className="text-base sm:text-lg leading-relaxed text-[#E6D9C7]">
            {anime.synopsis}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onToggleBookmark(anime.id)}
              className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                isSaved
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'bg-[#9E6B43] text-[#F5EFE6] hover:bg-[#B27A4E]'
              }`}
            >
              <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
              <span>{isSaved ? 'Saved to Favourites' : 'Add to Favourites'}</span>
            </button>

            <div className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#F5EFE6]/15 bg-[#241813] px-3.5 py-2 text-sm text-[#F5EFE6]">
              <ListChecks className="h-4 w-4 text-[#C88A55] shrink-0" />
              <select
                aria-label="Personal Watchlist status"
                value={watchlistEntry?.status || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) {
                    void removeWatchlistEntry(anime.id);
                  } else {
                    void upsertWatchlistEntry(anime.id, val as WatchlistStatus);
                  }
                }}
                className="bg-transparent text-xs font-medium text-[#F5EFE6] focus:outline-none cursor-pointer"
              >
                <option value="" className="bg-[#241813]">
                  + Add to Watchlist
                </option>
                {(['Plan to Watch', 'Watching', 'Completed', 'On Hold', 'Dropped'] as WatchlistStatus[]).map(
                  (st) => (
                    <option key={st} value={st} className="bg-[#241813]">
                      Watchlist: {st}
                    </option>
                  )
                )}
              </select>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('hindi-dubs')}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#F5EFE6]/15 bg-[#241813] px-5 py-3 text-sm font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              <Tv className="h-4 w-4 text-[#C88A55]" />
              <span>Hindi Dub: {anime.hindiDubStatus}</span>
            </button>

            {safeTrailerUrl && (
              <a
                href={safeTrailerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#C88A55]/45 bg-[#241813] px-5 py-3 text-sm font-medium text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C] transition-colors"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Official Trailer</span>
              </a>
            )}
          </div>

          {/* Metadata Definition List */}
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-5">
            <div>
              <dt className="text-xs font-mono text-[#A8927B]">Animation Studio</dt>
              <dd className="mt-1 text-sm font-medium text-[#F5EFE6]">{anime.animationStudio}</dd>
            </div>
            <div>
              <dt className="text-xs font-mono text-[#A8927B]">Release Year & Format</dt>
              <dd className="mt-1 text-sm font-medium text-[#F5EFE6] font-mono tabular-nums">
                {anime.releaseYear} · {anime.episodes} Ep ({anime.ageRating})
              </dd>
            </div>
            <div>
              <dt className="text-xs font-mono text-[#A8927B]">Community Score</dt>
              <dd className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-[#E6B88A] font-mono tabular-nums">
                <Star className="h-3.5 w-3.5 fill-[#C88A55] text-[#C88A55]" />
                {anime.score.toFixed(1)} / 10
              </dd>
            </div>
            <div>
              <dt className="text-xs font-mono text-[#A8927B]">Genres</dt>
              <dd className="mt-1 text-sm font-medium text-[#F5EFE6]">{anime.genres.join(', ')}</dd>
            </div>
            <div>
              <dt className="text-xs font-mono text-[#A8927B]">Hindi Dubbing Studio</dt>
              <dd className="mt-1 text-sm font-medium text-[#F5EFE6]">
                {anime.dubbingStudio ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('studios')}
                    className="inline-flex items-center gap-1 text-[#E6B88A] hover:underline text-left"
                  >
                    <Building2 className="h-3.5 w-3.5 text-[#C88A55] shrink-0" />
                    <span>{anime.dubbingStudio}</span>
                  </button>
                ) : (
                  'Japanese Subtitled'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-mono text-[#A8927B]">Legal Platforms (India)</dt>
              <dd className="mt-1 text-sm font-medium text-[#F5EFE6]">
                {anime.legalPlatforms.join(', ')}
              </dd>
            </div>
          </dl>

          {dubRecord && (
            <div className="rounded-2xl border border-[#C88A55]/30 bg-[#1B120E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#C88A55]">
                  Hindi Dub Tracker · {dubRecord.status}
                </p>
                <p className="mt-1 text-sm text-[#E6D9C7]">
                  {dubRecord.episodesDubbed}/{dubRecord.totalEpisodes} Episodes Dubbed · {dubRecord.audioQualityNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => (onSelectDub ? onSelectDub(dubRecord.id) : onNavigate('hindi-dubs'))}
                className="rounded-xl bg-[#261A14] border border-[#F5EFE6]/15 px-3.5 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55] whitespace-nowrap self-start sm:self-auto"
              >
                View Dub Details
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Skip Intro HTML5 Video Player */}
      <section ref={playerSectionRef} className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">HTML5 Video Player · MX-Style Skip</p>
            <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
              Authorized Episode & Preview Player
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#B39B83] tabular-nums">
            {isRangeActive(activeTimestamps.recapStartSec, activeTimestamps.recapEndSec) && (
              <span>
                Recap: {activeTimestamps.recapStartSec}s–{activeTimestamps.recapEndSec}s
              </span>
            )}
            {isRangeActive(activeTimestamps.introStartSec, activeTimestamps.introEndSec) && (
              <span>
                Intro: {activeTimestamps.introStartSec}s–{activeTimestamps.introEndSec}s
              </span>
            )}
          </div>
        </div>
        <SkipIntroPlayer
          anime={anime}
          selectedEpisodeNumber={selectedEpisodeNumber}
          onSelectEpisode={setSelectedEpisodeNumber}
          isAdmin={Boolean(adminToken)}
          onSaveEpisodeTimestamps={handleSaveEpisodeTimestamps}
        />
      </section>

      {/* Voice Cast & Episode Guide */}
      <div className="grid gap-8 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
              Voice Cast Credits
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('voice-actors')}
              className="text-xs font-medium text-[#E6B88A] hover:underline"
            >
              All Voice Actors
            </button>
          </div>
          {anime.cast.length === 0 ? (
            <p className="text-sm text-[#B39B83]">
              Voice cast details for this upcoming title will be updated closer to premiere.
            </p>
          ) : (
            <div className="space-y-3">
              {anime.cast.map((member) => (
                <button
                  key={member.character}
                  type="button"
                  onClick={() => onNavigate('voice-actors')}
                  className="w-full text-left rounded-2xl border border-[#F5EFE6]/8 bg-[#17100C] p-4 flex items-center justify-between gap-3 hover:border-[#C88A55]/45 transition-colors"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#F5EFE6]">{member.character}</div>
                    <div className="text-xs text-[#A8927B] mt-0.5">JP: {member.japaneseActor}</div>
                  </div>
                  <div className="text-right">
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E6B88A]">
                      <Mic className="h-3.5 w-3.5 text-[#C88A55]" />
                      <span>{member.hindiActor}</span>
                    </div>
                    <div className="text-[11px] text-[#A8927B]">Hindi Dub</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
            Editorial Episode Guide
          </h2>
          <p className="text-xs text-[#A8927B]">
            Episode synopses and Hindi audio release logs. Stream legally on {anime.legalPlatforms.join(' or ')}.
          </p>
          {anime.episodeGuide.length === 0 ? (
            <p className="text-sm text-[#B39B83] pt-2">
              Episode log opens upon regional premiere in {anime.season}.
            </p>
          ) : (
            <div className="space-y-3">
              {anime.episodeGuide.map((ep) => {
                const isSelected = ep.number === selectedEpisodeNumber;
                const epTs = resolveEpisodeTimestamps(anime, ep);
                return (
                  <div
                    key={ep.number}
                    className={`rounded-2xl border p-4 space-y-2 transition-colors ${
                      isSelected
                        ? 'border-[#C88A55]/65 bg-[#221712]'
                        : 'border-[#F5EFE6]/8 bg-[#17100C]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-[#C88A55] tabular-nums">
                        Episode {String(ep.number).padStart(2, '0')}
                      </span>
                      <span className="text-[#A8927B]">
                        {ep.airDate} · {ep.hindiAvailable ? 'Hindi Audio Live' : 'Japanese Audio'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-editorial text-xl font-semibold text-[#F5EFE6]">
                          {ep.title}{' '}
                          {ep.hindiTitle && (
                            <span className="text-sm font-normal text-[#B39B83]">({ep.hindiTitle})</span>
                          )}
                        </h3>
                        <p className="text-sm text-[#C7B5A1] mt-1">{ep.synopsis}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-mono text-[#A8927B]">
                          {isRangeActive(epTs.recapStartSec, epTs.recapEndSec) && (
                            <span>Recap {epTs.recapStartSec}s–{epTs.recapEndSec}s</span>
                          )}
                          {isRangeActive(epTs.introStartSec, epTs.introEndSec) && (
                            <span>Intro {epTs.introStartSec}s–{epTs.introEndSec}s</span>
                          )}
                          {!ep.videoUrl && <span className="text-[#E89B74]">No video attached</span>}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEpisodeNumber(ep.number);
                          playerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors shrink-0 ${
                          isSelected
                            ? 'bg-[#C88A55] text-[#160F0C]'
                            : 'border border-[#F5EFE6]/15 bg-[#241813] text-[#F5EFE6] hover:border-[#C88A55]'
                        }`}
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>{isSelected ? 'Loaded in Player' : 'Load Episode'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Clearly labelled Free-tier Sponsored Placement (Hidden for Basic/Plus/Pro) */}
      <AdPlacement placement="anime_details" variant="banner" onNavigate={onNavigate} />

      {/* Community Reviews */}
      <section className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 sm:p-8 space-y-6">
        <h2 className="font-editorial text-3xl font-semibold text-[#F5EFE6]">
          Member Notes & Reviews
        </h2>

        <form onSubmit={handleAddReview} className="grid gap-4 rounded-2xl border border-[#F5EFE6]/10 bg-[#17100C] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium text-[#F5EFE6]">
              Share your impression {user ? `as ${user.name}` : '(as Guest Reader)'}
            </span>
            <label className="flex items-center gap-2 text-xs text-[#C7B5A1]">
              <span>Rating:</span>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="rounded-lg border border-[#F5EFE6]/15 bg-[#241813] px-2.5 py-1 text-xs font-mono text-[#F5EFE6]"
              >
                {[10, 9, 8, 7, 6, 5].map((n) => (
                  <option key={n} value={n}>{n} / 10</option>
                ))}
              </select>
            </label>
          </div>
          <textarea
            rows={3}
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="Comment on the animation, pacing, or Hindi dub performance..."
            className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#241813] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
          />
          <div className="flex items-center justify-between gap-3">
            {reviewSubmitted ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#E6B88A]">
                <Check className="h-4 w-4" /> Review published
              </span>
            ) : (
              <span className="text-xs text-[#8A745F]">Keep reviews spoiler-considerate.</span>
            )}
            <button
              type="submit"
              className="rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors"
            >
              Post Review
            </button>
          </div>
        </form>

        <div className="grid gap-4 md:grid-cols-2">
          {localReviews.length === 0 ? (
            <p className="text-sm text-[#B39B83]">No reader notes yet—be the first to share one above.</p>
          ) : (
            localReviews.map((rev) => (
              <div key={rev.id} className="rounded-2xl border border-[#F5EFE6]/8 bg-[#17100C] p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#C88A55] font-mono">
                  <span>{rev.author} · {rev.city}</span>
                  <span>{rev.rating}/10 · {rev.date}</span>
                </div>
                <p className="text-sm leading-relaxed text-[#E6D9C7]">{rev.text}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related Recommendations */}
      {relatedAnime.length > 0 && (
        <section className="space-y-6">
          <h2 className="font-editorial text-3xl font-semibold text-[#F5EFE6]">
            Similar Series & Films
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedAnime.map((item) => (
              <AnimeCard
                key={item.id}
                anime={item}
                onSelect={onSelectAnime}
                isBookmarked={bookmarks.includes(item.id)}
                onToggleBookmark={onToggleBookmark}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Flame,
  Heart,
  RotateCcw,
  Shuffle,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { AnimeCard } from '../components/AnimeCard';
import { ArtworkCard } from '../components/ArtworkCard';
import { PageHeader } from '../components/PageHeader';
import { AnimeItem, PageRoute } from '../types';
import {
  buildPersonalizedRecommendations,
  buildSimilarAnime,
  getPopularAnime,
  getTrendingAnime,
  pickSurpriseRecommendation,
  type RecommendedAnimeResult,
} from '../utils/calendarAndRecommendations';

interface RecommendationsPageProps {
  onSelectAnime: (id: string) => void;
  onNavigate?: (page: PageRoute) => void;
  bookmarks: string[];
  onToggleBookmark: (id: string) => void;
}

export const RecommendationsPage: React.FC<RecommendationsPageProps> = ({
  onSelectAnime,
  onNavigate,
  bookmarks,
  onToggleBookmark,
}) => {
  const {
    data,
    user,
    watchlist,
    likedAnimeIds,
    dislikedAnimeIds,
    setAnimeFeedback,
  } = useKairoData();

  const [hindiDubOnly, setHindiDubOnly] = useState(false);
  const [selectedMood, setSelectedMood] = useState<string>('All');
  const [surprisePick, setSurprisePick] = useState<RecommendedAnimeResult | null>(null);
  const [selectedSeedId, setSelectedSeedId] = useState<string>('');

  const moods = ['All', 'Cozy & Reflective', 'Hindi Dub Gateways', 'High-Stakes Drama', 'Art & Music'];

  const publishedCatalog = useMemo(
    () => data.animeCatalog.filter((a) => a.published !== false),
    [data.animeCatalog]
  );

  // Determine default seed anime for "Similar to..." from favourites -> watchlist -> first published
  const effectiveSeedId = useMemo(() => {
    if (selectedSeedId && publishedCatalog.some((a) => a.id === selectedSeedId)) {
      return selectedSeedId;
    }
    const firstFav = bookmarks.find((id) => publishedCatalog.some((a) => a.id === id));
    if (firstFav) return firstFav;
    const firstWatch = watchlist.find((w) => publishedCatalog.some((a) => a.id === w.animeId))?.animeId;
    if (firstWatch) return firstWatch;
    return publishedCatalog[0]?.id || '';
  }, [selectedSeedId, publishedCatalog, bookmarks, watchlist]);

  const seedAnime = useMemo(
    () => publishedCatalog.find((a) => a.id === effectiveSeedId),
    [publishedCatalog, effectiveSeedId]
  );

  // Compute personalized recommendations using favourites, watchlist, likes, dislikes & favoriteGenre
  const personalizedList = useMemo(
    () =>
      buildPersonalizedRecommendations({
        animeCatalog: publishedCatalog,
        favorites: bookmarks,
        watchlist,
        userFavoriteGenre: user?.favoriteGenre,
        likedAnimeIds,
        dislikedAnimeIds,
        hindiDubOnly,
      }),
    [
      publishedCatalog,
      bookmarks,
      watchlist,
      user?.favoriteGenre,
      likedAnimeIds,
      dislikedAnimeIds,
      hindiDubOnly,
    ]
  );

  const similarList = useMemo(
    () => buildSimilarAnime(seedAnime, publishedCatalog, dislikedAnimeIds, hindiDubOnly).slice(0, 3),
    [seedAnime, publishedCatalog, dislikedAnimeIds, hindiDubOnly]
  );

  const trendingList = useMemo(
    () => getTrendingAnime(publishedCatalog, hindiDubOnly),
    [publishedCatalog, hindiDubOnly]
  );

  const popularList = useMemo(
    () => getPopularAnime(publishedCatalog, hindiDubOnly),
    [publishedCatalog, hindiDubOnly]
  );

  const dislikedItems = useMemo(
    () => publishedCatalog.filter((a) => dislikedAnimeIds.includes(a.id)),
    [publishedCatalog, dislikedAnimeIds]
  );

  // Keep surprise pick synced if user dislikes it or toggles Hindi dub filter
  useEffect(() => {
    if (!surprisePick) return;
    if (
      dislikedAnimeIds.includes(surprisePick.anime.id) ||
      (hindiDubOnly && surprisePick.anime.hindiDubStatus !== 'Available')
    ) {
      setSurprisePick(null);
    }
  }, [surprisePick, dislikedAnimeIds, hindiDubOnly]);

  const handleSurpriseMe = () => {
    const picked = pickSurpriseRecommendation(
      personalizedList,
      surprisePick?.anime.id || null
    );
    setSurprisePick(picked);
  };

  const filteredCollections = useMemo(() => {
    if (selectedMood === 'All') return data.recommendations;
    return data.recommendations.filter((r) => r.mood === selectedMood);
  }, [data.recommendations, selectedMood]);

  // Taste summary chips for transparent personalization
  const tasteSummary = useMemo(() => {
    const genreCounts = new Map<string, number>();
    for (const id of [...bookmarks, ...likedAnimeIds, ...watchlist.map((w) => w.animeId)]) {
      const anime = publishedCatalog.find((a) => a.id === id);
      if (!anime) continue;
      for (const g of anime.genres) {
        genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
      }
    }
    return Array.from(genreCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([g]) => g);
  }, [bookmarks, likedAnimeIds, watchlist, publishedCatalog]);

  const renderSmartCard = (rec: RecommendedAnimeResult, highlight?: boolean) => {
    const anime = rec.anime;
    const isLiked = likedAnimeIds.includes(anime.id);
    const isDisliked = dislikedAnimeIds.includes(anime.id);
    const isBookmarked = bookmarks.includes(anime.id);

    return (
      <div
        key={anime.id}
        className={`flex flex-col rounded-2xl border p-3 bg-[#1A110D] space-y-3 ${
          highlight ? 'border-[#C88A55]/60' : 'border-[#F5EFE6]/10'
        }`}
      >
        <AnimeCard
          anime={anime}
          onSelect={onSelectAnime}
          isBookmarked={isBookmarked}
          onToggleBookmark={onToggleBookmark}
        />

        {/* Recommendation Reasons */}
        <div className="px-1.5 space-y-1.5 flex-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#C88A55]">
            Why we picked this
          </div>
          <ul className="space-y-1">
            {rec.reasons.map((reason) => (
              <li key={reason} className="text-xs text-[#E6D9C7] flex items-start gap-1.5">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#C88A55] shrink-0" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Feedback & Favourite Controls */}
        <div className="px-1.5 pb-1 pt-2 border-t border-[#F5EFE6]/8 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void setAnimeFeedback(anime.id, isLiked ? null : 'like')}
              aria-label={isLiked ? `Remove like for ${anime.title}` : `Like ${anime.title}`}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                isLiked
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'border border-[#F5EFE6]/15 bg-[#221712] text-[#E6D9C7] hover:border-[#C88A55]'
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
              <span>{isLiked ? 'Liked' : 'Like'}</span>
            </button>

            <button
              type="button"
              onClick={() => void setAnimeFeedback(anime.id, isDisliked ? null : 'dislike')}
              aria-label={`Not interested in ${anime.title}`}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                isDisliked
                  ? 'bg-[#6E3424] text-[#F5EFE6]'
                  : 'border border-[#F5EFE6]/15 bg-[#221712] text-[#C7B5A1] hover:border-[#E89B74] hover:text-[#E89B74]'
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
              <span>Dislike</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onToggleBookmark(anime.id)}
            className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
              isBookmarked
                ? 'border border-[#C88A55] bg-[#C88A55]/20 text-[#E6B88A]'
                : 'border border-[#F5EFE6]/15 bg-[#221712] text-[#F5EFE6] hover:border-[#C88A55]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
            <span>{isBookmarked ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-12">
      <PageHeader
        kicker="Smart Personalization & Editorial Tasting"
        title="Recommendations For You"
        description="Personalized picks tuned from your favourite genres, watchlist progress, and likes—paired with similar series, India trending charts, and curated mood flights."
        onBackHome={onNavigate}
        action={
          onNavigate ? (
            <button
              type="button"
              onClick={() => onNavigate('directory')}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/18 bg-[#241813] px-4 py-2.5 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              Browse Full Directory
            </button>
          ) : undefined
        }
      />

      {/* Smart Controls & Taste Profile Bar */}
      <section className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#C88A55]">
              <Sparkles className="h-4 w-4" />
              <span>Your Taste Signals</span>
              {user?.favoriteGenre && (
                <span className="text-[#E6D9C7]">· Profile: {user.favoriteGenre}</span>
              )}
            </div>
            <p className="text-xs text-[#C7B5A1]">
              Using {bookmarks.length} favourite{bookmarks.length === 1 ? '' : 's'},{' '}
              {watchlist.length} watchlist title{watchlist.length === 1 ? '' : 's'}, and{' '}
              {likedAnimeIds.length} liked series
              {tasteSummary.length > 0 ? ` · Top genres: ${tasteSummary.join(', ')}` : ''}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setHindiDubOnly((prev) => !prev)}
              className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                hindiDubOnly
                  ? 'bg-[#9E6B43] text-[#F5EFE6]'
                  : 'border border-[#F5EFE6]/15 bg-[#17100C] text-[#E6D9C7] hover:border-[#C88A55]'
              }`}
            >
              Hindi Dub Available Only
            </button>

            <button
              type="button"
              onClick={handleSurpriseMe}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D89A64] transition-colors"
            >
              <Shuffle className="h-4 w-4" />
              <span>Surprise Me</span>
            </button>
          </div>
        </div>

        {/* Surprise Me Spotlight */}
        {surprisePick && (
          <div className="rounded-2xl border border-[#C88A55]/55 bg-[#17100C] p-5 flex flex-col md:flex-row gap-5 items-start md:items-center justify-between">
            <div className="flex items-start gap-4 min-w-0">
              <button
                type="button"
                onClick={() => onSelectAnime(surprisePick.anime.id)}
                className="w-24 shrink-0 overflow-hidden rounded-xl border border-[#C88A55]/40"
              >
                <ArtworkCard
                  imageUrl={surprisePick.anime.imageUrl}
                  motif={surprisePick.anime.posterMotif}
                  title={surprisePick.anime.title}
                  aspectClass="aspect-[3/4]"
                />
              </button>

              <div className="space-y-1.5 min-w-0">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#C88A55]">
                  Surprise Recommendation
                </div>
                <button
                  type="button"
                  onClick={() => onSelectAnime(surprisePick.anime.id)}
                  className="text-left"
                >
                  <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6] hover:text-[#E6B88A]">
                    {surprisePick.anime.title}
                  </h3>
                </button>
                <p className="text-xs text-[#C7B5A1] max-w-2xl line-clamp-2">
                  {surprisePick.anime.synopsis}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {surprisePick.reasons.map((r) => (
                    <span
                      key={r}
                      className="rounded-lg border border-[#C88A55]/30 bg-[#221712] px-2.5 py-1 text-[11px] text-[#E6B88A]"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onToggleBookmark(surprisePick.anime.id)}
                className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium ${
                  bookmarks.includes(surprisePick.anime.id)
                    ? 'bg-[#C88A55] text-[#160F0C]'
                    : 'border border-[#F5EFE6]/15 bg-[#221712] text-[#F5EFE6]'
                }`}
              >
                <Heart
                  className="h-3.5 w-3.5"
                  fill={bookmarks.includes(surprisePick.anime.id) ? 'currentColor' : 'none'}
                />
                <span>
                  {bookmarks.includes(surprisePick.anime.id) ? 'In Favourites' : 'Save Favourite'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleSurpriseMe}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#221712] px-3.5 py-2 text-xs text-[#E6D9C7] hover:border-[#C88A55]"
              >
                <Shuffle className="h-3.5 w-3.5 text-[#C88A55]" />
                <span>Pick Another</span>
              </button>
            </div>
          </div>
        )}

        {/* Undo Disliked Strip */}
        {dislikedItems.length > 0 && (
          <div className="pt-3 border-t border-[#F5EFE6]/8 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#B39B83]">Hidden from picks ({dislikedItems.length}):</span>
            {dislikedItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void setAnimeFeedback(item.id, null)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#F5EFE6]/15 bg-[#17100C] px-2.5 py-1 text-[11px] text-[#E6D9C7] hover:border-[#C88A55]"
              >
                <RotateCcw className="h-3 w-3 text-[#C88A55]" />
                <span>Restore {item.title}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Personalized Picks Section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">
              Based on Favourite Genres, Watchlist & Feedback
            </p>
            <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
              Personalized Picks
            </h2>
          </div>
          <span className="text-xs font-mono text-[#B39B83]">
            Showing {Math.min(6, personalizedList.length)} top matches
          </span>
        </div>

        {personalizedList.length === 0 ? (
          <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-6 text-sm text-[#C7B5A1]">
            No personalized matches remain under the active Hindi Dub or feedback filters. Restore hidden titles or turn off the Hindi Dub filter to see more picks.
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {personalizedList.slice(0, 6).map((rec, idx) => renderSmartCard(rec, idx === 0))}
          </div>
        )}
      </section>

      {/* Similar Anime Suggestions */}
      <section className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#F5EFE6]/10 pb-5">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">Title-to-Title Matching</p>
            <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
              Similar Anime Suggestions
            </h2>
            <p className="mt-1 text-sm text-[#C7B5A1]">
              Select any series from your favourites, watchlist, or the catalog to find closely matched tones, studios, and genres.
            </p>
          </div>

          <div className="w-full md:w-72">
            <label htmlFor="similar-seed-select" className="block text-[11px] font-mono text-[#B39B83] mb-1">
              Find Anime Similar To
            </label>
            <select
              id="similar-seed-select"
              value={effectiveSeedId}
              onChange={(e) => setSelectedSeedId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3 py-2 text-xs text-[#F5EFE6]"
            >
              {publishedCatalog.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {similarList.length === 0 ? (
          <p className="text-sm text-[#C7B5A1]">
            No similar anime match the active Hindi dub filter for {seedAnime?.title}.
          </p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {similarList.map((rec) => renderSmartCard(rec))}
          </div>
        )}
      </section>

      {/* Trending Anime & Popular Anime */}
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Trending Anime */}
        <section className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#F5EFE6]/10 pb-4">
            <div>
              <p className="text-xs font-mono text-[#C88A55]">India Weekly Buzz</p>
              <h2 className="mt-0.5 font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                Trending Anime
              </h2>
            </div>
            <TrendingUp className="h-5 w-5 text-[#C88A55]" />
          </div>

          <div className="space-y-3">
            {trendingList.map((anime, index) => {
              const saved = bookmarks.includes(anime.id);
              return (
                <div
                  key={anime.id}
                  className="rounded-2xl border border-[#F5EFE6]/10 bg-[#17100C] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-7 text-center font-mono text-sm font-semibold text-[#C88A55] shrink-0">
                      #{anime.trendingRank || index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectAnime(anime.id)}
                      className="w-12 shrink-0 overflow-hidden rounded-lg border border-[#F5EFE6]/10"
                    >
                      <ArtworkCard
                        imageUrl={anime.imageUrl}
                        motif={anime.posterMotif}
                        title={anime.title}
                        aspectClass="aspect-[3/4]"
                      />
                    </button>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectAnime(anime.id)}
                        className="text-left block w-full"
                      >
                        <h3 className="font-editorial text-lg font-semibold text-[#F5EFE6] hover:text-[#E6B88A] truncate">
                          {anime.title}
                        </h3>
                      </button>
                      <p className="text-[11px] font-mono text-[#B39B83] truncate">
                        {anime.genres.slice(0, 2).join(' · ')} · Hindi: {anime.hindiDubStatus}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleBookmark(anime.id)}
                    aria-label={saved ? `Remove ${anime.title} from favourites` : `Save ${anime.title} to favourites`}
                    className={`min-h-[40px] min-w-[40px] shrink-0 inline-flex items-center justify-center rounded-xl border ${
                      saved
                        ? 'border-[#C88A55] bg-[#C88A55] text-[#160F0C]'
                        : 'border-[#F5EFE6]/15 bg-[#221712] text-[#F5EFE6]'
                    }`}
                  >
                    <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Popular Anime */}
        <section className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#F5EFE6]/10 pb-4">
            <div>
              <p className="text-xs font-mono text-[#C88A55]">All-Time Reader Favourites</p>
              <h2 className="mt-0.5 font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                Popular Anime
              </h2>
            </div>
            <Flame className="h-5 w-5 text-[#C88A55]" />
          </div>

          <div className="space-y-3">
            {popularList.slice(0, 5).map((anime, index) => {
              const saved = bookmarks.includes(anime.id);
              return (
                <div
                  key={anime.id}
                  className="rounded-2xl border border-[#F5EFE6]/10 bg-[#17100C] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-7 text-center font-mono text-sm font-semibold text-[#E6B88A] shrink-0">
                      0{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectAnime(anime.id)}
                      className="w-12 shrink-0 overflow-hidden rounded-lg border border-[#F5EFE6]/10"
                    >
                      <ArtworkCard
                        imageUrl={anime.imageUrl}
                        motif={anime.posterMotif}
                        title={anime.title}
                        aspectClass="aspect-[3/4]"
                      />
                    </button>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectAnime(anime.id)}
                        className="text-left block w-full"
                      >
                        <h3 className="font-editorial text-lg font-semibold text-[#F5EFE6] hover:text-[#E6B88A] truncate">
                          {anime.title}
                        </h3>
                      </button>
                      <p className="text-[11px] font-mono text-[#B39B83] truncate">
                        Score {anime.score.toFixed(1)} · Pop {anime.popularity ?? Math.round(anime.score * 10)} ·{' '}
                        {anime.hindiDubStatus === 'Available' ? 'Hindi Dub Available' : anime.hindiDubStatus}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleBookmark(anime.id)}
                    aria-label={saved ? `Remove ${anime.title} from favourites` : `Save ${anime.title} to favourites`}
                    className={`min-h-[40px] min-w-[40px] shrink-0 inline-flex items-center justify-center rounded-xl border ${
                      saved
                        ? 'border-[#C88A55] bg-[#C88A55] text-[#160F0C]'
                        : 'border-[#F5EFE6]/15 bg-[#221712] text-[#F5EFE6]'
                    }`}
                  >
                    <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Preserved Curated Editorial Mood Collections */}
      <section className="space-y-6 pt-4 border-t border-[#F5EFE6]/10">
        <div>
          <p className="text-xs font-mono text-[#C88A55]">Editorial Flights</p>
          <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
            Curated Mood Collections
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {moods.map((mood) => (
            <button
              key={mood}
              type="button"
              onClick={() => setSelectedMood(mood)}
              className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                selectedMood === mood
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'border border-[#F5EFE6]/15 bg-[#201510] text-[#E6D9C7] hover:border-[#C88A55]'
              }`}
            >
              {mood}
            </button>
          ))}
        </div>

        <div className="space-y-10">
          {(() => {
            const renderedCollections = filteredCollections
              .map((collection) => {
                const explicitIds = new Set(collection.animeIds);
                const flaggedForMood = publishedCatalog.filter(
                  (a) =>
                    a.isRecommended &&
                    (a.recommendedMood || 'Hindi Dub Gateways') === collection.mood &&
                    !explicitIds.has(a.id)
                );
                const items: AnimeItem[] = [
                  ...collection.animeIds
                    .map((id) => publishedCatalog.find((a) => a.id === id))
                    .filter((x): x is AnimeItem => Boolean(x)),
                  ...flaggedForMood,
                ].filter(
                  (a) => !dislikedAnimeIds.includes(a.id) && (!hindiDubOnly || a.hindiDubStatus === 'Available')
                );

                if (items.length === 0) return null;

                return (
                  <section
                    key={collection.id}
                    className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 sm:p-8 space-y-6"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#F5EFE6]/10 pb-5">
                      <div>
                        <p className="text-xs font-mono text-[#C88A55]">
                          {collection.mood} · Curated by {collection.curator}
                        </p>
                        <h3 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                          {collection.title}
                        </h3>
                        <p className="mt-2 max-w-2xl text-sm text-[#C7B5A1]">
                          {collection.description}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((anime) => (
                        <AnimeCard
                          key={anime.id}
                          anime={anime}
                          onSelect={onSelectAnime}
                          isBookmarked={bookmarks.includes(anime.id)}
                          onToggleBookmark={onToggleBookmark}
                        />
                      ))}
                    </div>
                  </section>
                );
              })
              .filter(Boolean);

            if (renderedCollections.length === 0) {
              return (
                <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-8 text-center space-y-3">
                  <p className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                    No Mood Collection Titles Match Active Filters
                  </p>
                  <p className="text-sm text-[#C7B5A1]">
                    Try switching back to “All” moods or turning off “Hindi Dubs Available Only” at the top.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedMood('All')}
                    className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
                  >
                    Show All Moods
                  </button>
                </div>
              );
            }

            return renderedCollections;
          })()}
        </div>
      </section>
    </div>
  );
};

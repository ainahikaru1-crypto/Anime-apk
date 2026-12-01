import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Calendar,
  Compass,
  Film,
  Layers,
  Mail,
  MessageSquare,
  Mic,
  Newspaper,
  Search,
  Sparkles,
  Tv,
  Building2,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { PageRoute } from '../types';
import { AnimeCard } from '../components/AnimeCard';
import { ArtworkCard } from '../components/ArtworkCard';
import { AuthSection } from '../components/AuthSection';
import { AdPlacement } from '../components/AdPlacement';

interface HomePageProps {
  onNavigate: (page: PageRoute) => void;
  onSelectAnime: (id: string) => void;
  onSearchToDirectory: (query: string) => void;
  onSelectNews: (id: string) => void;
  bookmarks: string[];
  onToggleBookmark: (id: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  onSelectAnime,
  onSearchToDirectory,
  onSelectNews,
  bookmarks,
  onToggleBookmark,
}) => {
  const { data } = useKairoData();
  const [heroQuery, setHeroQuery] = useState('');

  const publishedCatalog = useMemo(
    () => data.animeCatalog.filter((a) => a.published !== false),
    [data.animeCatalog]
  );

  const trendingAnime = useMemo(() => {
    const featuredIds = data.homepageBanner.featuredAnimeIds;
    const pinned = featuredIds
      .map((id) => publishedCatalog.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
    const explicitlyTrending = publishedCatalog.filter(
      (a) => a.isTrending && !featuredIds.includes(a.id)
    );
    const combined = [...pinned, ...explicitlyTrending];
    if (combined.length >= 4) return combined.slice(0, 4);
    const extras = publishedCatalog.filter(
      (a) => a.status !== 'Upcoming' && !a.isUpcoming && !combined.some((c) => c.id === a.id)
    );
    return [...combined, ...extras].slice(0, 4);
  }, [publishedCatalog, data.homepageBanner.featuredAnimeIds]);

  const upcomingAnime = useMemo(
    () => publishedCatalog.filter((a) => a.status === 'Upcoming' || a.isUpcoming),
    [publishedCatalog]
  );

  const liveSearchMatches = useMemo(() => {
    const q = heroQuery.trim().toLowerCase();
    if (!q) return null;
    const animeMatches = publishedCatalog.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.japaneseTitle.toLowerCase().includes(q) ||
        a.genres.some((g) => g.toLowerCase().includes(q)) ||
        (a.hindiTitle && a.hindiTitle.toLowerCase().includes(q))
    ).slice(0, 4);
    const actorMatches = data.voiceActors.filter((v) =>
      v.name.toLowerCase().includes(q) || v.city.toLowerCase().includes(q)
    ).slice(0, 2);
    const newsMatches = data.newsArticles.filter((n) =>
      n.title.toLowerCase().includes(q)
    ).slice(0, 2);

    return { animeMatches, actorMatches, newsMatches };
  }, [heroQuery, publishedCatalog, data.voiceActors, data.newsArticles]);

  const leadNews = data.newsArticles[0];
  const secondaryNews = data.newsArticles.slice(1, 4);

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (heroQuery.trim()) {
      onSearchToDirectory(heroQuery.trim());
    } else {
      onNavigate('directory');
    }
  };

  return (
    <div className="space-y-16 sm:space-y-24 pb-20">
      {/* 2. Large Anime Hero Banner */}
      <section className="relative overflow-hidden border-b border-[#F5EFE6]/10 bg-[#1B120E]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid gap-8 lg:grid-cols-12 items-stretch">
            {/* Editorial Copy + Functional Global Search */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
              <div className="space-y-5">
                <p className="text-xs font-mono tracking-wider text-[#C88A55]">
                  {data.homepageBanner.kicker}
                </p>

                <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-[#F5EFE6] leading-[1.08] [text-wrap:balance]">
                  {data.homepageBanner.headline}
                </h1>

                <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#C7B5A1]">
                  {data.homepageBanner.subtitle}
                </p>

                {/* Functional Search Bar */}
                <form onSubmit={handleHeroSearchSubmit} className="relative pt-1">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8927B]" />
                      <input
                        type="search"
                        value={heroQuery}
                        onChange={(e) => setHeroQuery(e.target.value)}
                        placeholder="Search anime, Hindi dubs, genres, or voice actors..."
                        aria-label="Search anime catalog"
                        className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] pl-10 pr-4 py-3 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-xl bg-[#C88A55] px-5 py-3 text-sm font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors whitespace-nowrap shrink-0"
                    >
                      Search Catalog
                    </button>
                  </div>

                  {/* Live Search Results Dropdown */}
                  {liveSearchMatches && (
                    <div className="absolute left-0 right-0 z-30 mt-2 rounded-2xl border border-[#F5EFE6]/15 bg-[#221712] p-4 shadow-2xl">
                      {liveSearchMatches.animeMatches.length === 0 &&
                      liveSearchMatches.actorMatches.length === 0 &&
                      liveSearchMatches.newsMatches.length === 0 ? (
                        <p className="text-sm text-[#B39B83]">
                          No matches for “{heroQuery}”. Press Search Catalog to browse all titles.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {liveSearchMatches.animeMatches.length > 0 && (
                            <div>
                              <p className="text-[11px] font-mono text-[#C88A55] mb-1.5">Anime Titles</p>
                              <div className="space-y-1">
                                {liveSearchMatches.animeMatches.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => onSelectAnime(item.id)}
                                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-[#F5EFE6] hover:bg-[#F5EFE6]/8 transition-colors"
                                  >
                                    <span className="font-medium truncate">{item.title}</span>
                                    <span className="text-xs font-mono text-[#B39B83] shrink-0 ml-3">
                                      {item.hindiDubStatus}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {liveSearchMatches.actorMatches.length > 0 && (
                            <div>
                              <p className="text-[11px] font-mono text-[#C88A55] mb-1.5">Voice Actors</p>
                              {liveSearchMatches.actorMatches.map((actor) => (
                                <button
                                  key={actor.id}
                                  type="button"
                                  onClick={() => onNavigate('voice-actors')}
                                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-[#E6D9C7] hover:bg-[#F5EFE6]/8 transition-colors"
                                >
                                  <span>{actor.name}</span>
                                  <span className="text-xs text-[#B39B83]">{actor.city}</span>
                                </button>
                              ))}
                            </div>
                          )}

                          {liveSearchMatches.newsMatches.length > 0 && (
                            <div>
                              <p className="text-[11px] font-mono text-[#C88A55] mb-1.5">News</p>
                              {liveSearchMatches.newsMatches.map((n) => (
                                <button
                                  key={n.id}
                                  type="button"
                                  onClick={() => onSelectNews(n.id)}
                                  className="block w-full rounded-xl px-3 py-2 text-left text-sm text-[#E6D9C7] hover:bg-[#F5EFE6]/8 transition-colors truncate"
                                >
                                  {n.title}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </form>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('directory')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#9E6B43] px-5 py-3 text-sm font-semibold text-[#F5EFE6] hover:bg-[#B27A4E] transition-colors whitespace-nowrap"
                >
                  <span>Browse Anime Directory</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('hindi-dubs')}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#F5EFE6]/18 bg-[#261A14] px-5 py-3 text-sm font-medium text-[#F5EFE6] hover:border-[#C88A55] transition-colors whitespace-nowrap"
                >
                  <span>Hindi Dub Tracker</span>
                </button>
              </div>
            </div>

            {/* Hero Original Illustration */}
            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] sm:min-h-[380px] rounded-3xl overflow-hidden border border-[#F5EFE6]/12 bg-[#160F0C]">
                <img
                  src={data.homepageBanner.heroImageUrl}
                  alt="Kairo Anime India rooftop cafe overlooking twilight monsoon skyline"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  fetchPriority="high"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160F0C]/90 via-[#160F0C]/20 to-transparent" />
                <div className="absolute inset-x-5 bottom-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#E6B88A]">Original Feature Artwork</p>
                    <p className="font-editorial text-xl sm:text-2xl font-semibold text-[#F5EFE6]">
                      {data.homepageBanner.heroCaptionTitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const spotlightTarget =
                        publishedCatalog.find(
                          (a) => a.id === data.homepageBanner.heroSpotlightAnimeId
                        ) || publishedCatalog[0];
                      if (spotlightTarget) {
                        onSelectAnime(spotlightTarget.id);
                      } else {
                        onNavigate('directory');
                      }
                    }}
                    className="self-start sm:self-auto rounded-xl bg-[#160F0C]/85 border border-[#C88A55]/50 px-3.5 py-2 text-xs font-medium text-[#F5EFE6] hover:bg-[#C88A55] hover:text-[#160F0C] transition-colors whitespace-nowrap"
                  >
                    Read Lead Spotlight
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column summary strip below hero split */}
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[#F5EFE6]/10 pt-6">
            {[
              { label: 'Curated Directory', value: `${publishedCatalog.length} Featured Series & Films`, page: 'directory' as PageRoute },
              { label: 'Active Hindi Dubs', value: `${data.hindiDubs.length} Tracked Productions`, page: 'hindi-dubs' as PageRoute },
              { label: 'Indian Dubbing Hubs', value: 'Mumbai · Delhi · Bengaluru · Hyd', page: 'studios' as PageRoute },
              { label: 'Weekly Schedule', value: 'Synchronized to IST Timings', page: 'calendar' as PageRoute },
            ].map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={() => onNavigate(stat.page)}
                className="rounded-2xl border border-[#F5EFE6]/8 bg-[#221712]/70 px-4 py-3.5 text-left hover:border-[#C88A55]/45 transition-colors"
              >
                <div className="text-xs font-mono text-[#C88A55]">{stat.label}</div>
                <div className="mt-1 text-sm font-medium text-[#F5EFE6] truncate">{stat.value}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Trending Anime */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">Seasonal Pulse</p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
              Trending Anime in India
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('directory')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E6B88A] hover:text-[#F5EFE6] transition-colors self-start sm:self-auto"
          >
            <span>View Full Directory</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {trendingAnime.length === 0 ? (
          <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-8 text-center text-sm text-[#C7B5A1]">
            No published anime titles are currently featured. Visit the Directory or Admin Dashboard to add titles.
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {trendingAnime.map((anime) => (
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
      </section>

      {/* Free-tier Sponsored Placement (Hidden automatically for Basic/Plus/Pro members) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <AdPlacement placement="home" onNavigate={onNavigate} />
      </section>

      {/* 4. Latest Anime News */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">Editorial Newsroom</p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
              Latest Anime News
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('news')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E6B88A] hover:text-[#F5EFE6] transition-colors self-start sm:self-auto"
          >
            <span>All News & Dispatches</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {!leadNews ? (
          <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-8 text-center text-sm text-[#C7B5A1]">
            No editorial dispatches published yet. Check back soon for Hindi dub and theatrical updates.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 items-stretch">
            {/* Lead Story */}
            <article className="lg:col-span-7 group rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] overflow-hidden flex flex-col justify-between hover:border-[#C88A55]/45 transition-colors">
              <button
                type="button"
                onClick={() => onSelectNews(leadNews.id)}
                className="text-left flex-1 flex flex-col"
              >
                <ArtworkCard
                  imageUrl={leadNews.imageUrl}
                  motif={leadNews.posterMotif}
                  title={leadNews.title}
                  aspectClass="aspect-[16/9]"
                />
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
                      <span>{leadNews.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{leadNews.publishedAt}</span>
                      <span aria-hidden="true">·</span>
                      <span>{leadNews.readTime}</span>
                    </div>
                    <h3 className="mt-2.5 font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6] leading-snug group-hover:text-[#E6B88A] transition-colors">
                      {leadNews.title}
                    </h3>
                    <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#C7B5A1]">
                      {leadNews.summary}
                    </p>
                  </div>
                  <p className="mt-5 text-xs text-[#A8927B]">
                    By {leadNews.author} · {leadNews.authorRole}
                  </p>
                </div>
              </button>
            </article>

            {/* Secondary News Stack */}
            <div className="lg:col-span-5 flex flex-col gap-4 justify-between">
              {secondaryNews.map((article) => (
                <article
                  key={article.id}
                  className="flex-1 rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-5 hover:border-[#C88A55]/45 transition-colors flex flex-col justify-between"
                >
                  <button
                    type="button"
                    onClick={() => onSelectNews(article.id)}
                    className="text-left block w-full"
                  >
                    <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
                      <span>{article.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{article.publishedAt}</span>
                    </div>
                    <h3 className="mt-2 font-editorial text-xl font-semibold text-[#F5EFE6] hover:text-[#E6B88A] transition-colors leading-snug">
                      {article.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#C7B5A1] line-clamp-2">
                      {article.summary}
                    </p>
                  </button>
                  <div className="mt-3 pt-3 border-t border-[#F5EFE6]/8 flex items-center justify-between text-xs text-[#A8927B]">
                    <span>{article.author}</span>
                    <span className="font-mono">{article.readTime}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 5. Hindi Dub Updates */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 sm:p-8 lg:p-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-mono text-[#C88A55]">Localization Desk</p>
              <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
                Hindi Dub Updates
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-[#C7B5A1]">
                Episode counts, voice leads, and verified IST release schedules across India’s licensed streaming platforms.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('hindi-dubs')}
              className="rounded-xl bg-[#C88A55] px-4 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors whitespace-nowrap self-start sm:self-auto"
            >
              Open Full Dub Tracker
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.hindiDubs.filter((d) => d.published !== false).slice(0, 6).map((dub) => {
              const pct = dub.totalEpisodes > 0 ? Math.round((dub.episodesDubbed / dub.totalEpisodes) * 100) : 0;
              return (
                <div
                  key={dub.id}
                  className="rounded-2xl border border-[#F5EFE6]/10 bg-[#17100C] p-5 flex flex-col justify-between hover:border-[#C88A55]/45 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#C88A55]">
                      <span>{dub.platform}</span>
                      <span className="tabular-nums">
                        {dub.episodesDubbed}/{dub.totalEpisodes} Ep
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectAnime(dub.animeId)}
                      className="mt-2 text-left block"
                    >
                      <h3 className="font-editorial text-xl font-semibold text-[#F5EFE6] hover:text-[#E6B88A] transition-colors">
                        {dub.animeTitle}
                      </h3>
                    </button>
                    <p className="text-xs text-[#B39B83] mt-0.5">{dub.hindiTitle}</p>
                    <p className="mt-3 text-xs text-[#D6C6B4]">
                      Studio: <span className="text-[#F5EFE6]">{dub.dubbingStudio}</span>
                    </p>
                    <p className="mt-1 text-xs text-[#C7B5A1]">
                      Lead Cast: {dub.leadCast.length > 0 ? dub.leadCast.join(', ') : 'Unconfirmed'}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#F5EFE6]/8">
                    <div className="flex items-center justify-between text-xs text-[#C7B5A1] mb-1.5">
                      <span>{dub.status}</span>
                      <span className="font-mono tabular-nums">{dub.releaseSchedule}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#2E2018] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C88A55]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Upcoming Anime */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">Winter & Spring 2027 Slate</p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
              Upcoming Anime
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E6B88A] hover:text-[#F5EFE6] transition-colors self-start sm:self-auto"
          >
            <span>See Release Calendar</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {upcomingAnime.length === 0 ? (
          <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-8 text-center text-sm text-[#C7B5A1]">
            No upcoming anime scheduled right now. View the full Release Calendar for confirmed IST dates.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {upcomingAnime.map((anime) => {
              const saved = bookmarks.includes(anime.id);
              return (
                <article
                  key={anime.id}
                  className="group rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] overflow-hidden flex flex-col justify-between hover:border-[#C88A55]/45 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectAnime(anime.id)}
                    className="text-left block w-full"
                  >
                    <ArtworkCard
                      imageUrl={anime.imageUrl}
                      motif={anime.posterMotif}
                      title={anime.title}
                      aspectClass="aspect-[4/3]"
                    />
                    <div className="p-5">
                      <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
                        <span>{anime.season}</span>
                        <span aria-hidden="true">·</span>
                        <span>{anime.hindiDubStatus}</span>
                      </div>
                      <h3 className="mt-1.5 font-editorial text-2xl font-semibold text-[#F5EFE6] group-hover:text-[#E6B88A] transition-colors">
                        {anime.title}
                      </h3>
                      <p className="mt-2 text-sm text-[#C7B5A1] line-clamp-2">{anime.tagline}</p>
                    </div>
                  </button>
                  <div className="px-5 pb-5 pt-3 border-t border-[#F5EFE6]/8 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#B39B83] truncate">
                      {anime.legalPlatforms.join(' · ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(anime.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors shrink-0 ${
                        saved
                          ? 'bg-[#C88A55] text-[#160F0C]'
                          : 'border border-[#F5EFE6]/15 bg-[#18100C] text-[#F5EFE6] hover:border-[#C88A55]'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} />
                      <span>{saved ? 'Saved' : 'Remind Me'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 7. Anime Recommendations */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">Curated Pairings</p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
              Anime Recommendations
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('recommendations')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E6B88A] hover:text-[#F5EFE6] transition-colors self-start sm:self-auto"
          >
            <span>Explore Mood Finder</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {data.recommendations.map((rec) => {
            const explicitIds = new Set(rec.animeIds);
            const matchingRecommended = publishedCatalog.filter(
              (a) => a.isRecommended && (a.recommendedMood || 'Hindi Dub Gateways') === rec.mood && !explicitIds.has(a.id)
            );
            const titles = [
              ...rec.animeIds
                .map((id) => publishedCatalog.find((a) => a.id === id))
                .filter((a): a is NonNullable<typeof a> => Boolean(a)),
              ...matchingRecommended,
            ];
            return (
              <div
                key={rec.id}
                className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-6 flex flex-col justify-between hover:border-[#C88A55]/45 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#C88A55]">
                    <span>{rec.mood}</span>
                    <span>Curated by {rec.curator}</span>
                  </div>
                  <h3 className="mt-2 font-editorial text-2xl font-semibold text-[#F5EFE6]">
                    {rec.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#C7B5A1]">
                    {rec.description}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 pt-4 border-t border-[#F5EFE6]/8">
                  {titles.map((t) =>
                    t ? (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectAnime(t.id)}
                        className="rounded-xl border border-[#F5EFE6]/15 bg-[#18100C] px-3 py-1.5 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55] hover:text-[#F5EFE6] transition-colors"
                      >
                        {t.title}
                      </button>
                    ) : null
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 8. Quick Links */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-xs font-mono text-[#C88A55]">Explore Every Desk</p>
          <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
            Quick Links Across Kairo
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Anime Directory', desc: 'Filter all curated series & films', page: 'directory' as PageRoute, icon: Compass },
            { label: 'Hindi Dub Tracker', desc: 'Live episode & platform progress', page: 'hindi-dubs' as PageRoute, icon: Tv },
            { label: 'Voice Actors', desc: 'Indian vocal artists & roles', page: 'voice-actors' as PageRoute, icon: Mic },
            { label: 'Dubbing Studios', desc: 'Mumbai, Delhi & Bengaluru booths', page: 'studios' as PageRoute, icon: Building2 },
            { label: 'Anime Calendar', desc: 'Weekly IST broadcast timings', page: 'calendar' as PageRoute, icon: Calendar },
            { label: 'Recommendations', desc: 'Curated tasting notes by mood', page: 'recommendations' as PageRoute, icon: Sparkles },
            { label: 'Anime News', desc: 'Theatrical & industry dispatches', page: 'news' as PageRoute, icon: Newspaper },
            { label: 'Community & Contact', desc: 'Chapter threads & news tips', page: 'community' as PageRoute, icon: MessageSquare },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.page)}
                className="group flex items-start gap-3.5 rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-4 text-left hover:border-[#C88A55]/60 hover:bg-[#2A1C16] transition-colors"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C88A55]/15 text-[#C88A55] group-hover:bg-[#C88A55] group-hover:text-[#160F0C] transition-colors">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F5EFE6]">{item.label}</div>
                  <div className="mt-0.5 text-xs text-[#B39B83] line-clamp-1">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] px-5 py-4">
          <div className="flex items-center gap-3 text-sm text-[#D6C6B4]">
            <Layers className="h-4 w-4 text-[#C88A55] shrink-0" />
            <span>Compare Basic, Plus, and Pro membership tiers for ad-free reading and custom profile themes.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('membership')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Membership Plans</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#9E6B43] px-4 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#B27A4E] transition-colors whitespace-nowrap"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Contact Editorial Desk</span>
            </button>
          </div>
        </div>
      </section>

      {/* 9. Login and Signup */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" id="membership">
        <AuthSection onNavigate={onNavigate} />
      </section>
    </div>
  );
};

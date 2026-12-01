import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellRing,
  CheckCircle2,
  ExternalLink,
  Search,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import type { HindiDubCategoryStatus, HindiDubEntry, PageRoute } from '../types';
import { PageHeader } from '../components/PageHeader';
import { ArtworkCard } from '../components/ArtworkCard';
import { sanitizeExternalUrl } from '../utils/urlSafety';

interface HindiDubTrackerPageProps {
  onSelectAnime: (id: string) => void;
  onSelectDub: (dubId: string) => void;
  onNavigate: (page: PageRoute) => void;
}

const CATEGORY_TABS: { value: 'All' | HindiDubCategoryStatus; label: string }[] = [
  { value: 'All', label: 'All Titles' },
  { value: 'Released', label: 'Hindi Dub Released' },
  { value: 'Upcoming', label: 'Hindi Dub Upcoming' },
  { value: 'Announced', label: 'Hindi Dub Announced' },
  { value: 'In Production', label: 'Hindi Dub In Production' },
  { value: 'Unconfirmed', label: 'Hindi Dub Unconfirmed' },
];

export const HindiDubTrackerPage: React.FC<HindiDubTrackerPageProps> = ({
  onSelectAnime,
  onSelectDub,
  onNavigate,
}) => {
  const { data, user, followedDubIds, toggleFollowDub } = useKairoData();
  const [query, setQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | HindiDubCategoryStatus>('All');
  const [verificationFilter, setVerificationFilter] = useState<'All' | 'Verified' | 'Unverified'>('All');
  const [onlyFollowing, setOnlyFollowing] = useState(false);
  const [followNotice, setFollowNotice] = useState<string>('');

  const publishedDubs = useMemo(
    () => data.hindiDubs.filter((entry) => entry.published !== false),
    [data.hindiDubs]
  );

  const platforms = [
    'All',
    'Crunchyroll India',
    'Netflix India',
    'Sony YAY!',
    'Muse India',
    'Cartoon Network India',
    'TBA',
  ];

  const animeLookup = useMemo(() => {
    const map = new Map(data.animeCatalog.map((a) => [a.id, a]));
    return map;
  }, [data.animeCatalog]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: publishedDubs.length,
      Released: 0,
      Upcoming: 0,
      Announced: 0,
      'In Production': 0,
      Unconfirmed: 0,
    };
    publishedDubs.forEach((entry) => {
      counts[entry.status] = (counts[entry.status] || 0) + 1;
    });
    return counts;
  }, [publishedDubs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publishedDubs.filter((entry) => {
      if (platformFilter !== 'All' && entry.platform !== platformFilter) return false;
      if (statusFilter !== 'All' && entry.status !== statusFilter) return false;
      const isVerified =
        entry.status !== 'Unconfirmed' && entry.verificationStatus !== 'Unverified';
      if (verificationFilter === 'Verified' && !isVerified) return false;
      if (verificationFilter === 'Unverified' && isVerified) return false;
      if (onlyFollowing && !followedDubIds.includes(entry.id)) return false;

      if (q) {
        const linkedAnime = animeLookup.get(entry.animeId);
        const synopsisText = entry.synopsis || linkedAnime?.synopsis || '';
        const verifiedCastNames = (entry.voiceActorCredits || [])
          .filter((c) => c.verified)
          .map((c) => `${c.actorName} ${c.character}`)
          .join(' ');
        const hay = `${entry.animeTitle} ${entry.hindiTitle} ${linkedAnime?.japaneseTitle || ''} ${entry.dubbingStudio} ${entry.leadCast.join(' ')} ${verifiedCastNames} ${synopsisText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    publishedDubs,
    query,
    platformFilter,
    statusFilter,
    verificationFilter,
    onlyFollowing,
    followedDubIds,
    animeLookup,
  ]);

  const handleToggleFollow = async (dub: HindiDubEntry) => {
    const wasFollowing = followedDubIds.includes(dub.id);
    await toggleFollowDub(dub.id);
    setFollowNotice(
      wasFollowing
        ? `Stopped following Hindi dub updates for ${dub.animeTitle}.`
        : user
          ? `Following ${dub.animeTitle} — updates saved to your Kairo profile${
              user.notificationPrefs?.hindiDubAlerts ? ' (Hindi dub alerts active).' : '.'
            }`
          : `Following ${dub.animeTitle} on this device. Sign in to sync alert preferences across devices.`
    );
    window.setTimeout(() => setFollowNotice(''), 4000);
  };

  const resetFilters = () => {
    setQuery('');
    setPlatformFilter('All');
    setStatusFilter('All');
    setVerificationFilter('All');
    setOnlyFollowing(false);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
      <PageHeader
        kicker="Verified Hindi Localization Tracker"
        title="Hindi Dub Tracker"
        description="Track Hindi anime dubbing across Released, Upcoming, Announced, In Production, and Unconfirmed titles—with verified studio details, official source links, and confirmed release dates."
        onBackHome={onNavigate}
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('studios')}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/18 bg-[#241813] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              Dubbing Studios
            </button>
            <button
              type="button"
              onClick={() => onNavigate('voice-actors')}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/18 bg-[#241813] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              Voice Actors
            </button>
          </div>
        }
      />

      {followNotice && (
        <div className="rounded-2xl border border-[#C88A55]/45 bg-[#241813] px-4 py-3 text-xs sm:text-sm text-[#E6B88A] flex flex-wrap items-center justify-between gap-2">
          <span>{followNotice}</span>
          {!user && (
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="text-xs font-semibold text-[#F5EFE6] underline hover:text-[#E6B88A]"
            >
              Sign in to sync alerts
            </button>
          )}
        </div>
      )}

      {/* 5 Category Tabs + All */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Hindi dub status categories">
        {CATEGORY_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(tab.value)}
              className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap font-mono tabular-nums ${
                active
                  ? 'bg-[#C88A55] text-[#160F0C] font-semibold'
                  : 'border border-[#F5EFE6]/15 bg-[#201510] text-[#E6D9C7] hover:border-[#C88A55]'
              }`}
            >
              {tab.label} ({statusCounts[tab.value] ?? 0})
            </button>
          );
        })}
      </div>

      {/* Search, Platform, Verification & Following Filters */}
      <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-4 sm:p-5 space-y-3">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8927B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search anime title, studio, voice actor, or synopsis..."
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] pl-10 pr-4 py-2 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              aria-label="Filter by streaming platform"
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              {platforms.map((p) => (
                <option key={p} value={p}>
                  Platform: {p}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={verificationFilter}
              onChange={(e) =>
                setVerificationFilter(e.target.value as 'All' | 'Verified' | 'Unverified')
              }
              aria-label="Filter by verification status"
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            >
              <option value="All">Source: All</option>
              <option value="Verified">Verified Only</option>
              <option value="Unverified">Unconfirmed</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => setOnlyFollowing((v) => !v)}
              className={`w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors font-mono tabular-nums ${
                onlyFollowing
                  ? 'border-[#C88A55] bg-[#C88A55] text-[#160F0C]'
                  : 'border-[#F5EFE6]/15 bg-[#150E0B] text-[#E6D9C7] hover:border-[#C88A55]'
              }`}
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>Following ({followedDubIds.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tracker List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-10 text-center space-y-3">
          <p className="font-editorial text-2xl text-[#F5EFE6]">No Hindi dub entries match these filters.</p>
          <p className="text-sm text-[#B39B83]">
            Try clearing your search or switching status categories.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C]"
          >
            Reset Tracker Filters
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((dub) => {
            const linkedAnime = animeLookup.get(dub.animeId);
            const posterUrl = dub.imageUrl || linkedAnime?.imageUrl;
            const posterMotif = dub.posterMotif || linkedAnime?.posterMotif || 'lantern';
            const synopsis =
              dub.synopsis ||
              linkedAnime?.synopsis ||
              'Official Hindi localization tracking details for this title.';
            const pct =
              dub.totalEpisodes > 0
                ? Math.round((dub.episodesDubbed / dub.totalEpisodes) * 100)
                : 0;
            const isVerifiedEntry =
              dub.status !== 'Unconfirmed' && dub.verificationStatus !== 'Unverified';
            const verifiedCredits = (dub.voiceActorCredits || []).filter((c) => c.verified);
            const hasVerifiedCast =
              isVerifiedEntry &&
              Boolean(dub.castVerified) &&
              (verifiedCredits.length > 0 || dub.leadCast.length > 0);
            const isFollowing = followedDubIds.includes(dub.id);

            return (
              <article
                key={dub.id}
                className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-5 sm:p-6 hover:border-[#C88A55]/45 transition-colors"
              >
                <div className="grid gap-6 lg:grid-cols-12 items-start">
                  {/* Poster */}
                  <div className="sm:w-36 lg:w-full lg:col-span-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectDub(dub.id)}
                      className="block w-32 sm:w-36 lg:w-full text-left group"
                      aria-label={`Open Hindi dub details for ${dub.animeTitle}`}
                    >
                      <ArtworkCard
                        imageUrl={posterUrl}
                        motif={posterMotif}
                        title={dub.animeTitle}
                        aspectClass="aspect-[3/4]"
                        className="rounded-2xl group-hover:opacity-90 transition-opacity"
                      />
                    </button>
                  </div>

                  {/* Main Metadata & Synopsis */}
                  <div className="lg:col-span-6 space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono">
                      <span className="text-[#C88A55] font-semibold">
                        Hindi Dub {dub.status}
                      </span>
                      <span aria-hidden="true" className="text-[#7D6652]">·</span>
                      <span className="text-[#D6C6B4]">{dub.platform}</span>
                      <span aria-hidden="true" className="text-[#7D6652]">·</span>
                      {isVerifiedEntry ? (
                        <span className="inline-flex items-center gap-1 text-[#A8D5A3]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Verified Info</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#E89B74]">
                          <AlertCircle className="h-3.5 w-3.5" />
                          <span>Unverified / No Official Source</span>
                        </span>
                      )}
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectDub(dub.id)}
                        className="text-left block"
                      >
                        <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6] hover:text-[#E6B88A] transition-colors">
                          {dub.animeTitle}
                        </h2>
                      </button>
                      <p className="text-xs text-[#B39B83] mt-0.5">{dub.hindiTitle}</p>
                    </div>

                    <p className="text-sm text-[#D6C6B4] leading-relaxed line-clamp-3">
                      {synopsis}
                    </p>

                    <div className="grid gap-2 sm:grid-cols-2 pt-1 text-xs">
                      <div>
                        <span className="text-[#A8927B]">Dubbing Studio: </span>
                        {dub.studioVerified && dub.status !== 'Unconfirmed' ? (
                          <button
                            type="button"
                            onClick={() => onNavigate('studios')}
                            className="text-[#F5EFE6] hover:text-[#E6B88A] hover:underline font-medium"
                          >
                            {dub.dubbingStudio}
                          </button>
                        ) : (
                          <span className="text-[#E89B74]">
                            {dub.dubbingStudio || 'Unconfirmed / TBA'}
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="text-[#A8927B]">Hindi Voice Cast: </span>
                        {hasVerifiedCast ? (
                          <button
                            type="button"
                            onClick={() => onNavigate('voice-actors')}
                            className="text-[#E6D9C7] hover:text-[#E6B88A] hover:underline text-left"
                          >
                            {verifiedCredits.length > 0
                              ? verifiedCredits.map((c) => c.actorName).join(', ')
                              : dub.leadCast.join(', ')}
                          </button>
                        ) : (
                          <span className="text-[#B39B83] italic">
                            Not yet officially confirmed
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="text-[#A8927B]">Official Announcement: </span>
                        <span className="text-[#F5EFE6] font-mono tabular-nums">
                          {dub.officialAnnouncementDate || 'Not officially announced'}
                        </span>
                      </div>

                      <div>
                        <span className="text-[#A8927B]">Expected Release: </span>
                        {dub.expectedReleaseConfirmed && dub.expectedReleaseDate ? (
                          <span className="text-[#A8D5A3] font-mono tabular-nums">
                            {dub.expectedReleaseDate}
                          </span>
                        ) : (
                          <span className="text-[#B39B83] font-mono">
                            {dub.expectedReleaseDate
                              ? `${dub.expectedReleaseDate} (Tentative)`
                              : 'Unconfirmed'}
                          </span>
                        )}
                      </div>
                    </div>

                    {(() => {
                      const safeSourceUrl = sanitizeExternalUrl(dub.officialSourceUrl);
                      if (!safeSourceUrl) return null;
                      return (
                        <div className="pt-1">
                          <a
                            href={safeSourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs text-[#C88A55] hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>{dub.officialSourceLabel || 'Official Announcement Source'}</span>
                          </a>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Progress & Actions */}
                  <div className="lg:col-span-4 space-y-4 rounded-2xl border border-[#F5EFE6]/8 bg-[#17100C] p-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className="text-[#E6B88A]">
                          {dub.episodesDubbed} / {dub.totalEpisodes} Episodes Dubbed
                        </span>
                        <span className="text-[#B39B83]">{pct}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#2B1D16] overflow-hidden">
                        <div className="h-full rounded-full bg-[#C88A55]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-xs font-mono text-[#A8927B]">{dub.releaseSchedule}</div>
                      <div className="text-xs text-[#B39B83]">{dub.audioQualityNote}</div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onSelectDub(dub.id)}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors whitespace-nowrap"
                      >
                        View Dub Details
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleFollow(dub)}
                        aria-pressed={isFollowing}
                        className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                          isFollowing
                            ? 'border-[#C88A55] bg-[#2C1D15] text-[#E6B88A]'
                            : 'border-[#F5EFE6]/15 bg-[#201510] text-[#E6D9C7] hover:border-[#C88A55]'
                        }`}
                      >
                        {isFollowing ? (
                          <BellRing className="h-3.5 w-3.5 text-[#C88A55]" />
                        ) : (
                          <Bell className="h-3.5 w-3.5 text-[#C88A55]" />
                        )}
                        <span>{isFollowing ? 'Following' : 'Follow Updates'}</span>
                      </button>
                    </div>

                    {linkedAnime && (
                      <button
                        type="button"
                        onClick={() => onSelectAnime(linkedAnime.id)}
                        className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/12 bg-[#130D0A] px-3.5 py-2 text-xs font-medium text-[#D6C6B4] hover:border-[#C88A55] hover:text-[#F5EFE6] transition-colors"
                      >
                        Open Anime Page
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  BellRing,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Mic,
  Tv,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import type { PageRoute } from '../types';
import { ArtworkCard } from '../components/ArtworkCard';
import { sanitizeExternalUrl } from '../utils/urlSafety';

interface HindiDubDetailsPageProps {
  dubId: string;
  onNavigate: (page: PageRoute) => void;
  onSelectAnime: (animeId: string) => void;
}

export const HindiDubDetailsPage: React.FC<HindiDubDetailsPageProps> = ({
  dubId,
  onNavigate,
  onSelectAnime,
}) => {
  const { data, user, adminToken, followedDubIds, toggleFollowDub } = useKairoData();
  const [followNotice, setFollowNotice] = useState('');

  const dub = data.hindiDubs.find(
    (entry) => entry.id === dubId && (adminToken || entry.published !== false)
  );

  if (!dub) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center space-y-4">
        <p className="text-xs font-mono text-[#C88A55]">Hindi Dub Record Unavailable</p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
          Hindi Dub Entry Not Found
        </h1>
        <p className="text-sm text-[#B39B83]">
          This localization entry may be unpublished or removed. Return to the Hindi Dub Tracker to browse active releases.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('hindi-dubs')}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Hindi Dub Tracker</span>
        </button>
      </div>
    );
  }

  const linkedAnime = data.animeCatalog.find((a) => a.id === dub.animeId);
  const studioDetails = data.dubbingStudios.find(
    (s) => s.id === dub.dubbingStudioId || s.name.toLowerCase() === dub.dubbingStudio.toLowerCase()
  );

  const posterUrl = dub.imageUrl || linkedAnime?.imageUrl;
  const posterMotif = dub.posterMotif || linkedAnime?.posterMotif || 'lantern';
  const synopsis =
    dub.synopsis ||
    linkedAnime?.synopsis ||
    'Localization progress and verified Hindi audio credits for this title.';

  const isVerifiedEntry =
    dub.status !== 'Unconfirmed' && dub.verificationStatus !== 'Unverified';
  const pct =
    dub.totalEpisodes > 0 ? Math.round((dub.episodesDubbed / dub.totalEpisodes) * 100) : 0;

  const credits = (dub.voiceActorCredits || []).filter((c) => c.actorName.trim());
  const verifiedCredits = credits.filter((c) => c.verified);
  const displayCredits =
    isVerifiedEntry && dub.castVerified
      ? verifiedCredits.length > 0
        ? verifiedCredits
        : dub.leadCast.map((actorName) => ({
            character: 'Lead Voice Role',
            actorName,
            verified: true,
          }))
      : [];

  const isFollowing = followedDubIds.includes(dub.id);

  const handleToggleFollow = async () => {
    const wasFollowing = isFollowing;
    await toggleFollowDub(dub.id);
    setFollowNotice(
      wasFollowing
        ? `Removed ${dub.animeTitle} from your followed Hindi dub updates.`
        : user
          ? `Following ${dub.animeTitle}. Alerts are tracked in your Kairo profile.`
          : `Following ${dub.animeTitle} on this device. Sign in to manage email alert preferences in your profile.`
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-10">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('hindi-dubs')}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-4 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55]"
        >
          <ArrowLeft className="h-4 w-4 text-[#C88A55]" />
          <span>Back to Hindi Dub Tracker</span>
        </button>

        {linkedAnime && (
          <button
            type="button"
            onClick={() => onSelectAnime(linkedAnime.id)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
          >
            <Tv className="h-4 w-4 text-[#C88A55]" />
            <span>View Full Anime Page</span>
          </button>
        )}
      </div>

      {/* Hero Split */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-4 max-w-xs mx-auto lg:max-w-none w-full">
          <ArtworkCard
            imageUrl={posterUrl}
            motif={posterMotif}
            title={dub.animeTitle}
            aspectClass="aspect-[3/4]"
            className="rounded-3xl"
          />
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono">
              <span className="text-[#C88A55] font-semibold">Hindi Dub {dub.status}</span>
              <span aria-hidden="true" className="text-[#7D6652]">·</span>
              <span className="text-[#D6C6B4]">{dub.platform}</span>
              <span aria-hidden="true" className="text-[#7D6652]">·</span>
              {isVerifiedEntry ? (
                <span className="inline-flex items-center gap-1 text-[#A8D5A3]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Officially Verified</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#E89B74]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>Unverified / Unconfirmed</span>
                </span>
              )}
            </div>

            <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#F5EFE6] leading-tight">
              {dub.animeTitle}
            </h1>
            <p className="text-sm text-[#C88A55]">
              {dub.hindiTitle}
              {linkedAnime?.japaneseTitle ? ` · ${linkedAnime.japaneseTitle}` : ''}
            </p>
          </div>

          {/* Honest Verification Banner */}
          <div
            className={`rounded-2xl border p-4 flex items-start gap-3 ${
              isVerifiedEntry
                ? 'border-[#A8D5A3]/25 bg-[#1B1F19]'
                : 'border-[#E89B74]/35 bg-[#2B1814]'
            }`}
          >
            {isVerifiedEntry ? (
              <CheckCircle2 className="h-5 w-5 text-[#A8D5A3] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-5 w-5 text-[#E89B74] shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 text-xs sm:text-sm">
              <div className="font-semibold text-[#F5EFE6]">
                {isVerifiedEntry
                  ? 'Verified Hindi Dubbing Information'
                  : 'Unverified / No Official Hindi Dub Confirmation Yet'}
              </div>
              <p className={isVerifiedEntry ? 'text-[#D6C6B4]' : 'text-[#E89B74]'}>
                {dub.verificationNote ||
                  (isVerifiedEntry
                    ? 'Details on this page match an official platform or studio announcement.'
                    : 'No distributor announcement, dubbing studio assignment, or voice actor credit has been confirmed yet.')}
              </p>
            </div>
          </div>

          <p className="text-base leading-relaxed text-[#E6D9C7]">{synopsis}</p>

          {/* Follow & Source Action Bar */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleToggleFollow}
              aria-pressed={isFollowing}
              className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
                isFollowing
                  ? 'border border-[#C88A55] bg-[#2C1D15] text-[#E6B88A]'
                  : 'bg-[#C88A55] text-[#160F0C] hover:bg-[#D99B66]'
              }`}
            >
              {isFollowing ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
              <span>{isFollowing ? 'Following Dub Updates' : 'Follow Dub Updates'}</span>
            </button>

            {(() => {
              const safeSourceUrl = sanitizeExternalUrl(dub.officialSourceUrl);
              if (!safeSourceUrl) return null;
              return (
                <a
                  href={safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#C88A55]/45 bg-[#201510] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C] transition-colors"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>{dub.officialSourceLabel || 'Official Announcement Source'}</span>
                </a>
              );
            })()}
          </div>

          {followNotice && (
            <div className="rounded-xl border border-[#C88A55]/35 bg-[#221712] px-4 py-2.5 text-xs text-[#E6B88A] flex flex-wrap items-center justify-between gap-2">
              <span>{followNotice}</span>
              {user && (
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="underline text-[#F5EFE6]"
                >
                  Manage Alerts in Profile
                </button>
              )}
            </div>
          )}

          {/* Key Schedule & Progress Box */}
          <dl className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-5">
            <div>
              <dt className="text-xs font-mono text-[#A8927B]">Official Announcement Date</dt>
              <dd className="mt-1 text-sm font-mono tabular-nums text-[#F5EFE6]">
                {dub.officialAnnouncementDate || 'Not officially announced'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-mono text-[#A8927B]">Expected Release Date</dt>
              <dd className="mt-1 text-sm font-mono tabular-nums">
                {dub.expectedReleaseConfirmed && dub.expectedReleaseDate ? (
                  <span className="text-[#A8D5A3]">{dub.expectedReleaseDate} (Confirmed)</span>
                ) : (
                  <span className="text-[#B39B83]">
                    {dub.expectedReleaseDate
                      ? `${dub.expectedReleaseDate} (Unconfirmed / Tentative)`
                      : 'Unconfirmed'}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-mono text-[#A8927B]">Episode Progress</dt>
              <dd className="mt-1 space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums text-[#F5EFE6]">
                  <span>
                    {dub.episodesDubbed} / {dub.totalEpisodes} Episodes
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#150E0B] overflow-hidden">
                  <div className="h-full rounded-full bg-[#C88A55]" style={{ width: `${pct}%` }} />
                </div>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-mono text-[#A8927B]">Release Schedule &amp; Audio</dt>
              <dd className="mt-1 text-sm text-[#F5EFE6]">{dub.releaseSchedule}</dd>
              <dd className="mt-0.5 text-xs text-[#B39B83]">{dub.audioQualityNote}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Dubbing Studio & Verified Voice Cast Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Dubbing Studio Info */}
        <section className="lg:col-span-5 rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
              <Building2 className="h-4 w-4" />
              <span>Dubbing Studio</span>
            </div>
            <span className="text-[11px] font-mono text-[#A8927B]">
              {dub.studioVerified && dub.status !== 'Unconfirmed' ? 'Verified' : 'Unconfirmed'}
            </span>
          </div>

          {dub.studioVerified && dub.status !== 'Unconfirmed' ? (
            <>
              <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                {dub.dubbingStudio}
              </h2>
              {studioDetails ? (
                <div className="space-y-2 text-sm text-[#D6C6B4]">
                  <p className="text-xs font-mono text-[#C88A55]">
                    {studioDetails.city} · Est. {studioDetails.founded} · {studioDetails.boothsCount} Recording Booths
                  </p>
                  <p className="leading-relaxed">{studioDetails.description}</p>
                </div>
              ) : (
                <p className="text-sm text-[#B39B83]">
                  Studio credited on official distributor localization materials.
                </p>
              )}
              <button
                type="button"
                onClick={() => onNavigate('studios')}
                className="min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
              >
                Explore Dubbing Studios Directory
              </button>
            </>
          ) : (
            <div className="space-y-2 text-sm text-[#B39B83]">
              <h2 className="font-editorial text-2xl font-semibold text-[#E89B74]">
                Studio Not Yet Confirmed
              </h2>
              <p className="leading-relaxed">
                No Indian dubbing studio has officially announced localization work for this title.
              </p>
            </div>
          )}
        </section>

        {/* Verified Hindi Voice Actor Credits */}
        <section className="lg:col-span-7 rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
              <Mic className="h-4 w-4" />
              <span>Hindi Voice Actor Credits</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('voice-actors')}
              className="text-xs text-[#E6B88A] hover:underline"
            >
              Browse Voice Actors Directory
            </button>
          </div>

          {displayCredits.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {displayCredits.map((credit, idx) => (
                <div
                  key={`${credit.character}-${credit.actorName}-${idx}`}
                  className="rounded-2xl border border-[#F5EFE6]/10 bg-[#150E0B] p-4 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#C88A55]">{credit.character}</span>
                    {credit.verified && (
                      <span className="text-[#A8D5A3]">Verified Credit</span>
                    )}
                  </div>
                  <div className="font-editorial text-xl font-semibold text-[#F5EFE6]">
                    {credit.actorName}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#150E0B] p-5 space-y-1.5">
              <div className="text-sm font-semibold text-[#F5EFE6]">
                No Verified Hindi Voice Cast Credits Yet
              </div>
              <p className="text-xs text-[#B39B83] leading-relaxed">
                Kairo Anime India only lists Hindi voice actors once confirmed by the studio, distributor, or on-screen localization credits.
              </p>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#F5EFE6]/8 text-xs text-[#A8927B]">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Calendar className="h-3.5 w-3.5 text-[#C88A55]" />
              <span>
                Last updated:{' '}
                {dub.updatedAt
                  ? new Date(dub.updatedAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })
                  : 'Curated'}
              </span>
            </span>
            {!dub.officialSourceUrl && (
              <span className="text-[#E89B74]">No official external source URL linked yet</span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

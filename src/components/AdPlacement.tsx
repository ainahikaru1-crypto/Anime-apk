import React, { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, ShieldCheck, Sparkles } from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import type { AdPlacementSlot, PageRoute } from '../types';
import { getActiveAdsForSlot, isAdBannerSafeAndVerified, validateVerifiedAdUrl } from '../utils/ads';
import { isAdFreeUser } from '../utils/membership';

interface AdPlacementProps {
  placement: AdPlacementSlot;
  onNavigate: (page: PageRoute) => void;
  variant?: 'banner' | 'inline' | 'sidebar';
  className?: string;
}

// Guard against duplicate impression events across React re-renders within the same session
const recordedImpressions = new Set<string>();

export const AdPlacement: React.FC<AdPlacementProps> = ({
  placement,
  onNavigate,
  variant = 'banner',
  className = '',
}) => {
  const { user, membershipConfig, adConfig, recordAdEvent } = useKairoData();
  const [imgFailed, setImgFailed] = useState(false);

  const isFreeOrGuest = !isAdFreeUser(user);
  const matchingAds = isFreeOrGuest ? getActiveAdsForSlot(adConfig, placement) : [];
  const banner = matchingAds[0] || null;

  useEffect(() => {
    setImgFailed(false);
  }, [banner?.id, banner?.bannerImageUrl]);

  useEffect(() => {
    if (!banner || !isFreeOrGuest) return;
    const key = `${placement}:${banner.id}`;
    if (recordedImpressions.has(key)) return;
    recordedImpressions.add(key);
    void recordAdEvent(banner.id, 'impression');
  }, [banner, isFreeOrGuest, placement, recordAdEvent]);

  if (!isFreeOrGuest || !banner) {
    return null;
  }

  // Final defense-in-depth check before rendering any banner or external link
  if (!isAdBannerSafeAndVerified(banner, adConfig.networks)) {
    return null;
  }

  const safeExternalCheck =
    banner.targetType === 'external' ? validateVerifiedAdUrl(banner.externalUrl) : null;
  const externalHref =
    banner.targetType === 'external' && safeExternalCheck?.valid && safeExternalCheck.normalized
      ? safeExternalCheck.normalized
      : null;

  const basicPlanPrice = membershipConfig.plans.find((p) => p.id === 'basic')?.monthlyPriceInr ?? 49;

  const handleCtaTrack = () => {
    void recordAdEvent(banner.id, 'click');
  };

  const renderPrimaryCta = (fullWidth = false) => {
    const baseClass = `${
      fullWidth ? 'w-full justify-center' : ''
    } min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/18 bg-[#241813] px-3.5 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55] hover:text-[#F5EFE6] transition-colors whitespace-nowrap`;

    if (externalHref) {
      return (
        <a
          href={externalHref}
          target="_blank"
          rel="noopener noreferrer nofollow sponsored"
          onClick={handleCtaTrack}
          className={baseClass}
        >
          <span>{banner.ctaLabel}</span>
          <ExternalLink className="h-3.5 w-3.5 text-[#C88A55]" />
        </a>
      );
    }

    return (
      <button
        type="button"
        onClick={() => {
          handleCtaTrack();
          onNavigate(banner.internalRoute || 'directory');
        }}
        className={baseClass}
      >
        <span>{banner.ctaLabel}</span>
        <ArrowRight className="h-3.5 w-3.5 text-[#C88A55]" />
      </button>
    );
  };

  if (variant === 'sidebar') {
    return (
      <aside
        aria-label={banner.labelType}
        data-ad-placement={placement}
        className={`rounded-3xl border border-[#C88A55]/28 bg-[#1B120E] overflow-hidden ${className}`}
      >
        {banner.bannerImageUrl && !imgFailed ? (
          <div className="relative aspect-[16/9] w-full bg-[#130D0A] overflow-hidden border-b border-[#F5EFE6]/10">
            <img
              src={banner.bannerImageUrl}
              alt={`${banner.sponsorName} ${banner.labelType.toLowerCase()} visual`}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1B120E]/85 via-transparent to-transparent" />
            <span className="absolute left-3 top-3 rounded border border-[#C88A55]/50 bg-[#160F0C]/90 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-[#E6B88A]">
              {banner.labelType}
            </span>
          </div>
        ) : (
          <div className="border-b border-[#F5EFE6]/10 bg-[#221712] px-4 py-2.5 flex items-center justify-between">
            <span className="rounded border border-[#C88A55]/45 bg-[#160F0C] px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-[#E6B88A]">
              {banner.labelType}
            </span>
            <ShieldCheck className="h-3.5 w-3.5 text-[#C88A55]" />
          </div>
        )}

        <div className="p-5 space-y-3.5">
          <div className="text-[11px] font-mono text-[#A8927B] truncate">
            {banner.sponsorName}
          </div>
          <h3 className="font-editorial text-xl font-semibold text-[#F5EFE6] leading-snug">
            {banner.title}
          </h3>
          <p className="text-xs leading-relaxed text-[#C7B5A1]">
            {banner.description}
          </p>

          <div className="space-y-2 pt-1">
            {renderPrimaryCta(true)}
            <button
              type="button"
              onClick={() => onNavigate('membership')}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C88A55] px-3.5 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Go Ad-Free (from ₹{basicPlanPrice}/mo)</span>
            </button>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label={banner.labelType}
      data-ad-placement={placement}
      className={`rounded-2xl border border-[#C88A55]/28 bg-[#1B120E] px-4 py-4 sm:px-6 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
        variant === 'inline' ? 'my-2 bg-[#201510]' : ''
      } ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0 flex-1">
        {banner.bannerImageUrl && !imgFailed ? (
          <div className="h-20 w-full sm:w-32 shrink-0 overflow-hidden rounded-xl border border-[#F5EFE6]/12 bg-[#130D0A]">
            <img
              src={banner.bannerImageUrl}
              alt={`${banner.sponsorName} artwork`}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div className="hidden sm:flex h-20 w-24 shrink-0 items-center justify-center rounded-xl border border-[#C88A55]/25 bg-[#241813] text-[11px] font-mono uppercase tracking-wider text-[#C88A55]">
            {banner.labelType === 'Sponsored' ? 'SPONSOR' : 'AD'}
          </div>
        )}

        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#C88A55]">
            <span className="rounded border border-[#C88A55]/45 bg-[#2A1C15] px-2 py-0.5 uppercase tracking-wider text-[#E6B88A]">
              {banner.labelType}
            </span>
            <span>Free Experience Notice</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#A8927B]">{banner.sponsorName}</span>
          </div>
          <h3 className="font-editorial text-lg sm:text-xl font-semibold text-[#F5EFE6] leading-snug">
            {banner.title}
          </h3>
          <p className="text-xs sm:text-sm text-[#B39B83] max-w-3xl leading-relaxed">
            {banner.description}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {renderPrimaryCta(false)}
        <button
          type="button"
          onClick={() => onNavigate('membership')}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors whitespace-nowrap"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Go Ad-Free (from ₹{basicPlanPrice}/mo)</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </aside>
  );
};

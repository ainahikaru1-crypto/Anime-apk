import type {
  AdBannerItem,
  AdManagementConfig,
  AdNetworkEntry,
  AdPlacementSlot,
  PageRoute,
} from '../types.ts';

export const AD_PLACEMENT_OPTIONS: {
  id: AdPlacementSlot;
  label: string;
  description: string;
}[] = [
  {
    id: 'home',
    label: 'Homepage Banner',
    description: 'Appears cleanly below Trending Anime for Free and guest visitors.',
  },
  {
    id: 'news_between',
    label: 'Between News Articles',
    description: 'Horizontal editorial banner rendered between news grid rows and dispatches.',
  },
  {
    id: 'anime_details',
    label: 'Anime Detail Pages',
    description: 'Clearly labelled sponsor section displayed on series and film pages.',
  },
  {
    id: 'desktop_sidebar',
    label: 'Desktop Sidebar (Optional)',
    description: 'Compact right-hand sidebar placement shown only on desktop viewports.',
  },
  {
    id: 'directory',
    label: 'Anime Directory',
    description: 'Displayed above catalog results for Free accounts.',
  },
  {
    id: 'community',
    label: 'Community Lounge',
    description: 'Shown at the top of Community Threads for Free visitors.',
  },
];

export const SAFE_INTERNAL_AD_ROUTES: { value: PageRoute; label: string }[] = [
  { value: 'directory', label: 'Anime Directory' },
  { value: 'hindi-dubs', label: 'Hindi Dub Tracker' },
  { value: 'calendar', label: 'IST Release Calendar' },
  { value: 'studios', label: 'Indian Dubbing Studios' },
  { value: 'voice-actors', label: 'Voice Actors Showcase' },
  { value: 'news', label: 'Anime Newsroom' },
  { value: 'recommendations', label: 'Mood Recommendations' },
  { value: 'community', label: 'Community Lounge' },
  { value: 'contact', label: 'Editorial Contact & Meetups' },
  { value: 'membership', label: 'Membership Plans' },
];

const MISLEADING_CTA_PATTERN =
  /\b(download|install|apk|exe|dmg|msi|zip|play\s*now|watch\s*free|stream\s*free|get\s*file|free\s*mp4|claim\s*prize|click\s*here\s*to\s*play)\b/i;

const BLOCKED_DOWNLOAD_EXTENSION_PATTERN =
  /\.(exe|apk|zip|rar|7z|dmg|msi|tar|gz|tgz|iso|bat|cmd|sh|bin|pkg|deb|rpm|appimage|torrent)$/i;

export const DEFAULT_AD_CONFIG: AdManagementConfig = {
  globalEnabled: true,
  desktopSidebarEnabled: true,
  safetyNotice:
    'Safety Policy: Demo advertisements are strictly labelled Sponsored or Advertisement, never trigger automatic redirects or pop-ups, never download files or request notification permissions, and never simulate real ad revenue.',
  networks: [
    {
      id: 'net-kairo-editorial',
      name: 'Kairo Verified India Cultural Partners',
      domain: 'kairoanime.in',
      verificationStatus: 'verified',
      verifiedByAdmin: true,
      verifiedAt: '2026-01-15T10:00:00.000Z',
      notes: 'Admin-verified editorial bookstore, anime convention, and studio spotlight directory.',
      enabled: true,
      createdAt: '2026-01-15T10:00:00.000Z',
    },
    {
      id: 'net-pending-partner',
      name: 'Sample External Showcase (Pending Review)',
      domain: 'showcase-partner.example',
      verificationStatus: 'pending_review',
      verifiedByAdmin: false,
      notes: 'Requires manual administrator domain and safety verification before activation.',
      enabled: false,
      createdAt: '2026-02-10T10:00:00.000Z',
    },
  ],
  banners: [
    {
      id: 'ad-home-prints',
      title: 'Official Manga & Artbook Print Editions — Winter Dispatch',
      sponsorName: 'Kairo Partner Bookstore Showcase (Demo)',
      labelType: 'Sponsored',
      description:
        'Explore curated print editions, creator essays, and licensed collectibles across Mumbai, Delhi NCR, and Bengaluru.',
      bannerImageUrl: '/src/assets/images/anime_crimson_chai_1796060154387.jpg',
      ctaLabel: 'Browse Catalog',
      targetType: 'internal',
      internalRoute: 'directory',
      placements: ['home', 'directory'],
      enabled: true,
      startDate: '2026-01-01',
      endDate: '2028-12-31',
      impressions: 1240,
      clicks: 48,
      isDemo: true,
      createdAt: '2026-01-15T10:00:00.000Z',
    },
    {
      id: 'ad-news-studio-audio',
      title: 'Studio Acoustic Booths & Voice Talent Directory — India',
      sponsorName: 'Mumbai Sound Partner Showcase (Demo)',
      labelType: 'Advertisement',
      description:
        'Free newsroom reading is supported by clearly labelled sponsor notices. Discover verified Indian dubbing studios.',
      bannerImageUrl: '/src/assets/images/news_dub_studio_1796060156326.jpg',
      ctaLabel: 'Explore Dubbing Studios',
      targetType: 'internal',
      internalRoute: 'studios',
      placements: ['news_between'],
      enabled: true,
      startDate: '2026-01-01',
      endDate: '2028-12-31',
      impressions: 860,
      clicks: 31,
      isDemo: true,
      createdAt: '2026-01-18T10:00:00.000Z',
    },
    {
      id: 'ad-details-theatrical',
      title: 'Licensed Theatrical Screenings & IST Simulcast Calendar',
      sponsorName: 'India Anime Screenings Notice (Demo)',
      labelType: 'Advertisement',
      description:
        'Follow upcoming Japanese and Hindi dubbed theatrical screenings across major Indian cities without missing premiere windows.',
      bannerImageUrl: '/src/assets/images/anime_kagura_express_1796060156325.jpg',
      ctaLabel: 'Check IST Calendar',
      targetType: 'internal',
      internalRoute: 'calendar',
      placements: ['anime_details'],
      enabled: true,
      startDate: '2026-01-01',
      endDate: '2028-12-31',
      impressions: 970,
      clicks: 42,
      isDemo: true,
      createdAt: '2026-01-20T10:00:00.000Z',
    },
    {
      id: 'ad-sidebar-meetup',
      title: 'Weekend Manga Reading & Stationery Pop-Up',
      sponsorName: 'Kairo Chapter Partner (Demo)',
      labelType: 'Sponsored',
      description:
        'Optional desktop notice for local fan meetups, stationery tables, and seasonal anime poster exchanges.',
      bannerImageUrl: '/src/assets/images/anime_velvet_takt_1796060155235.jpg',
      ctaLabel: 'Explore Meetups',
      targetType: 'internal',
      internalRoute: 'contact',
      placements: ['desktop_sidebar', 'community'],
      enabled: true,
      startDate: '2026-01-01',
      endDate: '2028-12-31',
      impressions: 615,
      clicks: 27,
      isDemo: true,
      createdAt: '2026-01-24T10:00:00.000Z',
    },
  ],
};

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isValidIsoDateString(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isAdWithinSchedule(banner: AdBannerItem, today = getTodayIsoDate()): boolean {
  if (!isValidIsoDateString(banner.startDate) || !isValidIsoDateString(banner.endDate)) {
    return false;
  }
  return banner.startDate <= today && today <= banner.endDate;
}

export function getAdBannerLifecycleStatus(
  banner: AdBannerItem,
  today = getTodayIsoDate()
): 'Active' | 'Scheduled' | 'Expired' | 'Disabled' {
  if (!banner.enabled) return 'Disabled';
  if (isValidIsoDateString(banner.startDate) && today < banner.startDate) return 'Scheduled';
  if (isValidIsoDateString(banner.endDate) && today > banner.endDate) return 'Expired';
  if (isAdWithinSchedule(banner, today)) return 'Active';
  return 'Disabled';
}

export function hasMisleadingAdCta(ctaLabel: string): boolean {
  return MISLEADING_CTA_PATTERN.test(ctaLabel.trim());
}

export function isBlockedDownloadPath(pathname: string): boolean {
  return BLOCKED_DOWNLOAD_EXTENSION_PATTERN.test(pathname.trim());
}

function isDisallowedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const parts = host.split('.').map(Number);
    if (
      parts[0] === 10 ||
      parts[0] === 127 ||
      (parts[0] === 169 && parts[1] === 254) ||
      (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
      (parts[0] === 192 && parts[1] === 168)
    ) {
      return true;
    }
  }
  return false;
}

export function validateVerifiedAdUrl(rawUrl: unknown): {
  valid: boolean;
  normalized?: string;
  hostname?: string;
  error?: string;
} {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, error: 'URL is required.' };
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') {
      return { valid: false, error: 'Verified advertising URLs must use https://.' };
    }
    if (isDisallowedHostname(parsed.hostname)) {
      return { valid: false, error: 'Local or private network URLs are not permitted.' };
    }
    if (isBlockedDownloadPath(parsed.pathname)) {
      return {
        valid: false,
        error: 'Direct file download links (.exe, .apk, .zip, etc.) are strictly forbidden in advertisements.',
      };
    }
    return {
      valid: true,
      normalized: parsed.toString(),
      hostname: parsed.hostname.toLowerCase(),
    };
  } catch {
    return { valid: false, error: 'Please enter a valid https:// URL.' };
  }
}

export function doesHostnameMatchDomain(hostname: string, allowedDomain: string): boolean {
  const host = hostname.toLowerCase().replace(/^\.+|\.+$/g, '');
  const domain = allowedDomain.toLowerCase().replace(/^\.+|\.+$/g, '');
  if (!host || !domain || !domain.includes('.')) return false;
  return host === domain || host.endsWith(`.${domain}`);
}

export function isAdBannerSafeAndVerified(
  banner: AdBannerItem,
  networks: AdNetworkEntry[]
): boolean {
  if (!banner.ctaLabel || hasMisleadingAdCta(banner.ctaLabel)) {
    return false;
  }
  if (banner.targetType === 'internal') {
    return Boolean(banner.internalRoute);
  }
  const urlCheck = validateVerifiedAdUrl(banner.externalUrl);
  if (!urlCheck.valid || !urlCheck.hostname) {
    return false;
  }
  const network = networks.find((n) => n.id === banner.networkId);
  if (
    !network ||
    !network.verifiedByAdmin ||
    network.verificationStatus !== 'verified' ||
    !network.enabled
  ) {
    return false;
  }
  return doesHostnameMatchDomain(urlCheck.hostname, network.domain);
}

export function getActiveAdsForSlot(
  adConfig: AdManagementConfig | undefined,
  slot: AdPlacementSlot,
  today = getTodayIsoDate()
): AdBannerItem[] {
  if (!adConfig || !adConfig.globalEnabled) return [];
  if (slot === 'desktop_sidebar' && !adConfig.desktopSidebarEnabled) return [];
  const networks = Array.isArray(adConfig.networks) ? adConfig.networks : [];
  const banners = Array.isArray(adConfig.banners) ? adConfig.banners : [];

  return banners.filter(
    (banner) =>
      banner.enabled &&
      banner.placements.includes(slot) &&
      isAdWithinSchedule(banner, today) &&
      isAdBannerSafeAndVerified(banner, networks)
  );
}

export function computeCtrPercent(impressions: number, clicks: number): string {
  if (!impressions || impressions <= 0) return '0.0%';
  return `${((Math.min(clicks, impressions) / impressions) * 100).toFixed(1)}%`;
}

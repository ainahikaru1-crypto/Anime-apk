export type PageRoute =
  | 'home'
  | 'directory'
  | 'search'
  | 'details'
  | 'news'
  | 'hindi-dubs'
  | 'hindi-dub-details'
  | 'voice-actors'
  | 'studios'
  | 'calendar'
  | 'recommendations'
  | 'community'
  | 'contact'
  | 'profile'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'membership'
  | 'admin';

export type PosterMotif =
  | 'lantern'
  | 'mountain'
  | 'observatory'
  | 'violin'
  | 'locomotive'
  | 'studio'
  | 'teahouse'
  | 'lotus'
  | 'clockwork'
  | 'monsoon';

export interface CastMember {
  character: string;
  hindiActor: string;
  hindiActorId?: string;
  japaneseActor: string;
}

export interface EpisodeGuideItem {
  number: number;
  title: string;
  hindiTitle: string;
  airDate: string;
  hindiAvailable: boolean;
  synopsis: string;
  videoUrl?: string;
  recapStartSec?: number;
  recapEndSec?: number;
  introStartSec?: number;
  introEndSec?: number;
  durationSec?: number;
}

export interface AnimeReview {
  id: string;
  author: string;
  city: string;
  rating: number;
  date: string;
  text: string;
}

export interface AnimeItem {
  id: string;
  title: string;
  japaneseTitle: string;
  hindiTitle?: string;
  tagline: string;
  synopsis: string;
  genres: string[];
  format: 'TV Series' | 'Feature Film' | 'ONA';
  status: 'Ongoing' | 'Completed' | 'Upcoming';
  releaseYear: number;
  season: string;
  episodes: number;
  score: number;
  popularity?: number;
  ageRating: string;
  animationStudio: string;
  hindiDubStatus: 'Available' | 'Upcoming' | 'Announced' | 'Not Available';
  dubbingStudio?: string;
  dubbingStudioId?: string;
  legalPlatforms: string[];
  broadcastTimeIST?: string;
  imageUrl?: string;
  bannerImageUrl?: string;
  trailerUrl?: string;
  posterMotif: PosterMotif;
  accentTone: string;
  trendingRank?: number;
  isFeatured?: boolean;
  isTrending?: boolean;
  isRecommended?: boolean;
  isUpcoming?: boolean;
  published?: boolean;
  malId?: number;
  source?: 'manual' | 'jikan';
  createdAt?: string;
  recommendedMood?: 'Cozy & Reflective' | 'Hindi Dub Gateways' | 'High-Stakes Drama' | 'Art & Music' | string;
  introStartSec?: number;
  introEndSec?: number;
  recapStartSec?: number;
  recapEndSec?: number;
  previewDurationSec?: number;
  cast: CastMember[];
  episodeGuide: EpisodeGuideItem[];
  reviews: AnimeReview[];
}

export interface NewsArticle {
  id: string;
  title: string;
  category: 'Hindi Dubs' | 'Industry' | 'Theatrical India' | 'Events & Cons' | 'Editorial';
  publishedAt: string;
  readTime: string;
  author: string;
  authorRole: string;
  summary: string;
  body: string[];
  imageUrl?: string;
  posterMotif: PosterMotif;
  featured?: boolean;
}

export type HindiDubCategoryStatus =
  | 'Released'
  | 'Upcoming'
  | 'Announced'
  | 'In Production'
  | 'Unconfirmed';

export interface HindiDubVoiceCredit {
  character: string;
  actorName: string;
  actorId?: string;
  verified: boolean;
}

export interface HindiDubEntry {
  id: string;
  animeId: string;
  animeTitle: string;
  hindiTitle: string;
  platform: 'Crunchyroll India' | 'Netflix India' | 'Sony YAY!' | 'Muse India' | 'Cartoon Network India' | 'TBA';
  status: HindiDubCategoryStatus;
  episodesDubbed: number;
  totalEpisodes: number;
  releaseSchedule: string;
  dubbingStudio: string;
  dubbingStudioId: string;
  studioVerified?: boolean;
  leadCast: string[];
  castVerified?: boolean;
  voiceActorCredits?: HindiDubVoiceCredit[];
  synopsis?: string;
  officialAnnouncementDate?: string;
  expectedReleaseDate?: string;
  expectedReleaseConfirmed?: boolean;
  officialSourceUrl?: string;
  officialSourceLabel?: string;
  verificationStatus?: 'Verified' | 'Unverified';
  verificationNote?: string;
  published?: boolean;
  updatedAt?: string;
  audioQualityNote: string;
  posterMotif: PosterMotif;
  imageUrl?: string;
}

export interface UpcomingReleaseDate {
  id: string;
  animeId: string;
  animeTitle: string;
  hindiTitle?: string;
  releaseDate: string;
  isoDate?: string;
  dateStatus?: 'Confirmed' | 'Estimated';
  monthLabel: string;
  format: 'TV Series' | 'Feature Film' | 'ONA';
  platform: string;
  hindiDubConfirmed: boolean;
  hindiDubReleaseDate?: string;
  officialSourceLabel?: string;
  officialSourceUrl?: string;
  genres?: string[];
  note: string;
}

export interface VoiceActor {
  id: string;
  name: string;
  city: string;
  languages: string[];
  yearsActive: string;
  studioAffiliations: string[];
  bio: string;
  signatureRoles: {
    character: string;
    animeTitle: string;
    animeId?: string;
    platform: string;
  }[];
  motif: PosterMotif;
}

export interface DubbingStudio {
  id: string;
  name: string;
  city: string;
  founded: number;
  specialty: string;
  languagesSupported: string[];
  description: string;
  notableProductions: string[];
  boothsCount: number;
  website: string;
}

export interface CalendarSlot {
  id: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  timeIST: string;
  animeId: string;
  animeTitle: string;
  episodeLabel: string;
  platform: string;
  hasHindiDub: boolean;
  formatNote: string;
}

export interface RecommendationCollection {
  id: string;
  title: string;
  mood: 'Cozy & Reflective' | 'Hindi Dub Gateways' | 'High-Stakes Drama' | 'Art & Music';
  curator: string;
  description: string;
  animeIds: string[];
}

export interface CommunityComment {
  id: string;
  author: string;
  city: string;
  createdAt: string;
  text: string;
}

export interface CommunityPost {
  id: string;
  topic: 'Hindi Dubs' | 'Episode Talk' | 'Meetups & Cons' | 'Recommendations';
  title: string;
  author: string;
  city: string;
  createdAt: string;
  body: string;
  upvotes: number;
  comments: CommunityComment[];
}

export type WatchlistStatus =
  | 'Plan to Watch'
  | 'Watching'
  | 'Completed'
  | 'On Hold'
  | 'Dropped';

export interface WatchlistEntry {
  animeId: string;
  status: WatchlistStatus;
  episodesWatched: number;
  notes?: string;
  updatedAt: string;
}

export interface UserNotificationPrefs {
  hindiDubAlerts: boolean;
  weeklyCalendarReminders: boolean;
  editorialNewsletter: boolean;
  communityReplyAlerts: boolean;
  watchPartyCityAlerts: boolean;
}

export type MembershipTierId = 'free' | 'basic' | 'plus' | 'pro';

export type PaidMembershipTierId = 'basic' | 'plus' | 'pro';

export type BillingCycle = 'monthly' | 'six_months' | 'yearly';

export type SubscriptionStatus = 'free' | 'active_demo' | 'cancelled_demo' | 'expired';

export type ProfileThemeId = 'espresso' | 'amber' | 'saffron' | 'darjeeling' | 'mocha';

export interface MembershipPlanConfig {
  id: PaidMembershipTierId;
  name: string;
  badgeLabel: string;
  tagline: string;
  description: string;
  monthlyPriceInr: number;
  sixMonthPriceInr: number;
  yearlyPriceInr: number;
  features: string[];
  unlockedThemes: ProfileThemeId[];
  isActive: boolean;
  highlighted?: boolean;
}

export interface MembershipPromotion {
  id: string;
  code: string;
  title: string;
  description: string;
  discountNote: string;
  applicableTiers: PaidMembershipTierId[];
  validUntil: string;
  active: boolean;
}

export interface MembershipConfigState {
  plans: MembershipPlanConfig[];
  promotions: MembershipPromotion[];
  demoNotice: string;
}

export interface UserMembershipState {
  tier: MembershipTierId;
  billingCycle: BillingCycle;
  status: SubscriptionStatus;
  startedAt?: string;
  expiresAt?: string;
  autoRenew: boolean;
  cancelledAt?: string;
  isDemoOnly: boolean;
  appliedPromoCode?: string;
  profileTheme?: ProfileThemeId;
}

export interface MembershipSubscriberSummary {
  id: string;
  name: string;
  email: string;
  city: string;
  isDemoAccount: boolean;
  membership: UserMembershipState;
}

export interface AdminMembershipOverview {
  stats: {
    totalMembers: number;
    freeCount: number;
    basicCount: number;
    plusCount: number;
    proCount: number;
    activeDemoCount: number;
    cancelledDemoCount: number;
    estimatedDemoMonthlyInr: number;
  };
  subscribers: MembershipSubscriberSummary[];
  config: MembershipConfigState;
}

export interface UserAccount {
  id: string;
  role: 'user';
  isDemo?: boolean;
  name: string;
  email: string;
  city: string;
  favoriteGenre: string;
  bio?: string;
  avatarUrl?: string;
  favorites: string[];
  watchlist: WatchlistEntry[];
  savedNewsIds: string[];
  followedDubIds?: string[];
  releaseReminders?: string[];
  likedAnimeIds?: string[];
  dislikedAnimeIds?: string[];
  notificationPrefs: UserNotificationPrefs;
  membership?: UserMembershipState;
  createdAt: string;
}

export interface PosterAsset {
  id: string;
  title: string;
  imageUrl: string;
  kind?: 'Poster' | 'Banner';
  source: 'Built-in' | 'Uploaded';
  createdAt: string;
}

export interface UserRequestItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'Pending' | 'In Review' | 'Approved' | 'Resolved';
  submittedAt: string;
  adminNote?: string;
}

export interface HomepageBannerConfig {
  kicker: string;
  headline: string;
  subtitle: string;
  heroImageUrl: string;
  heroCaptionTitle: string;
  heroSpotlightAnimeId: string;
  featuredAnimeIds: string[];
}

export type AdPlacementSlot =
  | 'home'
  | 'news_between'
  | 'anime_details'
  | 'desktop_sidebar'
  | 'directory'
  | 'community';

export type AdLabelType = 'Sponsored' | 'Advertisement';

export type AdNetworkVerificationStatus = 'pending_review' | 'verified' | 'rejected';

export interface AdNetworkEntry {
  id: string;
  name: string;
  domain: string;
  scriptOrTagUrl?: string;
  verificationStatus: AdNetworkVerificationStatus;
  verifiedByAdmin: boolean;
  verifiedAt?: string;
  notes: string;
  enabled: boolean;
  createdAt: string;
}

export interface AdBannerItem {
  id: string;
  title: string;
  sponsorName: string;
  labelType: AdLabelType;
  description: string;
  bannerImageUrl?: string;
  ctaLabel: string;
  targetType: 'internal' | 'external';
  internalRoute?: PageRoute;
  externalUrl?: string;
  networkId?: string;
  placements: AdPlacementSlot[];
  enabled: boolean;
  startDate: string;
  endDate: string;
  impressions: number;
  clicks: number;
  isDemo: boolean;
  createdAt: string;
}

export interface AdManagementConfig {
  globalEnabled: boolean;
  desktopSidebarEnabled: boolean;
  banners: AdBannerItem[];
  networks: AdNetworkEntry[];
  safetyNotice: string;
}

export interface AdminAdsStats {
  totalBanners: number;
  activeBanners: number;
  scheduledBanners: number;
  expiredBanners: number;
  disabledBanners: number;
  totalImpressions: number;
  totalClicks: number;
  verifiedNetworks: number;
  pendingNetworks: number;
  globalEnabled: boolean;
  desktopSidebarEnabled: boolean;
}

export interface AdminAdsOverview {
  config: AdManagementConfig;
  stats: AdminAdsStats;
}

export interface KairoDatabaseState {
  animeCatalog: AnimeItem[];
  newsArticles: NewsArticle[];
  hindiDubs: HindiDubEntry[];
  voiceActors: VoiceActor[];
  dubbingStudios: DubbingStudio[];
  upcomingReleases: UpcomingReleaseDate[];
  weeklyCalendar: CalendarSlot[];
  recommendations: RecommendationCollection[];
  posters: PosterAsset[];
  userRequests: UserRequestItem[];
  homepageBanner: HomepageBannerConfig;
  membershipConfig?: MembershipConfigState;
  adConfig?: AdManagementConfig;
}

export type DiscoveryBucket = 'upcoming' | 'airing' | 'recent';

export type DiscoveryItemStatus = 'pending' | 'approved' | 'rejected';

export interface DiscoveredAnimeEntry {
  id: string;
  malId: number;
  bucket: DiscoveryBucket;
  discoveryStatus: DiscoveryItemStatus;
  discoveredAt: string;
  malUrl?: string;
  approvedAnimeId?: string;
  animeDraft: AnimeItem;
}

export interface DiscoveryRefreshStats {
  fetched: number;
  added: number;
  skippedDuplicates: number;
  cached: boolean;
  cooldownSecondsRemaining?: number;
  endpointsSucceeded: DiscoveryBucket[];
  endpointsFailed: { bucket: DiscoveryBucket; reason: string }[];
}

export interface DiscoveryState {
  lastSuccessfulAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
  lastStats?: DiscoveryRefreshStats | null;
  items: DiscoveredAnimeEntry[];
}


import { createInitialDatabaseState } from '../data/kairoData';
import type {
  AdBannerItem,
  AdLabelType,
  AdNetworkEntry,
  AdPlacementSlot,
  AdminAdsOverview,
  AdminMembershipOverview,
  AnimeItem,
  BillingCycle,
  DiscoveredAnimeEntry,
  DiscoveryBucket,
  DiscoveryRefreshStats,
  DiscoveryState,
  EpisodeGuideItem,
  HindiDubEntry,
  KairoDatabaseState,
  MembershipConfigState,
  MembershipTierId,
  PageRoute,
  PosterAsset,
  ProfileThemeId,
  SubscriptionStatus,
  UserAccount,
  UserNotificationPrefs,
  UserRequestItem,
  WatchlistEntry,
} from '../types';

export interface AdminAuthStatus {
  configured: boolean;
  mode: 'login' | 'claim_required';
  authenticated: boolean;
}

export interface SignupInput {
  name: string;
  email: string;
  password: string;
  city: string;
  favoriteGenre: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthSessionResponse {
  token: string;
  user: UserAccount;
}

export interface ForgotPasswordResponse {
  ok: boolean;
  message: string;
  previewCode?: string;
}

export interface ResetPasswordInput {
  email: string;
  code: string;
  newPassword: string;
}

export interface UpdateUserProfileInput {
  name?: string;
  city?: string;
  favoriteGenre?: string;
  bio?: string;
  avatarUrl?: string;
  favorites?: string[];
  watchlist?: WatchlistEntry[];
  savedNewsIds?: string[];
  followedDubIds?: string[];
  releaseReminders?: string[];
  likedAnimeIds?: string[];
  dislikedAnimeIds?: string[];
  notificationPrefs?: UserNotificationPrefs;
  profileTheme?: ProfileThemeId;
}

export interface PreviewMembershipInput {
  tier: MembershipTierId;
  billingCycle: BillingCycle;
  promoCode?: string;
}

export interface MembershipMutationResponse {
  user: UserAccount;
  message: string;
}

export interface AdBannerMutationInput {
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
}

export interface AdNetworkCreateInput {
  name: string;
  domain: string;
  scriptOrTagUrl?: string;
  notes?: string;
}

export interface AdNetworkVerifyChecklist {
  confirmedHttpsOnly: boolean;
  confirmedNoAutoRedirect: boolean;
  confirmedNoDownloads: boolean;
  confirmedNoNotifications: boolean;
}

/**
 * Repository contract separating UI components from persistence.
 * Currently backed by the local Express JSON store (`/api/*`) with automatic
 * demo-data fallback, ready to swap in PostgreSQL or Firestore later.
 */
export interface KairoRepository {
  fetchSiteData(adminToken?: string | null): Promise<KairoDatabaseState>;
  saveSiteData(data: KairoDatabaseState, adminToken: string): Promise<KairoDatabaseState>;
  createAnime(anime: AnimeItem, adminToken: string): Promise<{ anime: AnimeItem; data: KairoDatabaseState }>;
  updateAnime(anime: AnimeItem, adminToken: string): Promise<{ anime: AnimeItem; data: KairoDatabaseState }>;
  saveAnimeEpisodes(
    animeId: string,
    episodeGuide: EpisodeGuideItem[],
    adminToken: string,
    seriesTimestamps?: {
      introStartSec?: number;
      introEndSec?: number;
      recapStartSec?: number;
      recapEndSec?: number;
    }
  ): Promise<{ anime: AnimeItem; data: KairoDatabaseState }>;
  deleteAnime(id: string, adminToken: string): Promise<KairoDatabaseState>;
  submitUserRequest(
    input: Omit<UserRequestItem, 'id' | 'status' | 'submittedAt'> & { website?: string }
  ): Promise<void>;
  uploadPoster(
    title: string,
    dataUrl: string,
    adminToken: string,
    kind?: 'Poster' | 'Banner'
  ): Promise<PosterAsset>;
  uploadTestVideo(dataUrl: string, adminToken: string): Promise<string>;
  getAdminStatus(adminToken?: string | null): Promise<AdminAuthStatus>;
  claimAdminPasscode(passcode: string): Promise<string>;
  loginAdmin(passcode: string): Promise<string>;
  logoutAdmin(adminToken?: string | null): Promise<void>;

  // User Authentication & Profile Repository Contract
  signupUser(input: SignupInput): Promise<AuthSessionResponse>;
  loginUser(input: LoginInput): Promise<AuthSessionResponse>;
  loginDemoUser(): Promise<AuthSessionResponse>;
  forgotPassword(email: string): Promise<ForgotPasswordResponse>;
  resetPassword(input: ResetPasswordInput): Promise<{ ok: boolean; message: string }>;
  logoutUser(userToken?: string | null): Promise<void>;
  fetchCurrentUser(userToken: string): Promise<UserAccount>;
  updateUserProfile(updates: UpdateUserProfileInput, userToken: string): Promise<UserAccount>;
  uploadUserAvatar(dataUrl: string, userToken: string): Promise<{ avatarUrl: string; user: UserAccount }>;

  // Auto Anime Discovery (Admin-only Jikan v4 queue & approval)
  fetchAdminDiscovery(adminToken: string): Promise<DiscoveryState>;
  refreshAdminDiscovery(
    adminToken: string,
    buckets?: DiscoveryBucket[]
  ): Promise<{ discovery: DiscoveryState; stats: DiscoveryRefreshStats; warning?: string }>;
  updateDiscoveredAnime(
    id: string,
    draft: Partial<AnimeItem>,
    adminToken: string
  ): Promise<{ entry: DiscoveredAnimeEntry; discovery: DiscoveryState }>;
  approveDiscoveredAnime(
    id: string,
    adminToken: string,
    overrides?: Partial<AnimeItem>
  ): Promise<{ anime: AnimeItem; discovery: DiscoveryState; data: KairoDatabaseState }>;
  rejectDiscoveredAnime(id: string, adminToken: string): Promise<DiscoveryState>;

  // Hindi Dub Tracker Repository Contract
  createHindiDub(dub: HindiDubEntry, adminToken: string): Promise<{ dub: HindiDubEntry; data: KairoDatabaseState }>;
  updateHindiDub(dub: HindiDubEntry, adminToken: string): Promise<{ dub: HindiDubEntry; data: KairoDatabaseState }>;
  toggleHindiDubPublish(
    id: string,
    published: boolean,
    adminToken: string
  ): Promise<{ dub: HindiDubEntry; data: KairoDatabaseState }>;
  deleteHindiDub(id: string, adminToken: string): Promise<KairoDatabaseState>;

  // Demo Membership Preview & Admin Monetization Contract
  previewUserMembership(
    input: PreviewMembershipInput,
    userToken: string
  ): Promise<MembershipMutationResponse>;
  cancelUserMembership(immediate: boolean, userToken: string): Promise<MembershipMutationResponse>;
  resumeUserMembership(userToken: string): Promise<MembershipMutationResponse>;
  fetchAdminMemberships(adminToken: string): Promise<AdminMembershipOverview>;
  saveMembershipConfig(
    config: MembershipConfigState,
    adminToken: string
  ): Promise<AdminMembershipOverview & { data: KairoDatabaseState }>;
  updateUserMembershipByAdmin(
    userId: string,
    patch: { tier?: MembershipTierId; billingCycle?: BillingCycle; status?: SubscriptionStatus; expiresAt?: string },
    adminToken: string
  ): Promise<AdminMembershipOverview>;

  // Advertisement Management & Network Verification Contract
  recordAdEvent(
    bannerId: string,
    type: 'impression' | 'click'
  ): Promise<{ impressions?: number; clicks?: number } | null>;
  fetchAdminAds(adminToken: string): Promise<AdminAdsOverview>;
  updateAdGlobalSettings(
    settings: { globalEnabled?: boolean; desktopSidebarEnabled?: boolean },
    adminToken: string
  ): Promise<AdminAdsOverview & { data: KairoDatabaseState }>;
  createAdBanner(
    input: AdBannerMutationInput,
    adminToken: string
  ): Promise<{ banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState }>;
  updateAdBanner(
    id: string,
    input: AdBannerMutationInput,
    adminToken: string
  ): Promise<{ banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState }>;
  toggleAdBanner(
    id: string,
    adminToken: string,
    enabled?: boolean
  ): Promise<{ banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState }>;
  deleteAdBanner(
    id: string,
    adminToken: string
  ): Promise<AdminAdsOverview & { data: KairoDatabaseState }>;
  createAdNetwork(
    input: AdNetworkCreateInput,
    adminToken: string
  ): Promise<{ network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState }>;
  verifyAdNetwork(
    id: string,
    checklist: AdNetworkVerifyChecklist,
    adminToken: string
  ): Promise<{ network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState }>;
  rejectAdNetwork(
    id: string,
    adminToken: string
  ): Promise<{ network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState }>;
  deleteAdNetwork(
    id: string,
    adminToken: string
  ): Promise<AdminAdsOverview & { data: KairoDatabaseState }>;
}

const PUBLIC_CACHE_TTL_MS = 20_000;

class ExpressKairoRepository implements KairoRepository {
  private publicDataCache: { data: KairoDatabaseState; expiresAt: number } | null = null;
  private publicDataInFlight: Promise<KairoDatabaseState> | null = null;

  private invalidatePublicCache(): void {
    this.publicDataCache = null;
    this.publicDataInFlight = null;
  }

  async fetchSiteData(adminToken?: string | null): Promise<KairoDatabaseState> {
    if (!adminToken) {
      const now = Date.now();
      if (this.publicDataCache && this.publicDataCache.expiresAt > now) {
        return this.publicDataCache.data;
      }
      if (this.publicDataInFlight) {
        return this.publicDataInFlight;
      }
      this.publicDataInFlight = (async () => {
        try {
          const res = await fetch('/api/kairo/data');
          if (!res.ok) throw new Error('Failed to load site data');
          const payload = (await res.json()) as KairoDatabaseState;
          this.publicDataCache = {
            data: payload,
            expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS,
          };
          return payload;
        } catch {
          return this.publicDataCache?.data || createInitialDatabaseState();
        } finally {
          this.publicDataInFlight = null;
        }
      })();
      return this.publicDataInFlight;
    }

    try {
      const res = await fetch('/api/kairo/data', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) throw new Error('Failed to load site data');
      return (await res.json()) as KairoDatabaseState;
    } catch {
      return createInitialDatabaseState();
    }
  }

  async saveSiteData(data: KairoDatabaseState, adminToken: string): Promise<KairoDatabaseState> {
    const res = await fetch('/api/admin/data', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Failed to save changes');
    }
    const payload = (await res.json()) as { data: KairoDatabaseState };
    this.invalidatePublicCache();
    return payload.data;
  }

  async createAnime(
    anime: AnimeItem,
    adminToken: string
  ): Promise<{ anime: AnimeItem; data: KairoDatabaseState }> {
    const res = await fetch('/api/anime', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(anime),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      anime?: AnimeItem;
      data?: KairoDatabaseState;
      error?: string;
    };
    if (!res.ok || !payload.anime || !payload.data) {
      throw new Error(payload.error || 'Failed to add anime');
    }
    this.invalidatePublicCache();
    return { anime: payload.anime, data: payload.data };
  }

  async updateAnime(
    anime: AnimeItem,
    adminToken: string
  ): Promise<{ anime: AnimeItem; data: KairoDatabaseState }> {
    const res = await fetch(`/api/anime/${encodeURIComponent(anime.id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(anime),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      anime?: AnimeItem;
      data?: KairoDatabaseState;
      error?: string;
    };
    if (!res.ok || !payload.anime || !payload.data) {
      throw new Error(payload.error || 'Failed to update anime');
    }
    this.invalidatePublicCache();
    return { anime: payload.anime, data: payload.data };
  }

  async saveAnimeEpisodes(
    animeId: string,
    episodeGuide: EpisodeGuideItem[],
    adminToken: string,
    seriesTimestamps?: {
      introStartSec?: number;
      introEndSec?: number;
      recapStartSec?: number;
      recapEndSec?: number;
    }
  ): Promise<{ anime: AnimeItem; data: KairoDatabaseState }> {
    const res = await fetch(`/api/anime/${encodeURIComponent(animeId)}/episodes`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ episodeGuide, ...(seriesTimestamps || {}) }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      anime?: AnimeItem;
      data?: KairoDatabaseState;
      error?: string;
    };
    if (!res.ok || !payload.anime || !payload.data) {
      throw new Error(payload.error || 'Failed to save episode timestamps');
    }
    this.invalidatePublicCache();
    return { anime: payload.anime, data: payload.data };
  }

  async deleteAnime(id: string, adminToken: string): Promise<KairoDatabaseState> {
    const res = await fetch(`/api/anime/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });
    const payload = (await res.json().catch(() => ({}))) as {
      data?: KairoDatabaseState;
      error?: string;
    };
    if (!res.ok || !payload.data) {
      throw new Error(payload.error || 'Failed to delete anime');
    }
    this.invalidatePublicCache();
    return payload.data;
  }

  async submitUserRequest(
    input: Omit<UserRequestItem, 'id' | 'status' | 'submittedAt'> & { website?: string }
  ): Promise<void> {
    const res = await fetch('/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Could not submit request');
    }
  }

  async uploadPoster(
    title: string,
    dataUrl: string,
    adminToken: string,
    kind: 'Poster' | 'Banner' = 'Poster'
  ): Promise<PosterAsset> {
    const res = await fetch('/api/admin/upload-poster', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ title, dataUrl, kind }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Failed to upload image');
    }
    const payload = (await res.json()) as { poster: PosterAsset };
    return payload.poster;
  }

  async uploadTestVideo(dataUrl: string, adminToken: string): Promise<string> {
    const res = await fetch('/api/admin/upload-video', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ dataUrl }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      videoUrl?: string;
      error?: string;
    };
    if (!res.ok || !payload.videoUrl) {
      throw new Error(payload.error || 'Failed to upload test video');
    }
    return payload.videoUrl;
  }

  async getAdminStatus(adminToken?: string | null): Promise<AdminAuthStatus> {
    const res = await fetch('/api/admin/status', {
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined,
    });
    if (!res.ok) {
      throw new Error('Could not check admin status');
    }
    return (await res.json()) as AdminAuthStatus;
  }

  async claimAdminPasscode(passcode: string): Promise<string> {
    const res = await fetch('/api/admin/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    const payload = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
    if (!res.ok || !payload.token) {
      throw new Error(payload.error || 'Failed to set admin passcode');
    }
    return payload.token;
  }

  async loginAdmin(passcode: string): Promise<string> {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    const payload = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
    if (!res.ok || !payload.token) {
      throw new Error(payload.error || 'Invalid admin passcode');
    }
    return payload.token;
  }

  async logoutAdmin(adminToken?: string | null): Promise<void> {
    this.invalidatePublicCache();
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined,
    }).catch(() => {});
  }

  async signupUser(input: SignupInput): Promise<AuthSessionResponse> {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<AuthSessionResponse> & {
      error?: string;
    };
    if (!res.ok || !payload.token || !payload.user) {
      throw new Error(payload.error || 'Could not create account.');
    }
    return { token: payload.token, user: payload.user };
  }

  async loginUser(input: LoginInput): Promise<AuthSessionResponse> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<AuthSessionResponse> & {
      error?: string;
    };
    if (!res.ok || !payload.token || !payload.user) {
      throw new Error(payload.error || 'Invalid email or password.');
    }
    return { token: payload.token, user: payload.user };
  }

  async loginDemoUser(): Promise<AuthSessionResponse> {
    const res = await fetch('/api/auth/demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<AuthSessionResponse> & {
      error?: string;
    };
    if (!res.ok || !payload.token || !payload.user) {
      throw new Error(payload.error || 'Could not start demo session.');
    }
    return { token: payload.token, user: payload.user };
  }

  async forgotPassword(email: string): Promise<ForgotPasswordResponse> {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<ForgotPasswordResponse> & {
      error?: string;
    };
    if (!res.ok || !payload.message) {
      throw new Error(payload.error || 'Could not generate recovery code.');
    }
    return {
      ok: Boolean(payload.ok),
      message: payload.message,
      previewCode: payload.previewCode,
    };
  }

  async resetPassword(input: ResetPasswordInput): Promise<{ ok: boolean; message: string }> {
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      error?: string;
    };
    if (!res.ok || !payload.message) {
      throw new Error(payload.error || 'Could not reset password.');
    }
    return { ok: Boolean(payload.ok), message: payload.message };
  }

  async logoutUser(userToken?: string | null): Promise<void> {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined,
    }).catch(() => {});
  }

  async fetchCurrentUser(userToken: string): Promise<UserAccount> {
    const res = await fetch('/api/user/me', {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    const payload = (await res.json().catch(() => ({}))) as { user?: UserAccount; error?: string };
    if (!res.ok || !payload.user) {
      throw new Error(payload.error || 'Session expired.');
    }
    return payload.user;
  }

  async updateUserProfile(
    updates: UpdateUserProfileInput,
    userToken: string
  ): Promise<UserAccount> {
    const res = await fetch('/api/user/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify(updates),
    });
    const payload = (await res.json().catch(() => ({}))) as { user?: UserAccount; error?: string };
    if (!res.ok || !payload.user) {
      throw new Error(payload.error || 'Could not update profile.');
    }
    return payload.user;
  }

  async uploadUserAvatar(
    dataUrl: string,
    userToken: string
  ): Promise<{ avatarUrl: string; user: UserAccount }> {
    const res = await fetch('/api/user/upload-avatar', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ dataUrl }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      avatarUrl?: string;
      user?: UserAccount;
      error?: string;
    };
    if (!res.ok || !payload.avatarUrl || !payload.user) {
      throw new Error(payload.error || 'Could not upload profile picture.');
    }
    return { avatarUrl: payload.avatarUrl, user: payload.user };
  }

  async fetchAdminDiscovery(adminToken: string): Promise<DiscoveryState> {
    const res = await fetch('/api/admin/discovery', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const payload = (await res.json().catch(() => ({}))) as {
      discovery?: DiscoveryState;
      error?: string;
    };
    if (!res.ok || !payload.discovery) {
      throw new Error(payload.error || 'Could not load discovery queue.');
    }
    return payload.discovery;
  }

  async refreshAdminDiscovery(
    adminToken: string,
    buckets?: DiscoveryBucket[]
  ): Promise<{ discovery: DiscoveryState; stats: DiscoveryRefreshStats; warning?: string }> {
    const res = await fetch('/api/admin/discovery/refresh', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(buckets && buckets.length > 0 ? { buckets } : {}),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      discovery?: DiscoveryState;
      stats?: DiscoveryRefreshStats;
      warning?: string;
      error?: string;
    };
    if (!res.ok || !payload.discovery || !payload.stats) {
      throw new Error(payload.error || 'Could not refresh anime discovery from Jikan API.');
    }
    return {
      discovery: payload.discovery,
      stats: payload.stats,
      warning: payload.warning,
    };
  }

  async updateDiscoveredAnime(
    id: string,
    draft: Partial<AnimeItem>,
    adminToken: string
  ): Promise<{ entry: DiscoveredAnimeEntry; discovery: DiscoveryState }> {
    const res = await fetch(`/api/admin/discovery/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(draft),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      entry?: DiscoveredAnimeEntry;
      discovery?: DiscoveryState;
      error?: string;
    };
    if (!res.ok || !payload.entry || !payload.discovery) {
      throw new Error(payload.error || 'Failed to update discovered anime draft.');
    }
    return { entry: payload.entry, discovery: payload.discovery };
  }

  async approveDiscoveredAnime(
    id: string,
    adminToken: string,
    overrides?: Partial<AnimeItem>
  ): Promise<{ anime: AnimeItem; discovery: DiscoveryState; data: KairoDatabaseState }> {
    const res = await fetch(`/api/admin/discovery/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(overrides || {}),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      anime?: AnimeItem;
      discovery?: DiscoveryState;
      data?: KairoDatabaseState;
      error?: string;
    };
    if (!res.ok || !payload.anime || !payload.discovery || !payload.data) {
      throw new Error(payload.error || 'Failed to approve discovered anime.');
    }
    this.invalidatePublicCache();
    return {
      anime: payload.anime,
      discovery: payload.discovery,
      data: payload.data,
    };
  }

  async rejectDiscoveredAnime(id: string, adminToken: string): Promise<DiscoveryState> {
    const res = await fetch(`/api/admin/discovery/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });
    const payload = (await res.json().catch(() => ({}))) as {
      discovery?: DiscoveryState;
      error?: string;
    };
    if (!res.ok || !payload.discovery) {
      throw new Error(payload.error || 'Failed to reject discovered anime.');
    }
    return payload.discovery;
  }

  async createHindiDub(
    dub: HindiDubEntry,
    adminToken: string
  ): Promise<{ dub: HindiDubEntry; data: KairoDatabaseState }> {
    const res = await fetch('/api/hindi-dubs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(dub),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      dub?: HindiDubEntry;
      data?: KairoDatabaseState;
      error?: string;
    };
    if (!res.ok || !payload.dub || !payload.data) {
      throw new Error(payload.error || 'Failed to add Hindi dub entry.');
    }
    this.invalidatePublicCache();
    return { dub: payload.dub, data: payload.data };
  }

  async updateHindiDub(
    dub: HindiDubEntry,
    adminToken: string
  ): Promise<{ dub: HindiDubEntry; data: KairoDatabaseState }> {
    const res = await fetch(`/api/hindi-dubs/${encodeURIComponent(dub.id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(dub),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      dub?: HindiDubEntry;
      data?: KairoDatabaseState;
      error?: string;
    };
    if (!res.ok || !payload.dub || !payload.data) {
      throw new Error(payload.error || 'Failed to update Hindi dub entry.');
    }
    this.invalidatePublicCache();
    return { dub: payload.dub, data: payload.data };
  }

  async toggleHindiDubPublish(
    id: string,
    published: boolean,
    adminToken: string
  ): Promise<{ dub: HindiDubEntry; data: KairoDatabaseState }> {
    const res = await fetch(`/api/hindi-dubs/${encodeURIComponent(id)}/publish`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ published }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      dub?: HindiDubEntry;
      data?: KairoDatabaseState;
      error?: string;
    };
    if (!res.ok || !payload.dub || !payload.data) {
      throw new Error(payload.error || 'Failed to update Hindi dub publish state.');
    }
    this.invalidatePublicCache();
    return { dub: payload.dub, data: payload.data };
  }

  async deleteHindiDub(id: string, adminToken: string): Promise<KairoDatabaseState> {
    const res = await fetch(`/api/hindi-dubs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });
    const payload = (await res.json().catch(() => ({}))) as {
      data?: KairoDatabaseState;
      error?: string;
    };
    if (!res.ok || !payload.data) {
      throw new Error(payload.error || 'Failed to delete Hindi dub entry.');
    }
    this.invalidatePublicCache();
    return payload.data;
  }

  async previewUserMembership(
    input: PreviewMembershipInput,
    userToken: string
  ): Promise<MembershipMutationResponse> {
    const res = await fetch('/api/user/membership/preview', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify(input),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<MembershipMutationResponse> & {
      error?: string;
    };
    if (!res.ok || !payload.user) {
      throw new Error(payload.error || 'Could not update demo membership preview.');
    }
    return {
      user: payload.user,
      message: payload.message || 'Demo membership preview updated.',
    };
  }

  async cancelUserMembership(
    immediate: boolean,
    userToken: string
  ): Promise<MembershipMutationResponse> {
    const res = await fetch('/api/user/membership/cancel', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ immediate }),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<MembershipMutationResponse> & {
      error?: string;
    };
    if (!res.ok || !payload.user) {
      throw new Error(payload.error || 'Could not cancel demo membership.');
    }
    return {
      user: payload.user,
      message: payload.message || 'Demo membership renewal cancelled.',
    };
  }

  async resumeUserMembership(userToken: string): Promise<MembershipMutationResponse> {
    const res = await fetch('/api/user/membership/resume', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${userToken}`,
      },
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<MembershipMutationResponse> & {
      error?: string;
    };
    if (!res.ok || !payload.user) {
      throw new Error(payload.error || 'Could not resume demo membership.');
    }
    return {
      user: payload.user,
      message: payload.message || 'Demo membership renewal restored.',
    };
  }

  async fetchAdminMemberships(adminToken: string): Promise<AdminMembershipOverview> {
    const res = await fetch('/api/admin/memberships', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<AdminMembershipOverview> & {
      error?: string;
    };
    if (!res.ok || !payload.stats || !payload.config) {
      throw new Error(payload.error || 'Could not load membership overview.');
    }
    return payload as AdminMembershipOverview;
  }

  async saveMembershipConfig(
    config: MembershipConfigState,
    adminToken: string
  ): Promise<AdminMembershipOverview & { data: KairoDatabaseState }> {
    const res = await fetch('/api/admin/memberships/config', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(config),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<
      AdminMembershipOverview & { data: KairoDatabaseState; error?: string }
    >;
    if (!res.ok || !payload.stats || !payload.config || !payload.data) {
      throw new Error(payload.error || 'Could not save membership plans and pricing.');
    }
    this.invalidatePublicCache();
    return payload as AdminMembershipOverview & { data: KairoDatabaseState };
  }

  async updateUserMembershipByAdmin(
    userId: string,
    patch: { tier?: MembershipTierId; billingCycle?: BillingCycle; status?: SubscriptionStatus; expiresAt?: string },
    adminToken: string
  ): Promise<AdminMembershipOverview> {
    const res = await fetch(`/api/admin/memberships/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(patch),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<AdminMembershipOverview> & {
      error?: string;
    };
    if (!res.ok || !payload.stats || !payload.config) {
      throw new Error(payload.error || 'Could not update member demo status.');
    }
    return payload as AdminMembershipOverview;
  }

  async recordAdEvent(
    bannerId: string,
    type: 'impression' | 'click'
  ): Promise<{ impressions?: number; clicks?: number } | null> {
    try {
      const res = await fetch(`/api/ads/${encodeURIComponent(bannerId)}/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      if (!res.ok) return null;
      return (await res.json()) as { impressions?: number; clicks?: number };
    } catch {
      return null;
    }
  }

  async fetchAdminAds(adminToken: string): Promise<AdminAdsOverview> {
    const res = await fetch('/api/admin/ads', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<AdminAdsOverview> & {
      error?: string;
    };
    if (!res.ok || !payload.config || !payload.stats) {
      throw new Error(payload.error || 'Could not load advertisement management overview.');
    }
    return payload as AdminAdsOverview;
  }

  async updateAdGlobalSettings(
    settings: { globalEnabled?: boolean; desktopSidebarEnabled?: boolean },
    adminToken: string
  ): Promise<AdminAdsOverview & { data: KairoDatabaseState }> {
    const res = await fetch('/api/admin/ads/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(settings),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<
      AdminAdsOverview & { data: KairoDatabaseState; error?: string }
    >;
    if (!res.ok || !payload.config || !payload.stats || !payload.data) {
      throw new Error(payload.error || 'Could not update advertisement settings.');
    }
    this.invalidatePublicCache();
    return payload as AdminAdsOverview & { data: KairoDatabaseState };
  }

  async createAdBanner(
    input: AdBannerMutationInput,
    adminToken: string
  ): Promise<{ banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState }> {
    const res = await fetch('/api/admin/ads/banners', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(input),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<
      { banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState; error?: string }
    >;
    if (!res.ok || !payload.banner || !payload.config || !payload.stats || !payload.data) {
      throw new Error(payload.error || 'Could not create advertisement banner.');
    }
    this.invalidatePublicCache();
    return payload as { banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState };
  }

  async updateAdBanner(
    id: string,
    input: AdBannerMutationInput,
    adminToken: string
  ): Promise<{ banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState }> {
    const res = await fetch(`/api/admin/ads/banners/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(input),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<
      { banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState; error?: string }
    >;
    if (!res.ok || !payload.banner || !payload.config || !payload.stats || !payload.data) {
      throw new Error(payload.error || 'Could not update advertisement banner.');
    }
    this.invalidatePublicCache();
    return payload as { banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState };
  }

  async toggleAdBanner(
    id: string,
    adminToken: string,
    enabled?: boolean
  ): Promise<{ banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState }> {
    const res = await fetch(`/api/admin/ads/banners/${encodeURIComponent(id)}/toggle`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(enabled === undefined ? {} : { enabled }),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<
      { banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState; error?: string }
    >;
    if (!res.ok || !payload.banner || !payload.config || !payload.stats || !payload.data) {
      throw new Error(payload.error || 'Could not toggle advertisement banner.');
    }
    this.invalidatePublicCache();
    return payload as { banner: AdBannerItem } & AdminAdsOverview & { data: KairoDatabaseState };
  }

  async deleteAdBanner(
    id: string,
    adminToken: string
  ): Promise<AdminAdsOverview & { data: KairoDatabaseState }> {
    const res = await fetch(`/api/admin/ads/banners/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<
      AdminAdsOverview & { data: KairoDatabaseState; error?: string }
    >;
    if (!res.ok || !payload.config || !payload.stats || !payload.data) {
      throw new Error(payload.error || 'Could not delete advertisement banner.');
    }
    this.invalidatePublicCache();
    return payload as AdminAdsOverview & { data: KairoDatabaseState };
  }

  async createAdNetwork(
    input: AdNetworkCreateInput,
    adminToken: string
  ): Promise<{ network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState }> {
    const res = await fetch('/api/admin/ads/networks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(input),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<
      { network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState; error?: string }
    >;
    if (!res.ok || !payload.network || !payload.config || !payload.stats || !payload.data) {
      throw new Error(payload.error || 'Could not submit ad network for review.');
    }
    this.invalidatePublicCache();
    return payload as { network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState };
  }

  async verifyAdNetwork(
    id: string,
    checklist: AdNetworkVerifyChecklist,
    adminToken: string
  ): Promise<{ network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState }> {
    const res = await fetch(`/api/admin/ads/networks/${encodeURIComponent(id)}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(checklist),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<
      { network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState; error?: string }
    >;
    if (!res.ok || !payload.network || !payload.config || !payload.stats || !payload.data) {
      throw new Error(payload.error || 'Could not verify ad network.');
    }
    this.invalidatePublicCache();
    return payload as { network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState };
  }

  async rejectAdNetwork(
    id: string,
    adminToken: string
  ): Promise<{ network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState }> {
    const res = await fetch(`/api/admin/ads/networks/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<
      { network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState; error?: string }
    >;
    if (!res.ok || !payload.network || !payload.config || !payload.stats || !payload.data) {
      throw new Error(payload.error || 'Could not reject ad network.');
    }
    this.invalidatePublicCache();
    return payload as { network: AdNetworkEntry } & AdminAdsOverview & { data: KairoDatabaseState };
  }

  async deleteAdNetwork(
    id: string,
    adminToken: string
  ): Promise<AdminAdsOverview & { data: KairoDatabaseState }> {
    const res = await fetch(`/api/admin/ads/networks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<
      AdminAdsOverview & { data: KairoDatabaseState; error?: string }
    >;
    if (!res.ok || !payload.config || !payload.stats || !payload.data) {
      throw new Error(payload.error || 'Could not delete ad network.');
    }
    this.invalidatePublicCache();
    return payload as AdminAdsOverview & { data: KairoDatabaseState };
  }
}

export const kairoRepository: KairoRepository = new ExpressKairoRepository();

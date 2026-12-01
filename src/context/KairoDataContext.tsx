import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createInitialDatabaseState } from '../data/kairoData';
import {
  kairoRepository,
  type AdBannerMutationInput,
  type AdNetworkCreateInput,
  type AdNetworkVerifyChecklist,
  type LoginInput,
  type SignupInput,
  type UpdateUserProfileInput,
} from '../services/kairoRepository';
import type {
  AdBannerItem,
  AdManagementConfig,
  AdNetworkEntry,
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
  PosterAsset,
  SubscriptionStatus,
  UserAccount,
  UserRequestItem,
  WatchlistEntry,
  WatchlistStatus,
} from '../types';
import { DEFAULT_AD_CONFIG } from '../utils/ads';
import { DEFAULT_MEMBERSHIP_CONFIG } from '../utils/membership';

const GUEST_BOOKMARKS_KEY = 'kairo_guest_bookmarks';
const GUEST_WATCHLIST_KEY = 'kairo_guest_watchlist';
const GUEST_SAVED_NEWS_KEY = 'kairo_guest_saved_news';
const GUEST_FOLLOWED_DUBS_KEY = 'kairo_guest_followed_dubs';
const GUEST_RELEASE_REMINDERS_KEY = 'kairo_guest_release_reminders';
const GUEST_LIKED_ANIME_KEY = 'kairo_guest_liked_anime';
const GUEST_DISLIKED_ANIME_KEY = 'kairo_guest_disliked_anime';

function loadGuestList(key: string, fallback: string[]): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : fallback;
  } catch {
    return fallback;
  }
}

function loadGuestWatchlist(): WatchlistEntry[] {
  try {
    const raw = localStorage.getItem(GUEST_WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is WatchlistEntry =>
        Boolean(x && typeof x === 'object' && typeof x.animeId === 'string' && typeof x.status === 'string')
    );
  } catch {
    return [];
  }
}

interface KairoDataContextValue {
  data: KairoDatabaseState;
  loading: boolean;
  adminToken: string | null;
  setAdminToken: (token: string | null) => void;
  logoutAdmin: () => Promise<void>;
  refreshData: (tokenOverride?: string | null) => Promise<void>;
  saveAdminData: (nextData: KairoDatabaseState) => Promise<void>;
  createAnime: (anime: AnimeItem) => Promise<AnimeItem>;
  updateAnime: (anime: AnimeItem) => Promise<AnimeItem>;
  saveAnimeEpisodes: (
    animeId: string,
    episodeGuide: EpisodeGuideItem[],
    seriesTimestamps?: {
      introStartSec?: number;
      introEndSec?: number;
      recapStartSec?: number;
      recapEndSec?: number;
    }
  ) => Promise<AnimeItem>;
  deleteAnime: (id: string) => Promise<void>;
  uploadPoster: (title: string, dataUrl: string, kind?: 'Poster' | 'Banner') => Promise<PosterAsset>;
  uploadTestVideo: (dataUrl: string) => Promise<string>;
  submitRequest: (
    input: Omit<UserRequestItem, 'id' | 'status' | 'submittedAt'> & { website?: string }
  ) => Promise<void>;

  // User Auth & Profile (Token held strictly in React state memory — never localStorage)
  user: UserAccount | null;
  userToken: string | null;
  favorites: string[];
  watchlist: WatchlistEntry[];
  savedNewsIds: string[];
  followedDubIds: string[];
  releaseReminders: string[];
  likedAnimeIds: string[];
  dislikedAnimeIds: string[];
  signupUser: (input: SignupInput) => Promise<UserAccount>;
  loginUser: (input: LoginInput) => Promise<UserAccount>;
  loginDemoUser: () => Promise<UserAccount>;
  logoutUser: () => Promise<void>;
  updateUserProfile: (updates: UpdateUserProfileInput) => Promise<UserAccount>;
  uploadUserAvatar: (dataUrl: string) => Promise<UserAccount>;
  toggleFavoriteAnime: (animeId: string) => Promise<void>;
  upsertWatchlistEntry: (
    animeId: string,
    status: WatchlistStatus,
    episodesWatched?: number,
    notes?: string
  ) => Promise<void>;
  removeWatchlistEntry: (animeId: string) => Promise<void>;
  toggleSavedNews: (newsId: string) => Promise<void>;
  toggleFollowDub: (dubId: string) => Promise<void>;
  toggleReleaseReminder: (releaseId: string) => Promise<void>;
  setAnimeFeedback: (animeId: string, feedback: 'like' | 'dislike' | null) => Promise<void>;

  // Admin Hindi Dub Tracker CRUD & Publish
  createHindiDub: (dub: HindiDubEntry) => Promise<HindiDubEntry>;
  updateHindiDub: (dub: HindiDubEntry) => Promise<HindiDubEntry>;
  toggleHindiDubPublish: (id: string, published: boolean) => Promise<HindiDubEntry>;
  deleteHindiDub: (id: string) => Promise<void>;

  // Admin Auto Anime Discovery (Jikan v4 integration)
  fetchDiscovery: () => Promise<DiscoveryState>;
  refreshDiscovery: (
    buckets?: DiscoveryBucket[]
  ) => Promise<{ discovery: DiscoveryState; stats: DiscoveryRefreshStats; warning?: string }>;
  updateDiscoveredAnime: (
    id: string,
    draft: Partial<AnimeItem>
  ) => Promise<{ entry: DiscoveredAnimeEntry; discovery: DiscoveryState }>;
  approveDiscoveredAnime: (
    id: string,
    overrides?: Partial<AnimeItem>
  ) => Promise<{ anime: AnimeItem; discovery: DiscoveryState }>;
  rejectDiscoveredAnime: (id: string) => Promise<DiscoveryState>;

  // Membership & Monetization Demo Interface
  membershipConfig: MembershipConfigState;
  previewUserMembership: (
    tier: MembershipTierId,
    billingCycle: BillingCycle,
    promoCode?: string
  ) => Promise<{ user: UserAccount; message: string }>;
  cancelUserMembership: (immediate?: boolean) => Promise<{ user: UserAccount; message: string }>;
  resumeUserMembership: () => Promise<{ user: UserAccount; message: string }>;
  fetchAdminMemberships: () => Promise<AdminMembershipOverview>;
  saveMembershipConfig: (config: MembershipConfigState) => Promise<AdminMembershipOverview>;
  updateUserMembershipByAdmin: (
    userId: string,
    patch: { tier?: MembershipTierId; billingCycle?: BillingCycle; status?: SubscriptionStatus; expiresAt?: string }
  ) => Promise<AdminMembershipOverview>;

  // Advertisement Management & Network Verification
  adConfig: AdManagementConfig;
  recordAdEvent: (bannerId: string, type: 'impression' | 'click') => Promise<void>;
  fetchAdminAds: () => Promise<AdminAdsOverview>;
  updateAdGlobalSettings: (settings: {
    globalEnabled?: boolean;
    desktopSidebarEnabled?: boolean;
  }) => Promise<AdminAdsOverview>;
  createAdBanner: (input: AdBannerMutationInput) => Promise<{ banner: AdBannerItem } & AdminAdsOverview>;
  updateAdBanner: (
    id: string,
    input: AdBannerMutationInput
  ) => Promise<{ banner: AdBannerItem } & AdminAdsOverview>;
  toggleAdBanner: (
    id: string,
    enabled?: boolean
  ) => Promise<{ banner: AdBannerItem } & AdminAdsOverview>;
  deleteAdBanner: (id: string) => Promise<AdminAdsOverview>;
  createAdNetwork: (input: AdNetworkCreateInput) => Promise<{ network: AdNetworkEntry } & AdminAdsOverview>;
  verifyAdNetwork: (
    id: string,
    checklist: AdNetworkVerifyChecklist
  ) => Promise<{ network: AdNetworkEntry } & AdminAdsOverview>;
  rejectAdNetwork: (id: string) => Promise<{ network: AdNetworkEntry } & AdminAdsOverview>;
  deleteAdNetwork: (id: string) => Promise<AdminAdsOverview>;
}

const KairoDataContext = createContext<KairoDataContextValue | null>(null);

export const KairoDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<KairoDatabaseState>(() => createInitialDatabaseState());
  const [loading, setLoading] = useState<boolean>(true);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  // User session stored in memory only (never trusted from localStorage)
  const [userToken, setUserToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);

  // Guest-only convenience preferences while browsing signed out
  const [guestFavorites, setGuestFavorites] = useState<string[]>(() =>
    loadGuestList(GUEST_BOOKMARKS_KEY, ['crimson-chai-chronicles', 'kagura-express'])
  );
  const [guestWatchlist, setGuestWatchlist] = useState<WatchlistEntry[]>(() =>
    loadGuestWatchlist()
  );
  const [guestSavedNewsIds, setGuestSavedNewsIds] = useState<string[]>(() =>
    loadGuestList(GUEST_SAVED_NEWS_KEY, [])
  );
  const [guestFollowedDubIds, setGuestFollowedDubIds] = useState<string[]>(() =>
    loadGuestList(GUEST_FOLLOWED_DUBS_KEY, [])
  );
  const [guestReleaseReminders, setGuestReleaseReminders] = useState<string[]>(() =>
    loadGuestList(GUEST_RELEASE_REMINDERS_KEY, [])
  );
  const [guestLikedAnimeIds, setGuestLikedAnimeIds] = useState<string[]>(() =>
    loadGuestList(GUEST_LIKED_ANIME_KEY, [])
  );
  const [guestDislikedAnimeIds, setGuestDislikedAnimeIds] = useState<string[]>(() =>
    loadGuestList(GUEST_DISLIKED_ANIME_KEY, [])
  );

  const refreshData = useCallback(
    async (tokenOverride?: string | null) => {
      const token = tokenOverride !== undefined ? tokenOverride : adminToken;
      const fetched = await kairoRepository.fetchSiteData(token);
      setData(fetched);
      setLoading(false);
    },
    [adminToken]
  );

  useEffect(() => {
    refreshData(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveAdminData = useCallback(
    async (nextData: KairoDatabaseState) => {
      if (!adminToken) {
        throw new Error('Admin authentication required');
      }
      const saved = await kairoRepository.saveSiteData(nextData, adminToken);
      setData(saved);
    },
    [adminToken]
  );

  const createAnime = useCallback(
    async (anime: AnimeItem) => {
      if (!adminToken) {
        throw new Error('Admin authentication required');
      }
      const res = await kairoRepository.createAnime(anime, adminToken);
      setData(res.data);
      return res.anime;
    },
    [adminToken]
  );

  const updateAnime = useCallback(
    async (anime: AnimeItem) => {
      if (!adminToken) {
        throw new Error('Admin authentication required');
      }
      const res = await kairoRepository.updateAnime(anime, adminToken);
      setData(res.data);
      return res.anime;
    },
    [adminToken]
  );

  const saveAnimeEpisodes = useCallback(
    async (
      animeId: string,
      episodeGuide: EpisodeGuideItem[],
      seriesTimestamps?: {
        introStartSec?: number;
        introEndSec?: number;
        recapStartSec?: number;
        recapEndSec?: number;
      }
    ) => {
      if (!adminToken) {
        throw new Error('Admin authentication required');
      }
      const res = await kairoRepository.saveAnimeEpisodes(
        animeId,
        episodeGuide,
        adminToken,
        seriesTimestamps
      );
      setData(res.data);
      return res.anime;
    },
    [adminToken]
  );

  const deleteAnime = useCallback(
    async (id: string) => {
      if (!adminToken) {
        throw new Error('Admin authentication required');
      }
      const nextData = await kairoRepository.deleteAnime(id, adminToken);
      setData(nextData);
    },
    [adminToken]
  );

  const uploadPoster = useCallback(
    async (title: string, dataUrl: string, kind: 'Poster' | 'Banner' = 'Poster') => {
      if (!adminToken) {
        throw new Error('Admin authentication required');
      }
      const poster = await kairoRepository.uploadPoster(title, dataUrl, adminToken, kind);
      setData((prev) => ({
        ...prev,
        posters: [poster, ...prev.posters],
      }));
      return poster;
    },
    [adminToken]
  );

  const uploadTestVideo = useCallback(
    async (dataUrl: string) => {
      if (!adminToken) {
        throw new Error('Admin authentication required');
      }
      return kairoRepository.uploadTestVideo(dataUrl, adminToken);
    },
    [adminToken]
  );

  const submitRequest = useCallback(
    async (input: Omit<UserRequestItem, 'id' | 'status' | 'submittedAt'> & { website?: string }) => {
      await kairoRepository.submitUserRequest(input);
      if (adminToken) {
        await refreshData(adminToken);
      }
    },
    [adminToken, refreshData]
  );

  const logoutAdmin = useCallback(async () => {
    const token = adminToken;
    setAdminToken(null);
    await kairoRepository.logoutAdmin(token);
    await refreshData(null);
  }, [adminToken, refreshData]);

  const signupUser = useCallback(async (input: SignupInput) => {
    const session = await kairoRepository.signupUser(input);
    setUserToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const loginUser = useCallback(async (input: LoginInput) => {
    const session = await kairoRepository.loginUser(input);
    setUserToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const loginDemoUser = useCallback(async () => {
    const session = await kairoRepository.loginDemoUser();
    setUserToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const logoutUser = useCallback(async () => {
    const token = userToken;
    setUserToken(null);
    setUser(null);
    await kairoRepository.logoutUser(token);
  }, [userToken]);

  const updateUserProfile = useCallback(
    async (updates: UpdateUserProfileInput) => {
      if (!userToken) {
        throw new Error('Please sign in to save profile changes.');
      }
      const updated = await kairoRepository.updateUserProfile(updates, userToken);
      setUser(updated);
      return updated;
    },
    [userToken]
  );

  const uploadUserAvatar = useCallback(
    async (dataUrl: string) => {
      if (!userToken) {
        throw new Error('Please sign in to upload a profile picture.');
      }
      const res = await kairoRepository.uploadUserAvatar(dataUrl, userToken);
      setUser(res.user);
      return res.user;
    },
    [userToken]
  );

  const favorites = user ? user.favorites : guestFavorites;
  const watchlist = user ? user.watchlist : guestWatchlist;
  const savedNewsIds = user ? user.savedNewsIds : guestSavedNewsIds;
  const followedDubIds = user ? user.followedDubIds || [] : guestFollowedDubIds;
  const releaseReminders = user ? user.releaseReminders || [] : guestReleaseReminders;
  const likedAnimeIds = user ? user.likedAnimeIds || [] : guestLikedAnimeIds;
  const dislikedAnimeIds = user ? user.dislikedAnimeIds || [] : guestDislikedAnimeIds;

  const toggleFavoriteAnime = useCallback(
    async (animeId: string) => {
      if (user && userToken) {
        const nextFavs = user.favorites.includes(animeId)
          ? user.favorites.filter((id) => id !== animeId)
          : [...user.favorites, animeId];
        setUser((prev) => (prev ? { ...prev, favorites: nextFavs } : prev));
        try {
          const updated = await kairoRepository.updateUserProfile({ favorites: nextFavs }, userToken);
          setUser(updated);
        } catch {
          setUser((prev) => (prev ? { ...prev, favorites: user.favorites } : prev));
        }
        return;
      }

      setGuestFavorites((prev) => {
        const next = prev.includes(animeId) ? prev.filter((id) => id !== animeId) : [...prev, animeId];
        try {
          localStorage.setItem(GUEST_BOOKMARKS_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [user, userToken]
  );

  const upsertWatchlistEntry = useCallback(
    async (animeId: string, status: WatchlistStatus, episodesWatched?: number, notes?: string) => {
      const computeNext = (current: WatchlistEntry[]): WatchlistEntry[] => {
        const existing = current.find((w) => w.animeId === animeId);
        const nextEntry: WatchlistEntry = {
          animeId,
          status,
          episodesWatched:
            episodesWatched !== undefined ? Math.max(0, episodesWatched) : existing?.episodesWatched ?? 0,
          notes: notes !== undefined ? notes : existing?.notes,
          updatedAt: new Date().toISOString(),
        };
        const without = current.filter((w) => w.animeId !== animeId);
        return [nextEntry, ...without];
      };

      if (user && userToken) {
        const nextList = computeNext(user.watchlist);
        setUser((prev) => (prev ? { ...prev, watchlist: nextList } : prev));
        try {
          const updated = await kairoRepository.updateUserProfile({ watchlist: nextList }, userToken);
          setUser(updated);
        } catch {
          setUser((prev) => (prev ? { ...prev, watchlist: user.watchlist } : prev));
        }
        return;
      }

      setGuestWatchlist((prev) => {
        const next = computeNext(prev);
        try {
          localStorage.setItem(GUEST_WATCHLIST_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [user, userToken]
  );

  const removeWatchlistEntry = useCallback(
    async (animeId: string) => {
      if (user && userToken) {
        const nextList = user.watchlist.filter((w) => w.animeId !== animeId);
        setUser((prev) => (prev ? { ...prev, watchlist: nextList } : prev));
        try {
          const updated = await kairoRepository.updateUserProfile({ watchlist: nextList }, userToken);
          setUser(updated);
        } catch {
          setUser((prev) => (prev ? { ...prev, watchlist: user.watchlist } : prev));
        }
        return;
      }
      setGuestWatchlist((prev) => {
        const next = prev.filter((w) => w.animeId !== animeId);
        try {
          localStorage.setItem(GUEST_WATCHLIST_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [user, userToken]
  );

  const toggleSavedNews = useCallback(
    async (newsId: string) => {
      if (user && userToken) {
        const nextNews = user.savedNewsIds.includes(newsId)
          ? user.savedNewsIds.filter((id) => id !== newsId)
          : [...user.savedNewsIds, newsId];
        setUser((prev) => (prev ? { ...prev, savedNewsIds: nextNews } : prev));
        try {
          const updated = await kairoRepository.updateUserProfile(
            { savedNewsIds: nextNews },
            userToken
          );
          setUser(updated);
        } catch {
          setUser((prev) => (prev ? { ...prev, savedNewsIds: user.savedNewsIds } : prev));
        }
        return;
      }

      setGuestSavedNewsIds((prev) => {
        const next = prev.includes(newsId) ? prev.filter((id) => id !== newsId) : [...prev, newsId];
        try {
          localStorage.setItem(GUEST_SAVED_NEWS_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [user, userToken]
  );

  const toggleFollowDub = useCallback(
    async (dubId: string) => {
      if (user && userToken) {
        const prevList = user.followedDubIds || [];
        const nextDubs = prevList.includes(dubId)
          ? prevList.filter((id) => id !== dubId)
          : [...prevList, dubId];
        setUser((prev) => (prev ? { ...prev, followedDubIds: nextDubs } : prev));
        try {
          const updated = await kairoRepository.updateUserProfile(
            { followedDubIds: nextDubs },
            userToken
          );
          setUser(updated);
        } catch {
          setUser((prev) => (prev ? { ...prev, followedDubIds: prevList } : prev));
        }
        return;
      }

      setGuestFollowedDubIds((prev) => {
        const next = prev.includes(dubId) ? prev.filter((id) => id !== dubId) : [...prev, dubId];
        try {
          localStorage.setItem(GUEST_FOLLOWED_DUBS_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [user, userToken]
  );

  const toggleReleaseReminder = useCallback(
    async (releaseId: string) => {
      if (user && userToken) {
        const prevList = user.releaseReminders || [];
        const nextReminders = prevList.includes(releaseId)
          ? prevList.filter((id) => id !== releaseId)
          : [...prevList, releaseId];
        setUser((prev) => (prev ? { ...prev, releaseReminders: nextReminders } : prev));
        try {
          const updated = await kairoRepository.updateUserProfile(
            { releaseReminders: nextReminders },
            userToken
          );
          setUser(updated);
        } catch {
          setUser((prev) => (prev ? { ...prev, releaseReminders: prevList } : prev));
        }
        return;
      }

      setGuestReleaseReminders((prev) => {
        const next = prev.includes(releaseId)
          ? prev.filter((id) => id !== releaseId)
          : [...prev, releaseId];
        try {
          localStorage.setItem(GUEST_RELEASE_REMINDERS_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [user, userToken]
  );

  const setAnimeFeedback = useCallback(
    async (animeId: string, feedback: 'like' | 'dislike' | null) => {
      const computeNext = (likes: string[], dislikes: string[]) => {
        const cleanLikes = likes.filter((id) => id !== animeId);
        const cleanDislikes = dislikes.filter((id) => id !== animeId);
        if (feedback === 'like') cleanLikes.push(animeId);
        if (feedback === 'dislike') cleanDislikes.push(animeId);
        return { cleanLikes, cleanDislikes };
      };

      if (user && userToken) {
        const prevLikes = user.likedAnimeIds || [];
        const prevDislikes = user.dislikedAnimeIds || [];
        const { cleanLikes, cleanDislikes } = computeNext(prevLikes, prevDislikes);
        setUser((prev) =>
          prev ? { ...prev, likedAnimeIds: cleanLikes, dislikedAnimeIds: cleanDislikes } : prev
        );
        try {
          const updated = await kairoRepository.updateUserProfile(
            { likedAnimeIds: cleanLikes, dislikedAnimeIds: cleanDislikes },
            userToken
          );
          setUser(updated);
        } catch {
          setUser((prev) =>
            prev ? { ...prev, likedAnimeIds: prevLikes, dislikedAnimeIds: prevDislikes } : prev
          );
        }
        return;
      }

      const { cleanLikes, cleanDislikes } = computeNext(guestLikedAnimeIds, guestDislikedAnimeIds);
      setGuestLikedAnimeIds(cleanLikes);
      setGuestDislikedAnimeIds(cleanDislikes);
      try {
        localStorage.setItem(GUEST_LIKED_ANIME_KEY, JSON.stringify(cleanLikes));
        localStorage.setItem(GUEST_DISLIKED_ANIME_KEY, JSON.stringify(cleanDislikes));
      } catch {
        // ignore storage quota errors
      }
    },
    [user, userToken, guestLikedAnimeIds, guestDislikedAnimeIds]
  );

  const createHindiDub = useCallback(
    async (dub: HindiDubEntry) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.createHindiDub(dub, adminToken);
      setData(res.data);
      return res.dub;
    },
    [adminToken]
  );

  const updateHindiDub = useCallback(
    async (dub: HindiDubEntry) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.updateHindiDub(dub, adminToken);
      setData(res.data);
      return res.dub;
    },
    [adminToken]
  );

  const toggleHindiDubPublish = useCallback(
    async (id: string, published: boolean) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.toggleHindiDubPublish(id, published, adminToken);
      setData(res.data);
      return res.dub;
    },
    [adminToken]
  );

  const deleteHindiDub = useCallback(
    async (id: string) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const nextData = await kairoRepository.deleteHindiDub(id, adminToken);
      setData(nextData);
    },
    [adminToken]
  );

  const fetchDiscovery = useCallback(async () => {
    if (!adminToken) throw new Error('Admin authentication required');
    return kairoRepository.fetchAdminDiscovery(adminToken);
  }, [adminToken]);

  const refreshDiscovery = useCallback(
    async (buckets?: DiscoveryBucket[]) => {
      if (!adminToken) throw new Error('Admin authentication required');
      return kairoRepository.refreshAdminDiscovery(adminToken, buckets);
    },
    [adminToken]
  );

  const updateDiscoveredAnime = useCallback(
    async (id: string, draft: Partial<AnimeItem>) => {
      if (!adminToken) throw new Error('Admin authentication required');
      return kairoRepository.updateDiscoveredAnime(id, draft, adminToken);
    },
    [adminToken]
  );

  const approveDiscoveredAnime = useCallback(
    async (id: string, overrides?: Partial<AnimeItem>) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.approveDiscoveredAnime(id, adminToken, overrides);
      setData(res.data);
      return { anime: res.anime, discovery: res.discovery };
    },
    [adminToken]
  );

  const rejectDiscoveredAnime = useCallback(
    async (id: string) => {
      if (!adminToken) throw new Error('Admin authentication required');
      return kairoRepository.rejectDiscoveredAnime(id, adminToken);
    },
    [adminToken]
  );

  const membershipConfig = useMemo<MembershipConfigState>(
    () => data.membershipConfig || DEFAULT_MEMBERSHIP_CONFIG,
    [data.membershipConfig]
  );

  const previewUserMembership = useCallback(
    async (tier: MembershipTierId, billingCycle: BillingCycle, promoCode?: string) => {
      if (!userToken) {
        throw new Error('Please sign in first to preview a membership tier in demo mode.');
      }
      const res = await kairoRepository.previewUserMembership(
        { tier, billingCycle, promoCode },
        userToken
      );
      setUser(res.user);
      return res;
    },
    [userToken]
  );

  const cancelUserMembership = useCallback(
    async (immediate = false) => {
      if (!userToken) {
        throw new Error('Please sign in to manage your demo membership.');
      }
      const res = await kairoRepository.cancelUserMembership(immediate, userToken);
      setUser(res.user);
      return res;
    },
    [userToken]
  );

  const resumeUserMembership = useCallback(async () => {
    if (!userToken) {
      throw new Error('Please sign in to manage your demo membership.');
    }
    const res = await kairoRepository.resumeUserMembership(userToken);
    setUser(res.user);
    return res;
  }, [userToken]);

  const fetchAdminMemberships = useCallback(async () => {
    if (!adminToken) throw new Error('Admin authentication required');
    return kairoRepository.fetchAdminMemberships(adminToken);
  }, [adminToken]);

  const saveMembershipConfig = useCallback(
    async (config: MembershipConfigState) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.saveMembershipConfig(config, adminToken);
      setData(res.data);
      return {
        stats: res.stats,
        subscribers: res.subscribers,
        config: res.config,
      };
    },
    [adminToken]
  );

  const updateUserMembershipByAdmin = useCallback(
    async (
      userId: string,
      patch: { tier?: MembershipTierId; billingCycle?: BillingCycle; status?: SubscriptionStatus; expiresAt?: string }
    ) => {
      if (!adminToken) throw new Error('Admin authentication required');
      return kairoRepository.updateUserMembershipByAdmin(userId, patch, adminToken);
    },
    [adminToken]
  );

  const adConfig = useMemo<AdManagementConfig>(
    () => data.adConfig || DEFAULT_AD_CONFIG,
    [data.adConfig]
  );

  const recordAdEvent = useCallback(async (bannerId: string, type: 'impression' | 'click') => {
    const res = await kairoRepository.recordAdEvent(bannerId, type);
    if (res && (typeof res.impressions === 'number' || typeof res.clicks === 'number')) {
      setData((prev) => {
        const currentConfig = prev.adConfig || DEFAULT_AD_CONFIG;
        return {
          ...prev,
          adConfig: {
            ...currentConfig,
            banners: currentConfig.banners.map((b) =>
              b.id === bannerId
                ? {
                    ...b,
                    impressions: typeof res.impressions === 'number' ? res.impressions : b.impressions,
                    clicks: typeof res.clicks === 'number' ? res.clicks : b.clicks,
                  }
                : b
            ),
          },
        };
      });
    }
  }, []);

  const fetchAdminAds = useCallback(async () => {
    if (!adminToken) throw new Error('Admin authentication required');
    return kairoRepository.fetchAdminAds(adminToken);
  }, [adminToken]);

  const updateAdGlobalSettings = useCallback(
    async (settings: { globalEnabled?: boolean; desktopSidebarEnabled?: boolean }) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.updateAdGlobalSettings(settings, adminToken);
      setData(res.data);
      return { config: res.config, stats: res.stats };
    },
    [adminToken]
  );

  const createAdBanner = useCallback(
    async (input: AdBannerMutationInput) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.createAdBanner(input, adminToken);
      setData(res.data);
      return { banner: res.banner, config: res.config, stats: res.stats };
    },
    [adminToken]
  );

  const updateAdBanner = useCallback(
    async (id: string, input: AdBannerMutationInput) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.updateAdBanner(id, input, adminToken);
      setData(res.data);
      return { banner: res.banner, config: res.config, stats: res.stats };
    },
    [adminToken]
  );

  const toggleAdBanner = useCallback(
    async (id: string, enabled?: boolean) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.toggleAdBanner(id, adminToken, enabled);
      setData(res.data);
      return { banner: res.banner, config: res.config, stats: res.stats };
    },
    [adminToken]
  );

  const deleteAdBanner = useCallback(
    async (id: string) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.deleteAdBanner(id, adminToken);
      setData(res.data);
      return { config: res.config, stats: res.stats };
    },
    [adminToken]
  );

  const createAdNetwork = useCallback(
    async (input: AdNetworkCreateInput) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.createAdNetwork(input, adminToken);
      setData(res.data);
      return { network: res.network, config: res.config, stats: res.stats };
    },
    [adminToken]
  );

  const verifyAdNetwork = useCallback(
    async (id: string, checklist: AdNetworkVerifyChecklist) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.verifyAdNetwork(id, checklist, adminToken);
      setData(res.data);
      return { network: res.network, config: res.config, stats: res.stats };
    },
    [adminToken]
  );

  const rejectAdNetwork = useCallback(
    async (id: string) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.rejectAdNetwork(id, adminToken);
      setData(res.data);
      return { network: res.network, config: res.config, stats: res.stats };
    },
    [adminToken]
  );

  const deleteAdNetwork = useCallback(
    async (id: string) => {
      if (!adminToken) throw new Error('Admin authentication required');
      const res = await kairoRepository.deleteAdNetwork(id, adminToken);
      setData(res.data);
      return { config: res.config, stats: res.stats };
    },
    [adminToken]
  );

  const contextValue = useMemo<KairoDataContextValue>(
    () => ({
      data,
      loading,
      adminToken,
      setAdminToken,
      logoutAdmin,
      refreshData,
      saveAdminData,
      createAnime,
      updateAnime,
      saveAnimeEpisodes,
      deleteAnime,
      uploadPoster,
      uploadTestVideo,
      submitRequest,
      user,
      userToken,
      favorites,
      watchlist,
      savedNewsIds,
      followedDubIds,
      releaseReminders,
      likedAnimeIds,
      dislikedAnimeIds,
      signupUser,
      loginUser,
      loginDemoUser,
      logoutUser,
      updateUserProfile,
      uploadUserAvatar,
      toggleFavoriteAnime,
      upsertWatchlistEntry,
      removeWatchlistEntry,
      toggleSavedNews,
      toggleFollowDub,
      toggleReleaseReminder,
      setAnimeFeedback,
      createHindiDub,
      updateHindiDub,
      toggleHindiDubPublish,
      deleteHindiDub,
      fetchDiscovery,
      refreshDiscovery,
      updateDiscoveredAnime,
      approveDiscoveredAnime,
      rejectDiscoveredAnime,
      membershipConfig,
      previewUserMembership,
      cancelUserMembership,
      resumeUserMembership,
      fetchAdminMemberships,
      saveMembershipConfig,
      updateUserMembershipByAdmin,
      adConfig,
      recordAdEvent,
      fetchAdminAds,
      updateAdGlobalSettings,
      createAdBanner,
      updateAdBanner,
      toggleAdBanner,
      deleteAdBanner,
      createAdNetwork,
      verifyAdNetwork,
      rejectAdNetwork,
      deleteAdNetwork,
    }),
    [
      data,
      loading,
      adminToken,
      logoutAdmin,
      refreshData,
      saveAdminData,
      createAnime,
      updateAnime,
      saveAnimeEpisodes,
      deleteAnime,
      uploadPoster,
      uploadTestVideo,
      submitRequest,
      user,
      userToken,
      favorites,
      watchlist,
      savedNewsIds,
      followedDubIds,
      releaseReminders,
      likedAnimeIds,
      dislikedAnimeIds,
      signupUser,
      loginUser,
      loginDemoUser,
      logoutUser,
      updateUserProfile,
      uploadUserAvatar,
      toggleFavoriteAnime,
      upsertWatchlistEntry,
      removeWatchlistEntry,
      toggleSavedNews,
      toggleFollowDub,
      toggleReleaseReminder,
      setAnimeFeedback,
      createHindiDub,
      updateHindiDub,
      toggleHindiDubPublish,
      deleteHindiDub,
      fetchDiscovery,
      refreshDiscovery,
      updateDiscoveredAnime,
      approveDiscoveredAnime,
      rejectDiscoveredAnime,
      membershipConfig,
      previewUserMembership,
      cancelUserMembership,
      resumeUserMembership,
      fetchAdminMemberships,
      saveMembershipConfig,
      updateUserMembershipByAdmin,
      adConfig,
      recordAdEvent,
      fetchAdminAds,
      updateAdGlobalSettings,
      createAdBanner,
      updateAdBanner,
      toggleAdBanner,
      deleteAdBanner,
      createAdNetwork,
      verifyAdNetwork,
      rejectAdNetwork,
      deleteAdNetwork,
    ]
  );

  return (
    <KairoDataContext.Provider value={contextValue}>
      {children}
    </KairoDataContext.Provider>
  );
};

export function useKairoData(): KairoDataContextValue {
  const ctx = useContext(KairoDataContext);
  if (!ctx) {
    throw new Error('useKairoData must be used within KairoDataProvider');
  }
  return ctx;
}

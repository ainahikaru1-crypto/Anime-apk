import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Bookmark,
  Camera,
  Check,
  Crown,
  Download,
  FileText,
  Heart,
  ListChecks,
  Lock,
  LogOut,
  Minus,
  Newspaper,
  Palette,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { AnimeCard } from '../components/AnimeCard';
import { ArtworkCard } from '../components/ArtworkCard';
import { AuthSection } from '../components/AuthSection';
import { MembershipBadge } from '../components/MembershipBadge';
import { PageHeader } from '../components/PageHeader';
import type {
  BillingCycle,
  MembershipTierId,
  PageRoute,
  ProfileThemeId,
  UserNotificationPrefs,
  WatchlistStatus,
} from '../types';
import {
  PROFILE_THEMES,
  canUseProfileTheme,
  formatMembershipDate,
  getBillingCycleLabel,
  getEffectiveMembershipTier,
  getPlanPriceForCycle,
  getProfileThemeDefinition,
  getTierDisplayName,
  hasEnhancedWatchlist,
  isAdFreeUser,
} from '../utils/membership';

interface ProfilePageProps {
  onSelectAnime: (id: string) => void;
  onSelectNews: (newsId: string) => void;
  onNavigate: (page: PageRoute) => void;
}

type ProfileTab =
  | 'profile'
  | 'membership'
  | 'watchlist'
  | 'favorites'
  | 'news'
  | 'notifications';

const PRESET_AVATARS = [
  {
    label: 'Crimson Chai',
    url: '/src/assets/images/anime_crimson_chai_1796060154387.jpg',
  },
  {
    label: 'Astral Monsoon',
    url: '/src/assets/images/anime_astral_monsoon_1796060154957.jpg',
  },
  {
    label: 'Velvet Takt',
    url: '/src/assets/images/anime_velvet_takt_1796060155235.jpg',
  },
  {
    label: 'Kagura Express',
    url: '/src/assets/images/anime_kagura_express_1796060156325.jpg',
  },
];

const WATCHLIST_STATUSES: WatchlistStatus[] = [
  'Plan to Watch',
  'Watching',
  'Completed',
  'On Hold',
  'Dropped',
];

const NOTIFICATION_ITEMS: {
  key: keyof UserNotificationPrefs;
  title: string;
  description: string;
}[] = [
  {
    key: 'hindiDubAlerts',
    title: 'Hindi Dub Release & Batch Alerts',
    description: 'Notify me when tracked anime announce or release new Hindi audio episodes in India.',
  },
  {
    key: 'weeklyCalendarReminders',
    title: 'Weekly IST Broadcast Reminders',
    description: 'Morning digest for Crunchyroll India, Netflix, and Muse India IST episode drops.',
  },
  {
    key: 'editorialNewsletter',
    title: 'Kairo Editorial Newsletter',
    description: 'Curated seasonal spotlights, voice actor interviews, and Indian theatrical features.',
  },
  {
    key: 'communityReplyAlerts',
    title: 'Community Replies & Poll Updates',
    description: 'Alerts when fellow chapter members reply to your community discussions.',
  },
  {
    key: 'watchPartyCityAlerts',
    title: 'City Chapter Watch Party Alerts',
    description: 'Local meetup invitations for Mumbai, Delhi NCR, Bengaluru, Pune, and Hyderabad desks.',
  },
];

export const ProfilePage: React.FC<ProfilePageProps> = ({
  onSelectAnime,
  onSelectNews,
  onNavigate,
}) => {
  const {
    data,
    user,
    favorites,
    watchlist,
    savedNewsIds,
    releaseReminders,
    membershipConfig,
    logoutUser,
    updateUserProfile,
    uploadUserAvatar,
    toggleFavoriteAnime,
    upsertWatchlistEntry,
    removeWatchlistEntry,
    toggleSavedNews,
    toggleReleaseReminder,
    previewUserMembership,
    cancelUserMembership,
    resumeUserMembership,
  } = useKairoData();

  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
  const [name, setName] = useState(user?.name || '');
  const [city, setCity] = useState(user?.city || 'Mumbai');
  const [favoriteGenre, setFavoriteGenre] = useState(user?.favoriteGenre || 'Historical & Drama');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [prefs, setPrefs] = useState<UserNotificationPrefs>(
    user?.notificationPrefs || {
      hindiDubAlerts: true,
      weeklyCalendarReminders: true,
      editorialNewsletter: true,
      communityReplyAlerts: true,
      watchPartyCityAlerts: false,
    }
  );

  const [watchlistFilter, setWatchlistFilter] = useState<'All' | WatchlistStatus>('All');
  const [watchlistSort, setWatchlistSort] = useState<'updated' | 'progress_desc' | 'title'>('updated');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [quickAddAnimeId, setQuickAddAnimeId] = useState<string>('');
  const [quickAddStatus, setQuickAddStatus] = useState<WatchlistStatus>('Plan to Watch');

  const [previewTier, setPreviewTier] = useState<MembershipTierId>(
    user?.membership?.tier || 'plus'
  );
  const [previewCycle, setPreviewCycle] = useState<BillingCycle>(
    user?.membership?.billingCycle || 'monthly'
  );
  const [membershipBusy, setMembershipBusy] = useState(false);

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCity(user.city);
    setFavoriteGenre(user.favoriteGenre);
    setBio(user.bio || '');
    setAvatarUrl(user.avatarUrl || '');
    setPrefs(user.notificationPrefs);
    if (user.membership) {
      setPreviewTier(user.membership.tier);
      setPreviewCycle(user.membership.billingCycle);
    }
  }, [user]);

  const effectiveTier = getEffectiveMembershipTier(user);
  const activeTheme = getProfileThemeDefinition(user?.membership?.profileTheme);
  const adFree = isAdFreeUser(user);
  const enhancedWatchlist = hasEnhancedWatchlist(user);

  const publishedCatalog = useMemo(
    () => data.animeCatalog.filter((a) => a.published !== false),
    [data.animeCatalog]
  );

  const favoriteAnimeList = useMemo(
    () => data.animeCatalog.filter((a) => favorites.includes(a.id)),
    [data.animeCatalog, favorites]
  );

  const savedNewsList = useMemo(
    () => data.newsArticles.filter((n) => savedNewsIds.includes(n.id)),
    [data.newsArticles, savedNewsIds]
  );

  const availableToWatchlist = useMemo(() => {
    const existingIds = new Set(watchlist.map((w) => w.animeId));
    return publishedCatalog.filter((a) => !existingIds.has(a.id));
  }, [publishedCatalog, watchlist]);

  const filteredWatchlist = useMemo(() => {
    const base =
      watchlistFilter === 'All'
        ? watchlist
        : watchlist.filter((entry) => entry.status === watchlistFilter);

    if (!enhancedWatchlist || watchlistSort === 'updated') {
      return base;
    }

    return [...base].sort((a, b) => {
      const animeA = data.animeCatalog.find((x) => x.id === a.animeId);
      const animeB = data.animeCatalog.find((x) => x.id === b.animeId);
      if (watchlistSort === 'title') {
        return (animeA?.title || '').localeCompare(animeB?.title || '');
      }
      const pctA = animeA ? a.episodesWatched / Math.max(1, animeA.episodes) : 0;
      const pctB = animeB ? b.episodesWatched / Math.max(1, animeB.episodes) : 0;
      return pctB - pctA;
    });
  }, [watchlist, watchlistFilter, enhancedWatchlist, watchlistSort, data.animeCatalog]);

  const watchlistAnalytics = useMemo(() => {
    const totalEpisodesWatched = watchlist.reduce((sum, entry) => sum + entry.episodesWatched, 0);
    const completedCount = watchlist.filter((e) => e.status === 'Completed').length;
    const watchingCount = watchlist.filter((e) => e.status === 'Watching').length;
    const pctList = watchlist.map((entry) => {
      const anime = data.animeCatalog.find((a) => a.id === entry.animeId);
      if (!anime) return 0;
      return Math.min(100, Math.round((entry.episodesWatched / Math.max(1, anime.episodes)) * 100));
    });
    const avgCompletionPct =
      pctList.length > 0
        ? Math.round(pctList.reduce((sum, pct) => sum + pct, 0) / pctList.length)
        : 0;

    return {
      totalEpisodesWatched,
      completedCount,
      watchingCount,
      avgCompletionPct,
    };
  }, [watchlist, data.animeCatalog]);

  const activeAlertsCount = useMemo(
    () => Object.values(prefs).filter(Boolean).length,
    [prefs]
  );

  const showSuccess = (msg: string) => {
    setErrorMsg('');
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg('');
    if (name.trim().length < 2) {
      setErrorMsg('Display name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile({
        name: name.trim(),
        city,
        favoriteGenre,
        bio: bio.trim(),
        avatarUrl,
      });
      showSuccess('Profile details saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectPresetAvatar = async (url: string) => {
    setAvatarUrl(url);
    if (!user) return;
    try {
      await updateUserProfile({ avatarUrl: url });
      showSuccess('Profile picture updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update profile picture.');
    }
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Please choose a PNG, JPEG, or WEBP image file.');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setErrorMsg('Profile picture file must be smaller than 2.5 MB.');
      return;
    }

    setUploadingAvatar(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result) throw new Error('Could not read selected file.');
        const updated = await uploadUserAvatar(result);
        setAvatarUrl(updated.avatarUrl || '');
        showSuccess('Uploaded new profile picture.');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Avatar upload failed.');
      } finally {
        setUploadingAvatar(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveNotifications = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      await updateUserProfile({ notificationPrefs: prefs });
      showSuccess('Notification preferences updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save notification preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAddWatchlist = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = quickAddAnimeId || availableToWatchlist[0]?.id;
    if (!targetId) return;
    await upsertWatchlistEntry(targetId, quickAddStatus, 0);
    setQuickAddAnimeId('');
    showSuccess('Added title to your Personal Watchlist.');
  };

  const handleSelectProfileTheme = async (themeId: ProfileThemeId) => {
    if (!user) return;
    if (!canUseProfileTheme(effectiveTier, themeId)) {
      const def = PROFILE_THEMES.find((t) => t.id === themeId);
      setErrorMsg(
        `${def?.name || 'This theme'} requires ${getTierDisplayName(
          def?.requiredTier || 'plus'
        )} membership or higher.`
      );
      return;
    }
    setErrorMsg('');
    try {
      await updateUserProfile({ profileTheme: themeId });
      showSuccess('Custom profile theme applied.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not change profile theme.');
    }
  };

  const handleApplyMembershipPreview = async (
    targetTier: MembershipTierId,
    targetCycle: BillingCycle
  ) => {
    setMembershipBusy(true);
    setErrorMsg('');
    try {
      const res = await previewUserMembership(targetTier, targetCycle);
      showSuccess(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update demo plan preview.');
    } finally {
      setMembershipBusy(false);
    }
  };

  const handleCancelMembershipDemo = async (immediate = false) => {
    setMembershipBusy(true);
    setErrorMsg('');
    try {
      const res = await cancelUserMembership(immediate);
      showSuccess(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not cancel demo preview.');
    } finally {
      setMembershipBusy(false);
    }
  };

  const handleResumeMembershipDemo = async () => {
    setMembershipBusy(true);
    setErrorMsg('');
    try {
      const res = await resumeUserMembership();
      showSuccess(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not resume demo preview.');
    } finally {
      setMembershipBusy(false);
    }
  };

  const handleSaveWatchlistNote = async (
    animeId: string,
    status: WatchlistStatus,
    episodesWatched: number
  ) => {
    setSavingNote(true);
    try {
      await upsertWatchlistEntry(animeId, status, episodesWatched, noteDraft.trim());
      setEditingNoteId(null);
      setNoteDraft('');
      showSuccess('Saved episode note to your watchlist.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save watchlist note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleExportWatchlist = (format: 'csv' | 'json') => {
    if (!enhancedWatchlist || watchlist.length === 0) return;
    const rows = watchlist.map((entry) => {
      const anime = data.animeCatalog.find((a) => a.id === entry.animeId);
      return {
        animeId: entry.animeId,
        title: anime?.title || entry.animeId,
        status: entry.status,
        episodesWatched: entry.episodesWatched,
        totalEpisodes: anime?.episodes || 0,
        hindiDubStatus: anime?.hindiDubStatus || '',
        notes: entry.notes || '',
        updatedAt: entry.updatedAt,
      };
    });

    let content = '';
    let mime = 'application/json';
    let ext = 'json';
    if (format === 'json') {
      content = JSON.stringify(rows, null, 2);
    } else {
      mime = 'text/csv;charset=utf-8;';
      ext = 'csv';
      const header = 'Title,Status,Episodes Watched,Total Episodes,Hindi Dub,Notes,Updated At';
      const csvRows = rows.map((r) =>
        [
          r.title,
          r.status,
          String(r.episodesWatched),
          String(r.totalEpisodes),
          r.hindiDubStatus,
          r.notes,
          r.updatedAt,
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      );
      content = [header, ...csvRows].join('\n');
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kairo-watchlist-${new Date().toISOString().slice(0, 10)}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showSuccess(`Exported watchlist as ${ext.toUpperCase()}.`);
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
        <PageHeader
          kicker="Member Account"
          title="User Profile Dashboard"
          description="Sign in or create a verified Kairo member account to manage your profile picture, personal watchlist, favourite anime, saved news, and alert preferences."
          onBackHome={onNavigate}
          action={
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="min-h-[42px] rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
              >
                Login Page
              </button>
              <button
                type="button"
                onClick={() => onNavigate('signup')}
                className="min-h-[42px] rounded-xl border border-[#F5EFE6]/18 bg-[#241813] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
              >
                Create Account
              </button>
            </div>
          }
        />

        <AuthSection initialMode="login" onNavigate={onNavigate} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
      <PageHeader
        kicker={user.isDemo ? 'Demo Mode — Sample Member Dashboard' : 'Verified Member Dashboard'}
        title={user.name}
        description={`${user.city} Chapter · ${user.favoriteGenre} · ${user.email}`}
        onBackHome={onNavigate}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#241813] px-4 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55]"
            >
              <Shield className="h-3.5 w-3.5 text-[#C88A55]" />
              <span>Admin Desk</span>
            </button>
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/18 bg-[#1B120E] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#C88A55]" />
              <span>Logout</span>
            </button>
          </div>
        }
      />

      {user.isDemo && (
        <div className="rounded-2xl border border-[#C88A55]/35 bg-[#241813] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#E6D9C7]">
          <span>
            You are browsing in <strong className="text-[#E6B88A]">Demo Member Mode</strong> using sample profile data. Create your own email & password account for personal access.
          </span>
          <button
            type="button"
            onClick={async () => {
              await logoutUser();
              onNavigate('signup');
            }}
            className="self-start sm:self-auto rounded-lg bg-[#C88A55] px-3.5 py-1.5 font-semibold text-[#160F0C] hover:bg-[#D99B66] whitespace-nowrap"
          >
            Create Real Account
          </button>
        </div>
      )}

      {/* Overview Stats Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('membership')}
          className={`col-span-2 md:col-span-1 rounded-2xl border p-4 text-left transition-colors ${
            activeTab === 'membership'
              ? 'border-[#C88A55] bg-[#261A14]'
              : `${activeTheme.cardBorderClass} bg-[#201510] hover:border-[#C88A55]/45`
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono text-[#C88A55]">Membership</span>
            <MembershipBadge tier={effectiveTier} compact />
          </div>
          <div className="mt-1.5 font-editorial text-2xl font-semibold text-[#F5EFE6]">
            {getTierDisplayName(effectiveTier)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#B39B83] truncate">
            {adFree
              ? `Ad-free · ${formatMembershipDate(user.membership?.expiresAt)}`
              : 'Free tier · Ads active'}
          </div>
        </button>

        {[
          { label: 'Favourite Anime', count: favoriteAnimeList.length, tab: 'favorites' as ProfileTab },
          { label: 'Personal Watchlist', count: watchlist.length, tab: 'watchlist' as ProfileTab },
          { label: 'Saved News', count: savedNewsList.length, tab: 'news' as ProfileTab },
          { label: 'Active Alerts', count: activeAlertsCount, tab: 'notifications' as ProfileTab },
        ].map((item) => (
          <button
            key={item.tab}
            type="button"
            onClick={() => setActiveTab(item.tab)}
            className={`rounded-2xl border p-4 text-left transition-colors ${
              activeTab === item.tab
                ? 'border-[#C88A55] bg-[#261A14]'
                : `${activeTheme.cardBorderClass} bg-[#201510] hover:border-[#C88A55]/45`
            }`}
          >
            <div className="text-xs font-mono text-[#C88A55]">{item.label}</div>
            <div className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6] font-mono tabular-nums">
              {item.count}
            </div>
          </button>
        ))}
      </div>

      {/* Feedback Banners */}
      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#C88A55]/40 bg-[#251A14] px-4 py-3 text-xs font-medium text-[#E6B88A]">
          <Check className="h-4 w-4 text-[#C88A55]" />
          <span>{toast}</span>
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-[#E89B74]/40 bg-[#2C1814] px-4 py-3 text-xs text-[#F5C2A8]"
        >
          <AlertCircle className="h-4 w-4 text-[#E89B74]" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#F5EFE6]/10 pb-4">
        {[
          { id: 'profile' as ProfileTab, label: 'Profile & Theme', icon: UserIcon },
          { id: 'membership' as ProfileTab, label: 'Membership & Plan', icon: Crown },
          {
            id: 'watchlist' as ProfileTab,
            label: `Watchlist (${watchlist.length})`,
            icon: ListChecks,
          },
          {
            id: 'favorites' as ProfileTab,
            label: `Favourites (${favoriteAnimeList.length})`,
            icon: Heart,
          },
          {
            id: 'news' as ProfileTab,
            label: `Saved News (${savedNewsList.length})`,
            icon: Newspaper,
          },
          { id: 'notifications' as ProfileTab, label: 'Notifications', icon: Bell },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'border border-[#F5EFE6]/12 bg-[#201510] text-[#E6D9C7] hover:border-[#C88A55]/50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Profile, Picture & Custom Theme */}
      {activeTab === 'profile' && (
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Avatar Card */}
          <section
            className={`lg:col-span-5 rounded-3xl border p-6 space-y-5 ${activeTheme.headerSurfaceClass}`}
          >
            <div className="flex items-center gap-4">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user.name}
                  loading="lazy"
                  decoding="async"
                  className="h-20 w-20 rounded-2xl object-cover border border-[#C88A55]/45 bg-[#150E0B]"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#C88A55]/20 text-[#E6B88A]">
                  <UserIcon className="h-8 w-8" />
                </div>
              )}
              <div className="min-w-0 space-y-1">
                <p className={`text-xs font-mono ${activeTheme.accentTextClass}`}>
                  {activeTheme.name} Theme
                </p>
                <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6] truncate">
                  {user.name}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <MembershipBadge tier={effectiveTier} compact />
                  <span className="text-xs text-[#B39B83] truncate">{user.email}</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#C88A55]/45 bg-[#18100C] px-4 py-2.5 text-xs font-semibold text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C] disabled:opacity-60 transition-colors"
              >
                <Camera className="h-4 w-4" />
                <span>
                  {uploadingAvatar ? 'Uploading Picture...' : 'Upload Custom Photo (PNG / JPG / WEBP)'}
                </span>
              </button>

              <div>
                <p className="text-xs font-mono text-[#A8927B] mb-2">Or Pick a Kairo Portrait</p>
                <div className="grid grid-cols-4 gap-2.5">
                  {PRESET_AVATARS.map((preset) => {
                    const selected = avatarUrl === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => void handleSelectPresetAvatar(preset.url)}
                        title={preset.label}
                        className={`overflow-hidden rounded-xl border transition-all ${
                          selected
                            ? 'border-[#C88A55] ring-2 ring-[#C88A55]/50'
                            : 'border-[#F5EFE6]/15 hover:border-[#C88A55]/60'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          loading="lazy"
                          decoding="async"
                          className="aspect-square w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Custom Profile Theme Picker */}
            <div className="pt-4 border-t border-[#F5EFE6]/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-mono text-[#C88A55]">
                  <Palette className="h-3.5 w-3.5" />
                  <span>Custom Profile Themes</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('membership')}
                  className="text-[11px] font-medium text-[#E6B88A] hover:underline"
                >
                  Compare Plans →
                </button>
              </div>
              <div className="grid gap-2">
                {PROFILE_THEMES.map((theme) => {
                  const unlocked = canUseProfileTheme(effectiveTier, theme.id);
                  const selected = (user.membership?.profileTheme || 'espresso') === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => void handleSelectProfileTheme(theme.id)}
                      className={`w-full rounded-xl border p-3 text-left flex items-center justify-between gap-3 transition-colors ${
                        selected
                          ? 'border-[#C88A55] bg-[#1A110D]'
                          : unlocked
                          ? 'border-[#F5EFE6]/12 bg-[#160F0C] hover:border-[#C88A55]/50'
                          : 'border-[#F5EFE6]/8 bg-[#140D0A] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="h-6 w-6 shrink-0 rounded-lg border border-[#F5EFE6]/25"
                          style={{ backgroundColor: theme.swatchHex }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F5EFE6] truncate">
                            {theme.name}
                          </div>
                          <div className="text-[11px] text-[#A8927B] truncate">
                            {theme.description}
                          </div>
                        </div>
                      </div>
                      {selected ? (
                        <span className="shrink-0 rounded-md bg-[#C88A55] px-2 py-0.5 text-[10px] font-bold text-[#160F0C]">
                          Active
                        </span>
                      ) : unlocked ? (
                        <span className="shrink-0 text-[11px] font-medium text-[#E6B88A]">
                          Apply
                        </span>
                      ) : (
                        <span className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[#F5EFE6]/15 px-2 py-0.5 text-[10px] font-mono text-[#B39B83]">
                          <Lock className="h-3 w-3 text-[#C88A55]" />
                          {getTierDisplayName(theme.requiredTier)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Edit Display Name & Bio */}
          <section
            className={`lg:col-span-7 rounded-3xl border bg-[#221712] p-6 sm:p-8 space-y-5 ${activeTheme.cardBorderClass}`}
          >
            <div>
              <p className="text-xs font-mono text-[#C88A55]">Account Identity</p>
              <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                Edit Profile Details
              </h2>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label htmlFor="profile-name" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                  Display Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="profile-city" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    City Chapter
                  </label>
                  <select
                    id="profile-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                  >
                    {[
                      'Mumbai',
                      'Delhi NCR',
                      'Bengaluru',
                      'Pune',
                      'Hyderabad',
                      'Chennai',
                      'Kolkata',
                      'Kochi',
                      'Jaipur',
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="profile-genre" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    Favourite Genre
                  </label>
                  <select
                    id="profile-genre"
                    value={favoriteGenre}
                    onChange={(e) => setFavoriteGenre(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                  >
                    <option value="Historical & Drama">Historical & Drama</option>
                    <option value="Slice of Life">Slice of Life</option>
                    <option value="Mystery & Seinen">Mystery & Seinen</option>
                    <option value="Music & Art">Music & Art</option>
                    <option value="Hindi Dub Classics">Hindi Dub Classics</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="profile-bio" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                  Community Bio
                </label>
                <textarea
                  id="profile-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share your favourite Hindi dub casts, genres, or seasonal picks..."
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="text-xs text-[#8A745F]">
                  Saved on Kairo server profile ({user.isDemo ? 'Demo Mode' : 'Verified Member'})
                </span>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-xl bg-[#C88A55] px-6 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60 transition-colors"
                >
                  {saving ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB: Membership & Subscription Management */}
      {activeTab === 'membership' && (
        <section className="space-y-6">
          <div className={`rounded-3xl border p-6 sm:p-8 space-y-6 ${activeTheme.headerSurfaceClass}`}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <MembershipBadge tier={effectiveTier} />
                  <span className="rounded-lg border border-[#F5EFE6]/15 bg-[#150E0B] px-2.5 py-1 text-[11px] font-mono text-[#E6D9C7]">
                    {user.membership?.status === 'active_demo'
                      ? 'Active Demo Preview'
                      : user.membership?.status === 'cancelled_demo'
                      ? 'Cancelled (Demo Renewal Off)'
                      : user.membership?.status === 'expired'
                      ? 'Expired'
                      : 'Free Tier'}
                  </span>
                </div>
                <h2 className="font-editorial text-3xl font-semibold text-[#F5EFE6]">
                  {getTierDisplayName(effectiveTier)} Membership Status
                </h2>
                <p className="text-sm text-[#C7B5A1] max-w-2xl">
                  {adFree
                    ? 'Your account currently previews an ad-free Kairo experience with unlocked badge, custom profile themes, and enhanced watchlist tools.'
                    : 'Your account is currently on the Free experience with clearly labelled advertisement placements. Preview BASIC, PLUS, or PRO anytime.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('membership')}
                className="min-h-[44px] self-start lg:self-auto inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
              >
                <Sparkles className="h-4 w-4" />
                <span>Open Full Comparison Page</span>
              </button>
            </div>

            {/* Key Subscription Metadata */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#160F0C]/90 p-4">
                <div className="text-[11px] font-mono text-[#C88A55]">Active Tier</div>
                <div className="mt-1 text-lg font-semibold text-[#F5EFE6]">
                  {getTierDisplayName(effectiveTier)}
                </div>
                <div className="text-xs text-[#A8927B]">
                  {adFree ? 'Zero advertisements' : 'Labelled ads shown'}
                </div>
              </div>
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#160F0C]/90 p-4">
                <div className="text-[11px] font-mono text-[#C88A55]">Billing Cycle</div>
                <div className="mt-1 text-lg font-semibold text-[#F5EFE6]">
                  {user.membership?.tier === 'free'
                    ? 'Free Baseline'
                    : getBillingCycleLabel(user.membership?.billingCycle || 'monthly')}
                </div>
                <div className="text-xs text-[#A8927B]">
                  {user.membership?.appliedPromoCode
                    ? `Promo: ${user.membership.appliedPromoCode}`
                    : 'Standard INR tier preview'}
                </div>
              </div>
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#160F0C]/90 p-4">
                <div className="text-[11px] font-mono text-[#C88A55]">Membership Expiry Date</div>
                <div className="mt-1 text-lg font-semibold text-[#F5EFE6]">
                  {formatMembershipDate(user.membership?.expiresAt)}
                </div>
                <div className="text-xs text-[#A8927B]">
                  Started {formatMembershipDate(user.membership?.startedAt)}
                </div>
              </div>
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#160F0C]/90 p-4">
                <div className="text-[11px] font-mono text-[#C88A55]">Renewal Preference</div>
                <div className="mt-1 text-lg font-semibold text-[#F5EFE6]">
                  {user.membership?.status === 'cancelled_demo'
                    ? 'Ends at Expiry'
                    : user.membership?.autoRenew
                    ? 'Demo Auto-Renew On'
                    : 'No Renewal Scheduled'}
                </div>
                <div className="text-xs text-[#A8927B]">No payment card on file</div>
              </div>
            </div>

            {/* Cancellation & Renewal Action Controls */}
            <div className="rounded-2xl border border-[#C88A55]/25 bg-[#160F0C] p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#F5EFE6]">
                    Cancellation, Renewal & Demo Safeguards
                  </h3>
                  <p className="text-xs leading-relaxed text-[#B39B83] max-w-2xl">
                    {membershipConfig.demoNotice} Cancelling in demo mode turns off demo renewal while keeping preview perks until{' '}
                    <span className="text-[#E6B88A]">
                      {formatMembershipDate(user.membership?.expiresAt)}
                    </span>
                    , or you can revert to Free immediately.
                  </p>
                </div>

                {user.membership && user.membership.tier !== 'free' && (
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {user.membership.status === 'cancelled_demo' ? (
                      <button
                        type="button"
                        disabled={membershipBusy}
                        onClick={() => void handleResumeMembershipDemo()}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Resume Demo Renewal</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={membershipBusy}
                        onClick={() => void handleCancelMembershipDemo(false)}
                        className="min-h-[40px] rounded-xl border border-[#E89B74]/45 bg-[#2A1814] px-4 py-2 text-xs font-medium text-[#F5C2A8] hover:bg-[#3A201A] disabled:opacity-60"
                      >
                        Cancel Demo Renewal
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={membershipBusy}
                      onClick={() => void handleCancelMembershipDemo(true)}
                      className="min-h-[40px] rounded-xl border border-[#F5EFE6]/15 bg-[#221712] px-4 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55] disabled:opacity-60"
                    >
                      Revert to Free Now
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick Upgrade / Downgrade Demo Switcher */}
          <div className={`rounded-3xl border bg-[#221712] p-6 sm:p-8 space-y-5 ${activeTheme.cardBorderClass}`}>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#C88A55]">Upgrade or Downgrade Preview</p>
                <h3 className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6]">
                  Switch Tier in Demo Mode
                </h3>
              </div>
              <div className="inline-flex rounded-xl border border-[#F5EFE6]/12 bg-[#150E0B] p-1">
                {(['monthly', 'six_months', 'yearly'] as BillingCycle[]).map((cycle) => (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => setPreviewCycle(cycle)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      previewCycle === cycle
                        ? 'bg-[#C88A55] text-[#160F0C]'
                        : 'text-[#C7B5A1] hover:text-[#F5EFE6]'
                    }`}
                  >
                    {getBillingCycleLabel(cycle)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                  effectiveTier === 'free'
                    ? 'border-[#C88A55] bg-[#261A14]'
                    : 'border-[#F5EFE6]/10 bg-[#17100C]'
                }`}
              >
                <div>
                  <div className="text-xs font-mono text-[#B39B83]">FREE</div>
                  <div className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6]">₹0</div>
                  <p className="mt-2 text-xs text-[#A8927B]">
                    Standard catalog access with clearly labelled advertisement placements.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={membershipBusy || effectiveTier === 'free'}
                  onClick={() => void handleApplyMembershipPreview('free', previewCycle)}
                  className="min-h-[40px] w-full rounded-xl border border-[#F5EFE6]/15 bg-[#221712] px-3 py-2 text-xs font-semibold text-[#E6D9C7] hover:border-[#C88A55] disabled:opacity-50"
                >
                  {effectiveTier === 'free' ? 'Current Tier' : 'Switch to Free'}
                </button>
              </div>

              {membershipConfig.plans.map((plan) => {
                const isCurrent = effectiveTier === plan.id;
                const price = getPlanPriceForCycle(plan, previewCycle);
                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                      isCurrent
                        ? 'border-[#C88A55] bg-[#261A14]'
                        : 'border-[#F5EFE6]/10 bg-[#17100C]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-[#C88A55]">{plan.name}</span>
                        {isCurrent && (
                          <span className="rounded bg-[#C88A55] px-1.5 py-0.5 text-[10px] font-bold text-[#160F0C]">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6] font-mono">
                        ₹{price}
                        <span className="text-xs font-normal text-[#A8927B]">
                          /{getBillingCycleLabel(previewCycle)}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-[#C7B5A1]">{plan.tagline}</p>
                    </div>
                    <button
                      type="button"
                      disabled={membershipBusy}
                      onClick={() => {
                        setPreviewTier(plan.id);
                        void handleApplyMembershipPreview(plan.id, previewCycle);
                      }}
                      className={`min-h-[40px] w-full rounded-xl px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
                        isCurrent
                          ? 'border border-[#C88A55] bg-[#160F0C] text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C]'
                          : 'bg-[#C88A55] text-[#160F0C] hover:bg-[#D99B66]'
                      }`}
                    >
                      {isCurrent
                        ? `Preview ${getBillingCycleLabel(previewCycle)}`
                        : `Preview ${plan.name} (Demo)`}
                    </button>
                  </div>
                );
              })}
            </div>
            {previewTier !== effectiveTier && (
              <p className="text-[11px] text-[#A8927B]">
                Demo preview changes apply immediately to your profile badge, themes, ad visibility, and watchlist perks without charging any account.
              </p>
            )}
          </div>
        </section>
      )}

      {/* TAB 2: Personal Anime Watchlist */}
      {activeTab === 'watchlist' && (
        <section className="space-y-6">
          <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#C88A55]">Personal Tracking</p>
                <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                  My Anime Watchlist
                </h2>
              </div>

              {availableToWatchlist.length > 0 && (
                <form
                  onSubmit={handleQuickAddWatchlist}
                  className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto"
                >
                  <select
                    value={quickAddAnimeId || availableToWatchlist[0]?.id || ''}
                    onChange={(e) => setQuickAddAnimeId(e.target.value)}
                    aria-label="Choose anime to add to watchlist"
                    className="min-h-[42px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                  >
                    {availableToWatchlist.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title} ({a.episodes} Ep)
                      </option>
                    ))}
                  </select>
                  <select
                    value={quickAddStatus}
                    onChange={(e) => setQuickAddStatus(e.target.value as WatchlistStatus)}
                    aria-label="Initial watchlist status"
                    className="min-h-[42px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                  >
                    {WATCHLIST_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] whitespace-nowrap"
                  >
                    + Add to Watchlist
                  </button>
                </form>
              )}
            </div>

            {/* Watchlist Status Filter Bar & Enhanced Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-[#F5EFE6]/8">
              <div className="flex flex-wrap gap-2">
                {(['All', ...WATCHLIST_STATUSES] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setWatchlistFilter(status)}
                    className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      watchlistFilter === status
                        ? 'bg-[#9E6B43] text-[#F5EFE6]'
                        : 'border border-[#F5EFE6]/12 bg-[#160F0C] text-[#C7B5A1] hover:border-[#C88A55]'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              {enhancedWatchlist && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={watchlistSort}
                    onChange={(e) =>
                      setWatchlistSort(e.target.value as 'updated' | 'progress_desc' | 'title')
                    }
                    aria-label="Sort watchlist entries"
                    className="min-h-[38px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-1.5 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                  >
                    <option value="updated">Sort: Recently Updated</option>
                    <option value="progress_desc">Sort: Highest Progress %</option>
                    <option value="title">Sort: Title A–Z</option>
                  </select>
                  <button
                    type="button"
                    disabled={watchlist.length === 0}
                    onClick={() => handleExportWatchlist('csv')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#C88A55]/40 bg-[#17100C] px-3 py-1.5 text-xs font-medium text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C] disabled:opacity-45"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    disabled={watchlist.length === 0}
                    onClick={() => handleExportWatchlist('json')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#C88A55]/40 bg-[#17100C] px-3 py-1.5 text-xs font-medium text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C] disabled:opacity-45"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Enhanced Watchlist Analytics / Free Lock Banner */}
          {enhancedWatchlist ? (
            <div className={`grid grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl border bg-[#201510] p-4 ${activeTheme.cardBorderClass}`}>
              <div>
                <div className="text-[11px] font-mono text-[#C88A55]">Episodes Watched</div>
                <div className="mt-0.5 text-xl font-semibold font-mono text-[#F5EFE6]">
                  {watchlistAnalytics.totalEpisodesWatched}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-mono text-[#C88A55]">Completed Series</div>
                <div className="mt-0.5 text-xl font-semibold font-mono text-[#F5EFE6]">
                  {watchlistAnalytics.completedCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-mono text-[#C88A55]">Currently Watching</div>
                <div className="mt-0.5 text-xl font-semibold font-mono text-[#F5EFE6]">
                  {watchlistAnalytics.watchingCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-mono text-[#C88A55]">Avg Completion</div>
                <div className="mt-0.5 text-xl font-semibold font-mono text-[#F5EFE6]">
                  {watchlistAnalytics.avgCompletionPct}%
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#C88A55]/30 bg-[#201510] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Lock className="h-4 w-4 shrink-0 text-[#C88A55] mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-[#F5EFE6]">
                    Enhanced Watchlist Perks (BASIC & Above)
                  </div>
                  <p className="text-xs text-[#B39B83]">
                    Unlock personal episode notes, completion analytics, priority sorting, and CSV/JSON watchlist exports from ₹49/month.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('membership')}
                className="self-start sm:self-auto rounded-xl bg-[#C88A55] px-3.5 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] whitespace-nowrap"
              >
                Explore Membership
              </button>
            </div>
          )}

          {filteredWatchlist.length === 0 ? (
            <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-10 text-center space-y-3">
              <p className="font-editorial text-2xl text-[#F5EFE6]">
                {watchlist.length === 0
                  ? 'Your Personal Watchlist is empty.'
                  : `No series currently marked "${watchlistFilter}".`}
              </p>
              <p className="text-sm text-[#B39B83]">
                Use the selector above or open any anime details page to track your episode progress.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('directory')}
                className="min-h-[42px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C]"
              >
                Explore Anime Directory
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredWatchlist.map((entry) => {
                const anime = data.animeCatalog.find((a) => a.id === entry.animeId);
                if (!anime) return null;
                const totalEp = Math.max(1, anime.episodes);
                const progressPct = Math.min(100, Math.round((entry.episodesWatched / totalEp) * 100));
                const isEditingThisNote = editingNoteId === entry.animeId;
                return (
                  <div
                    key={entry.animeId}
                    className={`rounded-2xl border bg-[#221712] p-4 sm:p-5 space-y-3 ${activeTheme.cardBorderClass}`}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectAnime(anime.id)}
                          className="w-16 shrink-0 overflow-hidden rounded-xl border border-[#F5EFE6]/12"
                        >
                          <ArtworkCard
                            imageUrl={anime.imageUrl}
                            motif={anime.posterMotif}
                            title={anime.title}
                            aspectClass="aspect-[3/4]"
                          />
                        </button>
                        <div className="min-w-0 space-y-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectAnime(anime.id)}
                            className="text-left font-editorial text-xl font-semibold text-[#F5EFE6] hover:text-[#E6B88A]"
                          >
                            {anime.title}
                          </button>
                          <p className="text-xs font-mono text-[#C88A55]">
                            {anime.hindiDubStatus} · {anime.format} · {anime.season}
                          </p>
                          <div className="w-48 max-w-full h-1.5 rounded-full bg-[#150E0B] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#C88A55]"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <select
                          value={entry.status}
                          onChange={(e) =>
                            void upsertWatchlistEntry(
                              anime.id,
                              e.target.value as WatchlistStatus,
                              entry.episodesWatched,
                              entry.notes
                            )
                          }
                          aria-label={`Status for ${anime.title}`}
                          className="min-h-[40px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-1.5 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                        >
                          {WATCHLIST_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        <div className="inline-flex items-center gap-1 rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-2 py-1">
                          <button
                            type="button"
                            onClick={() =>
                              void upsertWatchlistEntry(
                                anime.id,
                                entry.status,
                                Math.max(0, entry.episodesWatched - 1),
                                entry.notes
                              )
                            }
                            aria-label="Decrease watched episodes"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#C7B5A1] hover:bg-[#261A14] hover:text-[#F5EFE6]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2 text-xs font-mono tabular-nums text-[#F5EFE6]">
                            {entry.episodesWatched} / {anime.episodes} Ep
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void upsertWatchlistEntry(
                                anime.id,
                                entry.episodesWatched + 1 >= anime.episodes ? 'Completed' : entry.status,
                                Math.min(anime.episodes, entry.episodesWatched + 1),
                                entry.notes
                              )
                            }
                            aria-label="Increase watched episodes"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#C7B5A1] hover:bg-[#261A14] hover:text-[#F5EFE6]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {enhancedWatchlist && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingThisNote) {
                                setEditingNoteId(null);
                                setNoteDraft('');
                              } else {
                                setEditingNoteId(entry.animeId);
                                setNoteDraft(entry.notes || '');
                              }
                            }}
                            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#C88A55]/35 bg-[#17100C] px-3 py-1.5 text-xs text-[#E6B88A] hover:border-[#C88A55]"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>{entry.notes ? 'Edit Note' : 'Add Note'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void removeWatchlistEntry(anime.id)}
                          aria-label={`Remove ${anime.title} from watchlist`}
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] text-[#C7B5A1] hover:border-[#E89B74] hover:text-[#E89B74]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {enhancedWatchlist && entry.notes && !isEditingThisNote && (
                      <div className="rounded-xl border border-[#F5EFE6]/8 bg-[#17100C] px-3.5 py-2 text-xs text-[#C7B5A1]">
                        <span className="font-mono text-[#C88A55]">Note:</span> {entry.notes}
                      </div>
                    )}

                    {enhancedWatchlist && isEditingThisNote && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#F5EFE6]/8">
                        <input
                          type="text"
                          value={noteDraft}
                          maxLength={240}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Add episode timestamp, dub cast thoughts, or rewatch reminder..."
                          className="flex-1 min-h-[40px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-1.5 text-xs text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={savingNote}
                            onClick={() =>
                              void handleSaveWatchlistNote(
                                anime.id,
                                entry.status,
                                entry.episodesWatched
                              )
                            }
                            className="min-h-[40px] rounded-xl bg-[#C88A55] px-4 py-1.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60"
                          >
                            {savingNote ? 'Saving...' : 'Save Note'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(null);
                              setNoteDraft('');
                            }}
                            className="min-h-[40px] rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3 py-1.5 text-xs text-[#C7B5A1]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Favourite Anime */}
      {activeTab === 'favorites' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Heart className="h-5 w-5 text-[#C88A55] fill-[#C88A55]" />
              <h2 className="font-editorial text-3xl font-semibold text-[#F5EFE6]">
                Favourite Anime ({favoriteAnimeList.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('directory')}
              className="text-xs font-medium text-[#E6B88A] hover:underline"
            >
              Browse Anime Directory →
            </button>
          </div>

          {favoriteAnimeList.length === 0 ? (
            <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-10 text-center space-y-3">
              <p className="font-editorial text-2xl text-[#F5EFE6]">
                No favourite anime saved yet.
              </p>
              <p className="text-sm text-[#B39B83]">
                Tap the bookmark icon on any anime card to keep it in your personal favourites shelf.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('directory')}
                className="min-h-[42px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C]"
              >
                Discover Anime
              </button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {favoriteAnimeList.map((anime) => (
                <AnimeCard
                  key={anime.id}
                  anime={anime}
                  onSelect={onSelectAnime}
                  isBookmarked={true}
                  onToggleBookmark={(id) => void toggleFavoriteAnime(id)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: Saved News */}
      {activeTab === 'news' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bookmark className="h-5 w-5 text-[#C88A55] fill-[#C88A55]" />
              <h2 className="font-editorial text-3xl font-semibold text-[#F5EFE6]">
                Saved News Dispatches ({savedNewsList.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('news')}
              className="text-xs font-medium text-[#E6B88A] hover:underline"
            >
              Explore All Anime News →
            </button>
          </div>

          {savedNewsList.length === 0 ? (
            <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-10 text-center space-y-3">
              <p className="font-editorial text-2xl text-[#F5EFE6]">
                No saved news articles yet.
              </p>
              <p className="text-sm text-[#B39B83]">
                Save Hindi dub announcements, box-office reports, or event guides from the Anime Newsroom.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('news')}
                className="min-h-[42px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C]"
              >
                Read Latest News
              </button>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {savedNewsList.map((article) => (
                <article
                  key={article.id}
                  className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] overflow-hidden flex flex-col justify-between"
                >
                  <button
                    type="button"
                    onClick={() => onSelectNews(article.id)}
                    className="text-left block"
                  >
                    <ArtworkCard
                      imageUrl={article.imageUrl}
                      motif={article.posterMotif}
                      title={article.title}
                      aspectClass="aspect-[16/9]"
                    />
                    <div className="p-5">
                      <div className="text-xs font-mono text-[#C88A55]">
                        {article.category} · {article.publishedAt} · {article.readTime}
                      </div>
                      <h3 className="mt-1.5 font-editorial text-2xl font-semibold text-[#F5EFE6] hover:text-[#E6B88A]">
                        {article.title}
                      </h3>
                      <p className="mt-2 text-sm text-[#C7B5A1] line-clamp-2">{article.summary}</p>
                    </div>
                  </button>
                  <div className="px-5 pb-5 pt-3 border-t border-[#F5EFE6]/8 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectNews(article.id)}
                      className="text-xs font-semibold text-[#E6B88A] hover:underline"
                    >
                      Read Full Dispatch →
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleSavedNews(article.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3 py-1.5 text-xs text-[#E6D9C7] hover:border-[#E89B74] hover:text-[#E89B74]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 5: Notification Preferences */}
      {activeTab === 'notifications' && (
        <section className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-[#C88A55]">Alert Controls</p>
              <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
                Notification Preferences
              </h2>
              <p className="mt-1 text-sm text-[#B39B83]">
                Control which Hindi dub updates, IST calendar reminders, and community chapter pings appear on your account.
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveNotifications()}
              className="min-h-[44px] rounded-xl bg-[#C88A55] px-6 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>

          <div className="space-y-3">
            {NOTIFICATION_ITEMS.map((item) => {
              const enabled = prefs[item.key];
              return (
                <div
                  key={item.key}
                  className="rounded-2xl border border-[#F5EFE6]/10 bg-[#17100C] p-4 sm:p-5 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[#F5EFE6]">{item.title}</div>
                    <p className="text-xs leading-relaxed text-[#B39B83]">{item.description}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={item.title}
                    onClick={() =>
                      setPrefs((prev) => ({
                        ...prev,
                        [item.key]: !prev[item.key],
                      }))
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      enabled ? 'bg-[#C88A55]' : 'bg-[#35261F]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-[#160F0C] transition-transform ${
                        enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#F5EFE6]/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                Saved Release Reminders ({releaseReminders.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-medium text-[#E6B88A] hover:underline"
              >
                Open Anime Calendar →
              </button>
            </div>
            {releaseReminders.length === 0 ? (
              <p className="text-xs text-[#B39B83]">
                No release reminders saved yet. Visit the Anime Calendar to follow upcoming premiere dates.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {data.upcomingReleases
                  .filter((r) => releaseReminders.includes(r.id))
                  .map((rel) => (
                    <div
                      key={rel.id}
                      className="rounded-2xl border border-[#F5EFE6]/10 bg-[#17100C] p-4 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectAnime(rel.animeId)}
                        className="min-w-0 text-left"
                      >
                        <div className="text-xs font-mono text-[#C88A55]">
                          {rel.releaseDate} · {rel.dateStatus || 'Confirmed'}
                        </div>
                        <div className="text-sm font-semibold text-[#F5EFE6] truncate hover:text-[#E6B88A]">
                          {rel.animeTitle}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleReleaseReminder(rel.id)}
                        className="min-h-[36px] shrink-0 rounded-xl border border-[#F5EFE6]/15 px-3 py-1.5 text-xs text-[#E6D9C7] hover:border-[#E89B74] hover:text-[#E89B74]"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};

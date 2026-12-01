import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Compass,
  Edit3,
  ExternalLink,
  Eye,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { useKairoData } from '../../context/KairoDataContext';
import { ArtworkCard } from '../ArtworkCard';
import { sanitizeExternalUrl } from '../../utils/urlSafety';
import type {
  AnimeItem,
  DiscoveredAnimeEntry,
  DiscoveryBucket,
  DiscoveryItemStatus,
  DiscoveryState,
} from '../../types';

interface AdminDiscoveryPanelProps {
  onManualAddAnime: () => void;
}

const BUCKET_LABELS: Record<'all' | DiscoveryBucket, string> = {
  all: 'All Feeds',
  upcoming: 'Upcoming',
  airing: 'Currently Airing',
  recent: 'Recently Released',
};

const STATUS_LABELS: Record<'all' | DiscoveryItemStatus, string> = {
  pending: 'Pending Review',
  approved: 'Approved',
  rejected: 'Rejected',
  all: 'All Statuses',
};

function formatDiscoveryDate(iso: string | null): string {
  if (!iso) return 'Never synced yet';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Unknown';
  return parsed.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export const AdminDiscoveryPanel: React.FC<AdminDiscoveryPanelProps> = ({ onManualAddAnime }) => {
  const {
    fetchDiscovery,
    refreshDiscovery,
    updateDiscoveredAnime,
    approveDiscoveredAnime,
    rejectDiscoveredAnime,
  } = useKairoData();

  const [discovery, setDiscovery] = useState<DiscoveryState | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [bucketFilter, setBucketFilter] = useState<'all' | DiscoveryBucket>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DiscoveryItemStatus>('pending');
  const [apiError, setApiError] = useState<string>('');
  const [bannerMessage, setBannerMessage] = useState<string>('');

  const [previewEntry, setPreviewEntry] = useState<DiscoveredAnimeEntry | null>(null);
  const [editingEntry, setEditingEntry] = useState<DiscoveredAnimeEntry | null>(null);
  const [editDraft, setEditDraft] = useState<AnimeItem | null>(null);
  const [editGenresText, setEditGenresText] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const autoTriggeredRef = useRef(false);

  const handleRefresh = useCallback(
    async (buckets?: DiscoveryBucket[]) => {
      setRefreshing(true);
      setApiError('');
      setBannerMessage('');
      try {
        const res = await refreshDiscovery(buckets);
        setDiscovery(res.discovery);
        if (res.stats.cached) {
          setBannerMessage(
            `Showing cached discovery results (rate-limit protection active for ${res.stats.cooldownSecondsRemaining ?? 10}s).`
          );
        } else if (res.warning) {
          setApiError(res.warning);
          setBannerMessage(
            `Partial sync: added ${res.stats.added} new title(s), skipped ${res.stats.skippedDuplicates} duplicate(s).`
          );
        } else {
          setBannerMessage(
            `Discovery complete: ${res.stats.added} new title(s) queued, ${res.stats.skippedDuplicates} duplicate(s) skipped.`
          );
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to connect to Jikan API. You can retry or add anime manually.';
        setApiError(msg);
        // Re-fetch persisted discovery state so lastAttemptAt / lastError stay accurate
        try {
          const latest = await fetchDiscovery();
          setDiscovery(latest);
        } catch {
          // ignore secondary fetch error
        }
      } finally {
        setRefreshing(false);
      }
    },
    [fetchDiscovery, refreshDiscovery]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingInitial(true);
      setApiError('');
      try {
        const state = await fetchDiscovery();
        if (!active) return;
        setDiscovery(state);
        if (state.lastError) {
          setApiError(state.lastError);
        }
        // Automatically run initial discovery once when queue has never been attempted
        if (!state.lastAttemptAt && state.items.length === 0 && !autoTriggeredRef.current) {
          autoTriggeredRef.current = true;
          setLoadingInitial(false);
          await handleRefresh();
          return;
        }
      } catch (err) {
        if (!active) return;
        setApiError(err instanceof Error ? err.message : 'Unable to load discovery queue.');
      } finally {
        if (active) setLoadingInitial(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchDiscovery, handleRefresh]);

  const counts = useMemo(() => {
    const items = discovery?.items || [];
    return {
      pending: items.filter((i) => i.discoveryStatus === 'pending').length,
      approved: items.filter((i) => i.discoveryStatus === 'approved').length,
      rejected: items.filter((i) => i.discoveryStatus === 'rejected').length,
      total: items.length,
    };
  }, [discovery]);

  const filteredItems = useMemo(() => {
    const items = discovery?.items || [];
    return items.filter((item) => {
      if (bucketFilter !== 'all' && item.bucket !== bucketFilter) return false;
      if (statusFilter !== 'all' && item.discoveryStatus !== statusFilter) return false;
      return true;
    });
  }, [discovery, bucketFilter, statusFilter]);

  const openEditor = (entry: DiscoveredAnimeEntry) => {
    setPreviewEntry(null);
    setEditError('');
    setEditingEntry(entry);
    setEditDraft({
      ...entry.animeDraft,
      genres: [...entry.animeDraft.genres],
      legalPlatforms: [...entry.animeDraft.legalPlatforms],
    });
    setEditGenresText(entry.animeDraft.genres.join(', '));
  };

  const handleQuickApprove = async (entry: DiscoveredAnimeEntry) => {
    setActionBusyId(entry.id);
    setApiError('');
    try {
      const res = await approveDiscoveredAnime(entry.id);
      setDiscovery(res.discovery);
      setPreviewEntry(null);
      setBannerMessage(`Approved and published "${res.anime.title}" to the public catalog.`);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Could not approve anime.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleReject = async (entry: DiscoveredAnimeEntry) => {
    setActionBusyId(entry.id);
    setApiError('');
    try {
      const nextState = await rejectDiscoveredAnime(entry.id);
      setDiscovery(nextState);
      setPreviewEntry(null);
      setBannerMessage(`Rejected "${entry.animeDraft.title}". It remains hidden and will not be re-queued.`);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Could not reject anime.');
    } finally {
      setActionBusyId(null);
    }
  };

  const buildCleanedDraft = (): { error?: string; draft?: AnimeItem } => {
    if (!editDraft) return { error: 'No draft loaded.' };
    const genres = editGenresText
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean);
    if (!editDraft.title.trim()) return { error: 'English title is required.' };
    if (!editDraft.japaneseTitle.trim()) return { error: 'Japanese title is required.' };
    if (!editDraft.tagline.trim()) return { error: 'Short tagline is required.' };
    if (!editDraft.synopsis.trim()) return { error: 'Full synopsis is required.' };
    if (!editDraft.animationStudio.trim()) return { error: 'Animation studio is required.' };
    if (genres.length === 0) return { error: 'Provide at least one genre.' };
    return {
      draft: {
        ...editDraft,
        genres,
        isUpcoming: editDraft.status === 'Upcoming',
      },
    };
  };

  const handleSaveDraftOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const { error, draft } = buildCleanedDraft();
    if (error || !draft) {
      setEditError(error || 'Invalid form fields.');
      return;
    }
    setSavingEdit(true);
    setEditError('');
    try {
      const res = await updateDiscoveredAnime(editingEntry.id, draft);
      setDiscovery(res.discovery);
      setEditingEntry(null);
      setEditDraft(null);
      setBannerMessage(`Saved draft edits for "${draft.title}" (still pending public approval).`);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save draft edits.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveAndApprove = async () => {
    if (!editingEntry) return;
    const { error, draft } = buildCleanedDraft();
    if (error || !draft) {
      setEditError(error || 'Invalid form fields.');
      return;
    }
    setSavingEdit(true);
    setEditError('');
    try {
      const res = await approveDiscoveredAnime(editingEntry.id, draft);
      setDiscovery(res.discovery);
      setEditingEntry(null);
      setEditDraft(null);
      setBannerMessage(`Published "${res.anime.title}" to the public catalog.`);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to approve anime.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
              <Compass className="h-3.5 w-3.5" />
              <span>Jikan v4 Public Metadata Feed · SFW Filtered · Rate-Limit Protected</span>
            </div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
              Auto Anime Discovery Queue
            </h2>
            <p className="text-xs sm:text-sm text-[#B39B83] max-w-2xl">
              Discovers Upcoming, Currently Airing, and Recently Released titles from MyAnimeList via Jikan.
              Entries remain strictly hidden from visitors until you review and approve them.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onManualAddAnime}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-4 py-2.5 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55] hover:text-[#F5EFE6] transition-colors"
            >
              <Plus className="h-4 w-4 text-[#C88A55]" />
              <span>Add Anime Manually</span>
            </button>

            <button
              type="button"
              onClick={() => handleRefresh()}
              disabled={refreshing || loadingInitial}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Fetching Jikan...' : 'Refresh Discovery'}</span>
            </button>
          </div>
        </div>

        {/* Last Sync & Queue Counters */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#F5EFE6]/10 pt-5">
          <div className="rounded-xl border border-[#F5EFE6]/8 bg-[#130D0A] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#A8927B]">
              <Clock className="h-3.5 w-3.5 text-[#C88A55]" />
              <span>Last Successful Discovery</span>
            </div>
            <div className="mt-1.5 text-xs sm:text-sm font-mono tabular-nums text-[#F5EFE6]">
              {formatDiscoveryDate(discovery?.lastSuccessfulAt ?? null)}
            </div>
          </div>

          <div className="rounded-xl border border-[#F5EFE6]/8 bg-[#130D0A] p-3.5">
            <div className="text-[11px] font-mono text-[#A8927B]">Pending Review</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#E6B88A]">
              {counts.pending}
            </div>
          </div>

          <div className="rounded-xl border border-[#F5EFE6]/8 bg-[#130D0A] p-3.5">
            <div className="text-[11px] font-mono text-[#A8927B]">Approved &amp; Published</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F5EFE6]">
              {counts.approved}
            </div>
          </div>

          <div className="rounded-xl border border-[#F5EFE6]/8 bg-[#130D0A] p-3.5">
            <div className="text-[11px] font-mono text-[#A8927B]">Duplicates Skipped (Last Run)</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#D6C6B4]">
              {discovery?.lastStats?.skippedDuplicates ?? 0}
            </div>
          </div>
        </div>
      </div>

      {/* API Error Alert with Manual Fallback */}
      {apiError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#E89B74]/40 bg-[#2B1814] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#E89B74] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-[#F5EFE6]">
                Jikan Auto-Discovery Notice
              </div>
              <p className="mt-0.5 text-xs sm:text-sm text-[#E89B74]">{apiError}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleRefresh()}
              disabled={refreshing}
              className="min-h-[44px] rounded-xl border border-[#E89B74]/40 bg-[#1B120E] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              Retry Jikan
            </button>
            <button
              type="button"
              onClick={onManualAddAnime}
              className="min-h-[44px] rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
            >
              Add Anime Manually
            </button>
          </div>
        </div>
      )}

      {bannerMessage && (
        <div className="rounded-2xl border border-[#C88A55]/35 bg-[#221712] px-4 py-3 text-xs sm:text-sm text-[#E6B88A]">
          {bannerMessage}
        </div>
      )}

      {/* Bucket & Moderation Status Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-4">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(BUCKET_LABELS) as ('all' | DiscoveryBucket)[]).map((bucket) => {
            const active = bucketFilter === bucket;
            return (
              <button
                key={bucket}
                type="button"
                onClick={() => setBucketFilter(bucket)}
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#C88A55] text-[#160F0C]'
                    : 'bg-[#130D0A] text-[#D6C6B4] hover:text-[#F5EFE6]'
                }`}
              >
                {BUCKET_LABELS[bucket]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#C88A55] bg-[#291C16] text-[#F5EFE6]'
                    : 'border-[#F5EFE6]/10 bg-[#130D0A] text-[#A8927B] hover:text-[#F5EFE6]'
                }`}
              >
                {STATUS_LABELS[status]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading State */}
      {(loadingInitial || refreshing) && (
        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-6">
          <div className="flex items-center gap-3 text-sm text-[#E6B88A]">
            <RefreshCw className="h-4 w-4 animate-spin text-[#C88A55]" />
            <span>
              {refreshing
                ? 'Polling Jikan Upcoming, Currently Airing, and Recently Released feeds sequentially (respecting rate limits)...'
                : 'Loading cached discovery queue...'}
            </span>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-44 rounded-2xl border border-[#F5EFE6]/8 bg-[#130D0A] animate-pulse"
              />
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loadingInitial && !refreshing && filteredItems.length === 0 && (
        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-8 text-center space-y-4">
          <p className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
            {counts.total === 0
              ? 'No discovered anime queued yet'
              : `No ${STATUS_LABELS[statusFilter].toLowerCase()} titles in ${BUCKET_LABELS[bucketFilter]}`}
          </p>
          <p className="mx-auto max-w-lg text-sm text-[#B39B83]">
            {counts.total === 0
              ? 'Click Refresh Discovery to pull Upcoming, Currently Airing, and Recently Released anime from Jikan, or add a new anime manually if offline.'
              : 'Try switching feed or status filters above, or trigger Refresh Discovery to check for new seasonal titles.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => handleRefresh()}
              className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
            >
              Refresh Discovery
            </button>
            <button
              type="button"
              onClick={onManualAddAnime}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-5 py-2.5 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              Add Anime Manually
            </button>
          </div>
        </div>
      )}

      {/* Discovered Entries Grid */}
      {!loadingInitial && filteredItems.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredItems.map((entry) => {
            const draft = entry.animeDraft;
            const busy = actionBusyId === entry.id;
            const isApproved = entry.discoveryStatus === 'approved';
            const isRejected = entry.discoveryStatus === 'rejected';

            return (
              <article
                key={entry.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#F5EFE6]/12 bg-[#1B120E] p-4 sm:p-5"
              >
                <div className="flex gap-4">
                  <div className="w-24 sm:w-28 shrink-0">
                    <ArtworkCard
                      imageUrl={draft.imageUrl}
                      motif={draft.posterMotif}
                      title={draft.title}
                      aspectClass="aspect-[3/4]"
                      className="rounded-xl"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-[#C88A55]">
                        {BUCKET_LABELS[entry.bucket]} · MAL #{entry.malId}
                      </span>
                      <span
                        className={
                          isApproved
                            ? 'text-[#A8D5A3]'
                            : isRejected
                              ? 'text-[#E89B74]'
                              : 'text-[#E6B88A]'
                        }
                      >
                        {entry.discoveryStatus.toUpperCase()}
                      </span>
                    </div>

                    <h3 className="font-editorial text-xl font-semibold text-[#F5EFE6] leading-snug line-clamp-2">
                      {draft.title}
                    </h3>
                    <p className="text-xs text-[#A8927B] truncate">{draft.japaneseTitle}</p>

                    <div className="pt-0.5 text-xs font-mono tabular-nums text-[#D6C6B4]">
                      {draft.releaseYear} · {draft.format} · {draft.episodes} eps · {draft.animationStudio}
                    </div>
                    <div className="text-xs text-[#C88A55] truncate">
                      {draft.genres.slice(0, 4).join(' · ')}
                    </div>

                    <p className="pt-1 text-xs text-[#B39B83] line-clamp-3 leading-relaxed">
                      {draft.synopsis}
                    </p>
                  </div>
                </div>

                {/* Action Buttons (>= 44px touch height for Android tablets & mobile) */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[#F5EFE6]/8 pt-3.5">
                  <button
                    type="button"
                    onClick={() => setPreviewEntry(entry)}
                    className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55]"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#C88A55]" />
                    <span>Preview</span>
                  </button>

                  {!isApproved && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditor(entry)}
                        disabled={busy}
                        className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55] disabled:opacity-50"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-[#C88A55]" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleQuickApprove(entry)}
                        disabled={busy}
                        className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{busy ? 'Publishing...' : 'Approve'}</span>
                      </button>
                    </>
                  )}

                  {entry.discoveryStatus === 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleReject(entry)}
                      disabled={busy}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E89B74]/30 bg-[#2B1814] px-3.5 py-2 text-xs font-medium text-[#E89B74] hover:border-[#E89B74] disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewEntry.animeDraft.title}`}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#F5EFE6]/15 bg-[#1B120E] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#F5EFE6]/10 pb-4">
              <div>
                <div className="text-xs font-mono text-[#C88A55]">
                  {BUCKET_LABELS[previewEntry.bucket]} · MAL #{previewEntry.malId} ·{' '}
                  {previewEntry.discoveryStatus.toUpperCase()}
                </div>
                <h3 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                  {previewEntry.animeDraft.title}
                </h3>
                <p className="text-xs text-[#A8927B]">{previewEntry.animeDraft.japaneseTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEntry(null)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] text-[#E6D9C7] hover:border-[#C88A55]"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <ArtworkCard
                  imageUrl={previewEntry.animeDraft.imageUrl}
                  motif={previewEntry.animeDraft.posterMotif}
                  title={previewEntry.animeDraft.title}
                  aspectClass="aspect-[3/4]"
                  className="rounded-2xl"
                />
              </div>
              <div className="sm:col-span-8 space-y-3 text-sm text-[#D6C6B4]">
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#F5EFE6]/8 bg-[#130D0A] p-3 text-xs font-mono">
                  <div>
                    <span className="text-[#A8927B]">Studio: </span>
                    <span className="text-[#F5EFE6]">{previewEntry.animeDraft.animationStudio}</span>
                  </div>
                  <div>
                    <span className="text-[#A8927B]">Release: </span>
                    <span className="text-[#F5EFE6]">
                      {previewEntry.animeDraft.season} ({previewEntry.animeDraft.releaseYear})
                    </span>
                  </div>
                  <div>
                    <span className="text-[#A8927B]">Format: </span>
                    <span className="text-[#F5EFE6]">
                      {previewEntry.animeDraft.format} · {previewEntry.animeDraft.episodes} eps
                    </span>
                  </div>
                  <div>
                    <span className="text-[#A8927B]">Status: </span>
                    <span className="text-[#F5EFE6]">{previewEntry.animeDraft.status}</span>
                  </div>
                </div>

                <div className="text-xs text-[#C88A55]">
                  Genres: {previewEntry.animeDraft.genres.join(' · ')}
                </div>

                <p className="text-sm leading-relaxed text-[#E6D9C7]">
                  {previewEntry.animeDraft.synopsis}
                </p>

                {(() => {
                  const safeMalUrl = sanitizeExternalUrl(previewEntry.malUrl);
                  if (!safeMalUrl) return null;
                  return (
                    <a
                      href={safeMalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#C88A55] hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>View source metadata on MyAnimeList</span>
                    </a>
                  );
                })()}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-[#F5EFE6]/10 pt-4">
              {previewEntry.discoveryStatus === 'pending' && (
                <button
                  type="button"
                  onClick={() => handleReject(previewEntry)}
                  disabled={actionBusyId === previewEntry.id}
                  className="min-h-[44px] rounded-xl border border-[#E89B74]/35 bg-[#2B1814] px-4 py-2 text-xs font-medium text-[#E89B74]"
                >
                  Reject Entry
                </button>
              )}
              {previewEntry.discoveryStatus !== 'approved' && (
                <>
                  <button
                    type="button"
                    onClick={() => openEditor(previewEntry)}
                    className="min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
                  >
                    Edit Before Approving
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickApprove(previewEntry)}
                    disabled={actionBusyId === previewEntry.id}
                    className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
                  >
                    {actionBusyId === previewEntry.id ? 'Publishing...' : 'Approve & Publish'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit & Approve Modal */}
      {editingEntry && editDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingEntry.animeDraft.title}`}
        >
          <form
            onSubmit={handleSaveDraftOnly}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#F5EFE6]/15 bg-[#1B120E] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#F5EFE6]/10 pb-4">
              <div>
                <div className="text-xs font-mono text-[#C88A55]">
                  Edit Discovered Draft · MAL #{editingEntry.malId}
                </div>
                <h3 className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6]">
                  Refine Metadata Before Publishing
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setEditDraft(null);
                }}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] text-[#E6D9C7]"
                aria-label="Close editor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editError && (
              <div className="rounded-xl border border-[#E89B74]/40 bg-[#2B1814] px-4 py-2.5 text-xs text-[#E89B74]">
                {editError}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#D6C6B4]">English Title *</span>
                <input
                  type="text"
                  required
                  value={editDraft.title}
                  onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#D6C6B4]">Japanese Title *</span>
                <input
                  type="text"
                  required
                  value={editDraft.japaneseTitle}
                  onChange={(e) => setEditDraft({ ...editDraft, japaneseTitle: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#D6C6B4]">Hindi Title (Optional)</span>
                <input
                  type="text"
                  value={editDraft.hindiTitle || ''}
                  placeholder="e.g., कागुरा एक्सप्रेस"
                  onChange={(e) => setEditDraft({ ...editDraft, hindiTitle: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#D6C6B4]">Animation Studio *</span>
                <input
                  type="text"
                  required
                  value={editDraft.animationStudio}
                  onChange={(e) => setEditDraft({ ...editDraft, animationStudio: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#D6C6B4]">Anime Status</span>
                <select
                  value={editDraft.status}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, status: e.target.value as AnimeItem['status'] })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                >
                  <option value="Ongoing">Ongoing</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Completed">Completed</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#D6C6B4]">Hindi Dub Status</span>
                <select
                  value={editDraft.hindiDubStatus}
                  onChange={(e) =>
                    setEditDraft({
                      ...editDraft,
                      hindiDubStatus: e.target.value as AnimeItem['hindiDubStatus'],
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                >
                  <option value="Not Available">Not Available</option>
                  <option value="Announced">Announced</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Available">Available</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#D6C6B4]">Release Year *</span>
                <input
                  type="number"
                  min={1960}
                  max={2035}
                  value={editDraft.releaseYear}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, releaseYear: Number(e.target.value) || 2026 })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-sm font-mono text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#D6C6B4]">Episodes *</span>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={editDraft.episodes}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, episodes: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-sm font-mono text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#D6C6B4]">Genres (comma-separated) *</span>
              <input
                type="text"
                required
                value={editGenresText}
                onChange={(e) => setEditGenresText(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#D6C6B4]">Tagline *</span>
              <input
                type="text"
                required
                value={editDraft.tagline}
                onChange={(e) => setEditDraft({ ...editDraft, tagline: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#D6C6B4]">Full Synopsis *</span>
              <textarea
                rows={4}
                required
                value={editDraft.synopsis}
                onChange={(e) => setEditDraft({ ...editDraft, synopsis: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex min-h-[44px] items-center gap-2 text-xs text-[#E6D9C7] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editDraft.isFeatured)}
                  onChange={(e) => setEditDraft({ ...editDraft, isFeatured: e.target.checked })}
                  className="h-4 w-4 accent-[#C88A55]"
                />
                <span>Feature on Homepage</span>
              </label>

              <label className="inline-flex min-h-[44px] items-center gap-2 text-xs text-[#E6D9C7] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editDraft.isTrending)}
                  onChange={(e) => setEditDraft({ ...editDraft, isTrending: e.target.checked })}
                  className="h-4 w-4 accent-[#C88A55]"
                />
                <span>Show in Trending</span>
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-[#F5EFE6]/10 pt-4">
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55] disabled:opacity-50"
              >
                Save Draft Only
              </button>
              <button
                type="button"
                onClick={handleSaveAndApprove}
                disabled={savingEdit}
                className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-50"
              >
                {savingEdit ? 'Publishing...' : 'Approve & Publish'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

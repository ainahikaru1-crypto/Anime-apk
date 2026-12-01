import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Mic,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SkipIntroPlayer } from '../SkipIntroPlayer';
import {
  isRangeActive,
  validateEpisodeTimestampConfig,
} from '../../utils/playerTimestamps';
import type {
  AnimeItem,
  CastMember,
  EpisodeGuideItem,
  HomepageBannerConfig,
  KairoDatabaseState,
  NewsArticle,
  PosterAsset,
  PosterMotif,
} from '../../types';

interface PanelProps {
  data: KairoDatabaseState;
  onPersist: (next: KairoDatabaseState) => Promise<void>;
}

interface AdminAnimePanelProps extends PanelProps {
  onCreateAnime: (anime: AnimeItem) => Promise<AnimeItem>;
  onUpdateAnime: (anime: AnimeItem) => Promise<AnimeItem>;
  onDeleteAnime: (id: string) => Promise<void>;
  onUploadPoster: (title: string, dataUrl: string, kind?: 'Poster' | 'Banner') => Promise<PosterAsset>;
  onUploadTestVideo?: (dataUrl: string) => Promise<string>;
  autoOpenNewTrigger?: number;
}

const MOTIFS: PosterMotif[] = [
  'mountain',
  'observatory',
  'violin',
  'locomotive',
  'teahouse',
  'lantern',
  'clockwork',
  'lotus',
  'studio',
  'monsoon',
];

const QUICK_GENRES = [
  'Action',
  'Adventure',
  'Drama',
  'Fantasy',
  'Historical',
  'Music',
  'Mystery',
  'Sci-Fi',
  'Seinen',
  'Slice of Life',
];

const RECOMMENDED_MOODS = [
  'Cozy & Reflective',
  'Hindi Dub Gateways',
  'High-Stakes Drama',
  'Art & Music',
] as const;

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      reject(new Error('Only PNG, JPEG, or WEBP files are supported.'));
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      reject(new Error('Please select an image smaller than 2.5 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result) {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

function isValidHttpUrlOrEmpty(raw: string | undefined): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidVideoUrlOrEmpty(raw: string | undefined): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return true;
  if (
    (trimmed.startsWith('/samples/') || trimmed.startsWith('/uploads/')) &&
    !trimmed.includes('..')
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function readVideoAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['video/mp4', 'video/webm', 'video/ogg'].includes(file.type)) {
      reject(new Error('Only MP4, WebM, or OGG video files are supported.'));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('Please select a test video smaller than 12 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result) {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to read video file.'));
      }
    };
    reader.onerror = () => reject(new Error('Unable to read video file.'));
    reader.readAsDataURL(file);
  });
}

/* -------------------------------------------------------------------------- */
/* 1. Complete Anime Management CRUD                                          */
/* -------------------------------------------------------------------------- */
export const AdminAnimePanel: React.FC<AdminAnimePanelProps> = ({
  data,
  onCreateAnime,
  onUpdateAnime,
  onDeleteAnime,
  onUploadPoster,
  onUploadTestVideo,
  autoOpenNewTrigger = 0,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | AnimeItem['status']>('All');
  const [dubFilter, setDubFilter] = useState<'All' | AnimeItem['hindiDubStatus']>('All');
  const [editing, setEditing] = useState<AnimeItem | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState<'Poster' | 'Banner' | null>(null);
  const [uploadingEpisodeIdx, setUploadingEpisodeIdx] = useState<number | null>(null);
  const [previewEpisodeIdx, setPreviewEpisodeIdx] = useState<number | null>(null);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<AnimeItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showEpisodesEditor, setShowEpisodesEditor] = useState(false);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const openNewAnime = () => {
    setFormError('');
    setShowEpisodesEditor(false);
    setIsNewRecord(true);
    setEditing({
      id: '',
      title: '',
      japaneseTitle: '',
      hindiTitle: '',
      tagline: '',
      synopsis: '',
      genres: ['Drama', 'Slice of Life'],
      format: 'TV Series',
      status: 'Ongoing',
      releaseYear: 2027,
      season: 'Winter 2027',
      episodes: 12,
      score: 8.5,
      popularity: 85,
      ageRating: 'PG-13',
      animationStudio: '',
      hindiDubStatus: 'Upcoming',
      dubbingStudio: data.dubbingStudios[0]?.name || 'Saffron Soundworks Mumbai',
      legalPlatforms: ['Crunchyroll India'],
      broadcastTimeIST: 'Sat · 21:00 IST',
      imageUrl: data.posters.find((p) => p.kind !== 'Banner')?.imageUrl || data.posters[0]?.imageUrl,
      bannerImageUrl: data.posters.find((p) => p.kind === 'Banner')?.imageUrl,
      trailerUrl: '',
      posterMotif: 'lantern',
      accentTone: '#C88A55',
      isFeatured: false,
      isTrending: false,
      isRecommended: true,
      recommendedMood: 'Hindi Dub Gateways',
      isUpcoming: false,
      published: true,
      introStartSec: 8,
      introEndSec: 18,
      recapStartSec: 0,
      recapEndSec: 0,
      previewDurationSec: 36,
      cast: [],
      episodeGuide: [],
      reviews: [],
    });
  };

  useEffect(() => {
    if (autoOpenNewTrigger > 0) {
      openNewAnime();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenNewTrigger]);

  const openEditAnime = (anime: AnimeItem) => {
    setFormError('');
    setPreviewEpisodeIdx(null);
    setIsNewRecord(false);
    setShowEpisodesEditor(anime.episodeGuide.length > 0);
    setEditing({
      ...anime,
      cast: anime.cast.map((c) => ({ ...c })),
      episodeGuide: anime.episodeGuide.map((ep) => ({ ...ep })),
      genres: [...anime.genres],
      legalPlatforms: [...anime.legalPlatforms],
      isFeatured: anime.isFeatured ?? data.homepageBanner.featuredAnimeIds.includes(anime.id),
      isTrending: anime.isTrending ?? Boolean(anime.trendingRank),
      isRecommended: anime.isRecommended ?? Boolean(anime.recommendedMood),
      published: anime.published ?? true,
    });
  };

  const validateEditing = (item: AnimeItem): string | null => {
    if (!item.title.trim()) return 'English Title is required.';
    if (!item.japaneseTitle.trim()) return 'Japanese Title is required.';
    if (!item.tagline.trim()) return 'Short Description / Tagline is required.';
    if (!item.synopsis.trim()) return 'Full Synopsis is required.';
    if (!item.animationStudio.trim()) return 'Animation Studio is required.';
    if (!item.season.trim()) return 'Season label is required (e.g., Winter 2027).';
    if (item.genres.length === 0) return 'Select or enter at least one Genre.';
    if (!Number.isFinite(item.releaseYear) || item.releaseYear < 1960 || item.releaseYear > 2035) {
      return 'Release Year must be between 1960 and 2035.';
    }
    if (!Number.isFinite(item.episodes) || item.episodes < 1) {
      return 'Episodes count must be at least 1.';
    }
    if (!isValidHttpUrlOrEmpty(item.trailerUrl)) {
      return 'Official Trailer Link must start with http:// or https://.';
    }
    const seriesErr = validateEpisodeTimestampConfig({
      introStartSec: item.introStartSec ?? 8,
      introEndSec: item.introEndSec ?? 18,
      recapStartSec: item.recapStartSec ?? 0,
      recapEndSec: item.recapEndSec ?? 0,
    });
    if (seriesErr) return seriesErr;

    for (let i = 0; i < item.episodeGuide.length; i++) {
      const ep = item.episodeGuide[i];
      if (!ep.title.trim()) continue;
      if (!isValidVideoUrlOrEmpty(ep.videoUrl)) {
        return `Episode ${ep.number}: Video URL must be an authorized /samples/, /uploads/, http://, or https:// source.`;
      }
      const epErr = validateEpisodeTimestampConfig({
        introStartSec: ep.introStartSec ?? 0,
        introEndSec: ep.introEndSec ?? 0,
        recapStartSec: ep.recapStartSec ?? 0,
        recapEndSec: ep.recapEndSec ?? 0,
      });
      if (epErr) {
        return `Episode ${ep.number}: ${epErr}`;
      }
    }
    return null;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const validationError = validateEditing(editing);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setFormError('');
    setSaving(true);
    try {
      const payload: AnimeItem = {
        ...editing,
        isUpcoming: editing.status === 'Upcoming',
        cast: editing.cast.filter((c) => c.character.trim() && c.hindiActor.trim()),
        episodeGuide: editing.episodeGuide.filter((ep) => ep.title.trim()),
      };

      if (isNewRecord) {
        const created = await onCreateAnime(payload);
        showToast('success', `"${created.title}" published to Kairo Anime India.`);
      } else {
        const updated = await onUpdateAnime(payload);
        showToast('success', `"${updated.title}" updated successfully.`);
      }
      setEditing(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save anime.';
      setFormError(msg);
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTarget) return;
    setDeleting(true);
    try {
      const deletedTitle = confirmDeleteTarget.title;
      await onDeleteAnime(confirmDeleteTarget.id);
      if (editing?.id === confirmDeleteTarget.id) {
        setEditing(null);
      }
      setConfirmDeleteTarget(null);
      showToast('success', `"${deletedTitle}" deleted from catalog.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete anime.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDirectMediaUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'Poster' | 'Banner'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editing) return;
    setFormError('');
    setUploadingMedia(kind);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      const label = `${editing.title.trim() || file.name.replace(/\.[^.]+$/, '')} (${kind})`;
      const uploaded = await onUploadPoster(label, dataUrl, kind);
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              ...(kind === 'Poster' ? { imageUrl: uploaded.imageUrl } : { bannerImageUrl: uploaded.imageUrl }),
            }
          : prev
      );
      showToast('success', `${kind} image uploaded and attached.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : `Failed to upload ${kind.toLowerCase()}.`);
    } finally {
      setUploadingMedia(null);
    }
  };

  const toggleGenreChip = (genre: string) => {
    if (!editing) return;
    const exists = editing.genres.includes(genre);
    const next = exists ? editing.genres.filter((g) => g !== genre) : [...editing.genres, genre];
    setEditing({ ...editing, genres: next });
  };

  const addCastRow = () => {
    if (!editing) return;
    const blank: CastMember = { character: '', hindiActor: '', japaneseActor: '' };
    setEditing({ ...editing, cast: [...editing.cast, blank] });
  };

  const updateCastRow = (index: number, patch: Partial<CastMember>) => {
    if (!editing) return;
    const next = editing.cast.map((row, i) => {
      if (i !== index) return row;
      const merged = { ...row, ...patch };
      if (patch.hindiActor) {
        const matched = data.voiceActors.find(
          (v) => v.name.toLowerCase() === patch.hindiActor!.trim().toLowerCase()
        );
        merged.hindiActorId = matched?.id;
      }
      return merged;
    });
    setEditing({ ...editing, cast: next });
  };

  const removeCastRow = (index: number) => {
    if (!editing) return;
    setEditing({ ...editing, cast: editing.cast.filter((_, i) => i !== index) });
  };

  const addEpisodeRow = () => {
    if (!editing) return;
    const nextNum = editing.episodeGuide.length + 1;
    const blank: EpisodeGuideItem = {
      number: nextNum,
      title: '',
      hindiTitle: '',
      airDate: editing.season,
      hindiAvailable: editing.hindiDubStatus === 'Available',
      synopsis: '',
      videoUrl: '/samples/kairo-demo-preview.mp4',
      recapStartSec: editing.recapStartSec ?? 0,
      recapEndSec: editing.recapEndSec ?? 0,
      introStartSec: editing.introStartSec ?? 8,
      introEndSec: editing.introEndSec ?? 18,
    };
    setEditing({ ...editing, episodeGuide: [...editing.episodeGuide, blank] });
    setShowEpisodesEditor(true);
  };

  const updateEpisodeRow = (index: number, patch: Partial<EpisodeGuideItem>) => {
    if (!editing) return;
    setEditing({
      ...editing,
      episodeGuide: editing.episodeGuide.map((ep, i) => (i === index ? { ...ep, ...patch } : ep)),
    });
  };

  const removeEpisodeRow = (index: number) => {
    if (!editing) return;
    if (previewEpisodeIdx === index) setPreviewEpisodeIdx(null);
    setEditing({
      ...editing,
      episodeGuide: editing.episodeGuide.filter((_, i) => i !== index),
    });
  };

  const handleEpisodeVideoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    idx: number
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editing || !onUploadTestVideo) return;
    setFormError('');
    setUploadingEpisodeIdx(idx);
    try {
      const dataUrl = await readVideoAsDataUrl(file);
      const videoUrl = await onUploadTestVideo(dataUrl);
      updateEpisodeRow(idx, { videoUrl });
      showToast('success', `Test video uploaded and attached to Episode ${editing.episodeGuide[idx]?.number ?? idx + 1}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to upload test video.');
    } finally {
      setUploadingEpisodeIdx(null);
    }
  };

  const filtered = data.animeCatalog.filter((a) => {
    const q = search.trim().toLowerCase();
    if (
      q &&
      !`${a.title} ${a.japaneseTitle} ${a.hindiTitle || ''} ${a.animationStudio} ${a.genres.join(' ')}`
        .toLowerCase()
        .includes(q)
    ) {
      return false;
    }
    if (statusFilter !== 'All' && a.status !== statusFilter) return false;
    if (dubFilter !== 'All' && a.hindiDubStatus !== dubFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[#C88A55]/50 bg-[#251A13] text-[#F5EFE6]'
              : 'border-[#E89B74]/50 bg-[#2B1814] text-[#E89B74]'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {feedback.type === 'success' ? (
              <Check className="h-4 w-4 text-[#C88A55] shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-[#E89B74] shrink-0" />
            )}
            <span>{feedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="text-xs text-[#B39B83] hover:text-[#F5EFE6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search, Filter & Add Action */}
      <div className="grid gap-3 md:grid-cols-12 items-center">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8927B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search English, Japanese, Hindi title, or studio..."
            className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] pl-10 pr-4 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
          />
        </div>
        <div className="md:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | AnimeItem['status'])}
            aria-label="Filter by anime status"
            className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
          >
            <option value="All">Status: All</option>
            <option value="Ongoing">Ongoing</option>
            <option value="Completed">Completed</option>
            <option value="Upcoming">Upcoming</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={dubFilter}
            onChange={(e) => setDubFilter(e.target.value as 'All' | AnimeItem['hindiDubStatus'])}
            aria-label="Filter by Hindi dub status"
            className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
          >
            <option value="All">Hindi Dub: All</option>
            <option value="Available">Available</option>
            <option value="Upcoming">Upcoming</option>
            <option value="Announced">Announced</option>
            <option value="Not Available">Not Available</option>
          </select>
        </div>
        <div className="md:col-span-2 flex justify-end">
          <button
            type="button"
            onClick={openNewAnime}
            className="w-full md:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#C88A55] px-4 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Anime</span>
          </button>
        </div>
      </div>

      {/* Delete Confirmation Bar / Modal */}
      {confirmDeleteTarget && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirm anime deletion"
          className="rounded-2xl border border-[#E89B74]/50 bg-[#2B1814] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#E89B74] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#F5EFE6]">
                Delete “{confirmDeleteTarget.title}”?
              </h3>
              <p className="mt-1 text-xs text-[#E6C5B5]">
                This permanently removes the anime from the public directory, homepage featured slots, and recommendation lists.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmDeleteTarget(null)}
              className="rounded-xl border border-[#F5EFE6]/20 bg-[#1B120E] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="rounded-xl bg-[#E89B74] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#F2AD89] disabled:opacity-60"
            >
              {deleting ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Anime Form */}
      {editing && (
        <form
          onSubmit={handleSave}
          noValidate
          className="rounded-3xl border border-[#C88A55]/45 bg-[#1B120E] p-5 sm:p-7 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-[#F5EFE6]/10 pb-4">
            <div>
              <p className="text-xs font-mono text-[#C88A55]">
                {isNewRecord ? 'New Catalog Entry' : `Editing · ${editing.id}`}
              </p>
              <h3 className="mt-0.5 font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                {isNewRecord ? 'Add New Anime' : `Edit ${editing.title || 'Anime'}`}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-xl border border-[#F5EFE6]/15 px-3.5 py-2 text-xs text-[#D6C6B4] hover:border-[#C88A55] hover:text-[#F5EFE6]"
            >
              Cancel
            </button>
          </div>

          {formError && (
            <div className="rounded-xl border border-[#E89B74]/45 bg-[#2B1814] px-4 py-3 text-xs text-[#E89B74] flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Section 1: Titles & Description */}
          <div className="space-y-4">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[#C88A55]">
              1. Titles, Description & Synopsis
            </h4>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">English Title *</label>
                <input
                  type="text"
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="e.g. Crimson Chai Chronicles"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Japanese Title *</label>
                <input
                  type="text"
                  value={editing.japaneseTitle}
                  onChange={(e) => setEditing({ ...editing, japaneseTitle: e.target.value })}
                  placeholder="e.g. Akane Cha no Kiroku"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Hindi Title</label>
                <input
                  type="text"
                  value={editing.hindiTitle || ''}
                  onChange={(e) => setEditing({ ...editing, hindiTitle: e.target.value })}
                  placeholder="e.g. लाल चाय की दास्तान"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Short Description / Tagline *</label>
                <input
                  type="text"
                  value={editing.tagline}
                  onChange={(e) => setEditing({ ...editing, tagline: e.target.value })}
                  placeholder="One-line premise displayed on cards and hero..."
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Full Synopsis *</label>
                <textarea
                  rows={3}
                  value={editing.synopsis}
                  onChange={(e) => setEditing({ ...editing, synopsis: e.target.value })}
                  placeholder="Detailed storyline shown on the anime detail page..."
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Studio, Season, Episodes & Status */}
          <div className="space-y-4 border-t border-[#F5EFE6]/10 pt-5">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[#C88A55]">
              2. Genres, Studio, Season & Status
            </h4>

            <div className="space-y-2">
              <label className="block text-xs text-[#C7B5A1]">Genres * (tap chips or type custom)</label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_GENRES.map((g) => {
                  const selected = editing.genres.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleGenreChip(g)}
                      className={`rounded-lg px-2.5 py-1 text-xs transition-colors ${
                        selected
                          ? 'bg-[#C88A55] text-[#160F0C] font-semibold'
                          : 'border border-[#F5EFE6]/15 bg-[#130D0A] text-[#C7B5A1] hover:border-[#C88A55]'
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={editing.genres.join(', ')}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    genres: e.target.value.split(',').map((g) => g.trim()).filter(Boolean),
                  })
                }
                placeholder="Comma-separated genres (e.g. Action, Historical, Drama)"
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Animation Studio *</label>
                <input
                  type="text"
                  value={editing.animationStudio}
                  onChange={(e) => setEditing({ ...editing, animationStudio: e.target.value })}
                  placeholder="e.g. Studio Kagerou"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Anime Status *</label>
                <select
                  value={editing.status}
                  onChange={(e) => {
                    const nextStatus = e.target.value as AnimeItem['status'];
                    setEditing({
                      ...editing,
                      status: nextStatus,
                      isUpcoming: nextStatus === 'Upcoming',
                    });
                  }}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                >
                  <option value="Ongoing">Ongoing</option>
                  <option value="Completed">Completed</option>
                  <option value="Upcoming">Upcoming</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Format</label>
                <select
                  value={editing.format}
                  onChange={(e) => setEditing({ ...editing, format: e.target.value as AnimeItem['format'] })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                >
                  <option value="TV Series">TV Series</option>
                  <option value="Feature Film">Feature Film</option>
                  <option value="ONA">ONA</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Release Year *</label>
                <input
                  type="number"
                  min={1960}
                  max={2035}
                  value={editing.releaseYear}
                  onChange={(e) => setEditing({ ...editing, releaseYear: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Season *</label>
                <input
                  type="text"
                  value={editing.season}
                  onChange={(e) => setEditing({ ...editing, season: e.target.value })}
                  placeholder="e.g. Autumn 2026"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Total Episodes *</label>
                <input
                  type="number"
                  min={1}
                  value={editing.episodes}
                  onChange={(e) => setEditing({ ...editing, episodes: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Rating Score (1–10)</label>
                <input
                  type="number"
                  step="0.1"
                  min={1}
                  max={10}
                  value={editing.score}
                  onChange={(e) => setEditing({ ...editing, score: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Popularity Index</label>
                <input
                  type="number"
                  min={1}
                  value={editing.popularity ?? Math.round(editing.score * 10)}
                  onChange={(e) => setEditing({ ...editing, popularity: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Legal Platforms (India)</label>
                <input
                  type="text"
                  value={editing.legalPlatforms.join(', ')}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      legalPlatforms: e.target.value.split(',').map((p) => p.trim()).filter(Boolean),
                    })
                  }
                  placeholder="Crunchyroll India, Netflix India"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">IST Broadcast Slot</label>
                <input
                  type="text"
                  value={editing.broadcastTimeIST || ''}
                  onChange={(e) => setEditing({ ...editing, broadcastTimeIST: e.target.value })}
                  placeholder="e.g. Sat · 20:30 IST"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Age Rating</label>
                <select
                  value={editing.ageRating}
                  onChange={(e) => setEditing({ ...editing, ageRating: e.target.value })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                >
                  <option value="G">G</option>
                  <option value="PG">PG</option>
                  <option value="PG-13">PG-13</option>
                  <option value="16+">16+</option>
                  <option value="18+">18+</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">SVG Fallback Motif</label>
                <select
                  value={editing.posterMotif}
                  onChange={(e) => setEditing({ ...editing, posterMotif: e.target.value as PosterMotif })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                >
                  {MOTIFS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Poster & Banner Images, Trailer Link, Skip Intro */}
          <div className="space-y-4 border-t border-[#F5EFE6]/10 pt-5">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[#C88A55]">
              3. Poster & Banner Media, Official Trailer & Skip Intro
            </h4>
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Poster selector + direct upload */}
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#150E0B] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-[#E6D9C7]">Anime Poster Image (3:4)</label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9E6B43] px-3 py-1.5 text-[11px] font-semibold text-[#F5EFE6] hover:bg-[#B27A4E]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingMedia === 'Poster' ? 'Uploading...' : 'Upload Poster'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleDirectMediaUpload(e, 'Poster')}
                      className="hidden"
                    />
                  </label>
                </div>
                <select
                  value={editing.imageUrl || ''}
                  onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value || undefined })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-xs text-[#F5EFE6]"
                >
                  <option value="">Use Illustrated SVG Motif</option>
                  {data.posters.map((p) => (
                    <option key={p.id} value={p.imageUrl}>
                      [{p.kind || 'Poster'}] {p.title}
                    </option>
                  ))}
                </select>
                {editing.imageUrl && (
                  <div className="h-24 w-18 overflow-hidden rounded-lg border border-[#F5EFE6]/15">
                    <img
                      src={editing.imageUrl}
                      alt="Selected poster preview"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </div>

              {/* Banner selector + direct upload */}
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#150E0B] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-[#E6D9C7]">Widescreen Banner Image (16:9)</label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9E6B43] px-3 py-1.5 text-[11px] font-semibold text-[#F5EFE6] hover:bg-[#B27A4E]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingMedia === 'Banner' ? 'Uploading...' : 'Upload Banner'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleDirectMediaUpload(e, 'Banner')}
                      className="hidden"
                    />
                  </label>
                </div>
                <select
                  value={editing.bannerImageUrl || ''}
                  onChange={(e) => setEditing({ ...editing, bannerImageUrl: e.target.value || undefined })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-xs text-[#F5EFE6]"
                >
                  <option value="">None (Use Espresso Editorial Header)</option>
                  {data.posters.map((p) => (
                    <option key={p.id} value={p.imageUrl}>
                      [{p.kind || 'Poster'}] {p.title}
                    </option>
                  ))}
                </select>
                {editing.bannerImageUrl && (
                  <div className="h-24 w-full overflow-hidden rounded-lg border border-[#F5EFE6]/15">
                    <img
                      src={editing.bannerImageUrl}
                      alt="Selected banner preview"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#C7B5A1] mb-1">Official Trailer URL (https://)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={editing.trailerUrl || ''}
                    onChange={(e) => setEditing({ ...editing, trailerUrl: e.target.value })}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                  />
                  {editing.trailerUrl && isValidHttpUrlOrEmpty(editing.trailerUrl) && (
                    <a
                      href={editing.trailerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Test official trailer link"
                      className="rounded-xl border border-[#F5EFE6]/15 p-2.5 text-[#E6B88A] hover:border-[#C88A55]"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Default Intro Start (s)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.introStartSec ?? 8}
                  onChange={(e) => setEditing({ ...editing, introStartSec: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Default Intro End (s)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.introEndSec ?? 18}
                  onChange={(e) => setEditing({ ...editing, introEndSec: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Default Recap Start (s)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.recapStartSec ?? 0}
                  onChange={(e) => setEditing({ ...editing, recapStartSec: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Default Recap End (s)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.recapEndSec ?? 0}
                  onChange={(e) => setEditing({ ...editing, recapEndSec: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Hindi Dubbing & Voice Actors */}
          <div className="space-y-4 border-t border-[#F5EFE6]/10 pt-5">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[#C88A55]">
              4. Hindi Dubbing & Voice Actor Information
            </h4>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Hindi Dubbing Status *</label>
                <select
                  value={editing.hindiDubStatus}
                  onChange={(e) =>
                    setEditing({ ...editing, hindiDubStatus: e.target.value as AnimeItem['hindiDubStatus'] })
                  }
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                >
                  <option value="Available">Available</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Announced">Announced</option>
                  <option value="Not Available">Not Available</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Hindi Dubbing Studio</label>
                <select
                  value={editing.dubbingStudio || ''}
                  onChange={(e) => {
                    const studio = data.dubbingStudios.find((s) => s.name === e.target.value);
                    setEditing({
                      ...editing,
                      dubbingStudio: e.target.value || undefined,
                      dubbingStudioId: studio?.id,
                    });
                  }}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                >
                  <option value="">None / Subtitled Only</option>
                  {data.dubbingStudios.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name} ({s.city})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E6D9C7]">
                  <Mic className="h-3.5 w-3.5 text-[#C88A55]" />
                  <span>Hindi & Japanese Voice Cast Credits</span>
                </span>
                <button
                  type="button"
                  onClick={addCastRow}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#C88A55]/40 bg-[#251A13] px-3 py-1.5 text-xs text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Voice Credit
                </button>
              </div>

              <datalist id="kairo-hindi-va-list">
                {data.voiceActors.map((va) => (
                  <option key={va.id} value={va.name} />
                ))}
              </datalist>

              {editing.cast.length === 0 ? (
                <p className="text-xs text-[#8A745F]">
                  No cast credits added yet. Click “Add Voice Credit” to link Hindi voice actors.
                </p>
              ) : (
                <div className="space-y-2">
                  {editing.cast.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 sm:grid-cols-12 items-center rounded-xl border border-[#F5EFE6]/10 bg-[#150E0B] p-2.5"
                    >
                      <input
                        type="text"
                        value={row.character}
                        onChange={(e) => updateCastRow(idx, { character: e.target.value })}
                        placeholder="Character Name"
                        className="sm:col-span-4 rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                      />
                      <input
                        type="text"
                        list="kairo-hindi-va-list"
                        value={row.hindiActor}
                        onChange={(e) => updateCastRow(idx, { hindiActor: e.target.value })}
                        placeholder="Hindi Voice Actor"
                        className="sm:col-span-4 rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                      />
                      <input
                        type="text"
                        value={row.japaneseActor}
                        onChange={(e) => updateCastRow(idx, { japaneseActor: e.target.value })}
                        placeholder="Japanese VA"
                        className="sm:col-span-3 rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                      />
                      <button
                        type="button"
                        onClick={() => removeCastRow(idx)}
                        aria-label="Remove cast credit"
                        className="sm:col-span-1 justify-self-end rounded-lg p-1.5 text-[#E89B74] hover:bg-[#2B1814]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Section 5: Episode Guide, Authorized Video Source & Skip Intro / Recap Builder */}
          <div className="space-y-3 border-t border-[#F5EFE6]/10 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowEpisodesEditor((s) => !s)}
                className="text-xs font-mono uppercase tracking-wider text-[#C88A55] hover:underline text-left"
              >
                5. Season Episode Guide & Skip Intro/Recap ({editing.episodeGuide.length} Entries) —{' '}
                {showEpisodesEditor ? 'Hide' : 'Expand'}
              </button>
              <button
                type="button"
                onClick={addEpisodeRow}
                className="inline-flex items-center gap-1 rounded-lg border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-1.5 text-xs text-[#E6D9C7] hover:border-[#C88A55]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Episode
              </button>
            </div>

            {showEpisodesEditor && editing.episodeGuide.length > 0 && (
              <div className="space-y-3">
                {editing.episodeGuide.map((ep, idx) => {
                  const epInvalid = validateEpisodeTimestampConfig({
                    introStartSec: ep.introStartSec ?? 0,
                    introEndSec: ep.introEndSec ?? 0,
                    recapStartSec: ep.recapStartSec ?? 0,
                    recapEndSec: ep.recapEndSec ?? 0,
                  });
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-[#F5EFE6]/12 bg-[#150E0B] p-4 space-y-3"
                    >
                      <div className="grid gap-2 sm:grid-cols-12 items-center">
                        <input
                          type="number"
                          min={1}
                          value={ep.number}
                          onChange={(e) => updateEpisodeRow(idx, { number: Number(e.target.value) })}
                          aria-label="Episode number"
                          className="sm:col-span-2 rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs font-mono text-[#F5EFE6]"
                        />
                        <input
                          type="text"
                          value={ep.title}
                          onChange={(e) => updateEpisodeRow(idx, { title: e.target.value })}
                          placeholder="Episode English Title"
                          className="sm:col-span-4 rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                        />
                        <input
                          type="text"
                          value={ep.hindiTitle}
                          onChange={(e) => updateEpisodeRow(idx, { hindiTitle: e.target.value })}
                          placeholder="Hindi Episode Title"
                          className="sm:col-span-3 rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                        />
                        <input
                          type="text"
                          value={ep.airDate}
                          onChange={(e) => updateEpisodeRow(idx, { airDate: e.target.value })}
                          placeholder="Air Date"
                          className="sm:col-span-2 rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                        />
                        <button
                          type="button"
                          onClick={() => removeEpisodeRow(idx)}
                          aria-label="Remove episode"
                          className="sm:col-span-1 justify-self-end p-1.5 text-[#E89B74] hover:bg-[#2B1814] rounded-lg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <input
                          type="text"
                          value={ep.synopsis}
                          onChange={(e) => updateEpisodeRow(idx, { synopsis: e.target.value })}
                          placeholder="Brief episode summary..."
                          className="flex-1 rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                        />
                        <label className="inline-flex items-center gap-1.5 text-xs text-[#D6C6B4] shrink-0">
                          <input
                            type="checkbox"
                            checked={ep.hindiAvailable}
                            onChange={(e) => updateEpisodeRow(idx, { hindiAvailable: e.target.checked })}
                            className="h-3.5 w-3.5 accent-[#C88A55]"
                          />
                          <span>Hindi Audio Live</span>
                        </label>
                      </div>

                      {/* Authorized Video URL + Upload Test Clip */}
                      <div className="grid gap-2 lg:grid-cols-12 items-center pt-1 border-t border-[#F5EFE6]/8">
                        <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
                          <Film className="h-3.5 w-3.5 text-[#C88A55] shrink-0" />
                          <input
                            type="text"
                            value={ep.videoUrl || ''}
                            onChange={(e) => updateEpisodeRow(idx, { videoUrl: e.target.value || undefined })}
                            placeholder="Authorized MP4/WebM URL (e.g. /samples/kairo-demo-preview.mp4)"
                            className="flex-1 min-w-[200px] rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs font-mono text-[#F5EFE6]"
                          />
                          <button
                            type="button"
                            onClick={() => updateEpisodeRow(idx, { videoUrl: '/samples/kairo-demo-preview.mp4' })}
                            className="rounded-lg border border-[#F5EFE6]/15 bg-[#221712] px-2.5 py-1.5 text-[11px] text-[#E6B88A] hover:border-[#C88A55]"
                          >
                            Use Demo Reel
                          </button>
                          {onUploadTestVideo && (
                            <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-[#C88A55]/40 bg-[#251A13] px-2.5 py-1.5 text-[11px] text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C]">
                              <Upload className="h-3 w-3" />
                              <span>{uploadingEpisodeIdx === idx ? 'Uploading...' : 'Upload Clip'}</span>
                              <input
                                type="file"
                                accept="video/mp4,video/webm,video/ogg"
                                onChange={(e) => void handleEpisodeVideoUpload(e, idx)}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>

                        <div className="lg:col-span-5 flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewEpisodeIdx(previewEpisodeIdx === idx ? null : idx)
                            }
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                              previewEpisodeIdx === idx
                                ? 'bg-[#C88A55] text-[#160F0C]'
                                : 'border border-[#C88A55]/45 bg-[#241813] text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C]'
                            }`}
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>
                              {previewEpisodeIdx === idx ? 'Close Preview' : 'Preview Timestamps'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Per-Episode Recap & Intro Timestamps */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-mono text-[#A8927B] mb-1">
                            Recap Start (sec)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={ep.recapStartSec ?? 0}
                            onChange={(e) =>
                              updateEpisodeRow(idx, {
                                recapStartSec: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs font-mono text-[#F5EFE6]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-mono text-[#A8927B] mb-1">
                            Recap End (sec)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={ep.recapEndSec ?? 0}
                            onChange={(e) =>
                              updateEpisodeRow(idx, {
                                recapEndSec: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs font-mono text-[#F5EFE6]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-mono text-[#C88A55] mb-1">
                            Intro Start (sec)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={ep.introStartSec ?? 0}
                            onChange={(e) =>
                              updateEpisodeRow(idx, {
                                introStartSec: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs font-mono text-[#F5EFE6]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-mono text-[#C88A55] mb-1">
                            Intro End (sec)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={ep.introEndSec ?? 0}
                            onChange={(e) =>
                              updateEpisodeRow(idx, {
                                introEndSec: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded-lg border border-[#F5EFE6]/12 bg-[#130D0A] px-2.5 py-1.5 text-xs font-mono text-[#F5EFE6]"
                          />
                        </div>
                      </div>

                      {epInvalid && (
                        <p className="text-xs text-[#E89B74]">{epInvalid}</p>
                      )}

                      {/* Live Pre-Publish Timestamp Preview Player */}
                      {previewEpisodeIdx === idx && (
                        <div className="mt-3 rounded-2xl border border-[#C88A55]/45 bg-[#120C09] p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-mono text-[#E6B88A]">
                              PRE-PUBLISH PLAYER PREVIEW · EPISODE {String(ep.number).padStart(2, '0')}
                              {isRangeActive(ep.recapStartSec, ep.recapEndSec)
                                ? ` · Recap ${ep.recapStartSec}s–${ep.recapEndSec}s`
                                : ''}
                              {isRangeActive(ep.introStartSec, ep.introEndSec)
                                ? ` · Intro ${ep.introStartSec}s–${ep.introEndSec}s`
                                : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => setPreviewEpisodeIdx(null)}
                              className="text-xs text-[#B39B83] hover:text-[#F5EFE6]"
                            >
                              Close Preview
                            </button>
                          </div>
                          <SkipIntroPlayer
                            anime={editing}
                            selectedEpisodeNumber={ep.number}
                            previewMode={true}
                            externalVideoUrlOverride={ep.videoUrl || ''}
                            externalTimestampsOverride={{
                              recapStartSec: ep.recapStartSec ?? 0,
                              recapEndSec: ep.recapEndSec ?? 0,
                              introStartSec: ep.introStartSec ?? 0,
                              introEndSec: ep.introEndSec ?? 0,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 6: Homepage & Discovery Placement */}
          <div className="space-y-3 border-t border-[#F5EFE6]/10 pt-5">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[#C88A55]">
              6. Homepage & Section Placement
            </h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex items-center gap-2.5 rounded-xl border border-[#F5EFE6]/12 bg-[#150E0B] px-3.5 py-3 text-xs text-[#F5EFE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.published !== false}
                  onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                  className="h-4 w-4 accent-[#C88A55]"
                />
                <span>Publish on Public Site</span>
              </label>

              <label className="flex items-center gap-2.5 rounded-xl border border-[#F5EFE6]/12 bg-[#150E0B] px-3.5 py-3 text-xs text-[#F5EFE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isFeatured)}
                  onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
                  className="h-4 w-4 accent-[#C88A55]"
                />
                <span>Feature on Homepage</span>
              </label>

              <label className="flex items-center gap-2.5 rounded-xl border border-[#F5EFE6]/12 bg-[#150E0B] px-3.5 py-3 text-xs text-[#F5EFE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isTrending)}
                  onChange={(e) => setEditing({ ...editing, isTrending: e.target.checked })}
                  className="h-4 w-4 accent-[#C88A55]"
                />
                <span>Add to Trending</span>
              </label>

              <label className="flex items-center gap-2.5 rounded-xl border border-[#F5EFE6]/12 bg-[#150E0B] px-3.5 py-3 text-xs text-[#F5EFE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isRecommended)}
                  onChange={(e) => setEditing({ ...editing, isRecommended: e.target.checked })}
                  className="h-4 w-4 accent-[#C88A55]"
                />
                <span>Add to Recommended</span>
              </label>
            </div>

            {editing.isRecommended && (
              <div className="max-w-sm">
                <label className="block text-xs text-[#C7B5A1] mb-1">Recommended Mood Collection</label>
                <select
                  value={editing.recommendedMood || 'Hindi Dub Gateways'}
                  onChange={(e) => setEditing({ ...editing, recommendedMood: e.target.value })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-xs text-[#F5EFE6]"
                >
                  {RECOMMENDED_MOODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#F5EFE6]/10 pt-4">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-xl border border-[#F5EFE6]/15 px-5 py-2.5 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55]"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-6 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : isNewRecord ? 'Publish Anime' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Catalog Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#F5EFE6]/10 text-xs font-mono text-[#C88A55]">
            <tr>
              <th className="px-4 py-3">Anime Title</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Hindi Dub</th>
              <th className="px-4 py-3">Placement</th>
              <th className="px-4 py-3 text-right">Score</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F5EFE6]/8">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-[#B39B83]">
                  No anime records match your current search or filter.
                </td>
              </tr>
            ) : (
              filtered.map((anime) => (
                <tr key={anime.id} className="hover:bg-[#F5EFE6]/[0.03]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {anime.imageUrl ? (
                        <img
                          src={anime.imageUrl}
                          alt={anime.title}
                          loading="lazy"
                          decoding="async"
                          className="h-11 w-8 rounded object-cover shrink-0 border border-[#F5EFE6]/10"
                        />
                      ) : (
                        <div className="h-11 w-8 rounded bg-[#281B15] shrink-0 border border-[#F5EFE6]/10" />
                      )}
                      <div>
                        <div className="font-medium text-[#F5EFE6]">
                          {anime.title}
                          {anime.published === false && (
                            <span className="ml-2 text-[11px] font-mono text-[#E89B74]">(Draft)</span>
                          )}
                        </div>
                        <div className="text-xs text-[#A8927B]">
                          {anime.animationStudio} · {anime.season} · {anime.episodes} Ep
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#D6C6B4]">{anime.status}</td>
                  <td className="px-4 py-3 text-xs text-[#E6B88A]">{anime.hindiDubStatus}</td>
                  <td className="px-4 py-3 text-xs font-mono text-[#B39B83]">
                    {[
                      anime.isFeatured && 'Featured',
                      anime.isTrending && 'Trending',
                      anime.isRecommended && 'Recommended',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Standard'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#F5EFE6]">
                    {anime.score.toFixed(1)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditAnime(anime)}
                        aria-label={`Edit ${anime.title}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#F5EFE6]/15 p-2 text-[#E6D9C7] hover:border-[#C88A55]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTarget(anime)}
                        aria-label={`Delete ${anime.title}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#F5EFE6]/15 p-2 text-[#E89B74] hover:border-[#E89B74]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Poster & Banner Upload Manager                                          */
/* -------------------------------------------------------------------------- */
interface AdminPostersPanelProps extends PanelProps {
  onUploadPoster: (title: string, dataUrl: string, kind?: 'Poster' | 'Banner') => Promise<PosterAsset>;
}

export const AdminPostersPanel: React.FC<AdminPostersPanelProps> = ({
  data,
  onPersist,
  onUploadPoster,
}) => {
  const [posterTitle, setPosterTitle] = useState('');
  const [assetKind, setAssetKind] = useState<'Poster' | 'Banner'>('Poster');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [assignMap, setAssignMap] = useState<Record<string, string>>({});
  const [assignTargetField, setAssignTargetField] = useState<Record<string, 'poster' | 'banner'>>({});

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setSuccess('');
    setUploading(true);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      const created = await onUploadPoster(
        posterTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
        dataUrl,
        assetKind
      );
      setPosterTitle('');
      setSuccess(`${created.kind || 'Poster'} "${created.title}" uploaded.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleAssignToAnime = async (
    posterUrl: string,
    animeId: string,
    mode: 'poster' | 'banner'
  ) => {
    if (!animeId) return;
    const nextCatalog = data.animeCatalog.map((a) =>
      a.id === animeId
        ? { ...a, ...(mode === 'banner' ? { bannerImageUrl: posterUrl } : { imageUrl: posterUrl }) }
        : a
    );
    await onPersist({ ...data, animeCatalog: nextCatalog });
    setSuccess(`Assigned image as ${mode} for selected anime.`);
  };

  const handleDeletePoster = async (id: string) => {
    await onPersist({
      ...data,
      posters: data.posters.filter((p) => p.id !== id),
    });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#F5EFE6]/12 bg-[#1B120E] p-5 sm:p-6 space-y-4">
        <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
          Upload Poster or Banner Image
        </h3>
        <div className="grid gap-4 sm:grid-cols-12 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs text-[#C7B5A1] mb-1.5">Image Label</label>
            <input
              type="text"
              value={posterTitle}
              onChange={(e) => setPosterTitle(e.target.value)}
              placeholder="e.g. Monsoon Lantern Key Visual"
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs text-[#C7B5A1] mb-1.5">Image Type</label>
            <select
              value={assetKind}
              onChange={(e) => setAssetKind(e.target.value as 'Poster' | 'Banner')}
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2.5 text-sm text-[#F5EFE6]"
            >
              <option value="Poster">Poster (3:4)</option>
              <option value="Banner">Banner (16:9)</option>
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#C88A55] px-4 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]">
              <Upload className="h-4 w-4" />
              <span>{uploading ? 'Uploading...' : 'Choose PNG / JPEG / WEBP'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>
        {error && <p className="text-xs text-[#E89B74]">{error}</p>}
        {success && <p className="text-xs text-[#E6B88A]">{success}</p>}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data.posters.map((poster) => {
          const mode = assignTargetField[poster.id] || (poster.kind === 'Banner' ? 'banner' : 'poster');
          return (
            <div
              key={poster.id}
              className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] overflow-hidden flex flex-col justify-between"
            >
              <div className="aspect-[4/3] bg-[#130D0A] overflow-hidden">
                <img
                  src={poster.imageUrl}
                  alt={poster.title}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4 space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono text-[#C88A55]">
                    <span>{poster.kind || 'Poster'} · {poster.source}</span>
                    <span>{poster.createdAt}</span>
                  </div>
                  <h4 className="mt-1 text-sm font-semibold text-[#F5EFE6] truncate">
                    {poster.title}
                  </h4>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={mode}
                    onChange={(e) =>
                      setAssignTargetField((prev) => ({
                        ...prev,
                        [poster.id]: e.target.value as 'poster' | 'banner',
                      }))
                    }
                    aria-label={`Target slot for ${poster.title}`}
                    className="rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-2 py-2 text-xs text-[#E6B88A]"
                  >
                    <option value="poster">Poster</option>
                    <option value="banner">Banner</option>
                  </select>
                  <select
                    value={assignMap[poster.id] || ''}
                    onChange={(e) => {
                      const targetId = e.target.value;
                      setAssignMap((prev) => ({ ...prev, [poster.id]: targetId }));
                      handleAssignToAnime(poster.imageUrl, targetId, mode);
                    }}
                    aria-label={`Assign ${poster.title} to anime`}
                    className="flex-1 min-w-0 rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-2.5 py-2 text-xs text-[#E6D9C7]"
                  >
                    <option value="">Assign to Anime...</option>
                    {data.animeCatalog.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                  {poster.source === 'Uploaded' && (
                    <button
                      type="button"
                      onClick={() => handleDeletePoster(poster.id)}
                      aria-label={`Delete ${poster.title}`}
                      className="rounded-xl border border-[#F5EFE6]/15 p-2 text-[#E89B74] hover:border-[#E89B74]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Anime News Manager                                                      */
/* -------------------------------------------------------------------------- */
export const AdminNewsPanel: React.FC<PanelProps> = ({ data, onPersist }) => {
  const [editing, setEditing] = useState<NewsArticle | null>(null);

  const openNew = () => {
    setEditing({
      id: `news-${Date.now()}`,
      title: '',
      category: 'Hindi Dubs',
      publishedAt: 'Nov 30, 2026',
      readTime: '3 min read',
      author: 'Kairo Editorial Desk',
      authorRole: 'News Correspondent',
      summary: '',
      body: [''],
      posterMotif: 'studio',
      imageUrl: data.posters[0]?.imageUrl,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    const exists = data.newsArticles.some((n) => n.id === editing.id);
    const next = exists
      ? data.newsArticles.map((n) => (n.id === editing.id ? editing : n))
      : [editing, ...data.newsArticles];
    await onPersist({ ...data, newsArticles: next });
    setEditing(null);
  };

  const handleDelete = async (id: string) => {
    await onPersist({
      ...data,
      newsArticles: data.newsArticles.filter((n) => n.id !== id),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-4 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
        >
          <Plus className="h-4 w-4" />
          <span>Publish News Article</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-[#C88A55]/45 bg-[#1B120E] p-5 space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C7B5A1] mb-1">Headline *</label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Category</label>
              <select
                value={editing.category}
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value as NewsArticle['category'] })
                }
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                <option value="Hindi Dubs">Hindi Dubs</option>
                <option value="Theatrical India">Theatrical India</option>
                <option value="Industry">Industry</option>
                <option value="Events & Cons">Events & Cons</option>
                <option value="Editorial">Editorial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Cover Artwork</label>
              <select
                value={editing.imageUrl || ''}
                onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value || undefined })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                <option value="">Default Motif</option>
                {data.posters.map((p) => (
                  <option key={p.id} value={p.imageUrl}>{p.title}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C7B5A1] mb-1">Summary</label>
              <textarea
                rows={2}
                value={editing.summary}
                onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C7B5A1] mb-1">Article Paragraphs (one per line)</label>
              <textarea
                rows={4}
                value={editing.body.join('\n')}
                onChange={(e) => setEditing({ ...editing, body: e.target.value.split('\n').filter(Boolean) })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-xl border border-[#F5EFE6]/15 px-4 py-2 text-xs text-[#E6D9C7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#C88A55] px-5 py-2 text-xs font-semibold text-[#160F0C]"
            >
              Save Article
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {data.newsArticles.map((article) => (
          <div
            key={article.id}
            className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <div className="text-xs font-mono text-[#C88A55]">
                {article.category} · {article.publishedAt} · {article.author}
              </div>
              <h4 className="mt-1 font-editorial text-xl font-semibold text-[#F5EFE6]">
                {article.title}
              </h4>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditing(article)}
                className="rounded-xl border border-[#F5EFE6]/15 px-3 py-2 text-xs text-[#E6D9C7] hover:border-[#C88A55]"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => handleDelete(article.id)}
                className="rounded-xl border border-[#F5EFE6]/15 px-3 py-2 text-xs text-[#E89B74] hover:border-[#E89B74]"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Homepage Banners & Featured Anime Manager                               */
/* -------------------------------------------------------------------------- */
export const AdminBannersPanel: React.FC<PanelProps> = ({ data, onPersist }) => {
  const [banner, setBanner] = useState<HomepageBannerConfig>(data.homepageBanner);
  const [saved, setSaved] = useState(false);

  const toggleFeatured = (animeId: string) => {
    const exists = banner.featuredAnimeIds.includes(animeId);
    const nextIds = exists
      ? banner.featuredAnimeIds.filter((id) => id !== animeId)
      : [...banner.featuredAnimeIds, animeId];
    setBanner({ ...banner, featuredAnimeIds: nextIds });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onPersist({ ...data, homepageBanner: banner });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-6 space-y-4">
        <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
          Hero Banner Copy & Artwork
        </h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-[#C7B5A1] mb-1">Hero Kicker</label>
            <input
              type="text"
              value={banner.kicker}
              onChange={(e) => setBanner({ ...banner, kicker: e.target.value })}
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7B5A1] mb-1">Banner Illustration</label>
            <select
              value={banner.heroImageUrl}
              onChange={(e) => setBanner({ ...banner, heroImageUrl: e.target.value })}
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
            >
              {data.posters.map((p) => (
                <option key={p.id} value={p.imageUrl}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#C7B5A1] mb-1">Hero Headline</label>
            <input
              type="text"
              value={banner.headline}
              onChange={(e) => setBanner({ ...banner, headline: e.target.value })}
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#C7B5A1] mb-1">Hero Subtitle</label>
            <textarea
              rows={2}
              value={banner.subtitle}
              onChange={(e) => setBanner({ ...banner, subtitle: e.target.value })}
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7B5A1] mb-1">Artwork Caption</label>
            <input
              type="text"
              value={banner.heroCaptionTitle}
              onChange={(e) => setBanner({ ...banner, heroCaptionTitle: e.target.value })}
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7B5A1] mb-1">Spotlight Anime Button Target</label>
            <select
              value={banner.heroSpotlightAnimeId}
              onChange={(e) => setBanner({ ...banner, heroSpotlightAnimeId: e.target.value })}
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
            >
              {data.animeCatalog.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
              Homepage Featured & Trending Anime
            </h3>
            <p className="text-xs text-[#B39B83]">
              Select up to 4 anime titles pinned to the Homepage Trending section.
            </p>
          </div>
          <span className="text-xs font-mono text-[#C88A55]">
            {banner.featuredAnimeIds.length} Selected
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {data.animeCatalog.map((anime) => {
            const active = banner.featuredAnimeIds.includes(anime.id);
            return (
              <button
                key={anime.id}
                type="button"
                onClick={() => toggleFeatured(anime.id)}
                className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-[#C88A55] bg-[#C88A55]/15'
                    : 'border-[#F5EFE6]/10 bg-[#130D0A] hover:border-[#C88A55]/45'
                }`}
              >
                <div>
                  <div className="text-sm font-medium text-[#F5EFE6]">{anime.title}</div>
                  <div className="text-xs text-[#A8927B]">{anime.format} · {anime.hindiDubStatus}</div>
                </div>
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-lg border ${
                    active ? 'border-[#C88A55] bg-[#C88A55] text-[#160F0C]' : 'border-[#F5EFE6]/20'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs text-[#E6B88A]">
          {saved ? (
            <>
              <Check className="h-4 w-4" /> Homepage banner & featured list updated
            </>
          ) : (
            <>
              <ImageIcon className="h-4 w-4 text-[#C88A55]" /> Changes apply immediately on Home
            </>
          )}
        </span>
        <button
          type="submit"
          className="rounded-xl bg-[#C88A55] px-6 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
        >
          Save Homepage Configuration
        </button>
      </div>
    </form>
  );
};

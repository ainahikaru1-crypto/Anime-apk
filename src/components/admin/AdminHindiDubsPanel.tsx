import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useKairoData } from '../../context/KairoDataContext';
import { isValidHttpUrlOrEmpty, sanitizeExternalUrl } from '../../utils/urlSafety';
import type {
  HindiDubCategoryStatus,
  HindiDubEntry,
  HindiDubVoiceCredit,
  KairoDatabaseState,
} from '../../types';

interface AdminHindiDubsPanelProps {
  data: KairoDatabaseState;
}

const STATUS_OPTIONS: HindiDubCategoryStatus[] = [
  'Released',
  'Upcoming',
  'Announced',
  'In Production',
  'Unconfirmed',
];

const PLATFORM_OPTIONS: HindiDubEntry['platform'][] = [
  'Crunchyroll India',
  'Netflix India',
  'Sony YAY!',
  'Muse India',
  'Cartoon Network India',
  'TBA',
];

export const AdminHindiDubsPanel: React.FC<AdminHindiDubsPanelProps> = ({ data }) => {
  const {
    createHindiDub,
    updateHindiDub,
    toggleHindiDubPublish,
    deleteHindiDub,
  } = useKairoData();

  const [statusFilter, setStatusFilter] = useState<'All' | HindiDubCategoryStatus>('All');
  const [editing, setEditing] = useState<HindiDubEntry | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<HindiDubEntry | null>(null);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const openNew = () => {
    setFormError('');
    setIsNew(true);
    const firstAnime = data.animeCatalog[0];
    const firstStudio = data.dubbingStudios[0];
    setEditing({
      id: `dub-${Date.now()}`,
      animeId: firstAnime?.id || '',
      animeTitle: firstAnime?.title || '',
      hindiTitle: firstAnime?.hindiTitle || '',
      platform: 'Crunchyroll India',
      status: 'Announced',
      episodesDubbed: 0,
      totalEpisodes: firstAnime?.episodes || 12,
      releaseSchedule: 'TBA · IST',
      dubbingStudio: firstStudio?.name || 'TBA Studio',
      dubbingStudioId: firstStudio?.id || '',
      studioVerified: false,
      leadCast: [],
      castVerified: false,
      voiceActorCredits: [],
      synopsis: firstAnime?.synopsis || '',
      officialAnnouncementDate: '',
      expectedReleaseDate: '',
      expectedReleaseConfirmed: false,
      officialSourceLabel: '',
      officialSourceUrl: '',
      verificationStatus: 'Verified',
      verificationNote: '',
      published: true,
      audioQualityNote: '2.0 Stereo & 5.1 Localization Track',
      posterMotif: firstAnime?.posterMotif || 'lantern',
      imageUrl: firstAnime?.imageUrl,
    });
  };

  const openEdit = (dub: HindiDubEntry) => {
    setFormError('');
    setIsNew(false);
    setEditing({
      ...dub,
      voiceActorCredits: (dub.voiceActorCredits || []).map((c) => ({ ...c })),
      leadCast: [...dub.leadCast],
      published: dub.published ?? true,
      verificationStatus:
        dub.status === 'Unconfirmed' ? 'Unverified' : dub.verificationStatus || 'Verified',
    });
  };

  const handleAddCreditRow = () => {
    if (!editing) return;
    const nextCredit: HindiDubVoiceCredit = {
      character: '',
      actorName: '',
      actorId: '',
      verified: false,
    };
    setEditing({
      ...editing,
      voiceActorCredits: [...(editing.voiceActorCredits || []), nextCredit],
    });
  };

  const handleUpdateCredit = (
    idx: number,
    patch: Partial<HindiDubVoiceCredit>
  ) => {
    if (!editing) return;
    const next = (editing.voiceActorCredits || []).map((row, i) =>
      i === idx ? { ...row, ...patch } : row
    );
    setEditing({
      ...editing,
      voiceActorCredits: next,
      castVerified: next.some((c) => c.verified && c.actorName.trim()),
    });
  };

  const handleRemoveCredit = (idx: number) => {
    if (!editing) return;
    const next = (editing.voiceActorCredits || []).filter((_, i) => i !== idx);
    setEditing({
      ...editing,
      voiceActorCredits: next,
      castVerified: next.some((c) => c.verified && c.actorName.trim()),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;

    if (!editing.animeTitle.trim()) {
      setFormError('Anime title is required.');
      return;
    }
    if (!isValidHttpUrlOrEmpty(editing.officialSourceUrl)) {
      setFormError('Official source URL must start with http:// or https://.');
      return;
    }

    setFormError('');
    setSaving(true);
    try {
      const cleanCredits = (editing.voiceActorCredits || []).filter((c) => c.actorName.trim());
      const payload: HindiDubEntry = {
        ...editing,
        voiceActorCredits: editing.status === 'Unconfirmed' ? [] : cleanCredits,
        leadCast:
          editing.status === 'Unconfirmed'
            ? []
            : cleanCredits.filter((c) => c.verified).map((c) => c.actorName),
        verificationStatus:
          editing.status === 'Unconfirmed' ? 'Unverified' : editing.verificationStatus,
      };

      if (isNew) {
        const created = await createHindiDub(payload);
        showToast('success', `"${created.animeTitle}" Hindi dub entry saved.`);
      } else {
        const updated = await updateHindiDub(payload);
        showToast('success', `"${updated.animeTitle}" Hindi dub entry updated.`);
      }
      setEditing(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save Hindi dub entry.';
      setFormError(msg);
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (dub: HindiDubEntry) => {
    const nextPublished = dub.published === false;
    setBusyId(dub.id);
    try {
      const updated = await toggleHindiDubPublish(dub.id, nextPublished);
      showToast(
        'success',
        `"${updated.animeTitle}" ${nextPublished ? 'published to public tracker' : 'moved to unpublished draft'}.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update publish state.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTarget) return;
    setBusyId(confirmDeleteTarget.id);
    try {
      await deleteHindiDub(confirmDeleteTarget.id);
      showToast('success', `Deleted "${confirmDeleteTarget.animeTitle}" from Hindi Dub Tracker.`);
      setConfirmDeleteTarget(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete entry.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredDubs = data.hindiDubs.filter((d) =>
    statusFilter === 'All' ? true : d.status === statusFilter
  );

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-4 sm:p-5">
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...STATUS_OPTIONS] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-medium transition-colors font-mono tabular-nums ${
                statusFilter === status
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'bg-[#130D0A] text-[#D6C6B4] hover:text-[#F5EFE6]'
              }`}
            >
              {status} (
              {status === 'All'
                ? data.hindiDubs.length
                : data.hindiDubs.filter((d) => d.status === status).length}
              )
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C88A55] px-4 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Hindi Dub Info</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm ${
            feedback.type === 'success'
              ? 'border-[#C88A55]/40 bg-[#221712] text-[#E6B88A]'
              : 'border-[#E89B74]/40 bg-[#2B1814] text-[#E89B74]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Create / Edit Form */}
      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-3xl border border-[#C88A55]/45 bg-[#1B120E] p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[#F5EFE6]/10 pb-3">
            <div>
              <p className="text-xs font-mono text-[#C88A55]">
                {isNew ? 'New Hindi Dub Entry' : `Editing · ${editing.animeTitle}`}
              </p>
              <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                Hindi Dub Localization Details
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] text-[#E6D9C7]"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div className="rounded-xl border border-[#E89B74]/40 bg-[#2B1814] px-4 py-2.5 text-xs text-[#E89B74]">
              {formError}
            </div>
          )}

          {/* Core Identity & Status */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Linked Anime *</label>
              <select
                value={editing.animeId}
                onChange={(e) => {
                  const found = data.animeCatalog.find((a) => a.id === e.target.value);
                  setEditing({
                    ...editing,
                    animeId: e.target.value,
                    animeTitle: found?.title || editing.animeTitle,
                    hindiTitle: found?.hindiTitle || editing.hindiTitle,
                    totalEpisodes: found?.episodes || editing.totalEpisodes,
                    imageUrl: found?.imageUrl || editing.imageUrl,
                    posterMotif: found?.posterMotif || editing.posterMotif,
                    synopsis: editing.synopsis || found?.synopsis || '',
                  });
                }}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                <option value="">Custom / Unlinked Title</option>
                {data.animeCatalog.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Dub Status *</label>
              <select
                value={editing.status}
                onChange={(e) => {
                  const nextStatus = e.target.value as HindiDubCategoryStatus;
                  setEditing({
                    ...editing,
                    status: nextStatus,
                    verificationStatus:
                      nextStatus === 'Unconfirmed' ? 'Unverified' : editing.verificationStatus,
                  });
                }}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    Hindi Dub {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Platform</label>
              <select
                value={editing.platform}
                onChange={(e) =>
                  setEditing({ ...editing, platform: e.target.value as HindiDubEntry['platform'] })
                }
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                {PLATFORM_OPTIONS.map((plat) => (
                  <option key={plat} value={plat}>
                    {plat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Anime Title *</label>
              <input
                type="text"
                required
                value={editing.animeTitle}
                onChange={(e) => setEditing({ ...editing, animeTitle: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Hindi Title</label>
              <input
                type="text"
                value={editing.hindiTitle}
                onChange={(e) => setEditing({ ...editing, hindiTitle: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Verification Status</label>
              <select
                value={editing.verificationStatus || 'Verified'}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    verificationStatus: e.target.value as 'Verified' | 'Unverified',
                  })
                }
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                <option value="Verified">Officially Verified</option>
                <option value="Unverified">Unverified / Pending Source</option>
              </select>
            </div>
          </div>

          {/* Dates & Source Links */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 border-t border-[#F5EFE6]/10 pt-4">
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Official Announcement Date</label>
              <input
                type="text"
                placeholder="e.g. Nov 21, 2026"
                value={editing.officialAnnouncementDate || ''}
                onChange={(e) =>
                  setEditing({ ...editing, officialAnnouncementDate: e.target.value })
                }
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Expected Release Date</label>
              <input
                type="text"
                placeholder="e.g. Jan 10, 2027"
                value={editing.expectedReleaseDate || ''}
                onChange={(e) => setEditing({ ...editing, expectedReleaseDate: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div className="flex items-end">
              <label className="inline-flex min-h-[44px] items-center gap-2 text-xs text-[#E6D9C7] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.expectedReleaseConfirmed)}
                  onChange={(e) =>
                    setEditing({ ...editing, expectedReleaseConfirmed: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#C88A55]"
                />
                <span>Expected Release Date Officially Confirmed</span>
              </label>
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Official Source Label</label>
              <input
                type="text"
                placeholder="e.g. Crunchyroll India Press Release"
                value={editing.officialSourceLabel || ''}
                onChange={(e) => setEditing({ ...editing, officialSourceLabel: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C7B5A1] mb-1">
                Official Announcement Source URL (http/https)
              </label>
              <input
                type="url"
                placeholder="https://www.crunchyroll.com/..."
                value={editing.officialSourceUrl || ''}
                onChange={(e) => setEditing({ ...editing, officialSourceUrl: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
          </div>

          {/* Studio, Episodes & Audio */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#F5EFE6]/10 pt-4">
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Select Registered Studio</label>
              <select
                value={editing.dubbingStudioId}
                onChange={(e) => {
                  const found = data.dubbingStudios.find((s) => s.id === e.target.value);
                  setEditing({
                    ...editing,
                    dubbingStudioId: e.target.value,
                    dubbingStudio: found ? found.name : editing.dubbingStudio,
                    studioVerified: Boolean(found),
                  });
                }}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                <option value="">Custom / Unconfirmed</option>
                {data.dubbingStudios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Dubbing Studio Name</label>
              <input
                type="text"
                value={editing.dubbingStudio}
                onChange={(e) => setEditing({ ...editing, dubbingStudio: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Episodes Dubbed</label>
              <input
                type="number"
                min={0}
                value={editing.episodesDubbed}
                onChange={(e) =>
                  setEditing({ ...editing, episodesDubbed: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Total Episodes</label>
              <input
                type="number"
                min={1}
                value={editing.totalEpisodes}
                onChange={(e) =>
                  setEditing({ ...editing, totalEpisodes: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C7B5A1] mb-1">Release Schedule</label>
              <input
                type="text"
                value={editing.releaseSchedule}
                onChange={(e) => setEditing({ ...editing, releaseSchedule: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C7B5A1] mb-1">Audio / Localization Note</label>
              <input
                type="text"
                value={editing.audioQualityNote}
                onChange={(e) => setEditing({ ...editing, audioQualityNote: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5">
            <label className="inline-flex min-h-[44px] items-center gap-2 text-xs text-[#E6D9C7] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.studioVerified)}
                onChange={(e) => setEditing({ ...editing, studioVerified: e.target.checked })}
                className="h-4 w-4 accent-[#C88A55]"
              />
              <span>Studio Credit Verified</span>
            </label>

            <label className="inline-flex min-h-[44px] items-center gap-2 text-xs text-[#E6D9C7] cursor-pointer">
              <input
                type="checkbox"
                checked={editing.published !== false}
                onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                className="h-4 w-4 accent-[#C88A55]"
              />
              <span>Publish Immediately on Public Website</span>
            </label>
          </div>

          {/* Hindi Voice Actor Credits Builder */}
          <div className="space-y-3 border-t border-[#F5EFE6]/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-[#C88A55]">
                  Verified Hindi Voice Actor Credits
                </div>
                <p className="text-xs text-[#A8927B]">
                  Only mark credits as Verified when confirmed by official studio or platform disclosures.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddCreditRow}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55]"
              >
                <Plus className="h-3.5 w-3.5 text-[#C88A55]" />
                <span>Add Voice Credit</span>
              </button>
            </div>

            {(editing.voiceActorCredits || []).length === 0 ? (
              <p className="text-xs italic text-[#A8927B]">
                No voice actor credits added yet. Public page will honestly indicate cast is unconfirmed.
              </p>
            ) : (
              <div className="space-y-2.5">
                {(editing.voiceActorCredits || []).map((credit, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 sm:grid-cols-12 items-center rounded-xl border border-[#F5EFE6]/10 bg-[#130D0A] p-3"
                  >
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        placeholder="Character Name"
                        value={credit.character}
                        onChange={(e) =>
                          handleUpdateCredit(idx, { character: e.target.value })
                        }
                        className="w-full min-h-[44px] rounded-lg border border-[#F5EFE6]/15 bg-[#1B120E] px-3 py-1.5 text-xs text-[#F5EFE6]"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        list="kairo-voice-actors-list"
                        placeholder="Hindi Voice Actor"
                        value={credit.actorName}
                        onChange={(e) => {
                          const match = data.voiceActors.find(
                            (v) => v.name.toLowerCase() === e.target.value.toLowerCase()
                          );
                          handleUpdateCredit(idx, {
                            actorName: e.target.value,
                            actorId: match?.id || '',
                          });
                        }}
                        className="w-full min-h-[44px] rounded-lg border border-[#F5EFE6]/15 bg-[#1B120E] px-3 py-1.5 text-xs text-[#F5EFE6]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="inline-flex min-h-[44px] items-center gap-2 text-xs text-[#E6D9C7] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={credit.verified}
                          onChange={(e) =>
                            handleUpdateCredit(idx, { verified: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#C88A55]"
                        />
                        <span>Verified Credit</span>
                      </label>
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveCredit(idx)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[#E89B74] hover:bg-[#2B1814]"
                        aria-label="Remove credit"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
                <datalist id="kairo-voice-actors-list">
                  {data.voiceActors.map((v) => (
                    <option key={v.id} value={v.name} />
                  ))}
                </datalist>
              </div>
            )}
          </div>

          {/* Synopsis & Verification Note */}
          <div className="grid gap-4 sm:grid-cols-2 border-t border-[#F5EFE6]/10 pt-4">
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">
                Synopsis (defaults to linked anime if blank)
              </label>
              <textarea
                rows={3}
                value={editing.synopsis || ''}
                onChange={(e) => setEditing({ ...editing, synopsis: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Verification Note</label>
              <textarea
                rows={3}
                placeholder="Explain source status or why details are currently unconfirmed..."
                value={editing.verificationNote || ''}
                onChange={(e) => setEditing({ ...editing, verificationNote: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-[#F5EFE6]/10 pt-4">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/15 px-4 py-2 text-xs text-[#E6D9C7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-5 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              <span>{saving ? 'Saving...' : 'Save Hindi Dub Entry'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Existing Entries List */}
      <div className="space-y-3">
        {filteredDubs.map((dub) => {
          const isPublished = dub.published !== false;
          const busy = busyId === dub.id;
          return (
            <div
              key={dub.id}
              className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="text-[#C88A55]">
                    {dub.status} · {dub.platform} · {dub.episodesDubbed}/{dub.totalEpisodes} Ep
                  </span>
                  <span
                    className={
                      isPublished ? 'text-[#A8D5A3]' : 'text-[#E89B74]'
                    }
                  >
                    {isPublished ? 'PUBLISHED' : 'UNPUBLISHED DRAFT'}
                  </span>
                  {dub.verificationStatus === 'Unverified' && (
                    <span className="text-[#E89B74]">· UNVERIFIED</span>
                  )}
                </div>

                <h4 className="font-editorial text-xl font-semibold text-[#F5EFE6]">
                  {dub.animeTitle}
                </h4>

                <p className="text-xs text-[#B39B83]">
                  Studio: {dub.dubbingStudio}
                  {dub.officialAnnouncementDate
                    ? ` · Announced: ${dub.officialAnnouncementDate}`
                    : ' · No announcement date'}
                  {dub.expectedReleaseConfirmed && dub.expectedReleaseDate
                    ? ` · Release: ${dub.expectedReleaseDate}`
                    : ''}
                </p>

                {(() => {
                  const safeUrl = sanitizeExternalUrl(dub.officialSourceUrl);
                  if (!safeUrl) return null;
                  return (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[#C88A55] hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>{dub.officialSourceLabel || safeUrl}</span>
                    </a>
                  );
                })()}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleTogglePublish(dub)}
                  disabled={busy}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
                    isPublished
                      ? 'border-[#A8D5A3]/30 bg-[#182018] text-[#A8D5A3] hover:border-[#E89B74] hover:text-[#E89B74]'
                      : 'border-[#C88A55] bg-[#C88A55] text-[#160F0C] font-semibold'
                  }`}
                >
                  {isPublished ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Unpublish</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Publish</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openEdit(dub)}
                  disabled={busy}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3.5 py-2 text-xs text-[#E6D9C7] hover:border-[#C88A55]"
                >
                  <Edit3 className="h-3.5 w-3.5 text-[#C88A55]" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDeleteTarget(dub)}
                  disabled={busy}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#E89B74]/30 bg-[#2B1814] px-3.5 py-2 text-xs text-[#E89B74] hover:border-[#E89B74]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete Hindi dub entry"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#E89B74]/40 bg-[#1B120E] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-[#E89B74] shrink-0 mt-0.5" />
              <div>
                <h4 className="font-editorial text-xl font-semibold text-[#F5EFE6]">
                  Delete Hindi Dub Entry?
                </h4>
                <p className="mt-1 text-xs text-[#D6C6B4]">
                  Are you sure you want to delete Hindi dub tracking details for{' '}
                  <strong className="text-[#F5EFE6]">{confirmDeleteTarget.animeTitle}</strong>?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteTarget(null)}
                className="min-h-[44px] rounded-xl border border-[#F5EFE6]/15 px-4 py-2 text-xs text-[#E6D9C7]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={busyId === confirmDeleteTarget.id}
                className="min-h-[44px] rounded-xl bg-[#E89B74] px-4 py-2 text-xs font-semibold text-[#160F0C]"
              >
                {busyId === confirmDeleteTarget.id ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

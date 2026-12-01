import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { sanitizeExternalUrl } from '../../utils/urlSafety';
import type {
  CalendarSlot,
  DubbingStudio,
  KairoDatabaseState,
  UpcomingReleaseDate,
  UserRequestItem,
  VoiceActor,
} from '../../types';

interface PanelProps {
  data: KairoDatabaseState;
  onPersist: (next: KairoDatabaseState) => Promise<void>;
}

/* -------------------------------------------------------------------------- */
/* 6. Voice Actors & Dubbing Studios Manager                                  */
/* -------------------------------------------------------------------------- */
export const AdminTalentStudiosPanel: React.FC<PanelProps> = ({ data, onPersist }) => {
  const [subTab, setSubTab] = useState<'actors' | 'studios'>('actors');
  const [editingActor, setEditingActor] = useState<VoiceActor | null>(null);
  const [editingStudio, setEditingStudio] = useState<DubbingStudio | null>(null);

  const saveActor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingActor || !editingActor.name.trim()) return;
    const exists = data.voiceActors.some((v) => v.id === editingActor.id);
    const next = exists
      ? data.voiceActors.map((v) => (v.id === editingActor.id ? editingActor : v))
      : [editingActor, ...data.voiceActors];
    await onPersist({ ...data, voiceActors: next });
    setEditingActor(null);
  };

  const saveStudio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudio || !editingStudio.name.trim()) return;
    const exists = data.dubbingStudios.some((s) => s.id === editingStudio.id);
    const next = exists
      ? data.dubbingStudios.map((s) => (s.id === editingStudio.id ? editingStudio : s))
      : [editingStudio, ...data.dubbingStudios];
    await onPersist({ ...data, dubbingStudios: next });
    setEditingStudio(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-[#1B120E] p-1 border border-[#F5EFE6]/10">
          <button
            type="button"
            onClick={() => setSubTab('actors')}
            className={`rounded-lg px-4 py-2 text-xs font-medium ${
              subTab === 'actors' ? 'bg-[#C88A55] text-[#160F0C]' : 'text-[#C7B5A1]'
            }`}
          >
            Voice Actors ({data.voiceActors.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('studios')}
            className={`rounded-lg px-4 py-2 text-xs font-medium ${
              subTab === 'studios' ? 'bg-[#C88A55] text-[#160F0C]' : 'text-[#C7B5A1]'
            }`}
          >
            Dubbing Studios ({data.dubbingStudios.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            subTab === 'actors'
              ? setEditingActor({
                  id: `actor-${Date.now()}`,
                  name: '',
                  city: 'Mumbai',
                  languages: ['Hindi', 'English'],
                  yearsActive: '2022 – Present',
                  studioAffiliations: [data.dubbingStudios[0]?.name || 'Saffron Soundworks Mumbai'],
                  bio: '',
                  signatureRoles: [],
                  motif: 'studio',
                })
              : setEditingStudio({
                  id: `studio-${Date.now()}`,
                  name: '',
                  city: 'Mumbai',
                  founded: 2021,
                  specialty: 'Hindi Anime Localization',
                  languagesSupported: ['Hindi', 'English'],
                  description: '',
                  notableProductions: [],
                  boothsCount: 3,
                  website: 'studio.in',
                })
          }
          className="inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-4 py-2.5 text-xs font-semibold text-[#160F0C]"
        >
          <Plus className="h-4 w-4" />
          <span>{subTab === 'actors' ? 'Add Voice Actor' : 'Add Dubbing Studio'}</span>
        </button>
      </div>

      {subTab === 'actors' && editingActor && (
        <form onSubmit={saveActor} className="rounded-2xl border border-[#C88A55]/45 bg-[#1B120E] p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Actor Name *</label>
              <input
                type="text"
                required
                value={editingActor.name}
                onChange={(e) => setEditingActor({ ...editingActor, name: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">City</label>
              <input
                type="text"
                value={editingActor.city}
                onChange={(e) => setEditingActor({ ...editingActor, city: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Languages (comma-separated)</label>
              <input
                type="text"
                value={editingActor.languages.join(', ')}
                onChange={(e) =>
                  setEditingActor({
                    ...editingActor,
                    languages: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Years Active</label>
              <input
                type="text"
                value={editingActor.yearsActive}
                onChange={(e) => setEditingActor({ ...editingActor, yearsActive: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C7B5A1] mb-1">Biography</label>
              <textarea
                rows={2}
                value={editingActor.bio}
                onChange={(e) => setEditingActor({ ...editingActor, bio: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingActor(null)} className="rounded-xl border border-[#F5EFE6]/15 px-4 py-2 text-xs text-[#E6D9C7]">Cancel</button>
            <button type="submit" className="rounded-xl bg-[#C88A55] px-5 py-2 text-xs font-semibold text-[#160F0C]">Save Voice Actor</button>
          </div>
        </form>
      )}

      {subTab === 'studios' && editingStudio && (
        <form onSubmit={saveStudio} className="rounded-2xl border border-[#C88A55]/45 bg-[#1B120E] p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Studio Name *</label>
              <input
                type="text"
                required
                value={editingStudio.name}
                onChange={(e) => setEditingStudio({ ...editingStudio, name: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">City & Area</label>
              <input
                type="text"
                value={editingStudio.city}
                onChange={(e) => setEditingStudio({ ...editingStudio, city: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Specialty</label>
              <input
                type="text"
                value={editingStudio.specialty}
                onChange={(e) => setEditingStudio({ ...editingStudio, specialty: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Booths Count</label>
              <input
                type="number"
                min={1}
                value={editingStudio.boothsCount}
                onChange={(e) => setEditingStudio({ ...editingStudio, boothsCount: Number(e.target.value) })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C7B5A1] mb-1">Description</label>
              <textarea
                rows={2}
                value={editingStudio.description}
                onChange={(e) => setEditingStudio({ ...editingStudio, description: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingStudio(null)} className="rounded-xl border border-[#F5EFE6]/15 px-4 py-2 text-xs text-[#E6D9C7]">Cancel</button>
            <button type="submit" className="rounded-xl bg-[#C88A55] px-5 py-2 text-xs font-semibold text-[#160F0C]">Save Studio</button>
          </div>
        </form>
      )}

      {subTab === 'actors' ? (
        <div className="grid gap-3 md:grid-cols-2">
          {data.voiceActors.map((actor) => (
            <div key={actor.id} className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-4 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-[#C88A55]">{actor.city} · {actor.languages.join(', ')}</div>
                <div className="font-editorial text-xl font-semibold text-[#F5EFE6]">{actor.name}</div>
                <p className="mt-1 text-xs text-[#B39B83] line-clamp-2">{actor.bio}</p>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button type="button" onClick={() => setEditingActor(actor)} className="rounded-lg border border-[#F5EFE6]/15 px-2.5 py-1.5 text-xs text-[#E6D9C7]">Edit</button>
                <button
                  type="button"
                  onClick={() => onPersist({ ...data, voiceActors: data.voiceActors.filter((v) => v.id !== actor.id) })}
                  className="rounded-lg border border-[#F5EFE6]/15 p-1.5 text-[#E89B74]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.dubbingStudios.map((studio) => (
            <div key={studio.id} className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-4 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-[#C88A55]">{studio.city} · {studio.boothsCount} Booths</div>
                <div className="font-editorial text-xl font-semibold text-[#F5EFE6]">{studio.name}</div>
                <p className="mt-1 text-xs text-[#B39B83]">{studio.specialty}</p>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button type="button" onClick={() => setEditingStudio(studio)} className="rounded-lg border border-[#F5EFE6]/15 px-2.5 py-1.5 text-xs text-[#E6D9C7]">Edit</button>
                <button
                  type="button"
                  onClick={() => onPersist({ ...data, dubbingStudios: data.dubbingStudios.filter((s) => s.id !== studio.id) })}
                  className="rounded-lg border border-[#F5EFE6]/15 p-1.5 text-[#E89B74]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Anime Release Calendar Manager                                          */
/* -------------------------------------------------------------------------- */
export const AdminCalendarPanel: React.FC<PanelProps> = ({ data, onPersist }) => {
  const [tab, setTab] = useState<'upcoming' | 'weekly'>('upcoming');
  const [editingRelease, setEditingRelease] = useState<UpcomingReleaseDate | null>(null);
  const [editingSlot, setEditingSlot] = useState<CalendarSlot | null>(null);

  const saveRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRelease || !editingRelease.animeTitle.trim()) return;
    const sanitized: UpcomingReleaseDate = {
      ...editingRelease,
      dateStatus: editingRelease.dateStatus || 'Confirmed',
      hindiDubReleaseDate: editingRelease.hindiDubConfirmed
        ? editingRelease.hindiDubReleaseDate?.trim() || undefined
        : undefined,
      officialSourceLabel: editingRelease.officialSourceLabel?.trim() || undefined,
      officialSourceUrl: sanitizeExternalUrl(editingRelease.officialSourceUrl) || undefined,
      isoDate: editingRelease.isoDate?.trim() || undefined,
    };
    const exists = data.upcomingReleases.some((u) => u.id === sanitized.id);
    const next = exists
      ? data.upcomingReleases.map((u) => (u.id === sanitized.id ? sanitized : u))
      : [sanitized, ...data.upcomingReleases];
    await onPersist({ ...data, upcomingReleases: next });
    setEditingRelease(null);
  };

  const saveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlot || !editingSlot.animeTitle.trim()) return;
    const exists = data.weeklyCalendar.some((w) => w.id === editingSlot.id);
    const next = exists
      ? data.weeklyCalendar.map((w) => (w.id === editingSlot.id ? editingSlot : w))
      : [editingSlot, ...data.weeklyCalendar];
    await onPersist({ ...data, weeklyCalendar: next });
    setEditingSlot(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-[#1B120E] p-1 border border-[#F5EFE6]/10">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`rounded-lg px-4 py-2 text-xs font-medium ${
              tab === 'upcoming' ? 'bg-[#C88A55] text-[#160F0C]' : 'text-[#C7B5A1]'
            }`}
          >
            Upcoming Release Dates ({data.upcomingReleases.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('weekly')}
            className={`rounded-lg px-4 py-2 text-xs font-medium ${
              tab === 'weekly' ? 'bg-[#C88A55] text-[#160F0C]' : 'text-[#C7B5A1]'
            }`}
          >
            Weekly IST Schedule ({data.weeklyCalendar.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            tab === 'upcoming'
              ? setEditingRelease({
                  id: `rel-${Date.now()}`,
                  animeId: data.animeCatalog[0]?.id || '',
                  animeTitle: data.animeCatalog[0]?.title || '',
                  releaseDate: 'Feb 14, 2027',
                  isoDate: '2027-02-14T20:00:00+05:30',
                  dateStatus: 'Confirmed',
                  monthLabel: 'February 2027',
                  format: 'TV Series',
                  platform: 'Crunchyroll India',
                  hindiDubConfirmed: true,
                  hindiDubReleaseDate: 'Feb 14, 2027 · 21:00 IST',
                  officialSourceLabel: 'Official Platform Schedule',
                  officialSourceUrl: '',
                  note: 'Hindi & Japanese Simulcast',
                })
              : setEditingSlot({
                  id: `cal-${Date.now()}`,
                  day: 'Saturday',
                  timeIST: '21:00 IST',
                  animeId: data.animeCatalog[0]?.id || '',
                  animeTitle: data.animeCatalog[0]?.title || '',
                  episodeLabel: 'New Episode',
                  platform: 'Crunchyroll India',
                  hasHindiDub: true,
                  formatNote: 'Hindi SimulDub',
                })
          }
          className="inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-4 py-2.5 text-xs font-semibold text-[#160F0C]"
        >
          <Plus className="h-4 w-4" />
          <span>{tab === 'upcoming' ? 'Add Release Date' : 'Add Weekly Slot'}</span>
        </button>
      </div>

      {tab === 'upcoming' && editingRelease && (
        <form onSubmit={saveRelease} className="rounded-2xl border border-[#C88A55]/45 bg-[#1B120E] p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Linked Anime</label>
              <select
                value={editingRelease.animeId}
                onChange={(e) => {
                  const found = data.animeCatalog.find((a) => a.id === e.target.value);
                  setEditingRelease({
                    ...editingRelease,
                    animeId: e.target.value,
                    animeTitle: found ? found.title : editingRelease.animeTitle,
                    format: found ? found.format : editingRelease.format,
                  });
                }}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                {data.animeCatalog.map((a) => (
                  <option key={a.id} value={a.id}>{a.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Display Title *</label>
              <input
                type="text"
                required
                value={editingRelease.animeTitle}
                onChange={(e) => setEditingRelease({ ...editingRelease, animeTitle: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Date Verification Status</label>
              <select
                value={editingRelease.dateStatus || 'Confirmed'}
                onChange={(e) =>
                  setEditingRelease({
                    ...editingRelease,
                    dateStatus: e.target.value as 'Confirmed' | 'Estimated',
                  })
                }
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                <option value="Confirmed">Officially Confirmed</option>
                <option value="Estimated">Estimated Window</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Release Date Display</label>
              <input
                type="text"
                value={editingRelease.releaseDate}
                onChange={(e) => setEditingRelease({ ...editingRelease, releaseDate: e.target.value })}
                placeholder="Jan 10, 2027"
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">ISO Countdown Date (IST)</label>
              <input
                type="text"
                value={editingRelease.isoDate || ''}
                onChange={(e) => setEditingRelease({ ...editingRelease, isoDate: e.target.value })}
                placeholder="2027-01-10T20:00:00+05:30"
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Month Label</label>
              <input
                type="text"
                value={editingRelease.monthLabel}
                onChange={(e) => setEditingRelease({ ...editingRelease, monthLabel: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Format</label>
              <select
                value={editingRelease.format}
                onChange={(e) =>
                  setEditingRelease({
                    ...editingRelease,
                    format: e.target.value as UpcomingReleaseDate['format'],
                  })
                }
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                <option value="TV Series">TV Series</option>
                <option value="Feature Film">Feature Film</option>
                <option value="ONA">ONA</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Platform</label>
              <input
                type="text"
                value={editingRelease.platform}
                onChange={(e) => setEditingRelease({ ...editingRelease, platform: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Broadcast Note</label>
              <input
                type="text"
                value={editingRelease.note}
                onChange={(e) => setEditingRelease({ ...editingRelease, note: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input
                id="admin-cal-hindi-confirmed"
                type="checkbox"
                checked={editingRelease.hindiDubConfirmed}
                onChange={(e) =>
                  setEditingRelease({ ...editingRelease, hindiDubConfirmed: e.target.checked })
                }
                className="h-4 w-4 accent-[#C88A55]"
              />
              <label htmlFor="admin-cal-hindi-confirmed" className="text-xs text-[#E6D9C7]">
                Official Hindi Dub Release Confirmed
              </label>
            </div>
            {editingRelease.hindiDubConfirmed && (
              <div>
                <label className="block text-xs text-[#C7B5A1] mb-1">Confirmed Hindi Dub Date</label>
                <input
                  type="text"
                  value={editingRelease.hindiDubReleaseDate || ''}
                  onChange={(e) =>
                    setEditingRelease({ ...editingRelease, hindiDubReleaseDate: e.target.value })
                  }
                  placeholder="Jan 10, 2027 · 20:00 IST"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Official Source Label</label>
              <input
                type="text"
                value={editingRelease.officialSourceLabel || ''}
                onChange={(e) =>
                  setEditingRelease({ ...editingRelease, officialSourceLabel: e.target.value })
                }
                placeholder="Crunchyroll India News"
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Official Source URL</label>
              <input
                type="url"
                value={editingRelease.officialSourceUrl || ''}
                onChange={(e) =>
                  setEditingRelease({ ...editingRelease, officialSourceUrl: e.target.value })
                }
                placeholder="https://..."
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingRelease(null)} className="rounded-xl border border-[#F5EFE6]/15 px-4 py-2 text-xs text-[#E6D9C7]">Cancel</button>
            <button type="submit" className="rounded-xl bg-[#C88A55] px-5 py-2 text-xs font-semibold text-[#160F0C]">Save Date</button>
          </div>
        </form>
      )}

      {tab === 'weekly' && editingSlot && (
        <form onSubmit={saveSlot} className="rounded-2xl border border-[#C88A55]/45 bg-[#1B120E] p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Day</label>
              <select
                value={editingSlot.day}
                onChange={(e) => setEditingSlot({ ...editingSlot, day: e.target.value as CalendarSlot['day'] })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              >
                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Time (IST)</label>
              <input
                type="text"
                value={editingSlot.timeIST}
                onChange={(e) => setEditingSlot({ ...editingSlot, timeIST: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm font-mono text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Anime Title *</label>
              <input
                type="text"
                required
                value={editingSlot.animeTitle}
                onChange={(e) => setEditingSlot({ ...editingSlot, animeTitle: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Episode Label</label>
              <input
                type="text"
                value={editingSlot.episodeLabel}
                onChange={(e) => setEditingSlot({ ...editingSlot, episodeLabel: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Platform</label>
              <input
                type="text"
                value={editingSlot.platform}
                onChange={(e) => setEditingSlot({ ...editingSlot, platform: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C7B5A1] mb-1">Audio Note</label>
              <input
                type="text"
                value={editingSlot.formatNote}
                onChange={(e) => setEditingSlot({ ...editingSlot, formatNote: e.target.value })}
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="admin-slot-hindi"
                type="checkbox"
                checked={editingSlot.hasHindiDub}
                onChange={(e) => setEditingSlot({ ...editingSlot, hasHindiDub: e.target.checked })}
                className="h-4 w-4 accent-[#C88A55]"
              />
              <label htmlFor="admin-slot-hindi" className="text-xs text-[#E6D9C7]">
                Includes Hindi Dub Audio
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingSlot(null)} className="rounded-xl border border-[#F5EFE6]/15 px-4 py-2 text-xs text-[#E6D9C7]">Cancel</button>
            <button type="submit" className="rounded-xl bg-[#C88A55] px-5 py-2 text-xs font-semibold text-[#160F0C]">Save Slot</button>
          </div>
        </form>
      )}

      {tab === 'upcoming' ? (
        <div className="space-y-3">
          {data.upcomingReleases.map((rel) => (
            <div key={rel.id} className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-4 flex items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#C88A55]">
                  <span>{rel.releaseDate} · {rel.platform}</span>
                  <span className="rounded px-1.5 py-0.5 text-[10px] border border-[#C88A55]/35 bg-[#130D0A]">
                    {rel.dateStatus || 'Confirmed'}
                  </span>
                  <span className="text-[#B39B83]">
                    {rel.hindiDubConfirmed ? 'Hindi Dub Confirmed' : 'Hindi Dub Unconfirmed'}
                  </span>
                </div>
                <div className="font-editorial text-xl font-semibold text-[#F5EFE6]">{rel.animeTitle}</div>
                <div className="text-xs text-[#B39B83]">{rel.note}</div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button type="button" onClick={() => setEditingRelease(rel)} className="rounded-xl border border-[#F5EFE6]/15 px-3 py-1.5 text-xs text-[#E6D9C7]">Edit</button>
                <button
                  type="button"
                  onClick={() => onPersist({ ...data, upcomingReleases: data.upcomingReleases.filter((u) => u.id !== rel.id) })}
                  className="rounded-xl border border-[#F5EFE6]/15 p-2 text-[#E89B74]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {data.weeklyCalendar.map((slot) => (
            <div key={slot.id} className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#C88A55]">{slot.day} · {slot.timeIST} · {slot.platform}</div>
                <div className="font-editorial text-xl font-semibold text-[#F5EFE6]">{slot.animeTitle}</div>
                <div className="text-xs text-[#B39B83]">{slot.episodeLabel} · {slot.formatNote}</div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button type="button" onClick={() => setEditingSlot(slot)} className="rounded-xl border border-[#F5EFE6]/15 px-3 py-1.5 text-xs text-[#E6D9C7]">Edit</button>
                <button
                  type="button"
                  onClick={() => onPersist({ ...data, weeklyCalendar: data.weeklyCalendar.filter((w) => w.id !== slot.id) })}
                  className="rounded-xl border border-[#F5EFE6]/15 p-2 text-[#E89B74]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. User-Submitted Requests Manager                                         */
/* -------------------------------------------------------------------------- */
export const AdminRequestsPanel: React.FC<PanelProps> = ({ data, onPersist }) => {
  const [statusFilter, setStatusFilter] = useState<'All' | UserRequestItem['status']>('All');

  const updateStatus = async (id: string, status: UserRequestItem['status']) => {
    const next = data.userRequests.map((r) => (r.id === id ? { ...r, status } : r));
    await onPersist({ ...data, userRequests: next });
  };

  const updateNote = async (id: string, adminNote: string) => {
    const next = data.userRequests.map((r) => (r.id === id ? { ...r, adminNote } : r));
    await onPersist({ ...data, userRequests: next });
  };

  const deleteRequest = async (id: string) => {
    await onPersist({
      ...data,
      userRequests: data.userRequests.filter((r) => r.id !== id),
    });
  };

  const filtered =
    statusFilter === 'All'
      ? data.userRequests
      : data.userRequests.filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {(['All', 'Pending', 'In Review', 'Approved', 'Resolved'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-4 py-2 text-xs font-medium font-mono ${
              statusFilter === st
                ? 'bg-[#C88A55] text-[#160F0C]'
                : 'border border-[#F5EFE6]/15 bg-[#1B120E] text-[#E6D9C7]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-10 text-center text-sm text-[#B39B83]">
          No requests in this status.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => (
            <div
              key={req.id}
              className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-[#C88A55]">
                    {req.subject} · {req.submittedAt} · {req.status}
                  </div>
                  <h4 className="mt-1 font-editorial text-xl font-semibold text-[#F5EFE6]">
                    {req.name} <span className="text-sm font-normal text-[#B39B83]">({req.email})</span>
                  </h4>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={req.status}
                    onChange={(e) => updateStatus(req.id, e.target.value as UserRequestItem['status'])}
                    aria-label={`Change status for ${req.name}`}
                    className="rounded-xl border border-[#F5EFE6]/15 bg-[#130D0A] px-3 py-1.5 text-xs text-[#F5EFE6]"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Review">In Review</option>
                    <option value="Approved">Approved</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteRequest(req.id)}
                    aria-label="Delete request"
                    className="rounded-xl border border-[#F5EFE6]/15 p-2 text-[#E89B74]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-[#D6C6B4]">{req.message}</p>

              <input
                type="text"
                defaultValue={req.adminNote || ''}
                onBlur={(e) => {
                  if (e.target.value !== (req.adminNote || '')) {
                    updateNote(req.id, e.target.value);
                  }
                }}
                placeholder="Add editorial note (auto-saves on blur)..."
                className="w-full rounded-xl border border-[#F5EFE6]/10 bg-[#130D0A] px-3.5 py-2 text-xs text-[#E6D9C7] placeholder:text-[#8A745F]"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

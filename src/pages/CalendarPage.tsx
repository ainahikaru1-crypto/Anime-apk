import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Bookmark,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  RotateCcw,
  Sparkles,
  Tv,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { CalendarSlot, PageRoute } from '../types';
import { ArtworkCard } from '../components/ArtworkCard';
import { PageHeader } from '../components/PageHeader';
import { sanitizeExternalUrl } from '../utils/urlSafety';
import {
  MONTH_NAMES,
  SHORT_MONTH_NAMES,
  buildMonthGrid,
  computeCountdown,
  enrichUpcomingReleases,
  filterUpcomingReleases,
  groupUpcomingSeasons,
  type EnrichedUpcomingRelease,
} from '../utils/calendarAndRecommendations';

interface CalendarPageProps {
  onSelectAnime: (id: string) => void;
  onNavigate?: (page: PageRoute) => void;
  bookmarks?: string[];
  onToggleBookmark?: (id: string) => void;
}

const DAYS: CalendarSlot['day'][] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const ReleaseCountdownBadge: React.FC<{
  targetMs: number | null;
  isConfirmed: boolean;
}> = React.memo(({ targetMs, isConfirmed }) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!targetMs || targetMs <= Date.now()) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [targetMs]);

  const countdown = computeCountdown(targetMs, nowMs);

  return (
    <div className="rounded-xl bg-[#17100C] border border-[#F5EFE6]/10 px-3.5 py-2 text-left sm:text-right w-full sm:w-auto md:w-full">
      <div className="text-[10px] font-mono uppercase tracking-wider text-[#B39B83]">
        {isConfirmed ? 'Release Countdown' : 'Estimated Window'}
      </div>
      <div className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-[#E6B88A]">
        {countdown.label}
      </div>
    </div>
  );
});

ReleaseCountdownBadge.displayName = 'ReleaseCountdownBadge';

const ReminderCountdownText: React.FC<{
  releaseDate: string;
  targetMs: number | null;
}> = React.memo(({ releaseDate, targetMs }) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!targetMs || targetMs <= Date.now()) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [targetMs]);

  const countdown = computeCountdown(targetMs, nowMs);

  return (
    <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[#C88A55]">
      {releaseDate} · {countdown.label}
    </div>
  );
});

ReminderCountdownText.displayName = 'ReminderCountdownText';

export const CalendarPage: React.FC<CalendarPageProps> = ({
  onSelectAnime,
  onNavigate,
  bookmarks = [],
  onToggleBookmark,
}) => {
  const { data, releaseReminders, toggleReleaseReminder } = useKairoData();

  const [viewMode, setViewMode] = useState<'monthly' | 'weekly' | 'timeline'>('monthly');
  const [selectedDay, setSelectedDay] = useState<'All' | CalendarSlot['day']>('All');

  // Release filters
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [selectedMonth, setSelectedMonth] = useState<string>('All');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [dateCertainty, setDateCertainty] = useState<'All' | 'Confirmed' | 'Estimated'>('All');
  const [hindiOnly, setHindiOnly] = useState(false);

  // Interactive Monthly Calendar state
  const [activeMonthCursor, setActiveMonthCursor] = useState<{ year: number; monthIndex: number }>({
    year: 2026,
    monthIndex: 11, // December 2026
  });
  const [selectedIsoDay, setSelectedIsoDay] = useState<string | null>(null);

  const enrichedReleases = useMemo(
    () => enrichUpcomingReleases(data.upcomingReleases, data.animeCatalog, data.hindiDubs),
    [data.upcomingReleases, data.animeCatalog, data.hindiDubs]
  );

  // Derive available years, months, and genres from existing catalog/releases
  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const rel of enrichedReleases) {
      if (rel.year) set.add(rel.year);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [enrichedReleases]);

  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    for (const rel of enrichedReleases) {
      for (const g of rel.resolvedGenres) set.add(g);
    }
    for (const anime of data.animeCatalog) {
      if (anime.published === false) continue;
      if (anime.status === 'Ongoing' || anime.status === 'Upcoming' || anime.isUpcoming) {
        for (const g of anime.genres) set.add(g);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [enrichedReleases, data.animeCatalog]);

  const filteredReleases = useMemo(
    () =>
      filterUpcomingReleases(enrichedReleases, {
        year: selectedYear,
        month: selectedMonth,
        genre: selectedGenre,
        dateStatus: dateCertainty,
        hindiDubOnly: hindiOnly,
      }),
    [enrichedReleases, selectedYear, selectedMonth, selectedGenre, dateCertainty, hindiOnly]
  );

  // Releases shown specifically inside the Monthly Calendar grid & active month card list
  const monthGridCells = useMemo(
    () => buildMonthGrid(activeMonthCursor.year, activeMonthCursor.monthIndex),
    [activeMonthCursor]
  );

  const releasesByIsoDay = useMemo(() => {
    const map = new Map<string, EnrichedUpcomingRelease[]>();
    for (const rel of filteredReleases) {
      if (!rel.isoDayKey) continue;
      const list = map.get(rel.isoDayKey) || [];
      list.push(rel);
      map.set(rel.isoDayKey, list);
    }
    return map;
  }, [filteredReleases]);

  const activeMonthReleases = useMemo(() => {
    return filteredReleases.filter((rel) => {
      if (selectedIsoDay) return rel.isoDayKey === selectedIsoDay;
      return (
        rel.year === activeMonthCursor.year && rel.monthIndex === activeMonthCursor.monthIndex
      );
    });
  }, [filteredReleases, activeMonthCursor, selectedIsoDay]);

  const savedReminderReleases = useMemo(
    () => enrichedReleases.filter((rel) => releaseReminders.includes(rel.id)),
    [enrichedReleases, releaseReminders]
  );

  const slots = useMemo(() => {
    return data.weeklyCalendar.filter((slot) => {
      if (selectedDay !== 'All' && slot.day !== selectedDay) return false;
      if (hindiOnly && !slot.hasHindiDub) return false;
      if (selectedGenre !== 'All') {
        const linked = data.animeCatalog.find((a) => a.id === slot.animeId);
        if (linked && !linked.genres.includes(selectedGenre)) return false;
      }
      return true;
    });
  }, [data.weeklyCalendar, data.animeCatalog, selectedDay, hindiOnly, selectedGenre]);

  const currentlyAiring = useMemo(() => {
    return data.animeCatalog.filter((a) => {
      if (a.published === false || a.status !== 'Ongoing') return false;
      if (hindiOnly && a.hindiDubStatus !== 'Available') return false;
      if (selectedGenre !== 'All' && !a.genres.includes(selectedGenre)) return false;
      return true;
    });
  }, [data.animeCatalog, hindiOnly, selectedGenre]);

  const upcomingSeasons = useMemo(() => {
    const groups = groupUpcomingSeasons(data.animeCatalog);
    return groups
      .map((group) => ({
        ...group,
        anime: group.anime.filter((a) => {
          if (hindiOnly && a.hindiDubStatus === 'Not Available') return false;
          if (selectedGenre !== 'All' && !a.genres.includes(selectedGenre)) return false;
          if (selectedYear !== 'All' && String(a.releaseYear) !== selectedYear) return false;
          return true;
        }),
      }))
      .filter((group) => group.anime.length > 0);
  }, [data.animeCatalog, hindiOnly, selectedGenre, selectedYear]);

  const hasActiveFilters =
    selectedYear !== 'All' ||
    selectedMonth !== 'All' ||
    selectedGenre !== 'All' ||
    dateCertainty !== 'All' ||
    hindiOnly;

  const resetAllFilters = () => {
    setSelectedYear('All');
    setSelectedMonth('All');
    setSelectedGenre('All');
    setDateCertainty('All');
    setHindiOnly(false);
    setSelectedIsoDay(null);
  };

  const shiftMonth = (delta: number) => {
    setSelectedIsoDay(null);
    setActiveMonthCursor((prev) => {
      const nextDate = new Date(Date.UTC(prev.year, prev.monthIndex + delta, 1));
      return {
        year: nextDate.getUTCFullYear(),
        monthIndex: nextDate.getUTCMonth(),
      };
    });
  };

  const handleYearFilterChange = (val: string) => {
    setSelectedYear(val);
    setSelectedIsoDay(null);
    if (val !== 'All') {
      const yNum = Number(val);
      const firstInYear = enrichedReleases.find((r) => r.year === yNum && r.monthIndex !== null);
      setActiveMonthCursor((prev) => ({
        year: yNum,
        monthIndex:
          selectedMonth !== 'All'
            ? Number(selectedMonth)
            : firstInYear?.monthIndex ?? prev.monthIndex,
      }));
    }
  };

  const handleMonthFilterChange = (val: string) => {
    setSelectedMonth(val);
    setSelectedIsoDay(null);
    if (val !== 'All') {
      const mNum = Number(val);
      const matchingYear =
        selectedYear !== 'All'
          ? Number(selectedYear)
          : enrichedReleases.find((r) => r.monthIndex === mNum)?.year ?? activeMonthCursor.year;
      setActiveMonthCursor({
        year: matchingYear,
        monthIndex: mNum,
      });
    }
  };

  const renderReleaseCard = (rel: EnrichedUpcomingRelease) => {
    const isReminded = releaseReminders.includes(rel.id);
    const isBookmarked = bookmarks.includes(rel.animeId);
    const isConfirmed = rel.effectiveDateStatus === 'Confirmed';

    return (
      <article
        key={rel.id}
        className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[#C88A55]/45 transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => onSelectAnime(rel.animeId)}
            className="w-24 sm:w-20 shrink-0 overflow-hidden rounded-xl border border-[#F5EFE6]/12 bg-[#160F0C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C88A55]"
            aria-label={`Open ${rel.animeTitle}`}
          >
            <ArtworkCard
              imageUrl={rel.anime?.imageUrl}
              motif={rel.anime?.posterMotif || 'lantern'}
              title={rel.animeTitle}
              aspectClass="aspect-[3/4]"
            />
          </button>

          <div className="min-w-0 space-y-1.5">
            {/* Status & Format Meta */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span
                className={`rounded-lg px-2 py-0.5 font-medium ${
                  isConfirmed
                    ? 'bg-[#C88A55]/20 text-[#E6B88A] border border-[#C88A55]/40'
                    : 'bg-[#17100C] text-[#D8C5B0] border border-[#F5EFE6]/18'
                }`}
              >
                {isConfirmed ? 'Officially Confirmed' : 'Estimated Date'}
              </span>
              <span className="text-[#B39B83]">{rel.format}</span>
              <span aria-hidden="true" className="text-[#7E6753]">·</span>
              <span className="text-[#B39B83]">{rel.platform}</span>
              {rel.officialHindiDubConfirmed ? (
                <span className="rounded-lg bg-[#9E6B43]/30 border border-[#C88A55]/35 px-2 py-0.5 text-[#F5EFE6]">
                  Hindi Dub Confirmed
                </span>
              ) : (
                <span className="rounded-lg bg-[#17100C] border border-[#F5EFE6]/12 px-2 py-0.5 text-[#9C8670]">
                  Hindi Dub Unconfirmed
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelectAnime(rel.animeId)}
              className="block text-left"
            >
              <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#F5EFE6] hover:text-[#E6B88A] transition-colors">
                {rel.animeTitle}
              </h3>
            </button>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="font-mono font-medium tabular-nums text-[#E6B88A]">
                {rel.releaseDate}
                {!isConfirmed && !rel.releaseDate.toLowerCase().includes('est') ? ' (Est.)' : ''}
              </span>

              {rel.officialHindiDubConfirmed && rel.confirmedHindiDubDate && (
                <span className="font-mono text-[#D6B89A]">
                  Hindi Drop: <strong className="font-medium text-[#F5EFE6]">{rel.confirmedHindiDubDate}</strong>
                </span>
              )}

              {rel.resolvedGenres.length > 0 && (
                <span className="text-[#B39B83]">{rel.resolvedGenres.slice(0, 3).join(' · ')}</span>
              )}
            </div>

            <p className="text-xs text-[#C7B5A1]">{rel.note}</p>

            {rel.officialSourceLabel && (
              <div className="flex items-center gap-2 text-[11px] text-[#9C8670]">
                <span>Source: {rel.officialSourceLabel}</span>
                {(() => {
                  const safeUrl = sanitizeExternalUrl(rel.officialSourceUrl);
                  if (!safeUrl) return null;
                  return (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#C88A55] hover:text-[#E6B88A]"
                    >
                      <span>Verify</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  );
                })()}
              </div>
            )}
          </div>
        </div>

        {/* Countdown + Actions */}
        <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end justify-between gap-3 shrink-0 md:min-w-[200px]">
          <ReleaseCountdownBadge targetMs={rel.targetMs} isConfirmed={isConfirmed} />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleReleaseReminder(rel.id)}
              className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                isReminded
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'border border-[#F5EFE6]/15 bg-[#17100C] text-[#F5EFE6] hover:border-[#C88A55]'
              }`}
            >
              {isReminded ? (
                <BellRing className="h-3.5 w-3.5" />
              ) : (
                <Bell className="h-3.5 w-3.5 text-[#C88A55]" />
              )}
              <span>{isReminded ? 'Reminder Saved' : 'Save Reminder'}</span>
            </button>

            {onToggleBookmark && (
              <button
                type="button"
                onClick={() => onToggleBookmark(rel.animeId)}
                aria-label={isBookmarked ? `Remove ${rel.animeTitle} from favourites` : `Save ${rel.animeTitle} to favourites`}
                className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border transition-colors ${
                  isBookmarked
                    ? 'border-[#C88A55] bg-[#C88A55]/20 text-[#E6B88A]'
                    : 'border-[#F5EFE6]/15 bg-[#17100C] text-[#E6D9C7] hover:border-[#C88A55]'
                }`}
              >
                <Bookmark className="h-4 w-4" fill={isBookmarked ? 'currentColor' : 'none'} />
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelectAnime(rel.animeId)}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55] transition-colors"
            >
              Details
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-10">
      <PageHeader
        kicker="Indian Standard Time (IST)"
        title="Anime Release Calendar"
        description="Track monthly premiere dates, weekly IST simulcasts, ongoing broadcasts, and upcoming seasonal windows with verified Hindi dub dates."
        onBackHome={onNavigate}
        action={
          onNavigate ? (
            <button
              type="button"
              onClick={() => onNavigate('hindi-dubs')}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/18 bg-[#241813] px-4 py-2.5 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              Open Hindi Dub Tracker
            </button>
          ) : undefined
        }
      />

      {/* Saved Release Reminders Strip */}
      {savedReminderReleases.length > 0 && (
        <section className="rounded-2xl border border-[#C88A55]/35 bg-[#201510] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono text-[#E6B88A]">
              <BellRing className="h-4 w-4 text-[#C88A55]" />
              <span>My Saved Release Reminders ({savedReminderReleases.length})</span>
            </div>
            <span className="text-[11px] text-[#B39B83]">
              Synced to your profile while signed in
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedReminderReleases.map((rel) => (
              <div
                key={rel.id}
                className="rounded-xl border border-[#F5EFE6]/10 bg-[#17100C] p-3 flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectAnime(rel.animeId)}
                  className="min-w-0 text-left"
                >
                  <div className="text-xs font-semibold text-[#F5EFE6] truncate hover:text-[#E6B88A]">
                    {rel.animeTitle}
                  </div>
                  <ReminderCountdownText releaseDate={rel.releaseDate} targetMs={rel.targetMs} />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleReleaseReminder(rel.id)}
                  aria-label={`Remove reminder for ${rel.animeTitle}`}
                  className="min-h-[44px] shrink-0 rounded-lg border border-[#F5EFE6]/12 px-3 py-1.5 text-[11px] text-[#C7B5A1] hover:border-[#C88A55] hover:text-[#F5EFE6]"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* View Switcher & Multi-Filter Controls */}
      <section className="rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="inline-flex flex-wrap rounded-xl bg-[#17100C] p-1 border border-[#F5EFE6]/10 self-start">
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`min-h-[42px] rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
                viewMode === 'monthly'
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'text-[#C7B5A1] hover:text-[#F5EFE6]'
              }`}
            >
              Monthly Calendar
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`min-h-[42px] rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
                viewMode === 'weekly'
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'text-[#C7B5A1] hover:text-[#F5EFE6]'
              }`}
            >
              Weekly IST Schedule
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`min-h-[42px] rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
                viewMode === 'timeline'
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'text-[#C7B5A1] hover:text-[#F5EFE6]'
              }`}
            >
              All Upcoming ({filteredReleases.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setHindiOnly((prev) => !prev)}
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                hindiOnly
                  ? 'bg-[#9E6B43] text-[#F5EFE6]'
                  : 'border border-[#F5EFE6]/15 bg-[#17100C] text-[#E6D9C7] hover:border-[#C88A55]'
              }`}
            >
              Hindi Dub Confirmed Only
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3.5 py-2 text-xs text-[#E6B88A] hover:border-[#C88A55]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Year, Month, Genre, Date Certainty Filters */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-2 border-t border-[#F5EFE6]/8">
          <div>
            <label htmlFor="cal-year-filter" className="block text-[11px] font-mono text-[#B39B83] mb-1">
              Release Year
            </label>
            <select
              id="cal-year-filter"
              value={selectedYear}
              onChange={(e) => handleYearFilterChange(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3 py-2 text-xs text-[#F5EFE6]"
            >
              <option value="All">All Years</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cal-month-filter" className="block text-[11px] font-mono text-[#B39B83] mb-1">
              Release Month
            </label>
            <select
              id="cal-month-filter"
              value={selectedMonth}
              onChange={(e) => handleMonthFilterChange(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3 py-2 text-xs text-[#F5EFE6]"
            >
              <option value="All">All Months</option>
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={String(idx)}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cal-genre-filter" className="block text-[11px] font-mono text-[#B39B83] mb-1">
              Genre
            </label>
            <select
              id="cal-genre-filter"
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3 py-2 text-xs text-[#F5EFE6]"
            >
              <option value="All">All Genres</option>
              {availableGenres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cal-certainty-filter" className="block text-[11px] font-mono text-[#B39B83] mb-1">
              Date Verification
            </label>
            <select
              id="cal-certainty-filter"
              value={dateCertainty}
              onChange={(e) =>
                setDateCertainty(e.target.value as 'All' | 'Confirmed' | 'Estimated')
              }
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3 py-2 text-xs text-[#F5EFE6]"
            >
              <option value="All">Confirmed & Estimated</option>
              <option value="Confirmed">Officially Confirmed Only</option>
              <option value="Estimated">Estimated Windows Only</option>
            </select>
          </div>
        </div>
      </section>

      {/* Main Calendar View Mode */}
      {viewMode === 'monthly' && (
        <div className="space-y-6">
          {/* Interactive Monthly Grid */}
          <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-4 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#C88A55]">Monthly Premiere Grid</p>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                  {MONTH_NAMES[activeMonthCursor.monthIndex]} {activeMonthCursor.year}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] text-[#F5EFE6] hover:border-[#C88A55]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/10 bg-[#17100C] px-3 py-2 text-xs font-mono text-[#E6D9C7]">
                  <span>{SHORT_MONTH_NAMES[activeMonthCursor.monthIndex]}</span>
                  <span>{activeMonthCursor.year}</span>
                </div>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] text-[#F5EFE6] hover:border-[#C88A55]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                {selectedIsoDay && (
                  <button
                    type="button"
                    onClick={() => setSelectedIsoDay(null)}
                    className="min-h-[44px] rounded-xl border border-[#C88A55]/45 bg-[#17100C] px-3 py-2 text-xs text-[#E6B88A]"
                  >
                    Show Full Month
                  </button>
                )}
              </div>
            </div>

            {/* Responsive 7-Column Grid (scrolls cleanly on tiny phones, crisp on tablets/desktop) */}
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[640px]">
                <div className="grid grid-cols-7 gap-2 mb-2">
                  {WEEKDAY_HEADERS.map((dayName) => (
                    <div
                      key={dayName}
                      className="text-center text-[11px] font-mono uppercase tracking-wider text-[#B39B83] py-1"
                    >
                      {dayName}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-2">
                  {monthGridCells.map((cell) => {
                    const dayReleases = releasesByIsoDay.get(cell.isoKey) || [];
                    const isSelected = selectedIsoDay === cell.isoKey;
                    const hasReleases = dayReleases.length > 0;

                    return (
                      <button
                        key={cell.isoKey}
                        type="button"
                        onClick={() => {
                          if (!hasReleases) return;
                          setSelectedIsoDay((prev) =>
                            prev === cell.isoKey ? null : cell.isoKey
                          );
                        }}
                        className={`min-h-[86px] rounded-xl border p-2 text-left flex flex-col justify-between transition-colors ${
                          !cell.inMonth
                            ? 'border-[#F5EFE6]/5 bg-[#160F0C]/50 text-[#6F5C4A]'
                            : isSelected
                              ? 'border-[#C88A55] bg-[#2D1F17] text-[#F5EFE6]'
                              : hasReleases
                                ? 'border-[#C88A55]/35 bg-[#17100C] text-[#F5EFE6] hover:border-[#C88A55]'
                                : 'border-[#F5EFE6]/8 bg-[#17100C]/80 text-[#C7B5A1]'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-xs font-mono tabular-nums">{cell.dayOfMonth}</span>
                          {hasReleases && (
                            <span className="h-2 w-2 rounded-full bg-[#C88A55]" aria-hidden="true" />
                          )}
                        </div>

                        {hasReleases && (
                          <div className="space-y-1 mt-1">
                            {dayReleases.slice(0, 2).map((item) => (
                              <div
                                key={item.id}
                                className={`rounded-md px-1.5 py-0.5 text-[10px] leading-tight truncate ${
                                  item.effectiveDateStatus === 'Confirmed'
                                    ? 'bg-[#C88A55]/25 text-[#F5EFE6]'
                                    : 'bg-[#F5EFE6]/10 text-[#D6C3AF]'
                                }`}
                              >
                                {item.animeTitle.split('—')[0].trim()}
                              </div>
                            ))}
                            {dayReleases.length > 2 && (
                              <div className="text-[10px] font-mono text-[#C88A55]">
                                +{dayReleases.length - 2} more
                              </div>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-[#B39B83]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#C88A55]/45 border border-[#C88A55]" />
                Officially Confirmed Release
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#F5EFE6]/15 border border-[#F5EFE6]/30" />
                Estimated Release Window
              </span>
            </div>
          </div>

          {/* Detailed Release Cards for Active Month (or Selected Day) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                {selectedIsoDay
                  ? `Releases on ${selectedIsoDay}`
                  : `${MONTH_NAMES[activeMonthCursor.monthIndex]} ${activeMonthCursor.year} Releases`}
              </h3>
              <span className="text-xs font-mono text-[#C88A55]">
                {activeMonthReleases.length} scheduled
              </span>
            </div>

            {activeMonthReleases.length === 0 ? (
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-6 text-sm text-[#C7B5A1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>
                  No matching releases in {MONTH_NAMES[activeMonthCursor.monthIndex]}{' '}
                  {activeMonthCursor.year} with the current filters.
                </span>
                <button
                  type="button"
                  onClick={() => setViewMode('timeline')}
                  className="min-h-[40px] rounded-xl border border-[#C88A55]/50 bg-[#17100C] px-4 py-2 text-xs font-medium text-[#E6B88A] self-start sm:self-auto"
                >
                  View All Upcoming Dates ({filteredReleases.length})
                </button>
              </div>
            ) : (
              <div className="space-y-4">{activeMonthReleases.map(renderReleaseCard)}</div>
            )}
          </div>
        </div>
      )}

      {viewMode === 'weekly' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDay('All')}
              className={`min-h-[42px] rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                selectedDay === 'All'
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'border border-[#F5EFE6]/15 bg-[#201510] text-[#E6D9C7] hover:border-[#C88A55]'
              }`}
            >
              Full Week
            </button>
            {DAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`min-h-[42px] rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                  selectedDay === day
                    ? 'bg-[#C88A55] text-[#160F0C]'
                    : 'border border-[#F5EFE6]/15 bg-[#201510] text-[#E6D9C7] hover:border-[#C88A55]'
                }`}
              >
                {day.slice(0, 3)}
              </button>
            ))}
          </div>

          {slots.length === 0 ? (
            <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-6 text-sm text-[#C7B5A1]">
              No weekly broadcast slots match the active filters.
            </div>
          ) : (
            <div className="space-y-3">
              {slots.map((slot) => {
                const linkedAnime = data.animeCatalog.find((a) => a.id === slot.animeId);
                return (
                  <div
                    key={slot.id}
                    className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#C88A55]/45 transition-colors"
                  >
                    <div className="flex items-start sm:items-center gap-4">
                      {linkedAnime && (
                        <button
                          type="button"
                          onClick={() => onSelectAnime(slot.animeId)}
                          className="w-16 shrink-0 overflow-hidden rounded-xl border border-[#F5EFE6]/12"
                        >
                          <ArtworkCard
                            imageUrl={linkedAnime.imageUrl}
                            motif={linkedAnime.posterMotif}
                            title={slot.animeTitle}
                            aspectClass="aspect-[3/4]"
                          />
                        </button>
                      )}

                      <div className="rounded-xl bg-[#17100C] border border-[#F5EFE6]/10 px-3.5 py-2.5 text-center min-w-[105px]">
                        <div className="text-xs font-mono text-[#C88A55]">{slot.day}</div>
                        <div className="mt-0.5 flex items-center justify-center gap-1 text-xs font-mono tabular-nums text-[#F5EFE6]">
                          <Clock className="h-3 w-3 text-[#C88A55]" />
                          <span>{slot.timeIST}</span>
                        </div>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#B39B83]">
                          <span>{slot.platform}</span>
                          <span aria-hidden="true">·</span>
                          <span>{slot.episodeLabel}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectAnime(slot.animeId)}
                          className="mt-1 text-left"
                        >
                          <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6] hover:text-[#E6B88A] transition-colors">
                            {slot.animeTitle}
                          </h3>
                        </button>
                        <p className="text-xs text-[#C7B5A1] mt-0.5">{slot.formatNote}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => onSelectAnime(slot.animeId)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-4 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55] transition-colors whitespace-nowrap"
                      >
                        <CalendarIcon className="h-3.5 w-3.5 text-[#C88A55]" />
                        <span>View Details</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {viewMode === 'timeline' && (
        <div className="space-y-4">
          {filteredReleases.length === 0 ? (
            <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-6 text-sm text-[#C7B5A1]">
              No upcoming releases match your selected year, month, genre, or dub filters.
            </div>
          ) : (
            filteredReleases.map(renderReleaseCard)
          )}
        </div>
      )}

      {/* Currently Airing Anime */}
      <section className="space-y-5 pt-4 border-t border-[#F5EFE6]/10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">On Air This Week</p>
            <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
              Currently Airing Anime
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#B39B83]">
            <Tv className="h-4 w-4 text-[#C88A55]" />
            {currentlyAiring.length} airing series
          </span>
        </div>

        {currentlyAiring.length === 0 ? (
          <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-5 text-sm text-[#C7B5A1]">
            No ongoing series match the current genre or Hindi dub filters.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {currentlyAiring.map((anime) => {
              const saved = bookmarks.includes(anime.id);
              return (
                <article
                  key={anime.id}
                  className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-4 flex gap-4 hover:border-[#C88A55]/45 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectAnime(anime.id)}
                    className="w-24 shrink-0 overflow-hidden rounded-xl border border-[#F5EFE6]/10"
                  >
                    <ArtworkCard
                      imageUrl={anime.imageUrl}
                      motif={anime.posterMotif}
                      title={anime.title}
                      aspectClass="aspect-[3/4]"
                    />
                  </button>
                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#C88A55]">
                        <span>Ongoing</span>
                        <span aria-hidden="true">·</span>
                        <span>{anime.broadcastTimeIST || 'Weekly IST'}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectAnime(anime.id)}
                        className="mt-1 block text-left"
                      >
                        <h3 className="font-editorial text-xl font-semibold text-[#F5EFE6] hover:text-[#E6B88A] truncate">
                          {anime.title}
                        </h3>
                      </button>
                      <p className="mt-1 text-xs text-[#C7B5A1] line-clamp-2">{anime.tagline}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F5EFE6]/8">
                      <span className="text-[11px] font-mono text-[#B39B83]">
                        Hindi Dub: {anime.hindiDubStatus}
                      </span>
                      {onToggleBookmark && (
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(anime.id)}
                          aria-label={saved ? `Remove ${anime.title} from favourites` : `Save ${anime.title} to favourites`}
                          className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border ${
                            saved
                              ? 'border-[#C88A55] bg-[#C88A55] text-[#160F0C]'
                              : 'border-[#F5EFE6]/15 bg-[#17100C] text-[#F5EFE6]'
                          }`}
                        >
                          <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Anime Seasons */}
      <section className="space-y-5 pt-4 border-t border-[#F5EFE6]/10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">Seasonal Slate</p>
            <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
              Upcoming Anime Seasons
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#B39B83]">
            <Sparkles className="h-4 w-4 text-[#C88A55]" />
            Grouped by confirmed or announced season
          </span>
        </div>

        {upcomingSeasons.length === 0 ? (
          <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-5 text-sm text-[#C7B5A1]">
            No upcoming seasonal titles match the active filters.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {upcomingSeasons.map((group) => (
              <div
                key={group.seasonLabel}
                className="rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#F5EFE6]/10 pb-3">
                  <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                    {group.seasonLabel}
                  </h3>
                  <span className="text-xs font-mono text-[#C88A55]">
                    {group.anime.length} title{group.anime.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="space-y-3">
                  {group.anime.map((anime) => (
                    <div
                      key={anime.id}
                      className="rounded-xl border border-[#F5EFE6]/10 bg-[#17100C] p-3 flex items-center gap-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectAnime(anime.id)}
                        className="w-14 shrink-0 overflow-hidden rounded-lg border border-[#F5EFE6]/10"
                      >
                        <ArtworkCard
                          imageUrl={anime.imageUrl}
                          motif={anime.posterMotif}
                          title={anime.title}
                          aspectClass="aspect-[3/4]"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onSelectAnime(anime.id)}
                          className="text-left block w-full"
                        >
                          <div className="font-editorial text-lg font-semibold text-[#F5EFE6] hover:text-[#E6B88A] truncate">
                            {anime.title}
                          </div>
                        </button>
                        <div className="text-[11px] font-mono text-[#B39B83] truncate">
                          {anime.format} · {anime.animationStudio} · Hindi: {anime.hindiDubStatus}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectAnime(anime.id)}
                        className="min-h-[38px] shrink-0 rounded-lg border border-[#F5EFE6]/15 px-3 py-1.5 text-xs text-[#F5EFE6] hover:border-[#C88A55]"
                      >
                        View
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Building2, Mic, Search } from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { PageHeader } from '../components/PageHeader';
import { PageRoute } from '../types';

interface VoiceActorsPageProps {
  onSelectAnime: (id: string) => void;
  onNavigate?: (page: PageRoute) => void;
}

export const VoiceActorsPage: React.FC<VoiceActorsPageProps> = ({
  onSelectAnime,
  onNavigate,
}) => {
  const { data } = useKairoData();
  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('All');

  const cities = ['All', 'Mumbai', 'New Delhi', 'Bengaluru', 'Pune'];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.voiceActors.filter((actor) => {
      if (cityFilter !== 'All' && actor.city !== cityFilter) return false;
      if (q) {
        const hay = `${actor.name} ${actor.city} ${actor.languages.join(' ')} ${actor.studioAffiliations.join(' ')} ${actor.signatureRoles.map((r) => `${r.character} ${r.animeTitle}`).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.voiceActors, query, cityFilter]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
      <PageHeader
        kicker="Behind the Booth"
        title="Indian Voice Actors"
        description="Meet the Hindi and multilingual vocal artists shaping anime storytelling for audiences across India."
        onBackHome={onNavigate}
        action={
          onNavigate ? (
            <button
              type="button"
              onClick={() => onNavigate('studios')}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/18 bg-[#241813] px-4 py-2.5 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              Explore Dubbing Studios
            </button>
          ) : undefined
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8927B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search voice actor, character, or studio..."
            className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#201510] pl-10 pr-4 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {cities.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCityFilter(c)}
              className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                cityFilter === c
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'border border-[#F5EFE6]/15 bg-[#201510] text-[#E6D9C7] hover:border-[#C88A55]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-10 text-center space-y-3">
          <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
            No Voice Actors Match Your Filter
          </h3>
          <p className="text-sm text-[#C7B5A1]">
            Try clearing the search box or switching city hubs.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCityFilter('All');
            }}
            className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((actor) => (
            <article
              key={actor.id}
              className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-6 flex flex-col justify-between space-y-5 hover:border-[#C88A55]/45 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#C88A55]">
                      {actor.city} · {actor.yearsActive}
                    </p>
                    <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6]">
                      {actor.name}
                    </h2>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C88A55]/15 text-[#C88A55] shrink-0">
                    <Mic className="h-5 w-5" />
                  </div>
                </div>

                <p className="text-xs text-[#E6B88A]">
                  Languages: {actor.languages.join(' · ')}
                </p>

                <p className="text-sm leading-relaxed text-[#C7B5A1]">
                  {actor.bio}
                </p>

                <div className="pt-1">
                  <p className="text-[11px] font-mono text-[#A8927B] mb-1.5">Studio Affiliations</p>
                  <div className="flex flex-wrap gap-1.5">
                    {actor.studioAffiliations.map((studio) => (
                      <button
                        key={studio}
                        type="button"
                        onClick={() => onNavigate?.('studios')}
                        className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-[#F5EFE6]/12 bg-[#17100C] px-3 py-1.5 text-xs text-[#E6D9C7] hover:border-[#C88A55]"
                      >
                        <Building2 className="h-3 w-3 text-[#C88A55]" />
                        <span>{studio}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-[#F5EFE6]/10 pt-4">
                <p className="text-xs font-mono text-[#A8927B]">Dubbing Credits</p>
                {actor.signatureRoles.length === 0 ? (
                  <p className="text-xs text-[#8A745F]">Credits added as official cast disclosures release.</p>
                ) : (
                  actor.signatureRoles.map((role) => {
                    const linkedAnime = data.animeCatalog.find(
                      (a) => a.published !== false && a.id === role.animeId
                    );
                    if (linkedAnime) {
                      return (
                        <button
                          key={`${actor.id}-${role.character}`}
                          type="button"
                          onClick={() => onSelectAnime(linkedAnime.id)}
                          className="flex w-full items-center justify-between rounded-xl border border-[#F5EFE6]/10 bg-[#17100C] px-3.5 py-2.5 text-left hover:border-[#C88A55]/50 transition-colors"
                        >
                          <div>
                            <div className="text-sm font-medium text-[#F5EFE6]">{role.character}</div>
                            <div className="text-xs text-[#B39B83]">{role.animeTitle}</div>
                          </div>
                          <span className="text-[11px] font-mono text-[#C88A55]">{role.platform}</span>
                        </button>
                      );
                    }
                    return (
                      <div
                        key={`${actor.id}-${role.character}`}
                        className="flex w-full items-center justify-between rounded-xl border border-[#F5EFE6]/10 bg-[#17100C]/65 px-3.5 py-2.5 text-left"
                      >
                        <div>
                          <div className="text-sm font-medium text-[#F5EFE6]">{role.character}</div>
                          <div className="text-xs text-[#B39B83]">{role.animeTitle}</div>
                        </div>
                        <span className="text-[11px] font-mono text-[#C88A55]">{role.platform}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Building2, MapPin, Mic } from 'lucide-react';
import { DUB_STUDIO_IMAGE } from '../data/kairoData';
import { useKairoData } from '../context/KairoDataContext';
import { PageHeader } from '../components/PageHeader';
import { PageRoute } from '../types';

interface DubbingStudiosPageProps {
  onSelectAnime: (id: string) => void;
  onNavigate?: (page: PageRoute) => void;
}

export const DubbingStudiosPage: React.FC<DubbingStudiosPageProps> = ({
  onSelectAnime,
  onNavigate,
}) => {
  const { data } = useKairoData();
  const [cityFilter, setCityFilter] = useState('All');

  const cities = ['All', 'Mumbai', 'Bengaluru', 'New Delhi', 'Hyderabad'];

  const filtered = useMemo(() => {
    if (cityFilter === 'All') return data.dubbingStudios;
    return data.dubbingStudios.filter((s) => s.city.toLowerCase().includes(cityFilter.toLowerCase()));
  }, [data.dubbingStudios, cityFilter]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-10">
      <PageHeader
        kicker="Recording & Localization Houses"
        title="Dubbing Studios in India"
        description="Acoustic booths, dialogue adaptation teams, and Dolby Atmos mixing houses producing Hindi and regional anime audio across India."
        onBackHome={onNavigate}
        action={
          onNavigate ? (
            <button
              type="button"
              onClick={() => onNavigate('voice-actors')}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/18 bg-[#241813] px-4 py-2.5 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
            >
              Browse Voice Actors
            </button>
          ) : undefined
        }
      />

      <div className="grid gap-8 lg:grid-cols-12 items-center rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 sm:p-8">
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-mono text-[#C88A55]">Craft Behind Indian Localization</p>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
            Inside the booths turning Japanese simulcasts into natural Hindi storytelling.
          </h2>
          <p className="text-sm leading-relaxed text-[#C7B5A1]">
            From Mumbai’s Andheri West recording clusters to Bengaluru and Gurugram Atmos suites, Indian localization teams adapt scripts, preserve original music stems, and direct multi-city ensemble casts.
          </p>
        </div>
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-[#F5EFE6]/12 bg-[#160F0C]">
            <img
              src={DUB_STUDIO_IMAGE}
              alt="Indian voice recording booth illustration"
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {cities.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCityFilter(c)}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
              cityFilter === c
                ? 'bg-[#C88A55] text-[#160F0C]'
                : 'border border-[#F5EFE6]/15 bg-[#201510] text-[#E6D9C7] hover:border-[#C88A55]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-10 text-center space-y-3">
          <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
            No Dubbing Studios Listed for {cityFilter}
          </h3>
          <p className="text-sm text-[#C7B5A1]">
            Try selecting another city hub or viewing all Indian dubbing studios.
          </p>
          <button
            type="button"
            onClick={() => setCityFilter('All')}
            className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
          >
            Show All Studios
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {filtered.map((studio) => {
            const affiliatedActors = data.voiceActors.filter((v) =>
              v.studioAffiliations.includes(studio.name)
            );

            return (
              <article
                key={studio.id}
                className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-6 sm:p-7 flex flex-col justify-between space-y-5 hover:border-[#C88A55]/45 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
                        <span>Est. {studio.founded}</span>
                        <span aria-hidden="true">·</span>
                        <span>{studio.boothsCount} Acoustic Booths</span>
                      </div>
                      <h3 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                        {studio.name}
                      </h3>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#B39B83]">
                        <MapPin className="h-3.5 w-3.5 text-[#C88A55]" />
                        <span>{studio.city}</span>
                      </p>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#C88A55]/15 text-[#C88A55] shrink-0">
                      <Building2 className="h-5 w-5" />
                    </div>
                  </div>

                  <p className="text-sm font-medium text-[#E6B88A]">{studio.specialty}</p>
                  <p className="text-sm leading-relaxed text-[#C7B5A1]">{studio.description}</p>
                  <p className="text-xs text-[#B39B83]">
                    Languages: {studio.languagesSupported.join(' · ')}
                  </p>
                </div>

                <div className="space-y-4 border-t border-[#F5EFE6]/10 pt-4">
                  <div>
                    <p className="text-xs font-mono text-[#A8927B] mb-2">Notable Anime Productions</p>
                    <div className="flex flex-wrap gap-2">
                      {studio.notableProductions.length === 0 ? (
                        <span className="text-xs text-[#8A745F]">Credits updated as releases confirm.</span>
                      ) : (
                        studio.notableProductions.map((title) => {
                          const match = data.animeCatalog.find(
                            (a) => a.published !== false && a.title === title
                          );
                          return match ? (
                            <button
                              key={title}
                              type="button"
                              onClick={() => onSelectAnime(match.id)}
                              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3 py-1.5 text-xs text-[#E6B88A] hover:border-[#C88A55] hover:text-[#F5EFE6] transition-colors"
                            >
                              {title} →
                            </button>
                          ) : (
                            <span
                              key={title}
                              className="inline-flex min-h-[44px] items-center rounded-xl border border-[#F5EFE6]/10 bg-[#17100C]/60 px-3 py-1.5 text-xs text-[#B39B83]"
                            >
                              {title}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {affiliatedActors.length > 0 && (
                    <div>
                      <p className="text-xs font-mono text-[#A8927B] mb-2">Frequent Voice Talent</p>
                      <div className="flex flex-wrap gap-2">
                        {affiliatedActors.map((actor) => (
                          <button
                            key={actor.id}
                            type="button"
                            onClick={() => onNavigate?.('voice-actors')}
                            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/10 bg-[#1B120E] px-3 py-1.5 text-xs text-[#C7B5A1] hover:border-[#C88A55] hover:text-[#F5EFE6]"
                          >
                            <Mic className="h-3 w-3 text-[#C88A55]" />
                            <span>{actor.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

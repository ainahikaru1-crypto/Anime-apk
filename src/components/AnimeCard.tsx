import React from 'react';
import { Bookmark, Star } from 'lucide-react';
import { AnimeItem } from '../types';
import { ArtworkCard } from './ArtworkCard';

interface AnimeCardProps {
  anime: AnimeItem;
  onSelect: (id: string) => void;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  showExtendedMeta?: boolean;
}

export const AnimeCard: React.FC<AnimeCardProps> = React.memo(({
  anime,
  onSelect,
  isBookmarked,
  onToggleBookmark,
  showExtendedMeta = false,
}) => {
  return (
    <article className="group flex flex-col rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] overflow-hidden transition-colors duration-200 hover:border-[#C88A55]/45">
      <div className="relative">
        <button
          type="button"
          onClick={() => onSelect(anime.id)}
          className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C88A55]"
        >
          <ArtworkCard
            imageUrl={anime.imageUrl}
            motif={anime.posterMotif}
            title={anime.title}
            aspectClass="aspect-[3/4]"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#160F0C] via-[#160F0C]/55 to-transparent" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleBookmark(anime.id);
          }}
          aria-label={isBookmarked ? `Remove ${anime.title} from favourites` : `Save ${anime.title} to favourites`}
          className={`absolute top-2.5 right-2.5 flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
            isBookmarked
              ? 'border-[#C88A55] bg-[#C88A55] text-[#160F0C]'
              : 'border-[#F5EFE6]/20 bg-[#160F0C]/75 text-[#F5EFE6] hover:border-[#C88A55]'
          }`}
        >
          <Bookmark className="h-4 w-4" fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#C8A684] font-mono tabular-nums">
            <span>{anime.format}</span>
            <span aria-hidden="true">·</span>
            <span>Hindi Dub: {anime.hindiDubStatus}</span>
            {showExtendedMeta && (
              <>
                <span aria-hidden="true">·</span>
                <span>{anime.releaseYear}</span>
                <span aria-hidden="true">·</span>
                <span>{anime.status}</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(anime.id)}
            className="mt-1.5 block text-left focus-visible:outline-none"
          >
            <h3 className="font-editorial text-xl font-semibold leading-snug text-[#F5EFE6] group-hover:text-[#E6B88A] transition-colors">
              {anime.title}
            </h3>
          </button>

          {showExtendedMeta && (
            <p className="mt-1 text-xs text-[#A8927B] truncate">
              {anime.japaneseTitle}
              {anime.hindiTitle ? ` · ${anime.hindiTitle}` : ''}
            </p>
          )}

          <p className="mt-1.5 text-sm leading-relaxed text-[#C7B5A1] line-clamp-2">
            {anime.tagline}
          </p>
        </div>

        <div className="mt-4 space-y-1.5 border-t border-[#F5EFE6]/8 pt-3 text-xs text-[#B39B83]">
          {showExtendedMeta && (
            <div className="truncate text-[11px] font-mono text-[#9D856E]">
              {anime.animationStudio}
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="truncate max-w-[70%]">{anime.genres.slice(0, 3).join(' · ')}</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#E6B88A]">
              <Star className="h-3.5 w-3.5 fill-[#C88A55] text-[#C88A55]" />
              {anime.score.toFixed(1)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
});

AnimeCard.displayName = 'AnimeCard';

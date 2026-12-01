import React, { useEffect, useState } from 'react';
import { PosterMotif } from '../types';

interface ArtworkCardProps {
  imageUrl?: string;
  motif: PosterMotif;
  title: string;
  aspectClass?: string;
  className?: string;
}

const MOTIF_CONFIG: Record<PosterMotif, { bg: string; accent: string; secondary: string }> = {
  lantern: { bg: 'from-[#2B1B14] via-[#3E271C] to-[#1A110D]', accent: '#D69B66', secondary: '#F5EFE6' },
  mountain: { bg: 'from-[#251A14] via-[#3A281E] to-[#17100C]', accent: '#C88A55', secondary: '#E8D5BE' },
  observatory: { bg: 'from-[#1E1512] via-[#332219] to-[#140D0A]', accent: '#DFAA74', secondary: '#F5EFE6' },
  violin: { bg: 'from-[#2B1D16] via-[#452D21] to-[#19110D]', accent: '#C88A55', secondary: '#F0DEC8' },
  locomotive: { bg: 'from-[#241812] via-[#3C281C] to-[#160F0C]', accent: '#D19560', secondary: '#F5EFE6' },
  studio: { bg: 'from-[#221712] via-[#36241B] to-[#150E0B]', accent: '#C88A55', secondary: '#EAD7C0' },
  teahouse: { bg: 'from-[#261913] via-[#3F291D] to-[#17100C]', accent: '#D49A6A', secondary: '#F5EFE6' },
  lotus: { bg: 'from-[#2A1B15] via-[#422A1E] to-[#18100C]', accent: '#DFAC78', secondary: '#F5EFE6' },
  clockwork: { bg: 'from-[#1F1511] via-[#35241B] to-[#130D0A]', accent: '#C88A55', secondary: '#E7D4BC' },
  monsoon: { bg: 'from-[#1E1410] via-[#33231B] to-[#140D0A]', accent: '#D69B66', secondary: '#F5EFE6' },
};

function MotifIllustration({ motif, title }: { motif: PosterMotif; title: string }) {
  const palette = MOTIF_CONFIG[motif] || MOTIF_CONFIG.lantern;

  return (
    <div className={`relative w-full h-full bg-gradient-to-br ${palette.bg} flex items-center justify-center overflow-hidden select-none`}>
      <svg
        viewBox="0 0 320 400"
        className="w-full h-full opacity-90"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`glow-${motif}`} cx="50%" cy="42%" r="48%">
            <stop offset="0%" stopColor={palette.accent} stopOpacity="0.34" />
            <stop offset="100%" stopColor={palette.accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="400" fill={`url(#glow-${motif})`} />

        {/* Subtle editorial frame */}
        <rect
          x="18"
          y="18"
          width="284"
          height="364"
          rx="12"
          fill="none"
          stroke={palette.secondary}
          strokeOpacity="0.14"
          strokeWidth="1"
        />

        {motif === 'teahouse' && (
          <g stroke={palette.accent} fill="none" strokeWidth="1.6">
            <circle cx="160" cy="155" r="72" strokeOpacity="0.28" />
            <path d="M110 205 H210 C206 245 186 262 160 262 C134 262 114 245 110 205 Z" fill={palette.accent} fillOpacity="0.14" />
            <path d="M208 214 C228 214 228 242 204 244" />
            <path d="M92 272 H228" strokeOpacity="0.55" />
            <path d="M142 184 C138 164 150 156 145 136" stroke={palette.secondary} strokeOpacity="0.6" />
            <path d="M164 180 C160 158 174 148 168 128" stroke={palette.secondary} strokeOpacity="0.6" />
            <path d="M184 186 C180 168 190 158 186 142" stroke={palette.secondary} strokeOpacity="0.45" />
          </g>
        )}

        {motif === 'lantern' && (
          <g stroke={palette.accent} fill="none" strokeWidth="1.6">
            <line x1="160" y1="44" x2="160" y2="96" strokeOpacity="0.5" />
            <rect x="134" y="96" width="52" height="10" rx="2" fill={palette.accent} fillOpacity="0.25" />
            <ellipse cx="160" cy="162" rx="46" ry="56" fill={palette.accent} fillOpacity="0.16" />
            <ellipse cx="160" cy="162" rx="24" ry="56" strokeOpacity="0.45" />
            <line x1="116" y1="142" x2="204" y2="142" strokeOpacity="0.35" />
            <line x1="116" y1="182" x2="204" y2="182" strokeOpacity="0.35" />
            <rect x="138" y="218" width="44" height="8" rx="2" fill={palette.accent} fillOpacity="0.25" />
            <path d="M60 285 Q160 248 260 285" stroke={palette.secondary} strokeOpacity="0.32" />
            <path d="M84 302 Q160 272 236 302" stroke={palette.secondary} strokeOpacity="0.2" />
          </g>
        )}

        {motif === 'clockwork' && (
          <g stroke={palette.accent} fill="none" strokeWidth="1.5">
            <circle cx="160" cy="168" r="68" strokeDasharray="6 6" strokeOpacity="0.55" />
            <circle cx="160" cy="168" r="46" fill={palette.accent} fillOpacity="0.1" />
            <circle cx="160" cy="168" r="14" stroke={palette.secondary} strokeOpacity="0.7" />
            <line x1="160" y1="168" x2="160" y2="128" stroke={palette.secondary} strokeWidth="2" />
            <line x1="160" y1="168" x2="192" y2="184" stroke={palette.secondary} strokeWidth="1.8" />
            <circle cx="218" cy="232" r="28" strokeDasharray="4 4" strokeOpacity="0.45" />
            <circle cx="104" cy="110" r="20" strokeDasharray="3 3" strokeOpacity="0.4" />
          </g>
        )}

        {motif === 'lotus' && (
          <g stroke={palette.accent} fill="none" strokeWidth="1.5">
            <circle cx="160" cy="154" r="70" strokeOpacity="0.22" />
            <path d="M160 105 C182 138 182 178 160 205 C138 178 138 138 160 105 Z" fill={palette.accent} fillOpacity="0.2" />
            <path d="M160 205 C124 192 104 164 114 132 C136 146 150 170 160 205 Z" fill={palette.accent} fillOpacity="0.12" />
            <path d="M160 205 C196 192 216 164 206 132 C184 146 170 170 160 205 Z" fill={palette.accent} fillOpacity="0.12" />
            <path d="M90 232 Q160 248 230 232" stroke={palette.secondary} strokeOpacity="0.4" />
            <path d="M115 250 Q160 262 205 250" stroke={palette.secondary} strokeOpacity="0.24" />
          </g>
        )}

        {(motif === 'mountain' ||
          motif === 'observatory' ||
          motif === 'violin' ||
          motif === 'locomotive' ||
          motif === 'studio' ||
          motif === 'monsoon') && (
          <g stroke={palette.accent} fill="none" strokeWidth="1.5">
            <circle cx="160" cy="152" r="56" fill={palette.accent} fillOpacity="0.14" />
            <path d="M52 252 L126 174 L178 224 L216 186 L268 252 Z" fill={palette.accent} fillOpacity="0.12" />
            <path d="M72 268 H248" stroke={palette.secondary} strokeOpacity="0.35" />
          </g>
        )}
      </svg>

      <div className="absolute inset-x-5 bottom-5 text-center">
        <p className="font-editorial text-lg font-semibold tracking-wide text-[#F5EFE6]/90 line-clamp-2">
          {title}
        </p>
      </div>
    </div>
  );
}

export const ArtworkCard: React.FC<ArtworkCardProps> = React.memo(({
  imageUrl,
  motif,
  title,
  aspectClass = 'aspect-[3/4]',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  return (
    <div className={`relative overflow-hidden bg-[#1D1410] ${aspectClass} ${className}`}>
      {imageUrl && !failed ? (
        <img
          src={imageUrl}
          alt={title}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <MotifIllustration motif={motif} title={title} />
      )}
    </div>
  );
});

ArtworkCard.displayName = 'ArtworkCard';

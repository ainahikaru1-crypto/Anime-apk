import React, { useState } from 'react';
import { Mail, MapPin, Check } from 'lucide-react';
import { PageRoute } from '../types';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const [copiedHandle, setCopiedHandle] = useState<string | null>(null);

  const handleCopy = (label: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedHandle(label);
    setTimeout(() => setCopiedHandle(null), 2000);
  };

  return (
    <footer className="border-t border-[#F5EFE6]/10 bg-[#120C09] text-[#C7B5A1]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C88A55] rounded-md"
            >
              <svg
                viewBox="0 0 28 28"
                className="h-7 w-7 text-[#C88A55] shrink-0"
                fill="none"
                aria-hidden="true"
              >
                <rect x="2.5" y="2.5" width="23" height="23" rx="6" stroke="currentColor" strokeWidth="1.6" />
                <path d="M8.5 13H17.5C17.5 16.5 15.5 19 13 19C10.5 19 8.5 16.5 8.5 13Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.5" />
                <path d="M17.5 14C19.2 14 19.2 16.8 17.2 17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M11.5 9.5C11.2 8.4 12.2 7.8 11.8 6.8" stroke="#F5EFE6" strokeOpacity="0.7" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M14.5 9.5C14.2 8.4 15.2 7.8 14.8 6.8" stroke="#F5EFE6" strokeOpacity="0.7" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
              <h2 className="font-editorial text-2xl font-bold tracking-wide text-[#F5EFE6]">
                KAIRO ANIME INDIA
              </h2>
            </button>
            <p className="text-sm leading-relaxed text-[#A8927B]">
              An independent editorial home for Indian anime fans—tracking official Hindi dubs, voice talent, legal streaming calendars, and seasonal cinema.
            </p>
            <div className="space-y-1.5 text-xs text-[#C7B5A1]">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#C88A55]" />
                <span>editorial@kairoanime.in</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#C88A55]" />
                <span>Mumbai · Bengaluru · New Delhi Desks</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#E6B88A] mb-4">
              Catalog & Tracking
            </h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'Advanced Search', page: 'search' as PageRoute },
                { label: 'Anime Directory', page: 'directory' as PageRoute },
                { label: 'Hindi Dub Tracker', page: 'hindi-dubs' as PageRoute },
                { label: 'Anime Calendar (IST)', page: 'calendar' as PageRoute },
                { label: 'Recommendations', page: 'recommendations' as PageRoute },
              ].map((item) => (
                <li key={item.page}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.page)}
                    className="hover:text-[#F5EFE6] transition-colors text-left"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#E6B88A] mb-4">
              Editorial & Talent
            </h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'Latest Anime News', page: 'news' as PageRoute },
                { label: 'Voice Actors India', page: 'voice-actors' as PageRoute },
                { label: 'Dubbing Studios', page: 'studios' as PageRoute },
                { label: 'Community Forum', page: 'community' as PageRoute },
                { label: 'Contact Us', page: 'contact' as PageRoute },
              ].map((item) => (
                <li key={item.page}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.page)}
                    className="hover:text-[#F5EFE6] transition-colors text-left"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#E6B88A] mb-4">
              Community Channels
            </h3>
            <div className="space-y-2.5 text-sm">
              {[
                { label: 'Instagram', handle: '@kairoanimeindia' },
                { label: 'YouTube', handle: 'Kairo Anime India' },
                { label: 'X / Twitter', handle: '@kairoanime_in' },
                { label: 'Discord Chapter', handle: 'discord.gg/kairo-in' },
              ].map((social) => (
                <button
                  key={social.label}
                  type="button"
                  onClick={() => handleCopy(social.label, social.handle)}
                  className="flex w-full items-center justify-between rounded-xl border border-[#F5EFE6]/10 bg-[#1B130F] px-3.5 py-2 text-left hover:border-[#C88A55]/40 transition-colors"
                >
                  <span className="text-[#F5EFE6] font-medium">{social.label}</span>
                  <span className="text-xs font-mono text-[#B39B83] flex items-center gap-1">
                    {copiedHandle === social.label ? (
                      <>
                        <Check className="h-3 w-3 text-[#C88A55]" /> Copied
                      </>
                    ) : (
                      social.handle
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-[#F5EFE6]/10 pt-6 text-xs text-[#8A745F]">
          <p>© 2026 KAIRO ANIME INDIA. Editorial & legal release tracking only—no unauthorized streams.</p>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => onNavigate('login')} className="hover:text-[#F5EFE6]">
              Sign In
            </button>
            <button type="button" onClick={() => onNavigate('signup')} className="hover:text-[#F5EFE6]">
              Create Account
            </button>
            <button type="button" onClick={() => onNavigate('profile')} className="hover:text-[#F5EFE6]">
              My Profile
            </button>
            <button type="button" onClick={() => onNavigate('membership')} className="hover:text-[#F5EFE6]">
              Membership Plans
            </button>
            <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#F5EFE6]">
              Submit a Dub Tip
            </button>
            <button type="button" onClick={() => onNavigate('directory')} className="hover:text-[#F5EFE6]">
              Full Directory
            </button>
            <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#E6B88A]">
              Admin Dashboard
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

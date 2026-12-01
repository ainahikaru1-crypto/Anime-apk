import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Menu, X, User as UserIcon } from 'lucide-react';
import { PageRoute, UserAccount } from '../types';
import { MembershipBadge } from './MembershipBadge';
import { getEffectiveMembershipTier } from '../utils/membership';

interface NavbarProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  user: UserAccount | null;
  onLogout: () => void;
}

const PRIMARY_LINKS: { label: string; page: PageRoute }[] = [
  { label: 'Home', page: 'home' },
  { label: 'Directory', page: 'directory' },
  { label: 'Hindi Dubs', page: 'hindi-dubs' },
  { label: 'News', page: 'news' },
  { label: 'Community', page: 'community' },
];

const EXPLORE_LINKS: { label: string; page: PageRoute; detail: string }[] = [
  { label: 'Advanced Search', page: 'search', detail: 'Multi-title search, studios & filters' },
  { label: 'Voice Actors', page: 'voice-actors', detail: 'Hindi & multilingual talent' },
  { label: 'Dubbing Studios', page: 'studios', detail: 'Mumbai, Delhi & Bengaluru hubs' },
  { label: 'Anime Calendar', page: 'calendar', detail: 'Weekly IST broadcast times' },
  { label: 'Recommendations', page: 'recommendations', detail: 'Curated mood collections' },
  { label: 'Membership Plans', page: 'membership', detail: 'Ad-free tiers, badges & comparison' },
  { label: 'Contact Us', page: 'contact', detail: 'News tips & studio desk' },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentPage,
  onNavigate,
  user,
  onLogout,
}) => {
  const [exploreOpen, setExploreOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setExploreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleNav = (page: PageRoute) => {
    onNavigate(page);
    setExploreOpen(false);
    setMobileOpen(false);
  };

  const isExploreActive = EXPLORE_LINKS.some((item) => item.page === currentPage);

  return (
    <header className="sticky top-0 z-40 border-b border-[#F5EFE6]/10 bg-[#160F0C]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 sm:gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C88A55] rounded-md py-1"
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
          <span className="font-editorial text-lg sm:text-2xl font-bold tracking-wide text-[#F5EFE6] whitespace-nowrap">
            KAIRO ANIME INDIA
          </span>
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#D6C6B4]">
          {PRIMARY_LINKS.map((link) => {
            const active = currentPage === link.page;
            return (
              <button
                key={link.page}
                type="button"
                onClick={() => handleNav(link.page)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C88A55] rounded ${
                  active ? 'text-[#F5EFE6]' : 'hover:text-[#F5EFE6]'
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#C88A55] rounded-full" />
                )}
              </button>
            );
          })}

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setExploreOpen((prev) => !prev)}
              aria-expanded={exploreOpen}
              className={`flex items-center gap-1 py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C88A55] rounded ${
                isExploreActive || exploreOpen ? 'text-[#F5EFE6]' : 'hover:text-[#F5EFE6]'
              }`}
            >
              <span>Explore</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-150 ${exploreOpen ? 'rotate-180' : ''}`} />
            </button>

            {exploreOpen && (
              <div className="absolute right-0 mt-3 w-64 rounded-2xl border border-[#F5EFE6]/12 bg-[#231712] p-2 shadow-2xl">
                {EXPLORE_LINKS.map((item) => {
                  const active = currentPage === item.page;
                  return (
                    <button
                      key={item.page}
                      type="button"
                      onClick={() => handleNav(item.page)}
                      className={`w-full rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                        active
                          ? 'bg-[#C88A55]/20 text-[#F5EFE6]'
                          : 'text-[#E6D9C7] hover:bg-[#F5EFE6]/6'
                      }`}
                    >
                      <div className="text-sm font-medium">{item.label}</div>
                      <div className="text-xs text-[#A8927B]">{item.detail}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Drawer Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNav('profile')}
                className="flex items-center gap-2 rounded-xl border border-[#F5EFE6]/15 bg-[#261A14] px-3 py-1.5 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]/60 transition-colors whitespace-nowrap shrink-0"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    loading="lazy"
                    decoding="async"
                    className="h-6 w-6 rounded-lg object-cover border border-[#C88A55]/40"
                  />
                ) : (
                  <UserIcon className="h-3.5 w-3.5 text-[#C88A55]" />
                )}
                <span className="max-w-[110px] truncate">{user.name}</span>
                {getEffectiveMembershipTier(user) !== 'free' && (
                  <MembershipBadge tier={getEffectiveMembershipTier(user)} compact />
                )}
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="rounded-xl px-2.5 py-2 text-xs font-medium text-[#BFA992] hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="hidden sm:inline-flex items-center justify-center rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D89B66] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5EFE6]"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#241813] text-[#F5EFE6] lg:hidden hover:border-[#C88A55]/60 transition-colors"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#F5EFE6]/10 bg-[#1B120E] px-4 py-4 sm:px-6 lg:hidden max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {[
              ...PRIMARY_LINKS,
              ...EXPLORE_LINKS,
              { label: 'My Profile', page: 'profile' as PageRoute },
              { label: 'Admin Desk', page: 'admin' as PageRoute },
            ].map((item) => {
              const active = currentPage === item.page;
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleNav(item.page)}
                  className={`min-h-[44px] rounded-xl px-3.5 py-3 text-left text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#C88A55] text-[#160F0C]'
                      : 'bg-[#261A14] text-[#E6D9C7] hover:bg-[#32221A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <div className="mt-4 border-t border-[#F5EFE6]/10 pt-4 flex items-center justify-between gap-3">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('profile')}
                  className="text-sm text-[#E6D9C7] hover:text-[#F5EFE6] truncate text-left"
                >
                  Signed in as {user.name}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setMobileOpen(false);
                  }}
                  className="rounded-xl border border-[#F5EFE6]/20 px-4 py-2 text-xs font-medium text-[#F5EFE6]"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => handleNav('login')}
                  className="min-h-[44px] rounded-xl bg-[#C88A55] px-4 py-2.5 text-sm font-semibold text-[#160F0C]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('signup')}
                  className="min-h-[44px] rounded-xl border border-[#F5EFE6]/20 bg-[#261A14] px-4 py-2.5 text-sm font-semibold text-[#F5EFE6]"
                >
                  Create Account
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

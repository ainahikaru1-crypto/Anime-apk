import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { PageHeader } from '../components/PageHeader';
import type { PageRoute } from '../types';

interface SignupPageProps {
  onNavigate: (page: PageRoute) => void;
}

const CITY_OPTIONS = [
  'Mumbai',
  'Delhi NCR',
  'Bengaluru',
  'Pune',
  'Hyderabad',
  'Chennai',
  'Kolkata',
  'Kochi',
  'Jaipur',
];

const GENRE_OPTIONS = [
  'Historical & Drama',
  'Slice of Life',
  'Mystery & Seinen',
  'Music & Art',
  'Hindi Dub Classics',
];

export const SignupPage: React.FC<SignupPageProps> = ({ onNavigate }) => {
  const { user, signupUser, logoutUser } = useKairoData();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Mumbai');
  const [favoriteGenre, setFavoriteGenre] = useState('Historical & Drama');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const hasMinLen = password.length >= 8;
  const hasLetterAndNum = /[A-Za-z]/.test(password) && /[0-9]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Please enter a display name of at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!hasMinLen || !hasLetterAndNum) {
      setError('Password must be at least 8 characters and include both a letter and a number.');
      return;
    }
    if (!passwordsMatch) {
      setError('Password confirmation does not match.');
      return;
    }

    setSubmitting(true);
    try {
      await signupUser({
        name: name.trim(),
        email: email.trim(),
        password,
        city,
        favoriteGenre,
      });
      onNavigate('profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create your account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
      <PageHeader
        kicker="Join Kairo Anime India"
        title="Create Your Member Account"
        description="Build your personal anime watchlist, save your favourite series and Hindi dub articles, and customize IST release alerts."
        onBackHome={onNavigate}
      />

      {user ? (
        <div className="rounded-3xl border border-[#C88A55]/35 bg-[#221712] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">Already Signed In</p>
            <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6]">
              Signed in as {user.name}
            </h2>
            <p className="text-sm text-[#C7B5A1]">
              {user.email} · {user.city} Chapter
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-sm font-semibold text-[#160F0C]"
            >
              Open Profile Dashboard
            </button>
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/20 px-4 py-2.5 text-sm font-medium text-[#F5EFE6]"
            >
              Sign Out First
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Left Benefits Column */}
          <aside className="lg:col-span-5 rounded-3xl border border-[#F5EFE6]/10 bg-[#211611] p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-xs font-mono text-[#C88A55]">Member Benefits</p>
              <h2 className="mt-2 font-editorial text-3xl font-semibold text-[#F5EFE6]">
                Crafted for Indian anime enthusiasts.
              </h2>
            </div>

            <ul className="space-y-4 text-sm text-[#D6C6B4]">
              {[
                {
                  title: 'Personal Anime Watchlist',
                  desc: 'Track Plan to Watch, Watching, Completed, and On Hold series with episode counters.',
                },
                {
                  title: 'Favourite Anime Shelf',
                  desc: 'Keep your top recommendations and upcoming Hindi dub premieres in one curated shelf.',
                },
                {
                  title: 'Saved News Dispatches',
                  desc: 'Bookmark theatrical India announcements and voice actor interviews to read later.',
                },
                {
                  title: 'Custom Notification Controls',
                  desc: 'Choose Hindi dub alerts, weekly IST broadcast reminders, and city watch-party pings.',
                },
              ].map((item) => (
                <li key={item.title} className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#C88A55]/20 text-[#C88A55]">
                    <Check className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <div className="font-semibold text-[#F5EFE6]">{item.title}</div>
                    <p className="text-xs text-[#B39B83] mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#17100C] p-4 flex items-start gap-2.5 text-xs text-[#9E8872]">
              <ShieldCheck className="h-4 w-4 text-[#C88A55] shrink-0 mt-0.5" />
              <span>
                Your password is salted and hashed on the local preview server (JSON file store, not production cloud storage) and never saved in plain text.
              </span>
            </div>
          </aside>

          {/* Signup Form */}
          <div className="lg:col-span-7 rounded-3xl border border-[#F5EFE6]/12 bg-[#1D130E] p-6 sm:p-8 lg:p-10">
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="signup-name" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    Display Name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ananya Deshmukh"
                    className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="signup-city" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    India City Chapter
                  </label>
                  <select
                    id="signup-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                  >
                    {CITY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="signup-email" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.in"
                    className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="signup-genre" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    Preferred Genre
                  </label>
                  <select
                    id="signup-genre"
                    value={favoriteGenre}
                    onChange={(e) => setFavoriteGenre(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                  >
                    {GENRE_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="signup-password" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] pl-3.5 pr-11 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#B39B83] hover:text-[#F5EFE6]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-confirm" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] pl-3.5 pr-11 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#B39B83] hover:text-[#F5EFE6]"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Password Strength Checklist */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-2xl border border-[#F5EFE6]/8 bg-[#150E0B] p-3 text-xs">
                <div className={`flex items-center gap-1.5 ${hasMinLen ? 'text-[#E6B88A]' : 'text-[#8A745F]'}`}>
                  <Check className="h-3.5 w-3.5" />
                  <span>8+ characters</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasLetterAndNum ? 'text-[#E6B88A]' : 'text-[#8A745F]'}`}>
                  <Check className="h-3.5 w-3.5" />
                  <span>Letter & number</span>
                </div>
                <div className={`flex items-center gap-1.5 ${passwordsMatch ? 'text-[#E6B88A]' : 'text-[#8A745F]'}`}>
                  <Check className="h-3.5 w-3.5" />
                  <span>Passwords match</span>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-[#E89B74]/40 bg-[#2C1814] px-4 py-3 text-xs text-[#F5C2A8]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E89B74]" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C88A55] px-6 py-3 text-sm font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60 transition-colors"
              >
                <span>{submitting ? 'Creating Account...' : 'Create Kairo Member Account'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#F5EFE6]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
              <span className="text-[#B39B83]">Already have a Kairo member account?</span>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="font-semibold text-[#E6B88A] hover:underline text-left sm:text-right"
              >
                Sign In Instead →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

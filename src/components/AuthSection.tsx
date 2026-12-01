import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import type { PageRoute } from '../types';

interface AuthSectionProps {
  compact?: boolean;
  initialMode?: 'login' | 'signup';
  onSuccess?: () => void;
  onNavigate?: (page: PageRoute) => void;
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

export const AuthSection: React.FC<AuthSectionProps> = ({
  compact = false,
  initialMode = 'signup',
  onSuccess,
  onNavigate,
}) => {
  const { user, signupUser, loginUser, loginDemoUser, logoutUser } = useKairoData();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [city, setCity] = useState('Mumbai');
  const [favoriteGenre, setFavoriteGenre] = useState('Historical & Drama');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validateForm = (): string | null => {
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      return 'Please enter a valid email address (for example, name@example.in).';
    }
    if (mode === 'signup') {
      if (name.trim().length < 2) {
        return 'Display name must be at least 2 characters long.';
      }
      if (password.length < 8) {
        return 'Password must be at least 8 characters long.';
      }
      if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        return 'Password must include at least one letter and one number.';
      }
      if (password !== confirmPassword) {
        return 'Passwords do not match. Please re-enter your password.';
      }
    } else if (!password) {
      return 'Please enter your password to sign in.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signupUser({
          name: name.trim(),
          email: email.trim(),
          password,
          city,
          favoriteGenre,
        });
      } else {
        await loginUser({
          email: email.trim(),
          password,
        });
      }
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      await loginDemoUser();
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start demo session.');
    } finally {
      setSubmitting(false);
    }
  };

  if (user) {
    return (
      <div className="rounded-2xl border border-[#C88A55]/35 bg-[#251A14] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                loading="lazy"
                decoding="async"
                className="h-14 w-14 rounded-2xl object-cover border border-[#C88A55]/45"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C88A55]/20 text-[#E6B88A]">
                <UserIcon className="h-6 w-6" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#C88A55]">
                <span>{user.isDemo ? 'Demo Member Session' : 'Verified Kairo Account'}</span>
              </div>
              <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">{user.name}</h3>
              <p className="text-sm text-[#C7B5A1]">
                {user.city} · {user.favoriteGenre} · {user.email}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {onNavigate && (
              <button
                type="button"
                onClick={() => {
                  onSuccess?.();
                  onNavigate('profile');
                }}
                className="rounded-xl bg-[#C88A55] px-4 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors whitespace-nowrap"
              >
                Open Profile Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/20 px-4 py-2.5 text-xs font-medium text-[#F5EFE6] hover:bg-[#F5EFE6]/10 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5 text-[#C88A55]" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12 items-stretch rounded-3xl border border-[#F5EFE6]/12 bg-[#211611] p-5 sm:p-8 lg:p-10">
      {!compact && (
        <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">Membership & Watchlist</p>
            <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-semibold text-[#F5EFE6] leading-tight">
              Pull up a chair at India’s anime espresso table.
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#C7B5A1]">
              Maintain your personal watchlist, bookmark Hindi dub dispatches, customize notification alerts, and join city chapters across India.
            </p>
          </div>

          <ul className="space-y-3 text-sm text-[#E6D9C7]">
            {[
              'Track Watching, Completed, and Plan to Watch episodes in your Profile Dashboard',
              'Bookmark Hindi dub news articles and favourite series securely on the server',
              'Password-hashed member accounts separated cleanly from Admin Desk permissions',
            ].map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 text-[#C88A55] shrink-0" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={compact ? 'lg:col-span-12' : 'lg:col-span-7'}>
        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#18100C] p-5 sm:p-7">
          <div className="flex items-center gap-1 rounded-xl bg-[#261A14] p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`min-h-[40px] flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                mode === 'signup'
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'text-[#C7B5A1] hover:text-[#F5EFE6]'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`min-h-[40px] flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-[#C88A55] text-[#160F0C]'
                  : 'text-[#C7B5A1] hover:text-[#F5EFE6]'
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'signup' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarav Verma"
                    className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#231712] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    City Chapter
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#231712] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                  >
                    {CITY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#231712] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
              />
            </div>

            <div className={mode === 'signup' ? 'grid gap-4 sm:grid-cols-2' : 'space-y-4'}>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-[#C7B5A1]">Password</label>
                  {mode === 'login' && onNavigate && (
                    <button
                      type="button"
                      onClick={() => {
                        onSuccess?.();
                        onNavigate('forgot-password');
                      }}
                      className="inline-flex items-center gap-1 text-xs text-[#E6B88A] hover:underline"
                    >
                      <KeyRound className="h-3 w-3" />
                      <span>Forgot Password?</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 8 chars (letter + number)"
                    className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#231712] pl-3.5 pr-11 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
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

              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#231712] pl-3.5 pr-11 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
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
              )}
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                  Preferred Genre
                </label>
                <select
                  value={favoriteGenre}
                  onChange={(e) => setFavoriteGenre(e.target.value)}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#231712] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                >
                  {GENRE_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#E89B74]/40 bg-[#2C1814] px-3.5 py-2.5 text-xs text-[#F5C2A8]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E89B74]" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] flex-1 rounded-xl bg-[#C88A55] px-5 py-3 text-sm font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? 'Authenticating...'
                  : mode === 'signup'
                    ? 'Create Verified Account'
                    : 'Sign In to Kairo'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDemoLogin}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#261A14] px-4 py-3 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55]/60 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#C88A55]" />
                <span>Try Demo Mode</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F5EFE6]/8 text-[11px] text-[#9E8872]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#C88A55]" />
                <span>Local JSON preview store (not production cloud auth) · Demo Mode uses sample data</span>
              </span>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    onSuccess?.();
                    onNavigate(mode === 'login' ? 'login' : 'signup');
                  }}
                  className="text-[#E6B88A] hover:underline"
                >
                  Open full {mode === 'login' ? 'Login' : 'Signup'} page →
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

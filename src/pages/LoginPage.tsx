import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { PageHeader } from '../components/PageHeader';
import type { PageRoute } from '../types';

interface LoginPageProps {
  onNavigate: (page: PageRoute) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate }) => {
  const { user, loginUser, loginDemoUser, logoutUser } = useKairoData();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your account password.');
      return;
    }

    setSubmitting(true);
    try {
      await loginUser({ email: trimmedEmail, password });
      onNavigate('profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoMode = async () => {
    setError('');
    setSubmitting(true);
    try {
      await loginDemoUser();
      onNavigate('profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not launch demo session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
      <PageHeader
        kicker="Kairo Member Access"
        title="Sign In to Your Account"
        description="Access your personal anime watchlist, favourite series shelf, saved Hindi dub news, and notification preferences."
        onBackHome={onNavigate}
      />

      {user ? (
        <div className="rounded-3xl border border-[#C88A55]/35 bg-[#221712] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">
              {user.isDemo ? 'Active Demo Member Session' : 'Signed In Member'}
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6]">
              Welcome back, {user.name}
            </h2>
            <p className="text-sm text-[#C7B5A1]">
              {user.email} · {user.city} Chapter
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-sm font-semibold text-[#160F0C] hover:bg-[#D99B66]"
            >
              Go to Profile Dashboard
            </button>
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="min-h-[44px] rounded-xl border border-[#F5EFE6]/20 px-4 py-2.5 text-sm font-medium text-[#F5EFE6] hover:bg-[#F5EFE6]/10"
            >
              Sign Out
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12 items-stretch">
          {/* Editorial Side Panel */}
          <div className="lg:col-span-5 rounded-3xl border border-[#F5EFE6]/10 bg-[#211611] overflow-hidden flex flex-col justify-between">
            <div className="relative h-52 sm:h-64 overflow-hidden border-b border-[#F5EFE6]/10">
              <img
                src="/src/assets/images/hero_kairo_monsoon_1796060153474.jpg"
                alt="Kairo Anime India rooftop cafe illustration"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#211611] via-[#211611]/30 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5">
                <p className="text-xs font-mono text-[#E6B88A]">Member Lounge</p>
                <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                  Your seasonal slate awaits.
                </h2>
              </div>
            </div>

            <div className="p-6 sm:p-7 space-y-5 flex-1 flex flex-col justify-between">
              <div className="space-y-3 text-sm text-[#D6C6B4]">
                <p>
                  Sign in with your verified Kairo member email and password to sync your anime watchlist, saved news articles, and Hindi dub alert preferences.
                </p>
                <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#17100C] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Demo Mode Available</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#B39B83]">
                    Want to explore the Profile Dashboard first? Launch an isolated{' '}
                    <span className="text-[#F5EFE6]">Sample Member Demo</span> session pre-loaded with sample watchlists and saved dispatches.
                  </p>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleDemoMode}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#C88A55]/45 bg-[#251A14] px-4 py-2 text-xs font-semibold text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C] transition-colors"
                  >
                    Launch Sample Member Demo
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#9E8872] pt-2 border-t border-[#F5EFE6]/8">
                <ShieldCheck className="h-4 w-4 text-[#C88A55] shrink-0" />
                <span>
                  Local JSON preview storage with salted password hashing; separated from Admin Desk permissions. Connect a real database before production launch.
                </span>
              </div>
            </div>
          </div>

          {/* Login Form */}
          <div className="lg:col-span-7 rounded-3xl border border-[#F5EFE6]/12 bg-[#1D130E] p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
            <div className="mb-6">
              <p className="text-xs font-mono text-[#C88A55]">Registered Members</p>
              <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
                Welcome Back
              </h2>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.in"
                  className="w-full min-h-[46px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-4 py-3 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-xs font-medium text-[#C7B5A1]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => onNavigate('forgot-password')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#E6B88A] hover:underline"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Forgot Password?</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[46px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] pl-4 pr-12 py-3 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[#B39B83] hover:text-[#F5EFE6]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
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
                <span>{submitting ? 'Signing In...' : 'Sign In to Profile Dashboard'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#F5EFE6]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
              <span className="text-[#B39B83]">New to Kairo Anime India?</span>
              <button
                type="button"
                onClick={() => onNavigate('signup')}
                className="font-semibold text-[#E6B88A] hover:underline text-left sm:text-right"
              >
                Create a Member Account →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

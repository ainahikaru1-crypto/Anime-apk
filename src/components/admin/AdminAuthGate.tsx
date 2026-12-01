import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { kairoRepository, type AdminAuthStatus } from '../../services/kairoRepository';
import type { PageRoute } from '../../types';

interface AdminAuthGateProps {
  onAuthenticated: (token: string) => void;
  onNavigate: (page: PageRoute) => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  onAuthenticated,
  onNavigate,
}) => {
  const [status, setStatus] = useState<AdminAuthStatus | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    kairoRepository
      .getAdminStatus()
      .then(setStatus)
      .catch(() => setStatus({ configured: false, mode: 'claim_required', authenticated: false }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (status?.mode === 'claim_required') {
      if (passcode.trim().length < 6) {
        setError('Please choose a passcode of at least 6 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('Passcodes do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const token = await kairoRepository.claimAdminPasscode(passcode.trim());
        onAuthenticated(token);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to claim admin passcode.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!passcode.trim()) {
      setError('Enter your admin passcode.');
      return;
    }

    setSubmitting(true);
    try {
      const token = await kairoRepository.loginAdmin(passcode.trim());
      onAuthenticated(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid admin passcode.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 lg:py-20">
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#C88A55] hover:text-[#E6B88A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Return to Kairo Home</span>
      </button>

      <div className="rounded-3xl border border-[#F5EFE6]/12 bg-[#211611] p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C88A55]/20 text-[#E6B88A] shrink-0">
            {status?.mode === 'claim_required' ? (
              <KeyRound className="h-6 w-6" />
            ) : (
              <ShieldCheck className="h-6 w-6" />
            )}
          </div>
          <div>
            <p className="text-xs font-mono text-[#C88A55]">Kairo Editorial Console</p>
            <h1 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
              {status?.mode === 'claim_required'
                ? 'First-Run Admin Setup'
                : 'Admin Dashboard Sign In'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#C7B5A1]">
              {status?.mode === 'claim_required'
                ? 'No admin passcode is configured yet. Set an initial administrator passcode below to protect catalog edits, posters, and user requests in this local JSON preview environment.'
                : 'Enter the server-verified administrator passcode to manage anime listings, Hindi dubs, posters, news, and banners. (Local preview persistence — connect a managed database before production launch.)'}
            </p>
          </div>
        </div>

        {!status ? (
          <div className="py-6 text-sm font-mono text-[#B39B83]">Checking admin configuration...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                {status.mode === 'claim_required' ? 'Choose Admin Passcode (min 6 chars)' : 'Administrator Passcode'}
              </label>
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="••••••••••••"
                autoComplete={status.mode === 'claim_required' ? 'new-password' : 'current-password'}
                className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
              />
            </div>

            {status.mode === 'claim_required' && (
              <div>
                <label className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                  Confirm Admin Passcode
                </label>
                <input
                  type="password"
                  required
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="new-password"
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                />
              </div>
            )}

            {error && <p className="text-xs text-[#E89B74]">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] w-full rounded-xl bg-[#C88A55] px-5 py-3 text-sm font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors disabled:opacity-60"
            >
              {submitting
                ? 'Verifying...'
                : status.mode === 'claim_required'
                  ? 'Save Passcode & Open Dashboard'
                  : 'Sign In to Admin Dashboard'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

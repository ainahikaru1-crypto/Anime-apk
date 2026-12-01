import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
} from 'lucide-react';
import { kairoRepository } from '../services/kairoRepository';
import { PageHeader } from '../components/PageHeader';
import type { PageRoute } from '../types';

interface ForgotPasswordPageProps {
  onNavigate: (page: PageRoute) => void;
}

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({ onNavigate }) => {
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [infoMessage, setInfoMessage] = useState('');
  const [previewCode, setPreviewCode] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('Please enter a valid registered email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await kairoRepository.forgotPassword(trimmedEmail);
      setInfoMessage(res.message);
      setPreviewCode(res.previewCode);
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process recovery request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!code.trim() || code.trim().length < 4) {
      setError('Please enter your 6-character recovery code.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('New password must be at least 8 characters and include both a letter and a number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await kairoRepository.resetPassword({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      });
      setInfoMessage(res.message);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
      <PageHeader
        kicker="Account Recovery"
        title="Reset Your Password"
        description="Recover access to your Kairo Anime India member account in two quick steps."
        onBackHome={onNavigate}
      />

      <div className="rounded-3xl border border-[#F5EFE6]/12 bg-[#1D130E] p-6 sm:p-8 lg:p-10 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E6B88A] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Sign In</span>
          </button>
          <span className="text-xs font-mono text-[#A8927B]">
            Step {step === 'request' ? '1' : step === 'reset' ? '2' : '3'} of 2
          </span>
        </div>

        {step === 'request' && (
          <form onSubmit={handleRequestCode} noValidate className="space-y-5">
            <div className="flex items-start gap-3 rounded-2xl border border-[#F5EFE6]/10 bg-[#150E0B] p-4">
              <KeyRound className="h-5 w-5 text-[#C88A55] shrink-0 mt-0.5" />
              <p className="text-sm text-[#D6C6B4]">
                Enter the email address linked to your registered member account. We’ll generate a 15-minute recovery code so you can choose a new password.
              </p>
            </div>

            <div>
              <label htmlFor="forgot-email" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                Registered Email Address
              </label>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                className="w-full min-h-[46px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-4 py-3 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
              />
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
              className="min-h-[46px] w-full rounded-xl bg-[#C88A55] px-5 py-3 text-sm font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Generating Recovery Code...' : 'Send Recovery Code'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleResetPassword} noValidate className="space-y-5">
            <div className="rounded-2xl border border-[#C88A55]/35 bg-[#251A14] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono text-[#E6B88A]">
                <MailCheck className="h-4 w-4 text-[#C88A55]" />
                <span>{infoMessage}</span>
              </div>
              {previewCode ? (
                <div className="rounded-xl bg-[#160F0C] px-3.5 py-2.5 text-xs text-[#D6C6B4] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Local Preview Mode (external email disabled): Use verification code{' '}
                    <strong className="font-mono text-sm tracking-widest text-[#E6B88A]">
                      {previewCode}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setCode(previewCode)}
                    className="rounded-lg border border-[#C88A55]/45 px-2.5 py-1 text-[11px] font-medium text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C]"
                  >
                    Fill Code
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#B39B83]">
                  Note: Demo preview accounts do not support password resets. Only registered email accounts receive a recovery code.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="reset-code" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                6-Character Verification Code
              </label>
              <input
                id="reset-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. A4F92C"
                className="w-full min-h-[46px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] px-4 py-3 font-mono tracking-widest text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reset-new-pw" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="reset-new-pw"
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="8+ chars, letter & number"
                    className="w-full min-h-[46px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] pl-4 pr-11 py-3 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#B39B83] hover:text-[#F5EFE6]"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reset-confirm-pw" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="reset-confirm-pw"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full min-h-[46px] rounded-xl border border-[#F5EFE6]/15 bg-[#140D0A] pl-4 pr-11 py-3 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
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

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-[#E89B74]/40 bg-[#2C1814] px-4 py-3 text-xs text-[#F5C2A8]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E89B74]" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setError('');
                }}
                className="min-h-[46px] rounded-xl border border-[#F5EFE6]/15 px-5 py-3 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55]"
              >
                Try Another Email
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[46px] flex-1 rounded-xl bg-[#C88A55] px-5 py-3 text-sm font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Updating Password...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="text-center space-y-5 py-6">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C88A55]/20 text-[#E6B88A]">
              <Check className="h-7 w-7" />
            </div>
            <div className="space-y-2">
              <h2 className="font-editorial text-3xl font-semibold text-[#F5EFE6]">
                Password Updated
              </h2>
              <p className="text-sm text-[#C7B5A1]">{infoMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="min-h-[46px] rounded-xl bg-[#C88A55] px-6 py-3 text-sm font-semibold text-[#160F0C] hover:bg-[#D99B66]"
            >
              Sign In with New Password
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

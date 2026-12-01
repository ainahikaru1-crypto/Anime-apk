import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Info,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import type {
  BillingCycle,
  MembershipTierId,
  PageRoute,
} from '../types';
import { PageHeader } from '../components/PageHeader';
import { MembershipBadge } from '../components/MembershipBadge';
import {
  PROFILE_THEMES,
  computeMonthlyEquivalent,
  formatMembershipDate,
  getBillingCycleLabel,
  getEffectiveMembershipTier,
  getPlanPriceForCycle,
} from '../utils/membership';

interface MembershipPageProps {
  onNavigate: (page: PageRoute) => void;
}

const COMPARISON_ROWS: {
  feature: string;
  free: string;
  basic: string;
  plus: string;
  pro: string;
}[] = [
  {
    feature: 'Advertisement Experience',
    free: 'Labelled Free-tier Ads',
    basic: '100% Ad-Free',
    plus: '100% Ad-Free',
    pro: '100% Ad-Free',
  },
  {
    feature: 'Profile Badge',
    free: 'Standard Free Label',
    basic: 'Basic Patron Badge',
    plus: 'Plus Member Badge',
    pro: 'Pro Circle Gilded Badge',
  },
  {
    feature: 'Custom Profile Themes',
    free: 'Espresso Classic (1)',
    basic: 'Espresso + Roasted Amber (2)',
    plus: 'Up to Saffron Roast (3)',
    pro: 'All 5 Themes Unlocked',
  },
  {
    feature: 'Watchlist Tools & Export',
    free: 'Standard Status & Ep Counter',
    basic: 'Notes + CSV Watchlist Export',
    plus: 'Analytics + Notes + CSV',
    pro: 'Full Analytics + CSV & JSON',
  },
  {
    feature: 'Exclusive Community Features',
    free: 'Public Threads & Polls',
    basic: 'Public Threads + Badge',
    plus: 'Plus Lounge + Priority RSVP',
    pro: 'Pro Lounge + Early Poll Flair',
  },
  {
    feature: 'Hindi Dub & Calendar Tracking',
    free: 'Full Public Access',
    basic: 'Full Public Access',
    plus: 'Priority Dub Batch Reminders',
    pro: 'Priority Dub & Screening Alerts',
  },
];

export const MembershipPage: React.FC<MembershipPageProps> = ({ onNavigate }) => {
  const {
    user,
    membershipConfig,
    previewUserMembership,
    cancelUserMembership,
    resumeUserMembership,
  } = useKairoData();

  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [busyTier, setBusyTier] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const effectiveTier = getEffectiveMembershipTier(user);
  const currentMem = user?.membership;
  const activePromos = useMemo(
    () => membershipConfig.promotions.filter((p) => p.active),
    [membershipConfig.promotions]
  );

  const handleSelectPlan = async (tier: MembershipTierId) => {
    setErrorMessage('');
    setStatusMessage('');
    if (!user) {
      onNavigate('login');
      return;
    }
    setBusyTier(tier);
    try {
      const res = await previewUserMembership(
        tier,
        billingCycle,
        promoCodeInput.trim() || undefined
      );
      setStatusMessage(res.message);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to switch demo membership tier.'
      );
    } finally {
      setBusyTier(null);
    }
  };

  const handleCancelDemo = async (immediate: boolean) => {
    setErrorMessage('');
    setStatusMessage('');
    setBusyTier('cancel');
    try {
      const res = await cancelUserMembership(immediate);
      setStatusMessage(res.message);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to cancel demo renewal.');
    } finally {
      setBusyTier(null);
    }
  };

  const handleResumeDemo = async () => {
    setErrorMessage('');
    setStatusMessage('');
    setBusyTier('resume');
    try {
      const res = await resumeUserMembership();
      setStatusMessage(res.message);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to restore demo renewal.');
    } finally {
      setBusyTier(null);
    }
  };

  const cycleSuffix =
    billingCycle === 'six_months'
      ? '/ 6 months'
      : billingCycle === 'yearly'
        ? '/ year'
        : '/ month';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-12">
      <PageHeader
        kicker="Kairo Patronage & Membership Preview"
        title="Support Indian Anime Journalism"
        description="Explore ad-free browsing, custom Coffee Brown profile themes, enhanced watchlist exports, and community lounge privileges across Basic, Plus, and Pro."
        onBackHome={onNavigate}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="min-h-[42px] rounded-xl border border-[#C88A55]/45 bg-[#241813] px-4 py-2 text-xs font-semibold text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C] transition-colors"
              >
                Manage in Profile
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="min-h-[42px] rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
              >
                Sign In to Preview Plans
              </button>
            )}
          </div>
        }
      />

      {/* Demo Safeguard Disclosure Banner */}
      <div className="rounded-2xl border border-[#C88A55]/35 bg-[#231712] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#C88A55] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[#F5EFE6]">
              Demo Membership Interface — No Real Payments Collected
            </div>
            <p className="text-xs leading-relaxed text-[#C7B5A1]">
              {membershipConfig.demoNotice}
            </p>
          </div>
        </div>

        {user && (
          <div className="shrink-0 rounded-xl border border-[#F5EFE6]/12 bg-[#17100C] px-4 py-2.5 space-y-1">
            <div className="text-[11px] font-mono text-[#A8927B]">Your Current Demo Plan</div>
            <div className="flex items-center gap-2">
              <MembershipBadge tier={effectiveTier} />
              <span className="text-xs font-mono text-[#C7B5A1]">
                {currentMem?.status === 'cancelled_demo'
                  ? `Cancelled (ends ${formatMembershipDate(currentMem.expiresAt)})`
                  : effectiveTier === 'free'
                    ? 'Free (Ads shown)'
                    : `${getBillingCycleLabel(currentMem?.billingCycle || 'monthly')} · Exp ${formatMembershipDate(currentMem?.expiresAt)}`}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Feedback Messages */}
      {statusMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#C88A55]/45 bg-[#261A14] px-4 py-3 text-xs font-medium text-[#E6B88A]">
          <Check className="h-4 w-4 text-[#C88A55] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-[#E89B74]/40 bg-[#2C1814] px-4 py-3 text-xs text-[#F5C2A8]"
        >
          <AlertCircle className="h-4 w-4 text-[#E89B74] shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Billing Cycle Switcher & Optional Promo Input */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="text-xs font-mono text-[#C88A55]">Billing Interval Preview</div>
          <div className="inline-flex flex-wrap gap-1.5 rounded-xl bg-[#150E0B] p-1 border border-[#F5EFE6]/10">
            {(
              [
                { id: 'monthly', label: 'Monthly' },
                { id: 'six_months', label: '6 Months (Save 10%)' },
                { id: 'yearly', label: 'Yearly (Save 20%)' },
              ] as { id: BillingCycle; label: string }[]
            ).map((opt) => {
              const active = billingCycle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBillingCycle(opt.id)}
                  className={`min-h-[40px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#C88A55] text-[#160F0C]'
                      : 'text-[#C7B5A1] hover:text-[#F5EFE6]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-2">
          <div>
            <label htmlFor="demo-promo-code" className="block text-[11px] font-mono text-[#A8927B] mb-1">
              Optional Demo Promo Code
            </label>
            <input
              id="demo-promo-code"
              type="text"
              maxLength={24}
              value={promoCodeInput}
              onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. CHAI6M or YEARLY20"
              className="min-h-[40px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-1.5 text-xs font-mono text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
            />
          </div>
          {promoCodeInput && (
            <button
              type="button"
              onClick={() => setPromoCodeInput('')}
              className="min-h-[40px] inline-flex items-center gap-1 rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3 py-1.5 text-xs text-[#C7B5A1] hover:text-[#F5EFE6]"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Admin-Managed Promotional Offers */}
      {activePromos.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
            <Tag className="h-3.5 w-3.5" />
            <span>Active Promotional Offers (Demo)</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {activePromos.map((promo) => (
              <div
                key={promo.id}
                className="rounded-2xl border border-[#C88A55]/25 bg-[#201510] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#E6B88A]">
                    <span className="rounded border border-[#C88A55]/45 bg-[#2A1C15] px-2 py-0.5 font-semibold">
                      {promo.code}
                    </span>
                    <span>{promo.discountNote}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#A8927B]">Valid until {promo.validUntil}</span>
                  </div>
                  <h3 className="font-editorial text-xl font-semibold text-[#F5EFE6]">
                    {promo.title}
                  </h3>
                  <p className="text-xs text-[#C7B5A1]">{promo.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPromoCodeInput(promo.code)}
                  className="min-h-[40px] shrink-0 rounded-xl border border-[#C88A55]/45 bg-[#17100C] px-3.5 py-2 text-xs font-semibold text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C] transition-colors whitespace-nowrap"
                >
                  Apply Code
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Membership Tiers Grid */}
      <section className="grid gap-6 lg:grid-cols-3 items-stretch">
        {membershipConfig.plans.map((plan) => {
          const price = getPlanPriceForCycle(plan, billingCycle);
          const monthlyEq = computeMonthlyEquivalent(plan, billingCycle);
          const isCurrent = effectiveTier === plan.id && user !== null;
          const isHigherThanCurrent =
            (effectiveTier === 'free' && true) ||
            (effectiveTier === 'basic' && (plan.id === 'plus' || plan.id === 'pro')) ||
            (effectiveTier === 'plus' && plan.id === 'pro');

          const buttonLabel = !user
            ? 'Sign In to Preview Plan'
            : !plan.isActive
              ? 'Plan Currently Paused'
              : isCurrent && currentMem?.billingCycle === billingCycle
                ? 'Current Demo Plan'
                : isCurrent
                  ? `Switch Cycle (${getBillingCycleLabel(billingCycle)})`
                  : isHigherThanCurrent
                    ? `Preview Upgrade to ${plan.name} (Demo)`
                    : `Preview Downgrade to ${plan.name} (Demo)`;

          return (
            <article
              key={plan.id}
              className={`rounded-3xl border p-6 sm:p-7 flex flex-col justify-between transition-colors ${
                plan.highlighted
                  ? 'border-[#C88A55]/65 bg-gradient-to-b from-[#2B1C14] to-[#1E140F]'
                  : 'border-[#F5EFE6]/12 bg-[#221712]'
              }`}
            >
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#C88A55]">
                      {plan.highlighted ? 'Most Popular · Ad-Free' : 'Ad-Free Tier'}
                    </p>
                    <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
                      {plan.name}
                    </h2>
                  </div>
                  <MembershipBadge tier={plan.id} />
                </div>

                <div className="border-y border-[#F5EFE6]/10 py-4 space-y-1">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-4xl font-semibold tabular-nums text-[#F5EFE6]">
                      ₹{price}
                    </span>
                    <span className="text-xs font-mono text-[#B39B83]">{cycleSuffix}</span>
                  </div>
                  <div className="text-xs text-[#C7B5A1] font-mono tabular-nums">
                    {billingCycle === 'monthly'
                      ? `6 Months: ₹${plan.sixMonthPriceInr} · Yearly: ₹${plan.yearlyPriceInr}`
                      : `Approx. ₹${monthlyEq}/month equivalent · Monthly plan: ₹${plan.monthlyPriceInr}`}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium text-[#E6B88A]">{plan.tagline}</p>
                  <p className="text-xs leading-relaxed text-[#C7B5A1]">{plan.description}</p>
                </div>

                <ul className="space-y-2.5 text-xs text-[#E6D9C7]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-[#C88A55] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-2 border-t border-[#F5EFE6]/8 space-y-1.5">
                  <div className="text-[11px] font-mono text-[#A8927B]">
                    Unlocked Profile Themes
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PROFILE_THEMES.filter((t) => plan.unlockedThemes.includes(t.id)).map((t) => (
                      <span
                        key={t.id}
                        className="inline-flex items-center gap-1.5 text-[11px] text-[#E6D9C7]"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-[#F5EFE6]/30"
                          style={{ backgroundColor: t.swatchHex }}
                        />
                        <span>{t.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#F5EFE6]/10 space-y-2">
                <button
                  type="button"
                  disabled={
                    busyTier !== null ||
                    !plan.isActive ||
                    (isCurrent && currentMem?.billingCycle === billingCycle)
                  }
                  onClick={() => void handleSelectPlan(plan.id)}
                  className={`min-h-[44px] w-full rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                    isCurrent && currentMem?.billingCycle === billingCycle
                      ? 'border border-[#C88A55]/50 bg-[#17100C] text-[#E6B88A] cursor-default'
                      : plan.highlighted
                        ? 'bg-[#C88A55] text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-55'
                        : 'border border-[#C88A55]/50 bg-[#2C1E17] text-[#F5EFE6] hover:bg-[#C88A55] hover:text-[#160F0C] disabled:opacity-55'
                  }`}
                >
                  {busyTier === plan.id ? 'Updating Demo Preview...' : buttonLabel}
                </button>
                <p className="text-[11px] text-center text-[#8A745F]">
                  Demo preview toggle only · No real payment
                </p>
              </div>
            </article>
          );
        })}
      </section>

      {/* Free Plan Strip & Quick Cancel / Revert Controls */}
      <section className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <MembershipBadge tier="free" />
            <span className="text-xs font-mono text-[#A8927B]">₹0 / forever · Ad-Supported</span>
          </div>
          <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
            Kairo Free Experience
          </h3>
          <p className="text-xs sm:text-sm text-[#C7B5A1] max-w-2xl">
            Includes complete access to the Anime Directory, Hindi Dub Tracker, IST Release Calendar, Editorial Newsroom, and Standard Watchlist with clearly labelled sponsor advertisements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user && effectiveTier !== 'free' && (
            <>
              {currentMem?.status === 'cancelled_demo' ? (
                <button
                  type="button"
                  disabled={busyTier !== null}
                  onClick={() => void handleResumeDemo()}
                  className="min-h-[42px] rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
                >
                  Resume Demo Renewal
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyTier !== null}
                  onClick={() => void handleCancelDemo(false)}
                  className="min-h-[42px] rounded-xl border border-[#F5EFE6]/18 bg-[#17100C] px-4 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#E89B74] hover:text-[#E89B74]"
                >
                  Cancel Demo Renewal
                </button>
              )}
              <button
                type="button"
                disabled={busyTier !== null}
                onClick={() => void handleSelectPlan('free')}
                className="min-h-[42px] rounded-xl border border-[#F5EFE6]/18 bg-[#17100C] px-4 py-2 text-xs font-medium text-[#C7B5A1] hover:border-[#C88A55] hover:text-[#F5EFE6]"
              >
                Switch Immediately to Free
              </button>
            </>
          )}
        </div>
      </section>

      {/* Complete Feature Comparison Table */}
      <section className="space-y-4">
        <div>
          <p className="text-xs font-mono text-[#C88A55]">Side-by-Side Comparison</p>
          <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#F5EFE6]">
            Compare Membership Tiers
          </h2>
        </div>

        <div className="overflow-x-auto rounded-3xl border border-[#F5EFE6]/10 bg-[#221712]">
          <table className="w-full min-w-[700px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#F5EFE6]/10 bg-[#1B120E] text-[#E6B88A]">
                <th className="px-5 py-4 font-medium">Feature</th>
                <th className="px-5 py-4 font-mono">FREE (₹0)</th>
                {membershipConfig.plans.map((p) => (
                  <th key={p.id} className="px-5 py-4 font-mono tabular-nums">
                    {p.name} (₹{getPlanPriceForCycle(p, billingCycle)})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EFE6]/8 text-[#D6C6B4]">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-[#F5EFE6]/[0.02]">
                  <td className="px-5 py-3.5 font-medium text-[#F5EFE6]">{row.feature}</td>
                  <td className="px-5 py-3.5 text-[#A8927B]">{row.free}</td>
                  <td className="px-5 py-3.5">{row.basic}</td>
                  <td className="px-5 py-3.5 text-[#E6B88A] font-medium">{row.plus}</td>
                  <td className="px-5 py-3.5 text-[#F5EFE6] font-medium">{row.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Clear Cancellation, Renewal & Compliance Details */}
      <section className="grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
            <Info className="h-4 w-4" />
            <span>01. Demo Billing Cycles</span>
          </div>
          <h3 className="font-editorial text-xl font-semibold text-[#F5EFE6]">
            Transparent Pricing Tiers
          </h3>
          <p className="text-xs leading-relaxed text-[#C7B5A1]">
            Displayed rates (Monthly ₹49/₹99/₹149, 6-Month ₹265/₹535/₹805, Yearly ₹470/₹950/₹1430) preview planned supporter plans. No card, UPI ID, or bank details are collected anywhere on this site.
          </p>
        </div>

        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
            <Sparkles className="h-4 w-4" />
            <span>02. Cancellation & Expiry</span>
          </div>
          <h3 className="font-editorial text-xl font-semibold text-[#F5EFE6]">
            Instant Downgrade Anytime
          </h3>
          <p className="text-xs leading-relaxed text-[#C7B5A1]">
            Cancelling demo renewal from your Profile stops renewal status immediately while keeping preview badges, themes, and ad-free viewing active until the displayed expiry date—or you can revert to Free immediately.
          </p>
        </div>

        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
            <ShieldCheck className="h-4 w-4" />
            <span>03. Live Payment Readiness</span>
          </div>
          <h3 className="font-editorial text-xl font-semibold text-[#F5EFE6]">
            Provider & Business Required
          </h3>
          <p className="text-xs leading-relaxed text-[#C7B5A1]">
            Real paid activations are intentionally disabled here. Moving to live payments requires integrating an authorized payment gateway (such as Razorpay or Stripe) under an adult-managed registered business entity.
          </p>
        </div>
      </section>
    </div>
  );
};

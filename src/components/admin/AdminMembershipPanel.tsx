import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Crown,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
} from 'lucide-react';
import { useKairoData } from '../../context/KairoDataContext';
import type {
  AdminMembershipOverview,
  BillingCycle,
  MembershipConfigState,
  MembershipPromotion,
  MembershipTierId,
  PaidMembershipTierId,
  SubscriptionStatus,
} from '../../types';
import { formatMembershipDate, getTierDisplayName } from '../../utils/membership';

export const AdminMembershipPanel: React.FC = () => {
  const {
    fetchAdminMemberships,
    saveMembershipConfig,
    updateUserMembershipByAdmin,
  } = useKairoData();

  const [overview, setOverview] = useState<AdminMembershipOverview | null>(null);
  const [draftConfig, setDraftConfig] = useState<MembershipConfigState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // New promotion draft
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoTitle, setNewPromoTitle] = useState('');
  const [newPromoDiscount, setNewPromoDiscount] = useState('');
  const [newPromoDesc, setNewPromoDesc] = useState('');
  const [newPromoValidUntil, setNewPromoValidUntil] = useState('Dec 31, 2027');

  const loadOverview = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchAdminMemberships();
      setOverview(res);
      setDraftConfig(res.config);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load membership dashboard.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flashSuccess = (msg: string) => {
    setErrorMsg('');
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const handlePlanFieldChange = (
    planId: PaidMembershipTierId,
    field:
      | 'name'
      | 'badgeLabel'
      | 'tagline'
      | 'description'
      | 'monthlyPriceInr'
      | 'sixMonthPriceInr'
      | 'yearlyPriceInr'
      | 'isActive',
    value: string | number | boolean
  ) => {
    setDraftConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        plans: prev.plans.map((p) =>
          p.id === planId ? { ...p, [field]: value } : p
        ),
      };
    });
  };

  const handlePlanFeaturesChange = (planId: PaidMembershipTierId, rawText: string) => {
    const lines = rawText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    setDraftConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        plans: prev.plans.map((p) =>
          p.id === planId ? { ...p, features: lines } : p
        ),
      };
    });
  };

  const handleSaveConfig = async () => {
    if (!draftConfig) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const updated = await saveMembershipConfig(draftConfig);
      setOverview(updated);
      setDraftConfig(updated.config);
      flashSuccess('Membership plans, prices, and promotional offers saved.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save membership configuration.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftConfig) return;
    const code = newPromoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3 || !newPromoTitle.trim()) {
      setErrorMsg('Promo code (3+ characters) and promotion title are required.');
      return;
    }
    const created: MembershipPromotion = {
      id: `promo-${Date.now().toString(36)}`,
      code,
      title: newPromoTitle.trim(),
      description:
        newPromoDesc.trim() ||
        'Demo preview promotional offer managed from Kairo Admin.',
      discountNote: newPromoDiscount.trim() || 'Demo promotional discount',
      applicableTiers: ['basic', 'plus', 'pro'],
      validUntil: newPromoValidUntil.trim() || 'Dec 31, 2027',
      active: true,
    };
    setDraftConfig({
      ...draftConfig,
      promotions: [created, ...draftConfig.promotions],
    });
    setNewPromoCode('');
    setNewPromoTitle('');
    setNewPromoDiscount('');
    setNewPromoDesc('');
    setErrorMsg('');
  };

  const handleTogglePromo = (promoId: string) => {
    setDraftConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        promotions: prev.promotions.map((p) =>
          p.id === promoId ? { ...p, active: !p.active } : p
        ),
      };
    });
  };

  const handleDeletePromo = (promoId: string) => {
    setDraftConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        promotions: prev.promotions.filter((p) => p.id !== promoId),
      };
    });
  };

  const handleUpdateSubscriber = async (
    userId: string,
    patch: { tier?: MembershipTierId; billingCycle?: BillingCycle; status?: SubscriptionStatus }
  ) => {
    setErrorMsg('');
    try {
      const updated = await updateUserMembershipByAdmin(userId, patch);
      setOverview(updated);
      flashSuccess('Updated member demo subscription status.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to update subscriber status.'
      );
    }
  };

  if (loading && !overview) {
    return (
      <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#1B120E] p-8 text-sm text-[#C7B5A1]">
        Loading membership statistics and plan pricing...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Feedback Banners */}
      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#C88A55]/45 bg-[#251A14] px-4 py-3 text-xs font-medium text-[#E6B88A]">
          <Check className="h-4 w-4 text-[#C88A55]" />
          <span>{toast}</span>
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-[#E89B74]/40 bg-[#2C1814] px-4 py-3 text-xs text-[#F5C2A8]"
        >
          <AlertCircle className="h-4 w-4 text-[#E89B74]" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Demo Warning Notice */}
      <div className="rounded-2xl border border-[#C88A55]/30 bg-[#201510] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#D6C6B4]">
        <span>
          <strong className="text-[#E6B88A]">Demo Monetization Analytics:</strong>{' '}
          Figures below reflect demo preview accounts &amp; seeded cohort samples—no real payment gateway or live billing is active.
        </span>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3 py-1.5 text-xs text-[#F5EFE6] hover:border-[#C88A55]"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[#C88A55]" />
          <span>Refresh Stats</span>
        </button>
      </div>

      {/* Membership Statistics Grid */}
      {overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: 'Total Demo Cohort',
              value: overview.stats.totalMembers,
              note: `${overview.stats.freeCount} Free · ${overview.stats.activeDemoCount} Active Demo`,
            },
            {
              label: 'BASIC / PLUS / PRO',
              value: `${overview.stats.basicCount} / ${overview.stats.plusCount} / ${overview.stats.proCount}`,
              note: 'Tier distribution across cohort',
            },
            {
              label: 'Cancelled Pending Expiry',
              value: overview.stats.cancelledDemoCount,
              note: 'Retain perks until expiry date',
            },
            {
              label: 'Demo Monthly Value',
              value: `₹${overview.stats.estimatedDemoMonthlyInr}`,
              note: 'Simulated demo value (₹0 real)',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5"
            >
              <div className="text-xs font-mono text-[#C88A55]">{kpi.label}</div>
              <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#F5EFE6]">
                {kpi.value}
              </div>
              <div className="mt-1 text-xs text-[#A8927B]">{kpi.note}</div>
            </div>
          ))}
        </div>
      )}

      {/* Plan Pricing & Descriptions Editor */}
      {draftConfig && (
        <section className="rounded-3xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-[#C88A55]">Pricing &amp; Plan Copy</p>
              <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6]">
                Manage Membership Plans
              </h2>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveConfig()}
              className="min-h-[42px] rounded-xl bg-[#C88A55] px-5 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Plans & Promos'}
            </button>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {draftConfig.plans.map((plan) => (
              <div
                key={plan.id}
                className="rounded-2xl border border-[#F5EFE6]/12 bg-[#130D0A] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#F5EFE6]">
                    <Crown className="h-4 w-4 text-[#C88A55]" />
                    <span>{plan.name}</span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#C7B5A1]">
                    <input
                      type="checkbox"
                      checked={plan.isActive}
                      onChange={(e) =>
                        handlePlanFieldChange(plan.id, 'isActive', e.target.checked)
                      }
                      className="accent-[#C88A55]"
                    />
                    <span>Active</span>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-mono text-[#A8927B] mb-1">
                      Monthly ₹
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50000}
                      value={plan.monthlyPriceInr}
                      onChange={(e) =>
                        handlePlanFieldChange(
                          plan.id,
                          'monthlyPriceInr',
                          Number(e.target.value) || 0
                        )
                      }
                      className="w-full rounded-lg border border-[#F5EFE6]/15 bg-[#1B120E] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F5EFE6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-[#A8927B] mb-1">
                      6-Month ₹
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={250000}
                      value={plan.sixMonthPriceInr}
                      onChange={(e) =>
                        handlePlanFieldChange(
                          plan.id,
                          'sixMonthPriceInr',
                          Number(e.target.value) || 0
                        )
                      }
                      className="w-full rounded-lg border border-[#F5EFE6]/15 bg-[#1B120E] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F5EFE6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-[#A8927B] mb-1">
                      Yearly ₹
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500000}
                      value={plan.yearlyPriceInr}
                      onChange={(e) =>
                        handlePlanFieldChange(
                          plan.id,
                          'yearlyPriceInr',
                          Number(e.target.value) || 0
                        )
                      }
                      className="w-full rounded-lg border border-[#F5EFE6]/15 bg-[#1B120E] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F5EFE6]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-[#A8927B] mb-1">
                    Badge Label
                  </label>
                  <input
                    type="text"
                    value={plan.badgeLabel}
                    onChange={(e) =>
                      handlePlanFieldChange(plan.id, 'badgeLabel', e.target.value)
                    }
                    className="w-full rounded-lg border border-[#F5EFE6]/15 bg-[#1B120E] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-[#A8927B] mb-1">
                    Tagline
                  </label>
                  <input
                    type="text"
                    value={plan.tagline}
                    onChange={(e) =>
                      handlePlanFieldChange(plan.id, 'tagline', e.target.value)
                    }
                    className="w-full rounded-lg border border-[#F5EFE6]/15 bg-[#1B120E] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-[#A8927B] mb-1">
                    Plan Description
                  </label>
                  <textarea
                    rows={3}
                    value={plan.description}
                    onChange={(e) =>
                      handlePlanFieldChange(plan.id, 'description', e.target.value)
                    }
                    className="w-full rounded-lg border border-[#F5EFE6]/15 bg-[#1B120E] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-[#A8927B] mb-1">
                    Feature List (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={plan.features.join('\n')}
                    onChange={(e) =>
                      handlePlanFeaturesChange(plan.id, e.target.value)
                    }
                    className="w-full rounded-lg border border-[#F5EFE6]/15 bg-[#1B120E] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Promotional Offers Manager */}
      {draftConfig && (
        <section className="rounded-3xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-[#C88A55]">Promotional Offers</p>
              <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6]">
                Manage Demo Promo Codes
              </h2>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveConfig()}
              className="min-h-[40px] rounded-xl border border-[#C88A55]/45 bg-[#241813] px-4 py-2 text-xs font-semibold text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C]"
            >
              Persist Promo Changes
            </button>
          </div>

          <form
            onSubmit={handleAddPromo}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 rounded-2xl border border-[#F5EFE6]/10 bg-[#130D0A] p-4"
          >
            <input
              type="text"
              placeholder="Code (e.g. WINTER25)"
              value={newPromoCode}
              onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
              className="rounded-xl border border-[#F5EFE6]/15 bg-[#1B120E] px-3 py-2 text-xs font-mono text-[#F5EFE6]"
            />
            <input
              type="text"
              placeholder="Offer Title"
              value={newPromoTitle}
              onChange={(e) => setNewPromoTitle(e.target.value)}
              className="rounded-xl border border-[#F5EFE6]/15 bg-[#1B120E] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <input
              type="text"
              placeholder="Discount Note (e.g. 15% off)"
              value={newPromoDiscount}
              onChange={(e) => setNewPromoDiscount(e.target.value)}
              className="rounded-xl border border-[#F5EFE6]/15 bg-[#1B120E] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <input
              type="text"
              placeholder="Valid Until (e.g. Dec 31, 2027)"
              value={newPromoValidUntil}
              onChange={(e) => setNewPromoValidUntil(e.target.value)}
              className="rounded-xl border border-[#F5EFE6]/15 bg-[#1B120E] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Offer</span>
            </button>
            <input
              type="text"
              placeholder="Short promo description shown on Membership page..."
              value={newPromoDesc}
              onChange={(e) => setNewPromoDesc(e.target.value)}
              className="sm:col-span-2 lg:col-span-5 rounded-xl border border-[#F5EFE6]/15 bg-[#1B120E] px-3 py-2 text-xs text-[#F5EFE6]"
            />
          </form>

          <div className="space-y-2.5">
            {draftConfig.promotions.map((promo) => (
              <div
                key={promo.id}
                className="rounded-2xl border border-[#F5EFE6]/10 bg-[#130D0A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <Tag className="h-3.5 w-3.5 text-[#C88A55]" />
                    <span className="text-[#E6B88A] font-semibold">{promo.code}</span>
                    <span className="text-[#A8927B]">·</span>
                    <span className="text-[#D6C6B4]">{promo.discountNote}</span>
                    <span className="text-[#A8927B]">·</span>
                    <span className="text-[#A8927B]">Valid until {promo.validUntil}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#F5EFE6]">{promo.title}</div>
                  <p className="text-xs text-[#B39B83]">{promo.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePromo(promo.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                      promo.active
                        ? 'bg-[#C88A55]/20 text-[#E6B88A] border border-[#C88A55]/45'
                        : 'bg-[#261A14] text-[#A8927B] border border-[#F5EFE6]/15'
                    }`}
                  >
                    {promo.active ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePromo(promo.id)}
                    aria-label={`Delete promo ${promo.code}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#1B120E] text-[#C7B5A1] hover:border-[#E89B74] hover:text-[#E89B74]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Subscription Status & Live Member List */}
      {overview && (
        <section className="rounded-3xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 sm:p-6 space-y-4">
          <div>
            <p className="text-xs font-mono text-[#C88A55]">Subscription Status</p>
            <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6]">
              Member Subscription Overview
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#F5EFE6]/10 text-[#C88A55] font-mono">
                  <th className="py-3 pr-4">Member</th>
                  <th className="py-3 pr-4">Tier</th>
                  <th className="py-3 pr-4">Cycle</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Expiry</th>
                  <th className="py-3">Admin Demo Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EFE6]/8 text-[#D6C6B4]">
                {overview.subscribers.map((sub) => {
                  const isSampleCohort = sub.id.startsWith('demo-cohort-');
                  return (
                    <tr key={sub.id}>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-[#F5EFE6]">{sub.name}</div>
                        <div className="text-[11px] text-[#A8927B]">
                          {sub.email} · {sub.city}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-mono font-semibold text-[#E6B88A]">
                        {getTierDisplayName(sub.membership.tier)}
                      </td>
                      <td className="py-3 pr-4 font-mono">
                        {sub.membership.billingCycle.replace('_', ' ')}
                      </td>
                      <td className="py-3 pr-4 font-mono">
                        {sub.membership.status === 'active_demo'
                          ? 'Active (Demo)'
                          : sub.membership.status === 'cancelled_demo'
                            ? 'Cancelled (Demo)'
                            : sub.membership.status === 'expired'
                              ? 'Expired'
                              : 'Free'}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums">
                        {formatMembershipDate(sub.membership.expiresAt)}
                      </td>
                      <td className="py-3">
                        {isSampleCohort ? (
                          <span className="text-[11px] text-[#8A745F]">Sample Cohort Row</span>
                        ) : (
                          <select
                            aria-label={`Demo tier for ${sub.name}`}
                            value={sub.membership.tier}
                            onChange={(e) =>
                              void handleUpdateSubscriber(sub.id, {
                                tier: e.target.value as MembershipTierId,
                              })
                            }
                            className="rounded-lg border border-[#F5EFE6]/15 bg-[#130D0A] px-2.5 py-1 text-xs text-[#F5EFE6]"
                          >
                            <option value="free">Free</option>
                            <option value="basic">BASIC</option>
                            <option value="plus">PLUS</option>
                            <option value="pro">PRO</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

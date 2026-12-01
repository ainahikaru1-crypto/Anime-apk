import type {
  BillingCycle,
  MembershipConfigState,
  MembershipPlanConfig,
  MembershipTierId,
  PaidMembershipTierId,
  ProfileThemeId,
  UserAccount,
  UserMembershipState,
} from '../types';

export interface ProfileThemeDefinition {
  id: ProfileThemeId;
  name: string;
  description: string;
  requiredTier: MembershipTierId;
  headerSurfaceClass: string;
  cardBorderClass: string;
  accentTextClass: string;
  swatchHex: string;
}

export const PROFILE_THEMES: ProfileThemeDefinition[] = [
  {
    id: 'espresso',
    name: 'Espresso Classic',
    description: 'Warm signature Coffee Brown & Cream surface included with every account.',
    requiredTier: 'free',
    headerSurfaceClass: 'border-[#F5EFE6]/12 bg-[#221712]',
    cardBorderClass: 'border-[#F5EFE6]/10',
    accentTextClass: 'text-[#C88A55]',
    swatchHex: '#221712',
  },
  {
    id: 'amber',
    name: 'Roasted Amber',
    description: 'Toasted caramel border highlights with warm golden-brown editorial accents.',
    requiredTier: 'basic',
    headerSurfaceClass: 'border-[#C88A55]/45 bg-gradient-to-br from-[#2B1B13] via-[#221712] to-[#1A110D]',
    cardBorderClass: 'border-[#C88A55]/30',
    accentTextClass: 'text-[#E6B88A]',
    swatchHex: '#9E6B43',
  },
  {
    id: 'saffron',
    name: 'Saffron Roast',
    description: 'Rich spiced amber warmth designed for Plus members and Hindi dub followers.',
    requiredTier: 'plus',
    headerSurfaceClass: 'border-[#D99B66]/55 bg-gradient-to-br from-[#352014] via-[#24160F] to-[#170F0B]',
    cardBorderClass: 'border-[#D99B66]/35',
    accentTextClass: 'text-[#F2C58F]',
    swatchHex: '#C88A55',
  },
  {
    id: 'darjeeling',
    name: 'Darjeeling Gold',
    description: 'Highland tea-estate brass and deep mahogany framing exclusive to Pro members.',
    requiredTier: 'pro',
    headerSurfaceClass: 'border-[#E6B88A]/65 bg-gradient-to-br from-[#3B2516] via-[#251710] to-[#150E0B]',
    cardBorderClass: 'border-[#E6B88A]/40',
    accentTextClass: 'text-[#F5D6A8]',
    swatchHex: '#E6B88A',
  },
  {
    id: 'mocha',
    name: 'Velvet Mocha',
    description: 'Deep roasted obsidian-cocoa card framing with copper highlights for Pro members.',
    requiredTier: 'pro',
    headerSurfaceClass: 'border-[#B87A52]/60 bg-gradient-to-br from-[#2E1A16] via-[#1E1210] to-[#120B09]',
    cardBorderClass: 'border-[#B87A52]/38',
    accentTextClass: 'text-[#E8B18A]',
    swatchHex: '#7A462B',
  },
];

export const DEFAULT_MEMBERSHIP_PLANS: MembershipPlanConfig[] = [
  {
    id: 'basic',
    name: 'BASIC',
    badgeLabel: 'Kairo Basic Patron',
    tagline: 'Ad-free reading & core profile customization',
    description:
      'Remove all free-tier advertisements across every Kairo catalog, tracker, and news page while unlocking your Basic profile badge and watchlist notes.',
    monthlyPriceInr: 49,
    sixMonthPriceInr: 265,
    yearlyPriceInr: 470,
    features: [
      '100% ad-free browsing across all pages',
      'Basic Patron profile badge',
      'Roasted Amber custom profile theme',
      'Enhanced watchlist notes & CSV export',
    ],
    unlockedThemes: ['espresso', 'amber'],
    isActive: true,
    highlighted: false,
  },
  {
    id: 'plus',
    name: 'PLUS',
    badgeLabel: 'Kairo Plus Member',
    tagline: 'Community lounge perks & full dub tracking',
    description:
      'Built for active Indian anime fans following weekly Hindi dub schedules, seasonal calendars, and city watch party meetups.',
    monthlyPriceInr: 99,
    sixMonthPriceInr: 535,
    yearlyPriceInr: 950,
    features: [
      'Everything in BASIC (100% ad-free)',
      'Plus Member profile badge on threads & profile',
      'Saffron Roast & Roasted Amber profile themes',
      'Watchlist analytics & rewatch priority sorting',
      'Priority city watch-party RSVPs & Plus lounge',
    ],
    unlockedThemes: ['espresso', 'amber', 'saffron'],
    isActive: true,
    highlighted: true,
  },
  {
    id: 'pro',
    name: 'PRO',
    badgeLabel: 'Kairo Pro Circle',
    tagline: 'Full archive access, exclusive lounge & all themes',
    description:
      'Complete patron access with all custom themes, priority community discussion flair, early poll previews, and advanced watchlist insights.',
    monthlyPriceInr: 149,
    sixMonthPriceInr: 805,
    yearlyPriceInr: 1430,
    features: [
      'Everything in PLUS (100% ad-free)',
      'Pro Circle gilded profile badge',
      'All 5 custom profile themes (incl. Darjeeling Gold & Velvet Mocha)',
      'Full watchlist insights, CSV/JSON export & notes',
      'Exclusive Pro Lounge & early seasonal poll access',
    ],
    unlockedThemes: ['espresso', 'amber', 'saffron', 'darjeeling', 'mocha'],
    isActive: true,
    highlighted: false,
  },
];

export const DEFAULT_MEMBERSHIP_CONFIG: MembershipConfigState = {
  plans: DEFAULT_MEMBERSHIP_PLANS,
  promotions: [
    {
      id: 'promo-6m-save',
      code: 'CHAI6M',
      title: 'Six-Month Saver Bundle',
      description: 'Pre-configured 10% six-month preview discount already reflected in six-month plan pricing.',
      discountNote: '10% built-in bundle savings',
      applicableTiers: ['basic', 'plus', 'pro'],
      validUntil: 'Mar 31, 2027',
      active: true,
    },
    {
      id: 'promo-annual-save',
      code: 'YEARLY20',
      title: 'Annual Patron Offer',
      description: 'Save 20% versus monthly renewals when previewing yearly plans across Basic, Plus, and Pro.',
      discountNote: '20% yearly preview savings',
      applicableTiers: ['basic', 'plus', 'pro'],
      validUntil: 'Jun 30, 2027',
      active: true,
    },
  ],
  demoNotice:
    'Demo Membership Preview Only: No real payment details are collected and no real billing or paid activation is performed without a verified payment provider and adult-managed business setup.',
};

const TIER_RANK: Record<MembershipTierId, number> = {
  free: 0,
  basic: 1,
  plus: 2,
  pro: 3,
};

export function createDefaultFreeMembership(): UserMembershipState {
  return {
    tier: 'free',
    billingCycle: 'monthly',
    status: 'free',
    autoRenew: false,
    isDemoOnly: true,
    profileTheme: 'espresso',
  };
}

export function getEffectiveMembershipTier(user: UserAccount | null | undefined): MembershipTierId {
  const m = user?.membership;
  if (!m || m.tier === 'free') return 'free';
  if (m.status === 'expired' || m.status === 'free') return 'free';
  if (m.expiresAt) {
    const expMs = new Date(m.expiresAt).getTime();
    if (Number.isFinite(expMs) && expMs <= Date.now()) {
      return 'free';
    }
  }
  return m.tier;
}

export function isAdFreeUser(user: UserAccount | null | undefined): boolean {
  return TIER_RANK[getEffectiveMembershipTier(user)] >= TIER_RANK.basic;
}

export function hasEnhancedWatchlist(user: UserAccount | null | undefined): boolean {
  return TIER_RANK[getEffectiveMembershipTier(user)] >= TIER_RANK.basic;
}

export function hasExclusiveCommunityAccess(user: UserAccount | null | undefined): boolean {
  return TIER_RANK[getEffectiveMembershipTier(user)] >= TIER_RANK.plus;
}

export function canUseProfileTheme(
  tier: MembershipTierId,
  themeId: ProfileThemeId
): boolean {
  const def = PROFILE_THEMES.find((t) => t.id === themeId);
  if (!def) return false;
  return TIER_RANK[tier] >= TIER_RANK[def.requiredTier];
}

export function getProfileThemeDefinition(themeId?: ProfileThemeId): ProfileThemeDefinition {
  return PROFILE_THEMES.find((t) => t.id === themeId) || PROFILE_THEMES[0];
}

export function getMembershipBadgeLabel(tier: MembershipTierId): string {
  switch (tier) {
    case 'basic':
      return 'Basic Patron';
    case 'plus':
      return 'Plus Member';
    case 'pro':
      return 'Pro Circle';
    default:
      return 'Free Member';
  }
}

export function getTierDisplayName(tier: MembershipTierId): string {
  switch (tier) {
    case 'basic':
      return 'BASIC';
    case 'plus':
      return 'PLUS';
    case 'pro':
      return 'PRO';
    default:
      return 'FREE';
  }
}

export function getPlanPriceForCycle(
  plan: MembershipPlanConfig,
  cycle: BillingCycle
): number {
  if (cycle === 'six_months') return plan.sixMonthPriceInr;
  if (cycle === 'yearly') return plan.yearlyPriceInr;
  return plan.monthlyPriceInr;
}

export function getBillingCycleLabel(cycle: BillingCycle): string {
  if (cycle === 'six_months') return '6 Months';
  if (cycle === 'yearly') return 'Yearly';
  return 'Monthly';
}

export function computeExpiryIso(cycle: BillingCycle, fromDate = new Date()): string {
  const next = new Date(fromDate.getTime());
  if (cycle === 'six_months') {
    next.setMonth(next.getMonth() + 6);
  } else if (cycle === 'yearly') {
    next.setFullYear(next.getFullYear() + 1);
  } else {
    next.setMonth(next.getMonth() + 1);
  }
  return next.toISOString();
}

export function formatMembershipDate(iso?: string): string {
  if (!iso) return 'No expiry (Free tier)';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function computeMonthlyEquivalent(
  plan: MembershipPlanConfig,
  cycle: BillingCycle
): number {
  const total = getPlanPriceForCycle(plan, cycle);
  if (cycle === 'six_months') return Math.round(total / 6);
  if (cycle === 'yearly') return Math.round(total / 12);
  return total;
}

export function isValidPaidTier(value: unknown): value is PaidMembershipTierId {
  return value === 'basic' || value === 'plus' || value === 'pro';
}

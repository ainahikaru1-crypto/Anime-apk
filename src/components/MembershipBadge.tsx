import React from 'react';
import { Award, Coffee, Crown, Sparkles } from 'lucide-react';
import type { MembershipTierId } from '../types';
import { getMembershipBadgeLabel } from '../utils/membership';

interface MembershipBadgeProps {
  tier: MembershipTierId;
  compact?: boolean;
}

export const MembershipBadge: React.FC<MembershipBadgeProps> = ({
  tier,
  compact = false,
}) => {
  const label = getMembershipBadgeLabel(tier);

  if (tier === 'free') {
    if (compact) return null;
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5EFE6]/15 bg-[#1B120E] px-2.5 py-1 text-xs font-medium text-[#C7B5A1]">
        <Coffee className="h-3.5 w-3.5 text-[#A8927B]" />
        <span>{label}</span>
      </span>
    );
  }

  if (tier === 'basic') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#C88A55]/45 bg-[#2A1C15] px-2.5 py-1 text-xs font-semibold text-[#E6B88A]">
        <Award className="h-3.5 w-3.5 text-[#C88A55]" />
        <span>{label}</span>
      </span>
    );
  }

  if (tier === 'plus') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D99B66]/60 bg-[#332016] px-2.5 py-1 text-xs font-semibold text-[#F5D6A8]">
        <Sparkles className="h-3.5 w-3.5 text-[#E6B88A]" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6B88A]/70 bg-gradient-to-r from-[#3D2618] to-[#2B1A12] px-2.5 py-1 text-xs font-semibold text-[#FFF2DF]">
      <Crown className="h-3.5 w-3.5 text-[#F2C58F]" />
      <span>{label}</span>
    </span>
  );
};

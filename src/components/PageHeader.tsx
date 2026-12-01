import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { PageRoute } from '../types';

interface PageHeaderProps {
  kicker: string;
  title: string;
  description: string;
  onBackHome?: (page: PageRoute) => void;
  action?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  kicker,
  title,
  description,
  onBackHome,
  action,
}) => {
  return (
    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#F5EFE6]/10 pb-8">
      <div>
        {onBackHome && (
          <button
            type="button"
            onClick={() => onBackHome('home')}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#C88A55] hover:text-[#E6B88A] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </button>
        )}
        <p className="text-xs font-mono text-[#C88A55]">{kicker}</p>
        <h1 className="mt-2 font-editorial text-4xl sm:text-5xl font-semibold text-[#F5EFE6] leading-tight">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-[#C7B5A1]">
          {description}
        </p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

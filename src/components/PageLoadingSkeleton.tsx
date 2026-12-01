import React from 'react';

export const PageLoadingSkeleton: React.FC = () => {
  return (
    <div
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8 animate-pulse"
      role="status"
      aria-label="Loading page content"
    >
      <div className="space-y-3 border-b border-[#F5EFE6]/10 pb-8">
        <div className="h-3.5 w-32 rounded-md bg-[#2A1C16]" />
        <div className="h-10 w-72 max-w-full rounded-xl bg-[#2A1C16]" />
        <div className="h-4 w-96 max-w-full rounded-lg bg-[#221712]" />
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[#F5EFE6]/8 bg-[#221712] overflow-hidden"
          >
            <div className="aspect-[3/4] bg-[#2A1C16]" />
            <div className="p-4 space-y-2.5">
              <div className="h-3 w-24 rounded bg-[#2F2019]" />
              <div className="h-5 w-4/5 rounded bg-[#2F2019]" />
              <div className="h-3.5 w-full rounded bg-[#281B15]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

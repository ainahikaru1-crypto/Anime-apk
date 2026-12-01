import React, { useMemo, useState } from 'react';
import { ArrowLeft, Bookmark } from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { ArtworkCard } from '../components/ArtworkCard';
import { PageHeader } from '../components/PageHeader';
import { AdPlacement } from '../components/AdPlacement';
import { PageRoute } from '../types';
import { getActiveAdsForSlot } from '../utils/ads';
import { isAdFreeUser } from '../utils/membership';

interface NewsPageProps {
  initialArticleId?: string | null;
  onNavigate?: (page: PageRoute) => void;
}

export const NewsPage: React.FC<NewsPageProps> = ({ initialArticleId = null, onNavigate }) => {
  const { data, user, adConfig, savedNewsIds, toggleSavedNews } = useKairoData();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeArticleId, setActiveArticleId] = useState<string | null>(initialArticleId);
  const showDesktopSidebar = Boolean(
    onNavigate && !isAdFreeUser(user) && getActiveAdsForSlot(adConfig, 'desktop_sidebar').length > 0
  );

  const categories = ['All', 'Hindi Dubs', 'Theatrical India', 'Industry', 'Events & Cons', 'Editorial'];

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return data.newsArticles;
    return data.newsArticles.filter((n) => n.category === selectedCategory);
  }, [data.newsArticles, selectedCategory]);

  const activeArticle = activeArticleId
    ? data.newsArticles.find((a) => a.id === activeArticleId) || null
    : null;

  if (activeArticle) {
    const moreNews = data.newsArticles.filter((n) => n.id !== activeArticle.id).slice(0, 2);
    const isSaved = savedNewsIds.includes(activeArticle.id);

    return (
      <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveArticleId(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#E6B88A] hover:text-[#F5EFE6]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to All News</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleSavedNews(activeArticle.id)}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              isSaved
                ? 'bg-[#C88A55] text-[#160F0C]'
                : 'border border-[#F5EFE6]/18 bg-[#221712] text-[#F5EFE6] hover:border-[#C88A55]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
            <span>{isSaved ? 'Saved to Profile' : 'Save Article'}</span>
          </button>
        </div>

        <header className="space-y-4 border-b border-[#F5EFE6]/10 pb-8">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#C88A55]">
            <span>{activeArticle.category}</span>
            <span aria-hidden="true">·</span>
            <span>{activeArticle.publishedAt}</span>
            <span aria-hidden="true">·</span>
            <span>{activeArticle.readTime}</span>
          </div>
          <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#F5EFE6] leading-tight">
            {activeArticle.title}
          </h1>
          <p className="text-sm text-[#B39B83]">
            By {activeArticle.author} — {activeArticle.authorRole}
          </p>
        </header>

        <div className="overflow-hidden rounded-3xl border border-[#F5EFE6]/12 bg-[#221712]">
          <ArtworkCard
            imageUrl={activeArticle.imageUrl}
            motif={activeArticle.posterMotif}
            title={activeArticle.title}
            aspectClass="aspect-[16/9]"
          />
        </div>

        <div className="space-y-5 text-base sm:text-lg leading-relaxed text-[#E6D9C7] max-w-prose">
          <p className="font-medium text-[#F5EFE6]">{activeArticle.summary}</p>
          {activeArticle.body.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>

        {onNavigate && (
          <AdPlacement placement="news_between" variant="inline" onNavigate={onNavigate} />
        )}

        <div className="border-t border-[#F5EFE6]/10 pt-8 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
            More Dispatches
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {moreNews.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveArticleId(item.id)}
                className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-4 text-left hover:border-[#C88A55]/45 transition-colors"
              >
                <div className="text-xs font-mono text-[#C88A55]">
                  {item.category} · {item.publishedAt}
                </div>
                <div className="mt-1 font-editorial text-lg font-semibold text-[#F5EFE6]">
                  {item.title}
                </div>
              </button>
            ))}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-8">
      <PageHeader
        kicker="Kairo Dispatch"
        title="Anime News & Features"
        description="Verified Hindi dub announcements, Indian theatrical box-office updates, and community meetups."
        onBackHome={onNavigate}
      />

      <div className="flex flex-wrap items-center gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
              selectedCategory === cat
                ? 'bg-[#C88A55] text-[#160F0C]'
                : 'border border-[#F5EFE6]/15 bg-[#221712] text-[#E6D9C7] hover:border-[#C88A55]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#201510] p-10 text-center space-y-3">
          <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
            No News Dispatches in “{selectedCategory}”
          </h3>
          <p className="text-sm text-[#C7B5A1]">
            Switch back to All categories to read the latest editorial reports.
          </p>
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
          >
            View All News
          </button>
        </div>
      ) : (
        <div className={showDesktopSidebar ? 'grid gap-8 lg:grid-cols-12 items-start' : ''}>
          <div className={showDesktopSidebar ? 'lg:col-span-9' : ''}>
            <div className="grid gap-6 md:grid-cols-2">
              {filtered.map((article, idx) => {
                const isSaved = savedNewsIds.includes(article.id);
                const shouldInsertBetweenBanner =
                  Boolean(onNavigate) &&
                  ((filtered.length > 2 && idx === 1) ||
                    (filtered.length <= 2 && idx === filtered.length - 1));
                return (
                  <React.Fragment key={article.id}>
                    <article className="group rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] overflow-hidden flex flex-col justify-between hover:border-[#C88A55]/45 transition-colors">
                      <button
                        type="button"
                        onClick={() => setActiveArticleId(article.id)}
                        className="text-left flex-1 flex flex-col"
                      >
                        <ArtworkCard
                          imageUrl={article.imageUrl}
                          motif={article.posterMotif}
                          title={article.title}
                          aspectClass="aspect-[16/9]"
                        />
                        <div className="p-6 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-2 text-xs font-mono text-[#C88A55]">
                              <span>{article.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>{article.publishedAt}</span>
                              <span aria-hidden="true">·</span>
                              <span>{article.readTime}</span>
                            </div>
                            <h2 className="mt-2 font-editorial text-2xl font-semibold text-[#F5EFE6] group-hover:text-[#E6B88A] transition-colors">
                              {article.title}
                            </h2>
                            <p className="mt-2.5 text-sm leading-relaxed text-[#C7B5A1]">
                              {article.summary}
                            </p>
                          </div>
                        </div>
                      </button>
                      <div className="px-6 pb-5 pt-3 border-t border-[#F5EFE6]/8 flex items-center justify-between gap-3">
                        <p className="text-xs text-[#A8927B] truncate">
                          {article.author} · {article.authorRole}
                        </p>
                        <button
                          type="button"
                          onClick={() => void toggleSavedNews(article.id)}
                          className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors shrink-0 ${
                            isSaved
                              ? 'bg-[#C88A55] text-[#160F0C]'
                              : 'border border-[#F5EFE6]/15 bg-[#18100C] text-[#F5EFE6] hover:border-[#C88A55]'
                          }`}
                        >
                          <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                          <span>{isSaved ? 'Saved' : 'Save'}</span>
                        </button>
                      </div>
                    </article>

                    {shouldInsertBetweenBanner && onNavigate && (
                      <div className="md:col-span-2">
                        <AdPlacement placement="news_between" variant="banner" onNavigate={onNavigate} />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {showDesktopSidebar && onNavigate && (
            <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-24 space-y-6">
              <AdPlacement placement="desktop_sidebar" variant="sidebar" onNavigate={onNavigate} />
            </aside>
          )}
        </div>
      )}
    </div>
  );
};

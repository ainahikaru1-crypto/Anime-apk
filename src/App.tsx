import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { PageRoute } from './types';
import { KairoDataProvider, useKairoData } from './context/KairoDataContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PageLoadingSkeleton } from './components/PageLoadingSkeleton';
import { HomePage } from './pages/HomePage';

const DirectoryPage = lazy(() =>
  import('./pages/DirectoryPage').then((m) => ({ default: m.DirectoryPage }))
);
const SearchPage = lazy(() =>
  import('./pages/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const AnimeDetailsPage = lazy(() =>
  import('./pages/AnimeDetailsPage').then((m) => ({ default: m.AnimeDetailsPage }))
);
const NewsPage = lazy(() =>
  import('./pages/NewsPage').then((m) => ({ default: m.NewsPage }))
);
const HindiDubTrackerPage = lazy(() =>
  import('./pages/HindiDubTrackerPage').then((m) => ({ default: m.HindiDubTrackerPage }))
);
const HindiDubDetailsPage = lazy(() =>
  import('./pages/HindiDubDetailsPage').then((m) => ({ default: m.HindiDubDetailsPage }))
);
const VoiceActorsPage = lazy(() =>
  import('./pages/VoiceActorsPage').then((m) => ({ default: m.VoiceActorsPage }))
);
const DubbingStudiosPage = lazy(() =>
  import('./pages/DubbingStudiosPage').then((m) => ({ default: m.DubbingStudiosPage }))
);
const CalendarPage = lazy(() =>
  import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage }))
);
const RecommendationsPage = lazy(() =>
  import('./pages/RecommendationsPage').then((m) => ({ default: m.RecommendationsPage }))
);
const CommunityPage = lazy(() =>
  import('./pages/CommunityPage').then((m) => ({ default: m.CommunityPage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const SignupPage = lazy(() =>
  import('./pages/SignupPage').then((m) => ({ default: m.SignupPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const MembershipPage = lazy(() =>
  import('./pages/MembershipPage').then((m) => ({ default: m.MembershipPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

const VALID_PAGES: PageRoute[] = [
  'home',
  'directory',
  'search',
  'details',
  'news',
  'hindi-dubs',
  'hindi-dub-details',
  'voice-actors',
  'studios',
  'calendar',
  'recommendations',
  'community',
  'contact',
  'profile',
  'login',
  'signup',
  'forgot-password',
  'membership',
  'admin',
];

function parseHashRoute(): { page: PageRoute; animeId?: string; dubId?: string } {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { page: 'home' };
  const [segment, param] = hash.split('/');
  if (segment === 'anime' && param) {
    return { page: 'details', animeId: param };
  }
  if (segment === 'hindi-dubs' && param) {
    return { page: 'hindi-dub-details', dubId: param };
  }
  if (VALID_PAGES.includes(segment as PageRoute)) {
    return { page: segment as PageRoute };
  }
  return { page: 'home' };
}

const AppShell: React.FC = () => {
  const { user, favorites, toggleFavoriteAnime, logoutUser } = useKairoData();

  const initialRoute = parseHashRoute();
  const [currentPage, setCurrentPage] = useState<PageRoute>(initialRoute.page);
  const [selectedAnimeId, setSelectedAnimeId] = useState<string>(
    initialRoute.animeId || 'crimson-chai-chronicles'
  );
  const [selectedDubId, setSelectedDubId] = useState<string>(
    initialRoute.dubId || 'dub-crimson-chai'
  );
  const [directoryQuery, setDirectoryQuery] = useState<string>('');
  const [selectedNewsId, setSelectedNewsId] = useState<string | null>(null);

  useEffect(() => {
    const onRouteChange = () => {
      const parsed = parseHashRoute();
      setCurrentPage(parsed.page);
      if (parsed.animeId) setSelectedAnimeId(parsed.animeId);
      if (parsed.dubId) setSelectedDubId(parsed.dubId);
    };
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [currentPage, selectedAnimeId, selectedDubId]);

  const syncHash = useCallback((page: PageRoute, idParam?: string) => {
    const nextHash =
      page === 'details' && idParam
        ? `#/anime/${idParam}`
        : page === 'hindi-dub-details' && idParam
          ? `#/hindi-dubs/${idParam}`
          : `#/${page}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
  }, []);

  const handleNavigate = useCallback(
    (page: PageRoute) => {
      if (page !== 'directory' && page !== 'search') {
        setDirectoryQuery('');
      }
      if (page !== 'news') {
        setSelectedNewsId(null);
      }
      setCurrentPage(page);
      syncHash(page);
    },
    [syncHash]
  );

  const handleSelectAnime = useCallback(
    (id: string) => {
      setSelectedAnimeId(id);
      setCurrentPage('details');
      syncHash('details', id);
    },
    [syncHash]
  );

  const handleSelectDub = useCallback(
    (dubId: string) => {
      setSelectedDubId(dubId);
      setCurrentPage('hindi-dub-details');
      syncHash('hindi-dub-details', dubId);
    },
    [syncHash]
  );

  const handleSearchToDirectory = useCallback(
    (query: string) => {
      setDirectoryQuery(query);
      setCurrentPage('search');
      syncHash('search');
    },
    [syncHash]
  );

  const handleSelectNews = useCallback(
    (id: string) => {
      setSelectedNewsId(id);
      setCurrentPage('news');
      syncHash('news');
    },
    [syncHash]
  );

  const handleToggleBookmark = useCallback(
    (id: string) => {
      void toggleFavoriteAnime(id);
    },
    [toggleFavoriteAnime]
  );

  const handleLogout = useCallback(() => {
    void logoutUser();
  }, [logoutUser]);

  return (
    <div className="min-h-screen flex flex-col bg-[#160F0C] text-[#F5EFE6] overflow-x-clip">
      <Navbar
        currentPage={currentPage}
        onNavigate={handleNavigate}
        user={user}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        <ErrorBoundary onGoHome={() => handleNavigate('home')}>
          <Suspense fallback={<PageLoadingSkeleton />}>
        {currentPage === 'home' && (
          <HomePage
            onNavigate={handleNavigate}
            onSelectAnime={handleSelectAnime}
            onSearchToDirectory={handleSearchToDirectory}
            onSelectNews={handleSelectNews}
            bookmarks={favorites}
            onToggleBookmark={handleToggleBookmark}
          />
        )}

        {currentPage === 'directory' && (
          <DirectoryPage
            key={directoryQuery}
            initialQuery={directoryQuery}
            onSelectAnime={handleSelectAnime}
            onNavigate={handleNavigate}
            bookmarks={favorites}
            onToggleBookmark={handleToggleBookmark}
          />
        )}

        {currentPage === 'search' && (
          <SearchPage
            key={directoryQuery}
            initialQuery={directoryQuery}
            onSelectAnime={handleSelectAnime}
            onNavigate={handleNavigate}
            bookmarks={favorites}
            onToggleBookmark={handleToggleBookmark}
          />
        )}

        {currentPage === 'details' && (
          <AnimeDetailsPage
            key={selectedAnimeId}
            animeId={selectedAnimeId}
            onNavigate={handleNavigate}
            onSelectAnime={handleSelectAnime}
            onSelectDub={handleSelectDub}
            bookmarks={favorites}
            onToggleBookmark={handleToggleBookmark}
            user={user}
          />
        )}

        {currentPage === 'news' && (
          <NewsPage
            key={selectedNewsId || 'all'}
            initialArticleId={selectedNewsId}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'hindi-dubs' && (
          <HindiDubTrackerPage
            onSelectAnime={handleSelectAnime}
            onSelectDub={handleSelectDub}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'hindi-dub-details' && (
          <HindiDubDetailsPage
            key={selectedDubId}
            dubId={selectedDubId}
            onNavigate={handleNavigate}
            onSelectAnime={handleSelectAnime}
          />
        )}

        {currentPage === 'voice-actors' && (
          <VoiceActorsPage
            onSelectAnime={handleSelectAnime}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'studios' && (
          <DubbingStudiosPage
            onSelectAnime={handleSelectAnime}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'calendar' && (
          <CalendarPage
            onSelectAnime={handleSelectAnime}
            onNavigate={handleNavigate}
            bookmarks={favorites}
            onToggleBookmark={handleToggleBookmark}
          />
        )}

        {currentPage === 'recommendations' && (
          <RecommendationsPage
            onSelectAnime={handleSelectAnime}
            onNavigate={handleNavigate}
            bookmarks={favorites}
            onToggleBookmark={handleToggleBookmark}
          />
        )}

        {currentPage === 'community' && (
          <CommunityPage
            user={user}
            onOpenAuth={() => handleNavigate('login')}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'contact' && <ContactPage onNavigate={handleNavigate} />}

        {currentPage === 'profile' && (
          <ProfilePage
            onSelectAnime={handleSelectAnime}
            onSelectNews={handleSelectNews}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'login' && <LoginPage onNavigate={handleNavigate} />}

        {currentPage === 'signup' && <SignupPage onNavigate={handleNavigate} />}

        {currentPage === 'forgot-password' && <ForgotPasswordPage onNavigate={handleNavigate} />}

        {currentPage === 'membership' && <MembershipPage onNavigate={handleNavigate} />}

        {currentPage === 'admin' && (
          <AdminDashboardPage
            onNavigate={handleNavigate}
            favoritesCount={favorites.length}
          />
        )}
          </Suspense>
        </ErrorBoundary>
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
};

export default function App() {
  return (
    <KairoDataProvider>
      <AppShell />
    </KairoDataProvider>
  );
}

import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  Compass,
  Crown,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Newspaper,
  Sparkles,
  Tv,
} from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { AdminAuthGate } from '../components/admin/AdminAuthGate';
import {
  AdminAnimePanel,
  AdminBannersPanel,
  AdminNewsPanel,
  AdminPostersPanel,
} from '../components/admin/AdminCatalogPanels';
import {
  AdminCalendarPanel,
  AdminRequestsPanel,
  AdminTalentStudiosPanel,
} from '../components/admin/AdminOperationsPanels';
import { AdminHindiDubsPanel } from '../components/admin/AdminHindiDubsPanel';
import { AdminDiscoveryPanel } from '../components/admin/AdminDiscoveryPanel';
import { AdminMembershipPanel } from '../components/admin/AdminMembershipPanel';
import { AdminAdsPanel } from '../components/admin/AdminAdsPanel';
import type { KairoDatabaseState, PageRoute } from '../types';

type AdminTab =
  | 'overview'
  | 'discovery'
  | 'anime'
  | 'posters'
  | 'news'
  | 'dubs'
  | 'talent'
  | 'calendar'
  | 'memberships'
  | 'ads'
  | 'requests'
  | 'banners';

interface AdminDashboardPageProps {
  onNavigate: (page: PageRoute) => void;
  favoritesCount: number;
}

const ADMIN_TABS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview & Stats', icon: LayoutDashboard },
  { id: 'discovery', label: 'Auto Discovery', icon: Compass },
  { id: 'anime', label: 'Anime Catalog', icon: Film },
  { id: 'posters', label: 'Posters', icon: ImageIcon },
  { id: 'news', label: 'Anime News', icon: Newspaper },
  { id: 'dubs', label: 'Hindi Dubs', icon: Tv },
  { id: 'talent', label: 'Voice & Studios', icon: Building2 },
  { id: 'calendar', label: 'Release Calendar', icon: Calendar },
  { id: 'memberships', label: 'Memberships & Plans', icon: Crown },
  { id: 'ads', label: 'Ad Manager', icon: Megaphone },
  { id: 'requests', label: 'User Requests', icon: Inbox },
  { id: 'banners', label: 'Homepage Banners', icon: Sparkles },
];

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  onNavigate,
  favoritesCount,
}) => {
  const {
    data,
    adminToken,
    setAdminToken,
    logoutAdmin,
    refreshData,
    saveAdminData,
    createAnime,
    updateAnime,
    deleteAnime,
    uploadPoster,
    uploadTestVideo,
  } = useKairoData();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [manualAddTrigger, setManualAddTrigger] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const handleAuthenticated = async (token: string) => {
    setAdminToken(token);
    await refreshData(token);
  };

  const handleLogout = () => {
    void logoutAdmin();
  };

  const handlePersist = async (nextState: KairoDatabaseState) => {
    setErrorMessage('');
    try {
      await saveAdminData(nextState);
      setStatusMessage('Saved to local store');
      setTimeout(() => setStatusMessage(''), 2500);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save changes.');
    }
  };

  if (!adminToken) {
    return <AdminAuthGate onAuthenticated={handleAuthenticated} onNavigate={onNavigate} />;
  }

  const pendingRequestsCount = data.userRequests.filter((r) => r.status === 'Pending').length;
  const releasedDubsCount = data.hindiDubs.filter((d) => d.status === 'Released').length;
  const activeTabMeta = ADMIN_TABS.find((t) => t.id === activeTab) || ADMIN_TABS[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Admin Workspace Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F5EFE6]/10 pb-6 mb-8">
        <div>
          <p className="text-xs font-mono text-[#C88A55]">
            Kairo Admin Console / {activeTabMeta.label}
          </p>
          <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
            {activeTabMeta.label}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {statusMessage && (
            <span className="text-xs font-mono text-[#E6B88A] mr-2">{statusMessage}</span>
          )}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#221712] px-3.5 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#C88A55]" />
            <span>View Live Site</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#1B120E] px-3.5 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55]"
          >
            <LogOut className="h-3.5 w-3.5 text-[#C88A55]" />
            <span>Lock Console</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="mb-6 rounded-2xl border border-[#E89B74]/40 bg-[#2B1814] px-4 py-3 text-sm text-[#E89B74]">
          {errorMessage}
        </div>
      )}

      {/* Workspace Split: Responsive Sidebar + Main Panel */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <aside className="lg:col-span-3">
          <nav
            aria-label="Admin sections"
            className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0 rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-2"
          >
            {ADMIN_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#C88A55] text-[#160F0C]'
                      : 'text-[#D6C6B4] hover:bg-[#F5EFE6]/6 hover:text-[#F5EFE6]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{tab.label}</span>
                  </span>
                  {tab.id === 'requests' && pendingRequestsCount > 0 && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-[#160F0C]' : 'text-[#C88A55]'
                      }`}
                    >
                      {pendingRequestsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="lg:col-span-9 min-w-0">
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* KPI Grid */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Anime Catalog', value: data.animeCatalog.length, note: `${data.animeCatalog.filter((a) => a.isUpcoming).length} upcoming` },
                  { label: 'Hindi Dubs Tracked', value: data.hindiDubs.length, note: `${releasedDubsCount} released` },
                  { label: 'Published News', value: data.newsArticles.length, note: `${data.posters.length} poster assets` },
                  { label: 'User Requests', value: data.userRequests.length, note: `${pendingRequestsCount} pending review` },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5"
                  >
                    <div className="text-xs font-mono text-[#C88A55]">{stat.label}</div>
                    <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#F5EFE6]">
                      {stat.value}
                    </div>
                    <div className="mt-1 text-xs text-[#A8927B]">{stat.note}</div>
                  </div>
                ))}
              </div>

              {/* Secondary Stats */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5">
                  <div className="text-xs font-mono text-[#A8927B]">Voice Talent & Studios</div>
                  <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#F5EFE6]">
                    {data.voiceActors.length} Actors · {data.dubbingStudios.length} Studios
                  </div>
                </div>
                <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5">
                  <div className="text-xs font-mono text-[#A8927B]">Calendar Entries</div>
                  <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#F5EFE6]">
                    {data.upcomingReleases.length} Dates · {data.weeklyCalendar.length} Weekly
                  </div>
                </div>
                <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5">
                  <div className="text-xs font-mono text-[#A8927B]">Local Favourites Saved</div>
                  <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#F5EFE6]">
                    {favoritesCount} Titles
                  </div>
                </div>
              </div>

              {/* Recent Requests Preview & Quick Actions */}
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                      Recent User Requests
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('requests')}
                      className="text-xs text-[#C88A55] hover:underline"
                    >
                      Manage All
                    </button>
                  </div>
                  {data.userRequests.slice(0, 3).map((req) => (
                    <div key={req.id} className="rounded-xl border border-[#F5EFE6]/8 bg-[#130D0A] p-3">
                      <div className="flex items-center justify-between text-xs font-mono text-[#C88A55]">
                        <span>{req.subject}</span>
                        <span>{req.status}</span>
                      </div>
                      <div className="mt-1 text-sm font-medium text-[#F5EFE6]">{req.name}</div>
                      <p className="mt-0.5 text-xs text-[#B39B83] line-clamp-1">{req.message}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 space-y-3">
                  <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                    Quick Actions
                  </h2>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { label: 'Auto Discover (Jikan)', tab: 'discovery' as AdminTab },
                      { label: 'Add / Edit Anime', tab: 'anime' as AdminTab },
                      { label: 'Upload Poster', tab: 'posters' as AdminTab },
                      { label: 'Update Hindi Dubs', tab: 'dubs' as AdminTab },
                      { label: 'Manage Memberships', tab: 'memberships' as AdminTab },
                      { label: 'Manage Advertisements', tab: 'ads' as AdminTab },
                      { label: 'Edit Hero Banner', tab: 'banners' as AdminTab },
                    ].map((act) => (
                      <button
                        key={act.label}
                        type="button"
                        onClick={() => setActiveTab(act.tab)}
                        className="rounded-xl border border-[#F5EFE6]/12 bg-[#130D0A] px-3.5 py-3 text-left text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55] hover:text-[#F5EFE6]"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'discovery' && (
            <AdminDiscoveryPanel
              onManualAddAnime={() => {
                setActiveTab('anime');
                setManualAddTrigger((n) => n + 1);
              }}
            />
          )}

          {activeTab === 'anime' && (
            <AdminAnimePanel
              data={data}
              onPersist={handlePersist}
              onCreateAnime={createAnime}
              onUpdateAnime={updateAnime}
              onDeleteAnime={deleteAnime}
              onUploadPoster={uploadPoster}
              onUploadTestVideo={uploadTestVideo}
              autoOpenNewTrigger={manualAddTrigger}
            />
          )}

          {activeTab === 'posters' && (
            <AdminPostersPanel
              data={data}
              onPersist={handlePersist}
              onUploadPoster={uploadPoster}
            />
          )}

          {activeTab === 'news' && (
            <AdminNewsPanel data={data} onPersist={handlePersist} />
          )}

          {activeTab === 'dubs' && (
            <AdminHindiDubsPanel data={data} />
          )}

          {activeTab === 'talent' && (
            <AdminTalentStudiosPanel data={data} onPersist={handlePersist} />
          )}

          {activeTab === 'calendar' && (
            <AdminCalendarPanel data={data} onPersist={handlePersist} />
          )}

          {activeTab === 'memberships' && <AdminMembershipPanel />}

          {activeTab === 'ads' && <AdminAdsPanel />}

          {activeTab === 'requests' && (
            <AdminRequestsPanel data={data} onPersist={handlePersist} />
          )}

          {activeTab === 'banners' && (
            <AdminBannersPanel data={data} onPersist={handlePersist} />
          )}
        </section>
      </div>
    </div>
  );
};

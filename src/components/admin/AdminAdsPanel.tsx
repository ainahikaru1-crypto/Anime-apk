import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  Megaphone,
  MousePointerClick,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useKairoData } from '../../context/KairoDataContext';
import type {
  AdBannerItem,
  AdLabelType,
  AdPlacementSlot,
  AdminAdsOverview,
  PageRoute,
} from '../../types';
import {
  AD_PLACEMENT_OPTIONS,
  SAFE_INTERNAL_AD_ROUTES,
  computeCtrPercent,
  doesHostnameMatchDomain,
  getAdBannerLifecycleStatus,
  getTodayIsoDate,
  hasMisleadingAdCta,
  validateVerifiedAdUrl,
} from '../../utils/ads';
import type { AdBannerMutationInput, AdNetworkVerifyChecklist } from '../../services/kairoRepository';

const EMPTY_CHECKLIST: AdNetworkVerifyChecklist = {
  confirmedHttpsOnly: false,
  confirmedNoAutoRedirect: false,
  confirmedNoDownloads: false,
  confirmedNoNotifications: false,
};

function createEmptyBannerDraft(posters: { imageUrl: string }[]): AdBannerMutationInput {
  const today = getTodayIsoDate();
  return {
    title: '',
    sponsorName: '',
    labelType: 'Sponsored',
    description: '',
    bannerImageUrl: posters[0]?.imageUrl || '/src/assets/images/anime_crimson_chai_1796060154387.jpg',
    ctaLabel: 'Explore Catalog',
    targetType: 'internal',
    internalRoute: 'directory',
    externalUrl: '',
    networkId: '',
    placements: ['home'],
    enabled: true,
    startDate: today,
    endDate: '2028-12-31',
  };
}

export const AdminAdsPanel: React.FC = () => {
  const {
    data,
    fetchAdminAds,
    updateAdGlobalSettings,
    createAdBanner,
    updateAdBanner,
    toggleAdBanner,
    deleteAdBanner,
    createAdNetwork,
    verifyAdNetwork,
    rejectAdNetwork,
    deleteAdNetwork,
  } = useKairoData();

  const [overview, setOverview] = useState<AdminAdsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Scheduled' | 'Expired' | 'Disabled'>('All');
  const [slotFilter, setSlotFilter] = useState<'All' | AdPlacementSlot>('All');

  // Banner Form
  const [showBannerForm, setShowBannerForm] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerDraft, setBannerDraft] = useState<AdBannerMutationInput>(() =>
    createEmptyBannerDraft(data.posters)
  );
  const [confirmDeleteBannerId, setConfirmDeleteBannerId] = useState<string | null>(null);

  // Network Form & Verification Checklist
  const [netName, setNetName] = useState('');
  const [netDomain, setNetDomain] = useState('');
  const [netUrl, setNetUrl] = useState('');
  const [netNotes, setNetNotes] = useState('');
  const [verifyingNetworkId, setVerifyingNetworkId] = useState<string | null>(null);
  const [verifyChecklist, setVerifyChecklist] = useState<AdNetworkVerifyChecklist>(EMPTY_CHECKLIST);

  const loadAds = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchAdminAds();
      setOverview(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load advertisement dashboard.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flashSuccess = (msg: string) => {
    setErrorMsg('');
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const verifiedActiveNetworks = useMemo(
    () =>
      (overview?.config.networks || []).filter(
        (n) => n.verifiedByAdmin && n.verificationStatus === 'verified' && n.enabled
      ),
    [overview?.config.networks]
  );

  const filteredBanners = useMemo(() => {
    const list = overview?.config.banners || [];
    return list.filter((b) => {
      if (statusFilter !== 'All' && getAdBannerLifecycleStatus(b) !== statusFilter) return false;
      if (slotFilter !== 'All' && !b.placements.includes(slotFilter)) return false;
      return true;
    });
  }, [overview?.config.banners, statusFilter, slotFilter]);

  const handleToggleGlobal = async (key: 'globalEnabled' | 'desktopSidebarEnabled') => {
    if (!overview) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const next = await updateAdGlobalSettings({
        [key]: !overview.config[key],
      });
      setOverview(next);
      flashSuccess(
        key === 'globalEnabled'
          ? next.config.globalEnabled
            ? 'Free-tier advertisements enabled sitewide.'
            : 'All advertisements paused sitewide.'
          : next.config.desktopSidebarEnabled
            ? 'Optional desktop sidebar ads enabled.'
            : 'Desktop sidebar ads disabled.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update advertisement toggle.');
    } finally {
      setBusy(false);
    }
  };

  const openNewBannerForm = () => {
    setEditingBannerId(null);
    setBannerDraft(createEmptyBannerDraft(data.posters));
    setShowBannerForm(true);
    setErrorMsg('');
  };

  const openEditBannerForm = (banner: AdBannerItem) => {
    setEditingBannerId(banner.id);
    setBannerDraft({
      title: banner.title,
      sponsorName: banner.sponsorName,
      labelType: banner.labelType,
      description: banner.description,
      bannerImageUrl: banner.bannerImageUrl || '',
      ctaLabel: banner.ctaLabel,
      targetType: banner.targetType,
      internalRoute: banner.internalRoute || 'directory',
      externalUrl: banner.externalUrl || '',
      networkId: banner.networkId || verifiedActiveNetworks[0]?.id || '',
      placements: [...banner.placements],
      enabled: banner.enabled,
      startDate: banner.startDate,
      endDate: banner.endDate,
    });
    setShowBannerForm(true);
    setErrorMsg('');
  };

  const toggleDraftPlacement = (slot: AdPlacementSlot) => {
    setBannerDraft((prev) => {
      const exists = prev.placements.includes(slot);
      const nextPlacements = exists
        ? prev.placements.filter((p) => p !== slot)
        : [...prev.placements, slot];
      return { ...prev, placements: nextPlacements };
    });
  };

  // Live safety validation hints on banner draft
  const draftValidationError = useMemo(() => {
    if (bannerDraft.ctaLabel && hasMisleadingAdCta(bannerDraft.ctaLabel)) {
      return 'Button label cannot suggest downloads, installers (.apk/.exe), or fake media playback.';
    }
    if (bannerDraft.targetType === 'external') {
      if (!bannerDraft.networkId) {
        return 'Select an administrator-verified Ad Network before setting an external URL.';
      }
      const net = verifiedActiveNetworks.find((n) => n.id === bannerDraft.networkId);
      if (!net) {
        return 'The selected Ad Network is not verified & active.';
      }
      if (bannerDraft.externalUrl) {
        const urlCheck = validateVerifiedAdUrl(bannerDraft.externalUrl);
        if (!urlCheck.valid || !urlCheck.hostname) {
          return urlCheck.error || 'Invalid external HTTPS URL.';
        }
        if (!doesHostnameMatchDomain(urlCheck.hostname, net.domain)) {
          return `External URL host "${urlCheck.hostname}" must match verified domain "${net.domain}".`;
        }
      }
    }
    return '';
  }, [bannerDraft, verifiedActiveNetworks]);

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftValidationError) {
      setErrorMsg(draftValidationError);
      return;
    }
    if (bannerDraft.placements.length === 0) {
      setErrorMsg('Choose at least one placement location for this banner.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const res = editingBannerId
        ? await updateAdBanner(editingBannerId, bannerDraft)
        : await createAdBanner(bannerDraft);
      setOverview({ config: res.config, stats: res.stats });
      setShowBannerForm(false);
      setEditingBannerId(null);
      flashSuccess(editingBannerId ? 'Advertisement banner updated.' : 'New advertisement banner added.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save advertisement banner.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBanner = async (banner: AdBannerItem) => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await toggleAdBanner(banner.id, !banner.enabled);
      setOverview({ config: res.config, stats: res.stats });
      flashSuccess(res.banner.enabled ? 'Banner enabled.' : 'Banner disabled.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not toggle banner.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteBanner = async (id: string) => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await deleteAdBanner(id);
      setOverview(res);
      setConfirmDeleteBannerId(null);
      flashSuccess('Advertisement banner removed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete banner.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddNetwork = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await createAdNetwork({
        name: netName,
        domain: netDomain,
        scriptOrTagUrl: netUrl || undefined,
        notes: netNotes || undefined,
      });
      setOverview({ config: res.config, stats: res.stats });
      setNetName('');
      setNetDomain('');
      setNetUrl('');
      setNetNotes('');
      flashSuccess('Ad network added in Pending Review state. Complete admin verification to enable.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add ad network.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyNetworkSubmit = async (networkId: string) => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await verifyAdNetwork(networkId, verifyChecklist);
      setOverview({ config: res.config, stats: res.stats });
      setVerifyingNetworkId(null);
      setVerifyChecklist(EMPTY_CHECKLIST);
      flashSuccess(`Verified & enabled ad network "${res.network.name}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not verify ad network.');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectNetwork = async (networkId: string) => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await rejectAdNetwork(networkId);
      setOverview({ config: res.config, stats: res.stats });
      flashSuccess('Network rejected and linked external banners disabled.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not reject network.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteNetwork = async (networkId: string) => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await deleteAdNetwork(networkId);
      setOverview(res);
      flashSuccess('Ad network entry deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete network.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-8 text-sm text-[#C7B5A1]">
        Loading Advertisement Management dashboard...
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="rounded-2xl border border-[#E89B74]/35 bg-[#2B1814] p-6 space-y-3">
        <p className="text-sm text-[#E89B74]">{errorMsg || 'Failed to load advertisement data.'}</p>
        <button
          type="button"
          onClick={() => void loadAds()}
          className="rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C]"
        >
          Retry
        </button>
      </div>
    );
  }

  const { config, stats } = overview;

  return (
    <div className="space-y-8">
      {/* Safety & Non-Monetary Policy Banner */}
      <div className="rounded-2xl border border-[#C88A55]/35 bg-[#221712] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#C88A55] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#E6B88A]">
              Demo Ad Governance &amp; Reader Safety Rules
            </div>
            <p className="text-xs leading-relaxed text-[#D6C6B4]">{config.safetyNotice}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadAds()}
          disabled={loading}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55] shrink-0 self-start sm:self-center"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#C88A55] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Stats</span>
        </button>
      </div>

      {toast && (
        <div className="rounded-xl border border-[#C88A55]/45 bg-[#251A13] px-4 py-3 text-xs text-[#E6B88A] flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-[#E89B74]/40 bg-[#2B1814] px-4 py-3 text-xs text-[#E89B74] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Global Controls & Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#C88A55]">Master Switch</div>
            <div className="font-editorial text-xl font-semibold text-[#F5EFE6]">
              Sitewide Free-Tier Advertisements
            </div>
            <p className="text-xs text-[#A8927B]">
              {config.globalEnabled
                ? 'Active for guests and Free tier users. Basic, Plus & Pro remain ad-free.'
                : 'Disabled globally. Zero advertisement spaces are shown on the public site.'}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleToggleGlobal('globalEnabled')}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors shrink-0 ${
              config.globalEnabled
                ? 'bg-[#C88A55] text-[#160F0C] hover:bg-[#D99B66]'
                : 'border border-[#F5EFE6]/18 bg-[#241813] text-[#E6D9C7] hover:border-[#C88A55]'
            }`}
          >
            {config.globalEnabled ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#C88A55]">Desktop Slot Control</div>
            <div className="font-editorial text-xl font-semibold text-[#F5EFE6]">
              Optional Desktop Sidebar Ads
            </div>
            <p className="text-xs text-[#A8927B]">
              {config.desktopSidebarEnabled
                ? 'Visible on desktop viewports alongside Directory, News, and Community.'
                : 'Hidden across all desktop sidebars; pages expand to full-width grids.'}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleToggleGlobal('desktopSidebarEnabled')}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors shrink-0 ${
              config.desktopSidebarEnabled
                ? 'bg-[#C88A55] text-[#160F0C] hover:bg-[#D99B66]'
                : 'border border-[#F5EFE6]/18 bg-[#241813] text-[#E6D9C7] hover:border-[#C88A55]'
            }`}
          >
            {config.desktopSidebarEnabled ? 'Shown' : 'Hidden'}
          </button>
        </div>
      </div>

      {/* Advertisement Metrics (Strictly Non-Monetary) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5">
          <div className="flex items-center justify-between text-xs font-mono text-[#C88A55]">
            <span>Banners Configured</span>
            <Megaphone className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#F5EFE6]">
            {stats.totalBanners}
          </div>
          <div className="mt-1 text-xs text-[#A8927B]">
            {stats.activeBanners} active · {stats.scheduledBanners} scheduled · {stats.expiredBanners} expired
          </div>
        </div>

        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5">
          <div className="flex items-center justify-between text-xs font-mono text-[#C88A55]">
            <span>Demo Impressions</span>
            <Eye className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#F5EFE6]">
            {stats.totalImpressions.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-xs text-[#A8927B]">Non-monetary free-tier views</div>
        </div>

        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5">
          <div className="flex items-center justify-between text-xs font-mono text-[#C88A55]">
            <span>Clicks &amp; Demo CTR</span>
            <MousePointerClick className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#F5EFE6]">
            {stats.totalClicks.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-xs text-[#A8927B]">
            CTR {computeCtrPercent(stats.totalImpressions, stats.totalClicks)} · Demo telemetry only
          </div>
        </div>

        <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5">
          <div className="flex items-center justify-between text-xs font-mono text-[#C88A55]">
            <span>Verified Networks</span>
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#F5EFE6]">
            {stats.verifiedNetworks}
          </div>
          <div className="mt-1 text-xs text-[#A8927B]">
            {stats.pendingNetworks} pending admin verification
          </div>
        </div>
      </div>

      {/* Advertisement Banners Section */}
      <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F5EFE6]/10 pb-4">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
              Advertisement Banners &amp; Schedules
            </h2>
            <p className="text-xs text-[#B39B83]">
              Manage copy, banner art, placement pages, and start/end active dates.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewBannerForm}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Add Advertisement Banner</span>
          </button>
        </div>

        {/* Create / Edit Banner Form */}
        {showBannerForm && (
          <form
            onSubmit={handleSaveBanner}
            className="rounded-2xl border border-[#C88A55]/40 bg-[#150E0B] p-5 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-xl font-semibold text-[#F5EFE6]">
                {editingBannerId ? 'Edit Advertisement Banner' : 'Create Demo Advertisement Banner'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowBannerForm(false);
                  setEditingBannerId(null);
                }}
                className="text-xs text-[#B39B83] hover:text-[#F5EFE6]"
              >
                Cancel
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs text-[#D6C6B4]">
                <span className="font-mono text-[#C88A55]">Headline *</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={bannerDraft.title}
                  onChange={(e) => setBannerDraft({ ...bannerDraft, title: e.target.value })}
                  placeholder="e.g. Official Print Editions — Monsoon Showcase"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 text-xs text-[#D6C6B4]">
                <span className="font-mono text-[#C88A55]">Sponsor / Partner Name *</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={bannerDraft.sponsorName}
                  onChange={(e) => setBannerDraft({ ...bannerDraft, sponsorName: e.target.value })}
                  placeholder="e.g. Kairo Bookstore Partner (Demo)"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 text-xs text-[#D6C6B4]">
                <span className="font-mono text-[#C88A55]">Required Disclosure Label *</span>
                <select
                  value={bannerDraft.labelType}
                  onChange={(e) =>
                    setBannerDraft({ ...bannerDraft, labelType: e.target.value as AdLabelType })
                  }
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                >
                  <option value="Sponsored">Sponsored</option>
                  <option value="Advertisement">Advertisement</option>
                </select>
              </label>

              <label className="space-y-1.5 text-xs text-[#D6C6B4]">
                <span className="font-mono text-[#C88A55]">Safe Button Label *</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={48}
                  value={bannerDraft.ctaLabel}
                  onChange={(e) => setBannerDraft({ ...bannerDraft, ctaLabel: e.target.value })}
                  placeholder="e.g. Explore Catalog, View Schedule"
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs text-[#D6C6B4]">
              <span className="font-mono text-[#C88A55]">Description *</span>
              <textarea
                rows={2}
                required
                minLength={10}
                maxLength={360}
                value={bannerDraft.description}
                onChange={(e) => setBannerDraft({ ...bannerDraft, description: e.target.value })}
                placeholder="Concise editorial description explaining the sponsor or partner notice..."
                className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-1.5 text-xs text-[#D6C6B4]">
                <span className="font-mono text-[#C88A55]">Start Date *</span>
                <input
                  type="date"
                  required
                  value={bannerDraft.startDate}
                  onChange={(e) => setBannerDraft({ ...bannerDraft, startDate: e.target.value })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 text-xs text-[#D6C6B4]">
                <span className="font-mono text-[#C88A55]">End Date *</span>
                <input
                  type="date"
                  required
                  value={bannerDraft.endDate}
                  onChange={(e) => setBannerDraft({ ...bannerDraft, endDate: e.target.value })}
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 text-xs text-[#D6C6B4]">
                <span className="font-mono text-[#C88A55]">Banner Artwork</span>
                <select
                  value={bannerDraft.bannerImageUrl || ''}
                  onChange={(e) =>
                    setBannerDraft({ ...bannerDraft, bannerImageUrl: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                >
                  <option value="">No artwork (Text + label card)</option>
                  {data.posters.map((p) => (
                    <option key={p.id} value={p.imageUrl}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Target Destination */}
            <div className="rounded-xl border border-[#F5EFE6]/10 bg-[#201510] p-4 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-mono text-[#C88A55]">Destination Target:</span>
                <button
                  type="button"
                  onClick={() => setBannerDraft({ ...bannerDraft, targetType: 'internal' })}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    bannerDraft.targetType === 'internal'
                      ? 'bg-[#C88A55] text-[#160F0C]'
                      : 'border border-[#F5EFE6]/15 bg-[#150E0B] text-[#E6D9C7]'
                  }`}
                >
                  Internal Kairo Page
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBannerDraft({
                      ...bannerDraft,
                      targetType: 'external',
                      networkId: bannerDraft.networkId || verifiedActiveNetworks[0]?.id || '',
                    })
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    bannerDraft.targetType === 'external'
                      ? 'bg-[#C88A55] text-[#160F0C]'
                      : 'border border-[#F5EFE6]/15 bg-[#150E0B] text-[#E6D9C7]'
                  }`}
                >
                  Verified External Partner URL
                </button>
              </div>

              {bannerDraft.targetType === 'internal' ? (
                <label className="block space-y-1.5 text-xs text-[#D6C6B4]">
                  <span className="font-mono text-[#A8927B]">Internal Kairo Route</span>
                  <select
                    value={bannerDraft.internalRoute || 'directory'}
                    onChange={(e) =>
                      setBannerDraft({
                        ...bannerDraft,
                        internalRoute: e.target.value as PageRoute,
                      })
                    }
                    className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                  >
                    {SAFE_INTERNAL_AD_ROUTES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5 text-xs text-[#D6C6B4]">
                    <span className="font-mono text-[#A8927B]">Admin-Verified Ad Network *</span>
                    <select
                      value={bannerDraft.networkId || ''}
                      onChange={(e) =>
                        setBannerDraft({ ...bannerDraft, networkId: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                    >
                      <option value="">Select verified network...</option>
                      {verifiedActiveNetworks.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name} ({n.domain})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1.5 text-xs text-[#D6C6B4]">
                    <span className="font-mono text-[#A8927B]">HTTPS Destination URL *</span>
                    <input
                      type="url"
                      value={bannerDraft.externalUrl || ''}
                      onChange={(e) =>
                        setBannerDraft({ ...bannerDraft, externalUrl: e.target.value })
                      }
                      placeholder="https://partner-domain.example/showcase"
                      className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Placement Slot Checkboxes */}
            <div className="space-y-2">
              <div className="text-xs font-mono text-[#C88A55]">
                Advertisement Placement Slots *
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {AD_PLACEMENT_OPTIONS.map((opt) => {
                  const checked = bannerDraft.placements.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#C88A55] bg-[#241813]'
                          : 'border-[#F5EFE6]/10 bg-[#1B120E] hover:border-[#C88A55]/45'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDraftPlacement(opt.id)}
                        className="mt-0.5 accent-[#C88A55]"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F5EFE6]">{opt.label}</div>
                        <div className="text-[11px] text-[#A8927B] leading-snug mt-0.5">
                          {opt.description}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {draftValidationError && (
              <div className="rounded-xl border border-[#E89B74]/40 bg-[#2B1814] px-3.5 py-2.5 text-xs text-[#E89B74] flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{draftValidationError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F5EFE6]/10">
              <label className="inline-flex items-center gap-2 text-xs text-[#E6D9C7] cursor-pointer">
                <input
                  type="checkbox"
                  checked={bannerDraft.enabled}
                  onChange={(e) => setBannerDraft({ ...bannerDraft, enabled: e.target.checked })}
                  className="accent-[#C88A55]"
                />
                <span>Enable banner within scheduled start/end dates</span>
              </label>

              <button
                type="submit"
                disabled={busy || Boolean(draftValidationError)}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                <span>{editingBannerId ? 'Save Banner Changes' : 'Create Advertisement'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Active', 'Scheduled', 'Expired', 'Disabled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? 'bg-[#C88A55] text-[#160F0C]'
                    : 'border border-[#F5EFE6]/15 bg-[#150E0B] text-[#D6C6B4] hover:border-[#C88A55]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter banners by placement"
            value={slotFilter}
            onChange={(e) => setSlotFilter(e.target.value as 'All' | AdPlacementSlot)}
            className="min-h-[36px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-1.5 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
          >
            <option value="All">All Placements</option>
            {AD_PLACEMENT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Banners List */}
        {filteredBanners.length === 0 ? (
          <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#150E0B] p-8 text-center text-xs text-[#B39B83]">
            No advertisement banners match the current filter.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredBanners.map((banner) => {
              const lifecycle = getAdBannerLifecycleStatus(banner);
              const badgeColor =
                lifecycle === 'Active'
                  ? 'border-[#C88A55]/50 bg-[#2A1C15] text-[#E6B88A]'
                  : lifecycle === 'Scheduled'
                    ? 'border-[#8EB59E]/45 bg-[#17231D] text-[#A8D6BA]'
                    : lifecycle === 'Expired'
                      ? 'border-[#E89B74]/45 bg-[#2B1814] text-[#E89B74]'
                      : 'border-[#F5EFE6]/15 bg-[#1B120E] text-[#A8927B]';

              return (
                <div
                  key={banner.id}
                  className="rounded-2xl border border-[#F5EFE6]/10 bg-[#150E0B] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    {banner.bannerImageUrl && (
                      <div className="hidden sm:block h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-[#F5EFE6]/12 bg-[#221712]">
                        <img
                          src={banner.bannerImageUrl}
                          alt={banner.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                        <span className={`rounded border px-2 py-0.5 ${badgeColor}`}>
                          {lifecycle}
                        </span>
                        <span className="rounded border border-[#F5EFE6]/12 bg-[#201510] px-2 py-0.5 text-[#E6D9C7]">
                          {banner.labelType}
                        </span>
                        <span className="text-[#A8927B]">{banner.sponsorName}</span>
                      </div>

                      <h3 className="font-editorial text-lg font-semibold text-[#F5EFE6] truncate">
                        {banner.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#B39B83]">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Calendar className="h-3.5 w-3.5 text-[#C88A55]" />
                          {banner.startDate} → {banner.endDate}
                        </span>
                        <span>
                          Placements:{' '}
                          <strong className="text-[#E6D9C7] font-medium">
                            {banner.placements
                              .map(
                                (p) => AD_PLACEMENT_OPTIONS.find((o) => o.id === p)?.label || p
                              )
                              .join(', ')}
                          </strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-[#A8927B] tabular-nums">
                        <span>{banner.impressions.toLocaleString('en-IN')} views</span>
                        <span>{banner.clicks.toLocaleString('en-IN')} clicks</span>
                        <span>CTR {computeCtrPercent(banner.impressions, banner.clicks)}</span>
                        <span>
                          Target:{' '}
                          {banner.targetType === 'external'
                            ? banner.externalUrl
                            : `/${banner.internalRoute || 'directory'}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleBanner(banner)}
                      className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                        banner.enabled
                          ? 'border border-[#C88A55]/45 bg-[#241813] text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C]'
                          : 'border border-[#F5EFE6]/15 bg-[#201510] text-[#D6C6B4] hover:border-[#C88A55]'
                      }`}
                    >
                      {banner.enabled ? 'Disable' : 'Enable'}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditBannerForm(banner)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3 py-1.5 text-xs font-medium text-[#E6D9C7] hover:border-[#C88A55]"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#C88A55]" />
                      <span>Edit</span>
                    </button>

                    {confirmDeleteBannerId === banner.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeleteBanner(banner.id)}
                          className="min-h-[38px] rounded-xl bg-[#B64937] px-3 py-1.5 text-xs font-semibold text-[#F5EFE6]"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBannerId(null)}
                          className="min-h-[38px] rounded-xl border border-[#F5EFE6]/15 px-2.5 py-1.5 text-xs text-[#B39B83]"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteBannerId(banner.id)}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3 py-1.5 text-xs font-medium text-[#E89B74] hover:border-[#E89B74]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Ad Network Safety Verification Manager */}
      <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#1B120E] p-5 sm:p-6 space-y-6">
        <div className="border-b border-[#F5EFE6]/10 pb-4">
          <div className="text-xs font-mono text-[#C88A55]">External Partner Gatekeeper</div>
          <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#F5EFE6]">
            Ad Network Verification
          </h2>
          <p className="mt-1 text-xs text-[#B39B83] max-w-3xl">
            Every external ad network starts in <strong className="text-[#F5EFE6]">Pending Review</strong> and remains disabled until an administrator verifies HTTPS transport, zero redirects/pop-ups, zero file downloads, and zero notification requests.
          </p>
        </div>

        {/* Submit Network Form */}
        <form
          onSubmit={handleAddNetwork}
          className="rounded-2xl border border-[#F5EFE6]/10 bg-[#150E0B] p-4 sm:p-5 space-y-4"
        >
          <div className="text-xs font-semibold text-[#F5EFE6]">
            Submit New Ad Network for Verification
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              minLength={3}
              maxLength={100}
              value={netName}
              onChange={(e) => setNetName(e.target.value)}
              placeholder="Partner / Network Name"
              className="rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            />
            <input
              type="text"
              required
              maxLength={120}
              value={netDomain}
              onChange={(e) => setNetDomain(e.target.value)}
              placeholder="Domain (e.g. partners.example.com)"
              className="rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            />
            <input
              type="url"
              value={netUrl}
              onChange={(e) => setNetUrl(e.target.value)}
              placeholder="Optional HTTPS Reference URL"
              className="rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              maxLength={300}
              value={netNotes}
              onChange={(e) => setNetNotes(e.target.value)}
              placeholder="Review notes (e.g. Editorial bookstore sponsor agreement)"
              className="flex-1 rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9E6B43] px-4 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#B27A4E] transition-colors shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Network (Pending Verification)</span>
            </button>
          </div>
        </form>

        {/* Networks List */}
        <div className="space-y-3">
          {config.networks.map((net) => {
            const isVerified = net.verifiedByAdmin && net.verificationStatus === 'verified';
            const isVerifyingThis = verifyingNetworkId === net.id;

            return (
              <div
                key={net.id}
                className="rounded-2xl border border-[#F5EFE6]/10 bg-[#150E0B] p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      {isVerified ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#C88A55]/50 bg-[#2A1C15] px-2 py-0.5 text-[#E6B88A]">
                          <CheckCircle2 className="h-3 w-3" /> Verified &amp; Enabled
                        </span>
                      ) : net.verificationStatus === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#E89B74]/45 bg-[#2B1814] px-2 py-0.5 text-[#E89B74]">
                          <XCircle className="h-3 w-3" /> Rejected / Blocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-[#F5EFE6]/20 bg-[#201510] px-2 py-0.5 text-[#D6C6B4]">
                          <ShieldAlert className="h-3 w-3 text-[#C88A55]" /> Pending Admin Verification
                        </span>
                      )}
                      <span className="text-[#C88A55]">{net.domain}</span>
                    </div>

                    <div className="font-editorial text-lg font-semibold text-[#F5EFE6]">
                      {net.name}
                    </div>
                    <p className="text-xs text-[#B39B83]">{net.notes}</p>
                    {net.scriptOrTagUrl && (
                      <div className="inline-flex items-center gap-1 text-[11px] font-mono text-[#A8927B]">
                        <ExternalLink className="h-3 w-3 text-[#C88A55]" />
                        <span>{net.scriptOrTagUrl}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!isVerified && (
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyingNetworkId(isVerifyingThis ? null : net.id);
                          setVerifyChecklist(EMPTY_CHECKLIST);
                        }}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#C88A55] px-3.5 py-1.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>{isVerifyingThis ? 'Close Checklist' : 'Verify & Approve'}</span>
                      </button>
                    )}
                    {isVerified && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRejectNetwork(net.id)}
                        className="min-h-[38px] rounded-xl border border-[#E89B74]/45 bg-[#2B1814] px-3 py-1.5 text-xs font-medium text-[#E89B74] hover:bg-[#3A201A]"
                      >
                        Revoke / Reject
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteNetwork(net.id)}
                      className="min-h-[38px] rounded-xl border border-[#F5EFE6]/15 bg-[#201510] px-3 py-1.5 text-xs font-medium text-[#D6C6B4] hover:border-[#E89B74] hover:text-[#E89B74]"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {/* Mandatory 4-Point Admin Safety Verification Checklist */}
                {isVerifyingThis && (
                  <div className="rounded-xl border border-[#C88A55]/45 bg-[#201510] p-4 space-y-3">
                    <div className="text-xs font-mono text-[#E6B88A]">
                      Administrator Safety Verification Required for {net.domain}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 text-xs text-[#E6D9C7]">
                      {(
                        [
                          {
                            key: 'confirmedHttpsOnly',
                            label: 'Verified HTTPS-only URLs (no mixed HTTP or unverified redirects)',
                          },
                          {
                            key: 'confirmedNoAutoRedirect',
                            label: 'Confirmed zero automatic redirects or forced pop-ups',
                          },
                          {
                            key: 'confirmedNoDownloads',
                            label: 'Confirmed zero file downloads (.exe, .apk, .zip, installers)',
                          },
                          {
                            key: 'confirmedNoNotifications',
                            label: 'Confirmed zero browser notification permission requests',
                          },
                        ] as const
                      ).map((item) => (
                        <label
                          key={item.key}
                          className="flex items-start gap-2 rounded-lg border border-[#F5EFE6]/10 bg-[#150E0B] p-2.5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={verifyChecklist[item.key]}
                            onChange={(e) =>
                              setVerifyChecklist((prev) => ({
                                ...prev,
                                [item.key]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 accent-[#C88A55]"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={
                          busy ||
                          !verifyChecklist.confirmedHttpsOnly ||
                          !verifyChecklist.confirmedNoAutoRedirect ||
                          !verifyChecklist.confirmedNoDownloads ||
                          !verifyChecklist.confirmedNoNotifications
                        }
                        onClick={() => void handleVerifyNetworkSubmit(net.id)}
                        className="min-h-[40px] rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-50"
                      >
                        Confirm Safety &amp; Enable Network
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

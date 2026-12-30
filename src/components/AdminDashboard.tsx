import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  Sparkles,
  Files,
  FileEdit,
  CheckCircle2,
  FolderTree,
  SearchCheck,
  Settings,
  LogOut,
  Menu,
  X,
  Trash2,
  Edit3,
  ShieldCheck,
  Loader2,
  History,
  RefreshCw,
  PlusCircle,
  ExternalLink,
  AlertTriangle,
  Search,
  Import,
  UploadCloud,
  ClipboardCheck,
  Zap,
  ChevronDown,
  ChevronUp,
  Rocket
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  CmsPost,
  ActivityLog,
  SiteSettings,
  PUBLICATION_STATUS_LABELS,
  formatFirestoreDate,
  isPostDateExpired
} from '../types/cms';
import {
  createCmsPost,
  deleteCmsPost,
  updateCmsPost,
  fetchActivityLogs,
  saveSiteSettings
} from '../services/firestoreService';
import { auditLegacyPosts, legacyPostToCmsDraft } from '../services/legacyReviewService';
import { AdminPostEditor } from './AdminPostEditor';
import { AiPostGenerator } from './AiPostGenerator';
import { AdminBulkImportPanel } from './AdminBulkImportPanel';
import { AdminSmartVerifyPanel } from './AdminSmartVerifyPanel';
import { OneClickAutoPublish } from './OneClickAutoPublish';
import { publishExistingLibraryPost } from '../services/autoPublishService';
import { analyzeArticleQuality } from '../utils/articleQuality';

type AdminTab =
  | 'auto-publish'
  | 'library'
  | 'published'
  | 'dashboard'
  | 'categories'
  | 'seo'
  | 'settings'
  | 'ai-generator'
  | 'bulk-import'
  | 'smart-verify';

const CORE_CATEGORIES = [
  { id: 'jobs', label: 'Government Jobs', labelHi: 'सरकारी नौकरी' },
  { id: 'schemes', label: 'Government Schemes', labelHi: 'सरकारी योजना' },
  { id: 'scholarships', label: 'Scholarship', labelHi: 'छात्रवृत्ति' },
  { id: 'admit-card', label: 'Admit Card', labelHi: 'एडमिट कार्ड' },
  { id: 'results', label: 'Results', labelHi: 'रिजल्ट' },
  { id: 'admission', label: 'Admission', labelHi: 'एडमिशन' },
  { id: 'services', label: 'Online Services', labelHi: 'ऑनलाइन सेवाएं' },
  { id: 'education', label: 'Educational Updates', labelHi: 'शिक्षा अपडेट' },
  { id: 'bihar', label: 'Other Govt Updates', labelHi: 'अन्य सरकारी अपडेट' }
];

export const AdminDashboard: React.FC = () => {
  const {
    authUser,
    isAdminAuthenticated,
    isAuthLoading,
    adminCmsPosts,
    hasMoreAdminPosts,
    isLoadingMoreAdminPosts,
    loadMoreAdminPosts,
    refreshAdminPosts,
    refreshPublicPosts,
    siteSettings,
    refreshSiteSettings,
    logoutAdmin,
    setActiveView,
    showToast
  } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>('auto-publish');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<CmsPost | null>(null);
  const [creatingManual, setCreatingManual] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CmsPost | null>(null);
  const [publishTarget, setPublishTarget] = useState<CmsPost | null>(null);
  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [libraryFilter, setLibraryFilter] = useState<'unpublished' | 'published' | 'all'>('unpublished');
  const [isBusy, setIsBusy] = useState(false);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [settingsForm, setSettingsForm] = useState<SiteSettings>(siteSettings);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  useEffect(() => {
    setSettingsForm(siteSettings);
  }, [siteSettings]);

  useEffect(() => {
    if (!isAuthLoading && !isAdminAuthenticated) {
      setActiveView({ type: 'admin-login' });
    }
  }, [isAuthLoading, isAdminAuthenticated, setActiveView]);

  useEffect(() => {
    if (isAdminAuthenticated && activeTab === 'dashboard') {
      fetchActivityLogs(20)
        .then(setLogs)
        .catch(() => setLogs([]));
    }
  }, [isAdminAuthenticated, activeTab]);

  const counts = useMemo(() => {
    const published = adminCmsPosts.filter((p) => p.publicationStatus === 'published').length;
    // Unified unpublished count preserves every non-published internal status without deleting or migrating data
    const unpublished = adminCmsPosts.filter((p) => p.publicationStatus !== 'published').length;
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recentlyUpdated = adminCmsPosts.filter((p) => {
      const ds = formatFirestoreDate(p.updatedAt);
      const t = ds ? Date.parse(ds) : 0;
      return t >= sevenDaysAgo;
    }).length;

    return {
      total: adminCmsPosts.length,
      unpublished,
      published,
      recentlyUpdated
    };
  }, [adminCmsPosts]);

  const filteredPosts = useMemo(() => {
    let list = adminCmsPosts;
    if (activeTab === 'published') {
      list = list.filter((p) => p.publicationStatus === 'published');
    } else if (activeTab === 'library') {
      if (libraryFilter === 'unpublished') {
        list = list.filter((p) => p.publicationStatus !== 'published');
      } else if (libraryFilter === 'published') {
        list = list.filter((p) => p.publicationStatus === 'published');
      }
      if (categoryFilter !== 'all') {
        list = list.filter((p) => p.category === categoryFilter);
      }
    }

    const q = searchText.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          (p.titleEn || '').toLowerCase().includes(q) ||
          (p.titleHi || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.slug || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [adminCmsPosts, activeTab, libraryFilter, categoryFilter, searchText]);

  const seoIssues = useMemo(() => {
    return adminCmsPosts.map((p) => {
      const q = analyzeArticleQuality(p);
      return { post: p, issues: q.seoStatus.issues, quality: q };
    });
  }, [adminCmsPosts]);

  const legacyAudit = useMemo(() => auditLegacyPosts(adminCmsPosts), [adminCmsPosts]);
  const unimportedLegacy = legacyAudit.filter((l) => !l.alreadyImported);

  const handleRefreshAll = async () => {
    setIsBusy(true);
    await Promise.all([refreshAdminPosts(), refreshPublicPosts()]);
    if (activeTab === 'dashboard') {
      fetchActivityLogs(20).then(setLogs).catch(() => {});
    }
    setIsBusy(false);
    showToast('Synced with Firebase Firestore.');
  };

  const handleUnpublish = async (post: CmsPost) => {
    setIsBusy(true);
    try {
      await updateCmsPost(post.id, { ...post, publicationStatus: 'unpublished' }, post);
      await Promise.all([refreshAdminPosts(), refreshPublicPosts()]);
      showToast('Post unpublished and removed from public site.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unpublish failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handlePublishConfirm = async () => {
    if (!publishTarget) return;
    setIsBusy(true);
    try {
      await publishExistingLibraryPost(publishTarget);
      await Promise.all([refreshAdminPosts(), refreshPublicPosts()]);
      showToast(`"${publishTarget.titleHi || publishTarget.titleEn}" published successfully!`);
      setPublishTarget(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Publish failed.';
      showToast(msg);
      const target = publishTarget;
      setPublishTarget(null);
      if (msg.includes('Edit')) {
        setEditingPost(target);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsBusy(true);
    try {
      await deleteCmsPost(deleteTarget.id, deleteTarget.titleHi || deleteTarget.titleEn);
      await Promise.all([refreshAdminPosts(), refreshPublicPosts()]);
      showToast('Post deleted permanently.');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleImportLegacy = async (legacyId: string, status: 'draft' | 'archived') => {
    const item = legacyAudit.find((x) => x.legacyId === legacyId);
    if (!item) return;
    setIsBusy(true);
    try {
      const draft = legacyPostToCmsDraft(item, status === 'archived' ? 'archived' : 'pending_verification');
      await createCmsPost(draft);
      await refreshAdminPosts();
      showToast(`Imported for manual review (${status}).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setSettingsSavedMsg('');
    try {
      await saveSiteSettings(settingsForm);
      await refreshSiteSettings();
      setSettingsSavedMsg('Website settings saved to Firestore.');
      showToast('Website settings updated!');
    } catch (err) {
      setSettingsSavedMsg(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setIsBusy(false);
    }
  };

  if (isAuthLoading || !isAdminAuthenticated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#0B235B] animate-spin" />
      </div>
    );
  }

  const primaryNavItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'auto-publish', label: 'One-URL AI Publisher', icon: Zap },
    { id: 'library', label: 'Post Library', icon: Files, badge: counts.unpublished },
    { id: 'published', label: 'Published Posts', icon: CheckCircle2, badge: counts.published },
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'seo', label: 'SEO Management', icon: SearchCheck },
    { id: 'settings', label: 'Website Settings', icon: Settings }
  ];

  const advancedNavItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'ai-generator', label: 'Legacy AI Generator', icon: Sparkles },
    { id: 'bulk-import', label: 'Bulk Import', icon: UploadCloud },
    { id: 'smart-verify', label: 'Legacy Verify Queue', icon: ClipboardCheck }
  ];

  const navItems = [...primaryNavItems, ...advancedNavItems];

  const selectTab = (tab: AdminTab) => {
    setEditingPost(null);
    setCreatingManual(false);
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const renderPostTable = (list: CmsPost[]) => {
    if (list.length === 0) {
      return (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          No posts found in this section.
        </div>
      );
    }
    return (
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Length / SEO</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((post) => {
                const statusInfo = PUBLICATION_STATUS_LABELS[post.publicationStatus] || PUBLICATION_STATUS_LABELS.draft;
                const quality = analyzeArticleQuality(post);
                return (
                  <tr key={post.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-bold text-slate-900 line-clamp-1">
                        {post.titleHi || post.titleEn}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] text-slate-500">
                        {post.aiGenerated && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">AI</span>
                        )}
                        {post.sourceChangedFlag && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                            Source Updated
                          </span>
                        )}
                        {post.applicationLastDate && <span>Last Date: {post.applicationLastDate}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{post.category}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-bold text-slate-800 tabular-nums">
                        {quality.wordCount.toLocaleString('en-IN')}w · {quality.readingMinutes}m
                      </p>
                      <p className="text-[10px] text-slate-500">
                        SEO {quality.seoStatus.score}% · {quality.missingSections.length === 0 ? 'All Sections' : `${quality.missingSections.length} missing`}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        title={`Internal status preserved: ${statusInfo.en}`}
                        className={`px-2 py-0.5 rounded-md font-bold ${
                          post.publicationStatus === 'published'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {post.publicationStatus === 'published' ? 'Published' : 'Unpublished'}
                      </span>
                      {post.publicationStatus !== 'published' && isPostDateExpired(post.applicationLastDate) && (
                        <span className="ml-1 text-[10px] font-bold text-red-700">Expired</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-extrabold whitespace-nowrap ${quality.verificationBadge.colorClass}`}>
                        {quality.verificationBadge.code}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {formatFirestoreDate(post.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => setEditingPost(post)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 font-bold cursor-pointer hover:bg-blue-100"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      {post.publicationStatus !== 'published' ? (
                        <button
                          type="button"
                          onClick={() => setPublishTarget(post)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer hover:bg-emerald-700"
                        >
                          <Rocket className="w-3 h-3" /> Publish
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUnpublish(post)}
                          className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-800 font-bold cursor-pointer hover:bg-orange-100"
                        >
                          Unpublish
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(post)}
                        className="inline-flex items-center p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                        aria-label="Delete post"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-[84vh] bg-slate-100 flex flex-col lg:flex-row">
      {/* Mobile Sidebar Bar */}
      <div className="lg:hidden bg-[#071535] text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-yellow-300" />
          <span className="text-sm font-extrabold">Scheme 2U Admin CMS</span>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((v) => !v)}
          className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
          aria-label="Toggle admin menu"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'block' : 'hidden'
        } lg:block w-full lg:w-64 shrink-0 bg-[#071535] text-slate-200 border-r border-blue-900/70`}
      >
        <div className="p-5 border-b border-blue-900/70 hidden lg:block">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-yellow-300" />
            <span className="text-base font-extrabold text-white">SCHEME 2U CMS</span>
          </div>
          <p className="text-[11px] text-blue-200 truncate mt-1">{authUser?.email}</p>
        </div>

        <nav className="p-3 space-y-1">
          {primaryNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !editingPost && !creatingManual;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-yellow-400 text-[#071535]'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      active ? 'bg-[#071535] text-yellow-300' : 'bg-white/10 text-blue-100'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-blue-900/70 space-y-1">
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[11px] font-bold text-blue-200 hover:bg-white/10 cursor-pointer"
            >
              <span>Advanced Tools</span>
              {advancedOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {advancedOpen &&
              advancedNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id && !editingPost && !creatingManual;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-yellow-400 text-[#071535]'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
          </div>

          <div className="pt-3 mt-3 border-t border-blue-900/70">
            <button
              type="button"
              onClick={logoutAdmin}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-red-300 hover:bg-red-500/20 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </nav>
      </aside>

      {/* Main Area */}
      <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        {editingPost || creatingManual ? (
          <AdminPostEditor
            existingPost={editingPost}
            onSaved={async (status) => {
              await Promise.all([refreshAdminPosts(), refreshPublicPosts()]);
              setEditingPost(null);
              setCreatingManual(false);
              setActiveTab(status === 'published' ? 'published' : 'library');
              if (status !== 'published') setLibraryFilter('unpublished');
              showToast(`Post saved (${status})!`);
            }}
            onCancel={() => {
              setEditingPost(null);
              setCreatingManual(false);
            }}
          />
        ) : activeTab === 'auto-publish' ? (
          <OneClickAutoPublish
            onPostSavedOrPublished={async () => {
              await Promise.all([refreshAdminPosts(), refreshPublicPosts()]);
            }}
            onCancel={() => selectTab('dashboard')}
          />
        ) : activeTab === 'ai-generator' ? (
          <AiPostGenerator
            onDraftCreated={async (createdDraft) => {
              await refreshAdminPosts();
              setEditingPost(createdDraft);
              showToast('Hindi draft created and saved! Review carefully before publishing.');
            }}
            onCreateManualPost={() => {
              setEditingPost(null);
              setCreatingManual(true);
            }}
            onCancel={() => selectTab('dashboard')}
          />
        ) : activeTab === 'bulk-import' ? (
          <AdminBulkImportPanel
            onImportCompleted={async () => {
              await refreshAdminPosts();
            }}
          />
        ) : activeTab === 'smart-verify' ? (
          <AdminSmartVerifyPanel
            posts={adminCmsPosts}
            hasMoreAdminPosts={hasMoreAdminPosts}
            isLoadingMoreAdminPosts={isLoadingMoreAdminPosts}
            onLoadMore={loadMoreAdminPosts}
            onEditPost={(post) => setEditingPost(post)}
            onRefreshAll={handleRefreshAll}
            showToast={showToast}
          />
        ) : activeTab === 'dashboard' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">Dashboard Overview</h1>
                <p className="text-xs text-slate-600">
                  Signed in as {authUser?.email} · Manual approval required before every publish
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleRefreshAll}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                  <span>Sync</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreatingManual(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 text-[#0B235B]" />
                  <span>Manual Post</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('auto-publish')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Zap className="w-4 h-4 text-yellow-300" />
                  <span>One-Click Auto Publish</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('ai-generator')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-yellow-300" />
                  <span>AI Post Generator</span>
                </button>
              </div>
            </div>

            {/* Simplified Overview Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Total Posts', val: counts.total, tab: 'library' as AdminTab, filter: 'all' as const, color: 'text-[#0B235B]' },
                { label: 'Post Library (Unpublished)', val: counts.unpublished, tab: 'library' as AdminTab, filter: 'unpublished' as const, color: 'text-amber-700' },
                { label: 'Published Posts', val: counts.published, tab: 'published' as AdminTab, filter: 'published' as const, color: 'text-emerald-700' },
                { label: 'Recently Updated', val: counts.recentlyUpdated, tab: 'library' as AdminTab, filter: 'all' as const, color: 'text-blue-700' }
              ].map((kpi) => (
                <button
                  key={kpi.label}
                  type="button"
                  onClick={() => {
                    setLibraryFilter(kpi.filter);
                    selectTab(kpi.tab);
                  }}
                  className="bg-white border border-slate-200 hover:border-blue-600 rounded-2xl p-4 text-left cursor-pointer transition-colors shadow-xs"
                >
                  <p className="text-[11px] font-bold text-slate-500">{kpi.label}</p>
                  <p className={`text-2xl font-extrabold mt-1 tabular-nums ${kpi.color}`}>{kpi.val}</p>
                </button>
              ))}
            </div>

            {/* Quick Workflow Guide */}
            <section className="bg-gradient-to-r from-[#071535] to-[#1740A0] text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-extrabold">One-Click AI Auto Publish from Any URL</h2>
                <p className="text-xs text-blue-100">
                  Paste any article or official link → AI verifies official sources &amp; writes complete Hindi article → Generates 1280×720 banner with your original photo → Uploads to Firebase Storage → Preview &amp; click PUBLISH NOW.
                </p>
              </div>
              <button
                type="button"
                onClick={() => selectTab('auto-publish')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-[#071535] text-xs font-extrabold cursor-pointer shrink-0"
              >
                <Zap className="w-4 h-4" />
                <span>Open One-Click Auto Publish</span>
              </button>
            </section>

            {/* Recent Activity Logs */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-[#0B235B]" />
                <span>Recent Activity Logs</span>
              </h2>
              {logs.length === 0 ? (
                <p className="text-xs text-slate-500">No activity recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {logs.map((log) => (
                    <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800">{log.summary}</span>
                      <span className="text-slate-400">{log.createdAtIso || ''} · {log.action}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : activeTab === 'categories' ? (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">Categories</h1>
              <p className="text-xs text-slate-600">
                Click any category to view and manage its articles.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CORE_CATEGORIES.map((cat) => {
                const total = adminCmsPosts.filter((p) => p.category === cat.id).length;
                const live = adminCmsPosts.filter(
                  (p) => p.category === cat.id && p.publicationStatus === 'published'
                ).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(cat.id);
                      setLibraryFilter('all');
                      selectTab('library');
                    }}
                    className="bg-white border border-slate-200 hover:border-blue-600 rounded-2xl p-5 text-left transition-colors shadow-xs cursor-pointer"
                  >
                    <p className="text-sm font-extrabold text-slate-900">{cat.label}</p>
                    <p className="text-xs text-slate-500">{cat.labelHi}</p>
                    <div className="flex items-center gap-4 mt-3 text-xs font-bold">
                      <span className="text-[#0B235B]">{total} Total</span>
                      <span className="text-emerald-700">{live} Published</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : activeTab === 'seo' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">SEO Management</h1>
                <p className="text-xs text-slate-600">
                  Ensure every published article has clean titles, descriptions, keywords, image ALT text, and official sources.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-[#0B235B]"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Live sitemap.xml
                </a>
                <a
                  href="/robots.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-[#0B235B]"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> robots.txt
                </a>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Article &amp; Slug</th>
                      <th className="px-4 py-3">SEO Check</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {seoIssues.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-8 text-center text-slate-500">
                          No posts yet. Generate or add a post to audit its SEO metadata.
                        </td>
                      </tr>
                    ) : (
                      seoIssues.map(({ post, issues, quality }) => (
                        <tr key={post.id}>
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900 line-clamp-1">{post.titleHi || post.titleEn}</p>
                            <p className="text-[11px] text-slate-500">
                              /post/{post.slug} · {quality.wordCount.toLocaleString('en-IN')} words · SEO {quality.seoStatus.score}%
                              {quality.seoStatus.faqSchemaReady ? ' · FAQ Schema' : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            {issues.length === 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {issues.map((iss) => (
                                  <span key={iss} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                                    <AlertTriangle className="w-3 h-3" /> {iss}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setEditingPost(post)}
                              className="px-3 py-1 rounded-lg bg-blue-50 text-blue-800 font-bold cursor-pointer"
                            >
                              Fix SEO
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : activeTab === 'settings' ? (
          <form onSubmit={handleSaveSettings} className="space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">Website Settings</h1>
              <p className="text-xs text-slate-600">
                Updates Header, Hero Announcement Banner, Social Links, and Footer live from Firestore.
              </p>
            </div>
            {settingsSavedMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                {settingsSavedMsg}
              </div>
            )}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 shadow-xs">
              {[
                { key: 'websiteName', label: 'Website Name' },
                { key: 'tagline', label: 'Tagline' },
                { key: 'logoUrl', label: 'Website Logo URL (https://...)' },
                { key: 'contactEmail', label: 'Contact Email' },
                { key: 'youtubeUrl', label: 'YouTube URL' },
                { key: 'telegramUrl', label: 'Telegram URL' },
                { key: 'whatsappUrl', label: 'WhatsApp URL' },
                { key: 'instagramUrl', label: 'Instagram URL' },
                { key: 'facebookUrl', label: 'Facebook URL' }
              ].map((f) => (
                <div key={f.key}>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{f.label}</label>
                  <input
                    type="text"
                    value={String((settingsForm as unknown as Record<string, unknown>)[f.key] || '')}
                    onChange={(e) => setSettingsForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
                  />
                </div>
              ))}
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Homepage Announcement Banner (leave blank to hide)
                </label>
                <input
                  type="text"
                  value={settingsForm.homepageAnnouncement || ''}
                  onChange={(e) => setSettingsForm((prev) => ({ ...prev, homepageAnnouncement: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Footer Disclaimer / Info
                </label>
                <textarea
                  rows={3}
                  value={settingsForm.footerText || ''}
                  onChange={(e) => setSettingsForm((prev) => ({ ...prev, footerText: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-extrabold cursor-pointer disabled:opacity-60"
            >
              {isBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Website Settings</span>
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-extrabold text-slate-900">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCreatingManual(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 text-[#0B235B]" />
                  <span>Manual Post</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('ai-generator')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-yellow-300" />
                  <span>AI Generate</span>
                </button>
              </div>
            </div>

            {/* Unified Post Library Filter Pills */}
            {activeTab === 'library' && (
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'unpublished', label: `Unpublished (${counts.unpublished})` },
                    { id: 'published', label: `Published (${counts.published})` },
                    { id: 'all', label: `All (${counts.total})` }
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setLibraryFilter(pill.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer ${
                      libraryFilter === pill.id
                        ? 'bg-[#0B235B] border-[#0B235B] text-white'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
                <span className="text-[11px] text-slate-500 ml-1">
                  All existing Draft / HOLD / Needs Review posts are safely preserved here.
                </span>
              </div>
            )}

            {/* Search & Filters */}
            <div className="flex flex-wrap items-center gap-2.5 bg-white border border-slate-200 rounded-2xl p-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search posts by title, slug, or category..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
                />
              </div>
              {activeTab === 'library' && (
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
                >
                  <option value="all">All Categories</option>
                  {CORE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              )}
            </div>

            {renderPostTable(filteredPosts)}

            {hasMoreAdminPosts && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  disabled={isLoadingMoreAdminPosts}
                  onClick={() => loadMoreAdminPosts()}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-300 text-xs font-extrabold text-[#0B235B] shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {isLoadingMoreAdminPosts ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Loading more posts...</span>
                    </>
                  ) : (
                    <span>Load More Posts</span>
                  )}
                </button>
              </div>
            )}

            {/* Legacy Queue inside Post Library */}
            {activeTab === 'library' && unimportedLegacy.length > 0 && (
              <section className="bg-white border border-amber-200 rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Import className="w-4 h-4 text-amber-600" />
                  <span>Legacy Repo Content Queue ({unimportedLegacy.length} unverified items)</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Legacy items are never shown publicly unless you import, verify, and manually publish them.
                </p>
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {unimportedLegacy.slice(0, 15).map((item) => (
                    <div key={item.legacyId} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-800 truncate max-w-md">{item.post.titleEn}</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleImportLegacy(item.legacyId, 'draft')}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-bold cursor-pointer"
                        >
                          Import to Review
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleImportLegacy(item.legacyId, 'archived')}
                          className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 font-bold cursor-pointer"
                        >
                          Archive
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Explicit Publish Confirmation Modal */}
      {publishTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-900">Publish Article Now?</h3>
            <p className="text-xs text-slate-600">
              Publish <strong>{publishTarget.titleHi || publishTarget.titleEn}</strong> to the live website? All existing content, banner, SEO, and source links will be preserved.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPublishTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handlePublishConfirm}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {isBusy ? 'Publishing...' : 'Confirm Publish'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-900">Delete Post Permanently?</h3>
            <p className="text-xs text-slate-600">
              Are you sure you want to delete <strong>{deleteTarget.titleHi || deleteTarget.titleEn}</strong>? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleDeleteConfirm}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
              >
                {isBusy ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

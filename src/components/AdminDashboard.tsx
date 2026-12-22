import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  Files,
  CheckCircle2,
  FileEdit,
  Clock,
  AlertTriangle,
  Archive,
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
  Import
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CmsPost, ActivityLog, SiteSettings, isPostDateExpired, formatFirestoreDate } from '../types/cms';
import {
  createCmsPost,
  deleteCmsPost,
  updateCmsPost,
  fetchActivityLogs,
  saveSiteSettings
} from '../services/firestoreService';
import { auditLegacyPosts, legacyPostToCmsDraft } from '../services/legacyReviewService';
import { AdminPostEditor } from './AdminPostEditor';

type AdminTab =
  | 'dashboard'
  | 'add-new'
  | 'all'
  | 'published'
  | 'draft'
  | 'pending'
  | 'expired'
  | 'archived'
  | 'settings';

export const AdminDashboard: React.FC = () => {
  const {
    authUser,
    isAdminAuthenticated,
    isAuthLoading,
    adminCmsPosts,
    refreshAdminPosts,
    refreshPublicPosts,
    siteSettings,
    refreshSiteSettings,
    logoutAdmin,
    setActiveView,
    showToast
  } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<CmsPost | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CmsPost | null>(null);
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
      fetchActivityLogs(25)
        .then(setLogs)
        .catch(() => setLogs([]));
    }
  }, [isAdminAuthenticated, activeTab]);

  const counts = useMemo(() => {
    const published = adminCmsPosts.filter((p) => p.publicationStatus === 'published').length;
    const draft = adminCmsPosts.filter((p) => p.publicationStatus === 'draft').length;
    const pending = adminCmsPosts.filter(
      (p) => p.publicationStatus === 'pending_verification' || p.publicationStatus === 'verified'
    ).length;
    const expired = adminCmsPosts.filter(
      (p) => p.publicationStatus === 'expired' || isPostDateExpired(p.applicationLastDate)
    ).length;
    const archived = adminCmsPosts.filter((p) => p.publicationStatus === 'archived').length;
    return {
      total: adminCmsPosts.length,
      published,
      draft,
      pending,
      expired,
      archived
    };
  }, [adminCmsPosts]);

  const filteredPosts = useMemo(() => {
    switch (activeTab) {
      case 'published':
        return adminCmsPosts.filter((p) => p.publicationStatus === 'published');
      case 'draft':
        return adminCmsPosts.filter((p) => p.publicationStatus === 'draft');
      case 'pending':
        return adminCmsPosts.filter(
          (p) => p.publicationStatus === 'pending_verification' || p.publicationStatus === 'verified'
        );
      case 'expired':
        return adminCmsPosts.filter(
          (p) => p.publicationStatus === 'expired' || isPostDateExpired(p.applicationLastDate)
        );
      case 'archived':
        return adminCmsPosts.filter((p) => p.publicationStatus === 'archived');
      default:
        return adminCmsPosts;
    }
  }, [adminCmsPosts, activeTab]);

  const legacyAudit = useMemo(() => auditLegacyPosts(adminCmsPosts), [adminCmsPosts]);
  const unimportedLegacy = legacyAudit.filter((l) => !l.alreadyImported);

  const handleRefreshAll = async () => {
    setIsBusy(true);
    await Promise.all([refreshAdminPosts(), refreshPublicPosts()]);
    if (activeTab === 'dashboard') {
      fetchActivityLogs(25).then(setLogs).catch(() => {});
    }
    setIsBusy(false);
    showToast('Synced with Firebase Firestore.');
  };

  const handleQuickStatus = async (post: CmsPost, status: CmsPost['publicationStatus']) => {
    setIsBusy(true);
    try {
      await updateCmsPost(post.id, { ...post, publicationStatus: status }, post);
      await Promise.all([refreshAdminPosts(), refreshPublicPosts()]);
      showToast(`Post marked as ${status}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsBusy(true);
    try {
      await deleteCmsPost(deleteTarget.id, deleteTarget.titleEn);
      await Promise.all([refreshAdminPosts(), refreshPublicPosts()]);
      showToast('Post deleted permanently.');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleImportLegacy = async (legacyId: string, status: 'pending_verification' | 'archived') => {
    const item = legacyAudit.find((x) => x.legacyId === legacyId);
    if (!item) return;
    setIsBusy(true);
    try {
      const draft = legacyPostToCmsDraft(item, status);
      await createCmsPost(draft);
      await refreshAdminPosts();
      showToast(`Imported to ${status === 'archived' ? 'Archived' : 'Pending Verification'} for manual review.`);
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
        <Loader2 className="w-8 h-8 text-blue-700 animate-spin" />
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'add-new', label: 'Add New Post', icon: PlusCircle },
    { id: 'all', label: 'All Posts', icon: Files, badge: counts.total },
    { id: 'published', label: 'Published Posts', icon: CheckCircle2, badge: counts.published },
    { id: 'draft', label: 'Draft Posts', icon: FileEdit, badge: counts.draft },
    { id: 'pending', label: 'Pending Verification', icon: Clock, badge: counts.pending },
    { id: 'expired', label: 'Expired Posts', icon: AlertTriangle, badge: counts.expired },
    { id: 'archived', label: 'Archived Posts', icon: Archive, badge: counts.archived },
    { id: 'settings', label: 'Website Settings', icon: Settings }
  ];

  const selectTab = (tab: AdminTab) => {
    setEditingPost(null);
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const statusBadge = (s: CmsPost['publicationStatus']) => {
    const map: Record<CmsPost['publicationStatus'], string> = {
      published: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
      draft: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200',
      pending_verification: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
      verified: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
      expired: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
      archived: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
    };
    return map[s] || map.draft;
  };

  return (
    <div className="min-h-[82vh] bg-slate-100 dark:bg-slate-950 flex flex-col lg:flex-row">
      {/* Mobile Sidebar Toggle Bar */}
      <div className="lg:hidden bg-[#071535] text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-yellow-300" />
          <span className="text-sm font-extrabold">Master Admin CMS</span>
        </div>
        <button type="button" onClick={() => setSidebarOpen((v) => !v)} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Responsive Sidebar */}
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
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !editingPost;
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
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${active ? 'bg-[#071535] text-yellow-300' : 'bg-white/10 text-blue-100'}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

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

      {/* Main Workspace */}
      <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        {activeTab === 'add-new' || editingPost ? (
          <AdminPostEditor
            existingPost={editingPost}
            onSaved={async (status) => {
              await Promise.all([refreshAdminPosts(), refreshPublicPosts()]);
              setEditingPost(null);
              setActiveTab(status === 'published' ? 'published' : status === 'draft' ? 'draft' : 'pending');
              showToast(`Post saved (${status})!`);
            }}
            onCancel={() => {
              setEditingPost(null);
              setActiveTab('all');
            }}
          />
        ) : activeTab === 'dashboard' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Dashboard</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Signed in as {authUser?.email}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleRefreshAll}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('add-new')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 text-yellow-300" />
                  <span>Add New Post</span>
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Total Posts', val: counts.total, tab: 'all' as AdminTab, color: 'text-[#0B235B] dark:text-white' },
                { label: 'Published', val: counts.published, tab: 'published' as AdminTab, color: 'text-emerald-600' },
                { label: 'Drafts', val: counts.draft, tab: 'draft' as AdminTab, color: 'text-slate-600 dark:text-slate-300' },
                { label: 'Pending Review', val: counts.pending, tab: 'pending' as AdminTab, color: 'text-amber-600' },
                { label: 'Expired', val: counts.expired, tab: 'expired' as AdminTab, color: 'text-red-600' },
                { label: 'Archived', val: counts.archived, tab: 'archived' as AdminTab, color: 'text-slate-500' }
              ].map((kpi) => (
                <button
                  key={kpi.label}
                  type="button"
                  onClick={() => selectTab(kpi.tab)}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-600 rounded-2xl p-4 text-left cursor-pointer transition-colors"
                >
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{kpi.label}</p>
                  <p className={`text-2xl font-extrabold mt-1 tabular-nums ${kpi.color}`}>{kpi.val}</p>
                </button>
              ))}
            </div>

            {/* Activity Logs */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-blue-700 dark:text-yellow-400" />
                <span>Recent Activity Logs</span>
              </h2>
              {logs.length === 0 ? (
                <p className="text-xs text-slate-500">No activity recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                  {logs.map((log) => (
                    <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{log.summary}</span>
                      <span className="text-slate-400">{log.createdAtIso || ''} · {log.action}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : activeTab === 'settings' ? (
          <form onSubmit={handleSaveSettings} className="space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Website Settings</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Changes update Header, Hero Announcement, Social Links, and Footer live from Firestore.
              </p>
            </div>
            {settingsSavedMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                {settingsSavedMsg}
              </div>
            )}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">{f.label}</label>
                  <input
                    type="text"
                    value={String((settingsForm as Record<string, unknown>)[f.key] || '')}
                    onChange={(e) => setSettingsForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              ))}
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Homepage Announcement Banner (leave blank to hide)
                </label>
                <input
                  type="text"
                  value={settingsForm.homepageAnnouncement || ''}
                  onChange={(e) => setSettingsForm((prev) => ({ ...prev, homepageAnnouncement: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Footer Disclaimer / Info
                </label>
                <textarea
                  rows={3}
                  value={settingsForm.footerText || ''}
                  onChange={(e) => setSettingsForm((prev) => ({ ...prev, footerText: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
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
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white capitalize">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
              <button
                type="button"
                onClick={() => selectTab('add-new')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-yellow-300" />
                <span>Add New Post</span>
              </button>
            </div>

            {filteredPosts.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500">
                No posts in this view yet.
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="px-4 py-3">Title</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Verification</th>
                        <th className="px-4 py-3">Updated</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredPosts.map((post) => (
                        <tr key={post.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3 max-w-xs">
                            <p className="font-bold text-slate-900 dark:text-white line-clamp-1">{post.titleEn}</p>
                            {post.applicationLastDate && (
                              <p className="text-[11px] text-slate-500">Last Date: {post.applicationLastDate}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{post.category}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-md font-bold ${statusBadge(post.publicationStatus)}`}>
                              {post.publicationStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{post.verificationStatus}</td>
                          <td className="px-4 py-3 text-slate-500">{formatFirestoreDate(post.updatedAt)}</td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                            <button
                              type="button"
                              onClick={() => setEditingPost(post)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Edit
                            </button>
                            {post.publicationStatus === 'published' ? (
                              <button
                                type="button"
                                onClick={() => handleQuickStatus(post, 'draft')}
                                className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold cursor-pointer"
                              >
                                Unpublish
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleQuickStatus(post, 'archived')}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold cursor-pointer"
                              >
                                Archive
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(post)}
                              className="inline-flex items-center p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950 cursor-pointer"
                              aria-label="Delete post"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Legacy Content Cleanup & Review Queue (shown in Pending Verification tab) */}
            {activeTab === 'pending' && unimportedLegacy.length > 0 && (
              <section className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 rounded-2xl p-5 space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Import className="w-4 h-4 text-amber-600" />
                    <span>Legacy Content Review Queue ({unimportedLegacy.length} older repo items)</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Existing repository items are never auto-verified or auto-published. Review flags below and import any item you want to verify or archive.
                  </p>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
                  {unimportedLegacy.slice(0, 25).map((item) => (
                    <div key={item.legacyId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.post.titleEn}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {item.flags.map((flag) => (
                            <span key={flag} className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                              {flag}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleImportLegacy(item.legacyId, 'pending_verification')}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Import to Review
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleImportLegacy(item.legacyId, 'archived')}
                          className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer"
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

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Delete Post Permanently?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Are you sure you want to delete <strong>{deleteTarget.titleEn}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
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

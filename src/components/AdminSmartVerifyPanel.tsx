import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  PauseCircle,
  XCircle,
  Edit3,
  ExternalLink,
  Eye,
  Search,
  RefreshCw,
  Loader2,
  AlertTriangle,
  FileWarning,
  Lock,
  RotateCcw,
  Send,
  X,
  ClipboardCheck,
  CheckSquare
} from 'lucide-react';
import { CmsPost, formatFirestoreDate, isSafeHttpUrl } from '../types/cms';
import { RichMarkdownArticle } from '../utils/markdownRenderer';
import {
  BulkPublishPlan,
  RetryVerificationItem,
  SOURCE_VERIFICATION_CHECKS,
  SelectivePublishResult,
  SmartReviewClassification,
  SourceCheckKey,
  SourceCheckState,
  SourceChecklistMap,
  auditPostsForRetryVerification,
  buildBulkPublishPlan,
  canApproveAsVerified,
  classifyCmsPost,
  executeSelectivePublishPlan,
  extractChecklistFromPost,
  getSmartClassificationMeta,
  isLikelyHomepageOnlyUrl
} from '../services/smartVerifyService';
import {
  movePostsToDraftBatch,
  publishVerifiedPostsChunk,
  syncRetryVerificationFlagsBatch,
  updatePostSmartReview
} from '../services/firestoreService';
import { AdminAutoReviewBar } from './AdminAutoReviewBar';

interface AdminSmartVerifyPanelProps {
  posts: CmsPost[];
  hasMoreAdminPosts: boolean;
  isLoadingMoreAdminPosts: boolean;
  onLoadMore: () => Promise<void>;
  onEditPost: (post: CmsPost) => void;
  onRefreshAll: () => Promise<void>;
  showToast: (msg: string) => void;
}

type FilterTab = 'all' | 'unreviewed' | 'verified' | 'hold' | 'incorrect' | 'published';

interface NoteModalState {
  post: CmsPost;
  target: 'hold' | 'incorrect';
  note: string;
}

interface VerifyModalState {
  post: CmsPost;
  checklist: SourceChecklistMap;
  officialSourceUrl: string;
  officialPdfUrl: string;
  note: string;
}

export const AdminSmartVerifyPanel: React.FC<AdminSmartVerifyPanelProps> = ({
  posts,
  hasMoreAdminPosts,
  isLoadingMoreAdminPosts,
  onLoadMore,
  onEditPost,
  onRefreshAll,
  showToast
}) => {
  const [searchText, setSearchText] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBusy, setIsBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Modals
  const [verifyModal, setVerifyModal] = useState<VerifyModalState | null>(null);
  const [noteModal, setNoteModal] = useState<NoteModalState | null>(null);
  const [previewPost, setPreviewPost] = useState<CmsPost | null>(null);
  const [publishPlan, setPublishPlan] = useState<BulkPublishPlan | null>(null);
  const [publishProgress, setPublishProgress] = useState<{ done: number; total: number } | null>(null);

  // Results Banners
  const [publishResult, setPublishResult] = useState<SelectivePublishResult | null>(null);
  const [retryAudit, setRetryAudit] = useState<RetryVerificationItem[] | null>(null);

  const publishedPosts = useMemo(
    () => posts.filter((p) => p.publicationStatus === 'published'),
    [posts]
  );

  const draftQueuePosts = useMemo(
    () => posts.filter((p) => p.publicationStatus !== 'published'),
    [posts]
  );

  const stats = useMemo(() => {
    const plan = buildBulkPublishPlan(posts, publishedPosts);
    return {
      totalDrafts: draftQueuePosts.length,
      verifiedReady: plan.verifiedAndReady,
      hold: plan.holdCount,
      incorrect: plan.incorrectCount,
      unreviewed: plan.unreviewedCount,
      published: publishedPosts.length,
      duplicates: plan.skippedDuplicateCount
    };
  }, [posts, draftQueuePosts.length, publishedPosts]);

  const filteredPosts = useMemo(() => {
    let list = posts;
    if (filterTab === 'published') {
      list = list.filter((p) => p.publicationStatus === 'published');
    } else if (filterTab === 'verified') {
      list = list.filter(
        (p) => p.publicationStatus !== 'published' && classifyCmsPost(p) === 'verified'
      );
    } else if (filterTab === 'hold') {
      list = list.filter(
        (p) => p.publicationStatus !== 'published' && classifyCmsPost(p) === 'hold'
      );
    } else if (filterTab === 'incorrect') {
      list = list.filter(
        (p) => p.publicationStatus !== 'published' && classifyCmsPost(p) === 'incorrect'
      );
    } else if (filterTab === 'unreviewed') {
      list = list.filter(
        (p) => p.publicationStatus !== 'published' && classifyCmsPost(p) === 'unreviewed'
      );
    }

    const q = searchText.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          (p.titleEn || '').toLowerCase().includes(q) ||
          (p.titleHi || '').toLowerCase().includes(q) ||
          (p.slug || '').toLowerCase().includes(q) ||
          (p.organizationEn || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [posts, filterTab, searchText]);

  const selectableVisible = useMemo(
    () => filteredPosts.filter((p) => p.publicationStatus !== 'published'),
    [filteredPosts]
  );

  const allVisibleSelected =
    selectableVisible.length > 0 && selectableVisible.every((p) => selectedIds.has(p.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const next = new Set(selectedIds);
      selectableVisible.forEach((p) => next.delete(p.id));
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      selectableVisible.forEach((p) => next.add(p.id));
      setSelectedIds(next);
    }
  };

  const toggleSelectOne = (postId: string) => {
    const next = new Set(selectedIds);
    if (next.has(postId)) next.delete(postId);
    else next.add(postId);
    setSelectedIds(next);
  };

  const openVerifyModal = (post: CmsPost) => {
    setErrorMsg('');
    setVerifyModal({
      post,
      checklist: extractChecklistFromPost(post),
      officialSourceUrl: post.officialSourceUrl || '',
      officialPdfUrl: post.officialPdfUrl || '',
      note: ''
    });
  };

  const setCheckValue = (key: SourceCheckKey, val: SourceCheckState) => {
    setVerifyModal((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        checklist: {
          ...prev.checklist,
          [key]: val
        }
      };
    });
  };

  const handleConfirmVerified = async () => {
    if (!verifyModal) return;
    const gate = canApproveAsVerified(verifyModal.post, verifyModal.checklist, {
      officialSourceUrl: verifyModal.officialSourceUrl,
      officialPdfUrl: verifyModal.officialPdfUrl
    });
    if (!gate.allowed) {
      setErrorMsg(gate.reasons[0] || 'Complete all mandatory checks first.');
      return;
    }

    setIsBusy(true);
    setBusyLabel('Saving VERIFIED classification...');
    setErrorMsg('');
    try {
      await updatePostSmartReview(verifyModal.post, 'verified', {
        checklist: verifyModal.checklist,
        officialSourceUrl: verifyModal.officialSourceUrl.trim(),
        officialPdfUrl: verifyModal.officialPdfUrl.trim(),
        note: verifyModal.note.trim()
      });
      await onRefreshAll();
      setVerifyModal(null);
      showToast('Post marked VERIFIED (kept in Draft until you click Publish All Verified Posts).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save verification status.');
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleSaveNoteClassification = async () => {
    if (!noteModal) return;
    setIsBusy(true);
    setBusyLabel(`Marking ${noteModal.target.toUpperCase()}...`);
    setErrorMsg('');
    try {
      await updatePostSmartReview(noteModal.post, noteModal.target, {
        note: noteModal.note.trim()
      });
      await onRefreshAll();
      setNoteModal(null);
      showToast(
        noteModal.target === 'hold'
          ? 'Post placed on HOLD and locked in Draft.'
          : 'Post marked INCORRECT and blocked from publishing.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update classification.');
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleMoveSelectedToDraft = async () => {
    const selectedPosts = posts.filter((p) => selectedIds.has(p.id));
    if (selectedPosts.length === 0) {
      showToast('Select at least one draft post first.');
      return;
    }
    setIsBusy(true);
    setBusyLabel('Moving selected posts to Draft...');
    setErrorMsg('');
    try {
      const res = await movePostsToDraftBatch(
        selectedPosts,
        'unreviewed',
        'Moved back to Draft queue via bulk selection'
      );
      await onRefreshAll();
      setSelectedIds(new Set());
      showToast(
        `Kept ${res.updatedIds.length} post(s) in Draft${res.skippedPublishedIds.length > 0 ? ` (${res.skippedPublishedIds.length} published protected)` : ''}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Batch move to Draft failed.');
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleKeepAllHoldInDraft = async () => {
    const holdPosts = draftQueuePosts.filter((p) => classifyCmsPost(p) === 'hold');
    if (holdPosts.length === 0) {
      showToast('There are currently no HOLD posts.');
      return;
    }
    setIsBusy(true);
    setBusyLabel('Locking all HOLD posts in Draft...');
    setErrorMsg('');
    try {
      const res = await movePostsToDraftBatch(
        holdPosts,
        'hold',
        'Confirmed HOLD — kept in Draft pending source verification'
      );
      await onRefreshAll();
      showToast(`Confirmed ${res.updatedIds.length} HOLD post(s) locked in Draft.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not lock HOLD posts.');
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleRetryVerification = async () => {
    const targets =
      selectedIds.size > 0
        ? posts.filter((p) => selectedIds.has(p.id) && p.publicationStatus !== 'published')
        : draftQueuePosts;
    if (targets.length === 0) {
      showToast('No draft posts to audit.');
      return;
    }
    setIsBusy(true);
    setBusyLabel('Re-auditing verification checks...');
    setErrorMsg('');
    try {
      const auditResults = auditPostsForRetryVerification(targets);
      setRetryAudit(auditResults);
      const syncRes = await syncRetryVerificationFlagsBatch(targets);
      await onRefreshAll();
      showToast(
        `Re-audited ${syncRes.auditedCount} draft post(s); updated flags on ${syncRes.flaggedCount}. No post was auto-published.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Retry verification failed.');
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const openPublishConfirmation = () => {
    setErrorMsg('');
    setPublishResult(null);
    // Compute fresh plan over all loaded posts against all already-published posts
    const plan = buildBulkPublishPlan(posts, publishedPosts);
    setPublishPlan(plan);
  };

  const handleConfirmBulkPublish = async () => {
    if (!publishPlan) return;
    if (publishPlan.willPublishCount === 0) {
      setPublishPlan(null);
      return;
    }

    setIsBusy(true);
    setBusyLabel('Publishing verified posts...');
    setErrorMsg('');
    setPublishProgress({ done: 0, total: publishPlan.postsToPublish.length });

    try {
      const result = await executeSelectivePublishPlan(
        publishPlan,
        publishVerifiedPostsChunk,
        (done, total) => setPublishProgress({ done, total })
      );
      setPublishResult(result);
      setPublishPlan(null);
      setSelectedIds(new Set());
      await onRefreshAll();
      showToast(
        `Published ${result.publishedIds.length} verified post(s). Kept ${result.keptDraftIds.length} in Draft.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Selective publish failed.');
    } finally {
      setIsBusy(false);
      setBusyLabel('');
      setPublishProgress(null);
    }
  };

  const verifyGate = verifyModal
    ? canApproveAsVerified(verifyModal.post, verifyModal.checklist, {
        officialSourceUrl: verifyModal.officialSourceUrl,
        officialPdfUrl: verifyModal.officialPdfUrl
      })
    : null;

  const evalByPostId = useMemo(() => {
    const plan = buildBulkPublishPlan(posts, publishedPosts);
    const map = new Map<string, ReturnType<typeof buildBulkPublishPlan>['items'][number]>();
    for (const item of plan.items) map.set(item.postId, item);
    return map;
  }, [posts, publishedPosts]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#0B235B]" />
            <span>Smart Verify &amp; Selective Publish</span>
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Review imported batches safely. Only <strong>VERIFIED</strong> posts passing all 8 official-source checks publish — <strong>HOLD</strong>, <strong>INCORRECT</strong>, and <strong>Unreviewed</strong> posts stay locked in Draft.
          </p>
        </div>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onRefreshAll()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
          <span>Sync Queue</span>
        </button>
      </div>

      {/* Automatic AI Review & Selective Auto-Publish Engine */}
      <AdminAutoReviewBar
        posts={posts}
        publishedPosts={publishedPosts}
        onRefreshAll={onRefreshAll}
        showToast={showToast}
      />

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Draft Queue', val: stats.totalDrafts, color: 'text-[#0B235B]', tab: 'all' as FilterTab },
          { label: 'Verified & Ready', val: stats.verifiedReady, color: 'text-emerald-700', tab: 'verified' as FilterTab },
          { label: 'HOLD (Draft)', val: stats.hold, color: 'text-amber-700', tab: 'hold' as FilterTab },
          { label: 'Incorrect (Blocked)', val: stats.incorrect, color: 'text-rose-700', tab: 'incorrect' as FilterTab },
          { label: 'Unreviewed', val: stats.unreviewed, color: 'text-slate-700', tab: 'unreviewed' as FilterTab },
          { label: 'Published (Protected)', val: stats.published, color: 'text-blue-700', tab: 'published' as FilterTab }
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => setFilterTab(card.tab)}
            className={`bg-white border rounded-2xl p-3.5 text-left transition-colors cursor-pointer shadow-xs ${
              filterTab === card.tab
                ? 'border-[#0B235B] ring-2 ring-[#0B235B]/15'
                : 'border-slate-200 hover:border-blue-400'
            }`}
          >
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">{card.label}</p>
            <p className={`text-2xl font-extrabold mt-1 tabular-nums ${card.color}`}>{card.val}</p>
          </button>
        ))}
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-start justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span className="font-semibold">{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Bulk Publish Result Banner */}
      {publishResult && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>Selective Publish Completed</span>
            </h3>
            <button
              type="button"
              onClick={() => setPublishResult(null)}
              className="text-emerald-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-bold">
            <div className="bg-white border border-emerald-200 rounded-xl px-3 py-2 text-emerald-800">
              Published: {publishResult.publishedIds.length}
            </div>
            <div className="bg-white border border-amber-200 rounded-xl px-3 py-2 text-amber-800">
              Kept in Draft: {publishResult.keptDraftIds.length}
            </div>
            <div className="bg-white border border-blue-200 rounded-xl px-3 py-2 text-blue-800">
              Protected Live: {publishResult.skippedAlreadyPublishedIds.length}
            </div>
            <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-700">
              Duplicates Skipped: {publishResult.skippedDuplicateIds.length}
            </div>
            <div className="bg-white border border-rose-200 rounded-xl px-3 py-2 text-rose-800">
              Failed: {publishResult.failed.length}
            </div>
          </div>
          {publishResult.failed.length > 0 && (
            <div className="text-[11px] text-rose-800 space-y-0.5 pt-1">
              {publishResult.failed.slice(0, 5).map((f) => (
                <p key={f.postId}>• {f.title}: {f.error}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Retry Verification Audit Summary */}
      {retryAudit && (
        <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#0B235B] flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4" />
              <span>Retry Verification Audit ({retryAudit.length} drafts scanned — nothing auto-published)</span>
            </h3>
            <button type="button" onClick={() => setRetryAudit(null)} className="text-slate-600 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto divide-y divide-blue-100 text-[11px]">
            {retryAudit.slice(0, 30).map((item) => (
              <div key={item.postId} className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-900 truncate max-w-sm">{item.title}</span>
                <span className="text-slate-700">{item.summary}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bulk Action Bar */}
      <div className="bg-[#071535] text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2 text-xs">
          <CheckSquare className="w-4 h-4 text-yellow-300 shrink-0" />
          <span className="font-bold">
            {selectedIds.size > 0
              ? `${selectedIds.size} post(s) selected`
              : `${stats.verifiedReady} verified ready to publish`}
          </span>
          {isBusy && busyLabel && (
            <span className="inline-flex items-center gap-1.5 text-yellow-200 ml-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {busyLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isBusy || stats.verifiedReady === 0}
            onClick={openPublishConfirmation}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-[#071535] text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Publish All Verified Posts ({stats.verifiedReady})</span>
          </button>

          <button
            type="button"
            disabled={isBusy || selectedIds.size === 0}
            onClick={handleMoveSelectedToDraft}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer disabled:opacity-45"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            <span>Move Selected Posts to Draft</span>
          </button>

          <button
            type="button"
            disabled={isBusy || stats.hold === 0}
            onClick={handleKeepAllHoldInDraft}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/25 hover:bg-amber-500/35 text-amber-100 border border-amber-400/40 text-xs font-bold cursor-pointer disabled:opacity-45"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Keep All HOLD Posts in Draft ({stats.hold})</span>
          </button>

          <button
            type="button"
            disabled={isBusy || draftQueuePosts.length === 0}
            onClick={handleRetryVerification}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-500/25 hover:bg-blue-500/35 text-blue-100 border border-blue-300/40 text-xs font-bold cursor-pointer disabled:opacity-45"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry Verification</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1">
          {([
            ['all', 'All'],
            ['unreviewed', 'Unreviewed'],
            ['verified', 'Verified'],
            ['hold', 'HOLD'],
            ['incorrect', 'Incorrect'],
            ['published', 'Published']
          ] as [FilterTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                filterTab === id
                  ? 'bg-[#0B235B] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:flex-none">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search title, org, slug..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
        </div>
      </div>

      {/* Review Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="px-3 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    disabled={selectableVisible.length === 0}
                    aria-label="Select all visible draft posts"
                    className="rounded border-slate-300 cursor-pointer"
                  />
                </th>
                <th className="px-3 py-3">Post &amp; Source Status</th>
                <th className="px-3 py-3">Classification</th>
                <th className="px-3 py-3">Readiness</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPosts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No posts match this filter.
                  </td>
                </tr>
              ) : (
                filteredPosts.map((post) => {
                  const isPublished = post.publicationStatus === 'published';
                  const cls: SmartReviewClassification = classifyCmsPost(post);
                  const meta = getSmartClassificationMeta(cls);
                  const evalRes = evalByPostId.get(post.id);
                  const isHomepageOnly =
                    isSafeHttpUrl(post.officialSourceUrl) &&
                    isLikelyHomepageOnlyUrl(post.officialSourceUrl) &&
                    !isSafeHttpUrl(post.officialPdfUrl);
                  const hasValidSource = isSafeHttpUrl(post.officialSourceUrl);
                  const checkedCount =
                    8 - (evalRes ? evalRes.missingChecks.length : 8);

                  return (
                    <tr
                      key={post.id}
                      className={
                        isPublished
                          ? 'bg-blue-50/30'
                          : cls === 'incorrect'
                          ? 'bg-rose-50/30'
                          : cls === 'hold'
                          ? 'bg-amber-50/25'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="px-3 py-3 align-top">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(post.id)}
                          onChange={() => toggleSelectOne(post.id)}
                          disabled={isPublished}
                          aria-label={`Select ${post.titleEn || post.titleHi}`}
                          className="rounded border-slate-300 cursor-pointer disabled:opacity-40"
                        />
                      </td>

                      <td className="px-3 py-3 align-top max-w-md">
                        <p className="font-bold text-slate-900 line-clamp-2">
                          {post.titleHi || post.titleEn}
                        </p>
                        {post.titleHi && post.titleEn && post.titleHi !== post.titleEn && (
                          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {post.titleEn}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px]">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold uppercase">
                            {post.category}
                          </span>
                          {post.applicationLastDate && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 font-semibold">
                              Last Date: {post.applicationLastDate}
                            </span>
                          )}
                          {isPublished && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">
                              <Lock className="w-2.5 h-2.5" /> LIVE (Protected)
                            </span>
                          )}
                          {isHomepageOnly && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                              <FileWarning className="w-2.5 h-2.5" /> Homepage URL Only
                            </span>
                          )}
                          {post.sourceChangedFlag && (
                            <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-900 font-bold">
                              Source Changed
                            </span>
                          )}
                          {!post.featuredImageUrl && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-semibold">
                              No Image
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <p className="text-[10px] text-slate-500 mt-1">
                          Checklist: {checkedCount}/8
                        </p>
                      </td>

                      <td className="px-3 py-3 align-top max-w-xs">
                        {isPublished ? (
                          <span className="text-[11px] font-bold text-blue-800">
                            Protected — will not be overwritten
                          </span>
                        ) : evalRes?.outcome === 'publish' ? (
                          <span className="text-[11px] font-bold text-emerald-700">
                            Ready to publish
                          </span>
                        ) : evalRes?.outcome === 'skip_duplicate' ? (
                          <span className="text-[11px] font-bold text-amber-800">
                            Skipped: {evalRes.duplicateReason}
                          </span>
                        ) : (
                          <p className="text-[11px] text-slate-600 line-clamp-2">
                            {evalRes?.reasons[0] || 'Stays in Draft until verified.'}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3 align-top text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {!isPublished && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openVerifyModal(post)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Verify &amp; Approve
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setNoteModal({ post, target: 'hold', note: '' })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                              >
                                <PauseCircle className="w-3 h-3" /> Keep in Draft
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setNoteModal({ post, target: 'incorrect', note: '' })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3 h-3" /> Mark Incorrect
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditPost(post)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold text-[11px] cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> Edit Post
                          </button>
                          {hasValidSource && (
                            <a
                              href={post.officialSourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px]"
                            >
                              <ExternalLink className="w-3 h-3" /> View Official Source
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setPreviewPost(post)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] cursor-pointer"
                          >
                            <Eye className="w-3 h-3" /> View Preview
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {hasMoreAdminPosts && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={isLoadingMoreAdminPosts}
            onClick={() => onLoadMore()}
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

      {/* 8-Point Source Verification Checklist Modal */}
      {verifyModal && verifyGate && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl my-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Official Source Verification Checklist
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                  {verifyModal.post.titleHi || verifyModal.post.titleEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVerifyModal(null)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {verifyGate.isHomepageOnly && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <div>
                  <p className="font-extrabold">Homepage-Only Source Warning</p>
                  <p className="mt-0.5">
                    This URL looks like a generic portal homepage. Do <strong>not</strong> mark VERIFIED just because the homepage opens — add the direct notification/PDF link below or confirm you verified the actual published notification notice.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Official Source URL (required https://...)
                </label>
                <input
                  type="url"
                  value={verifyModal.officialSourceUrl}
                  onChange={(e) =>
                    setVerifyModal((prev) =>
                      prev ? { ...prev, officialSourceUrl: e.target.value } : prev
                    )
                  }
                  placeholder="https://..."
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Direct Official PDF / Notice URL (recommended)
                </label>
                <input
                  type="url"
                  value={verifyModal.officialPdfUrl}
                  onChange={(e) =>
                    setVerifyModal((prev) =>
                      prev ? { ...prev, officialPdfUrl: e.target.value } : prev
                    )
                  }
                  placeholder="https://.../notice.pdf"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {SOURCE_VERIFICATION_CHECKS.map((check, idx) => {
                const state: SourceCheckState = verifyModal.checklist[check.key] || 'unconfirmed';
                return (
                  <div
                    key={check.key}
                    className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      state === 'confirmed'
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : state === 'not_applicable'
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {idx + 1}. {check.label}
                        <span className="text-slate-500 font-normal ml-1">({check.labelHi})</span>
                      </p>
                      <p className="text-[11px] text-slate-600">{check.description}</p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setCheckValue(check.key, 'confirmed')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          state === 'confirmed'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-emerald-100'
                        }`}
                      >
                        Confirmed
                      </button>
                      {check.allowNotApplicable && (
                        <button
                          type="button"
                          onClick={() => setCheckValue(check.key, 'not_applicable')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            state === 'not_applicable'
                              ? 'bg-slate-700 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          N/A
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Verification Note (optional — saved to audit history)
              </label>
              <input
                type="text"
                value={verifyModal.note}
                onChange={(e) =>
                  setVerifyModal((prev) => (prev ? { ...prev, note: e.target.value } : prev))
                }
                placeholder="e.g., Matched Advt 16/2026 PDF notice date & vacancy table"
                className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs"
              />
            </div>

            {!verifyGate.allowed && (
              <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                {verifyGate.reasons[0]} If any fact cannot be confirmed, keep this post on <strong>HOLD</strong> instead.
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setVerifyModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  const post = verifyModal.post;
                  setVerifyModal(null);
                  setNoteModal({
                    post,
                    target: 'hold',
                    note: 'Incomplete source checks — kept in Draft'
                  });
                }}
                className="px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
              >
                Keep in Draft (HOLD)
              </button>
              <button
                type="button"
                disabled={isBusy || !verifyGate.allowed}
                onClick={handleConfirmVerified}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isBusy ? 'Saving...' : 'Approve as VERIFIED (Draft Ready)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HOLD / INCORRECT Reason Modal */}
      {noteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-900">
              {noteModal.target === 'hold'
                ? 'Keep in Draft (Mark HOLD)'
                : 'Mark Post as INCORRECT'}
            </h3>
            <p className="text-xs text-slate-600 line-clamp-2">
              <strong>{noteModal.post.titleHi || noteModal.post.titleEn}</strong>
            </p>
            <textarea
              rows={3}
              value={noteModal.note}
              onChange={(e) =>
                setNoteModal((prev) => (prev ? { ...prev, note: e.target.value } : prev))
              }
              placeholder={
                noteModal.target === 'hold'
                  ? 'What is missing or uncertain? (e.g., direct PDF link, revised deadline, vacancy count)'
                  : 'Why is this post wrong/outdated/contradictory?'
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleSaveNoteClassification}
                className={`px-4 py-2 rounded-xl text-white text-xs font-extrabold cursor-pointer disabled:opacity-60 ${
                  noteModal.target === 'hold'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {isBusy
                  ? 'Saving...'
                  : noteModal.target === 'hold'
                  ? 'Save as HOLD (Draft)'
                  : 'Mark INCORRECT (Block)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Read-Only Post Preview Modal */}
      {previewPost && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl my-auto max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block px-2 py-0.5 rounded bg-[#0B235B] text-yellow-300 text-[10px] font-bold uppercase mb-1">
                  {previewPost.category} · {previewPost.publicationStatus}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {previewPost.titleHi || previewPost.titleEn}
                </h3>
                {previewPost.titleEn && previewPost.titleEn !== previewPost.titleHi && (
                  <p className="text-xs text-slate-600 mt-0.5">{previewPost.titleEn}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewPost(null)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isSafeHttpUrl(previewPost.featuredImageUrl) ? (
              <img
                src={previewPost.featuredImageUrl}
                alt={previewPost.imageAltText || previewPost.titleEn}
                className="w-full max-h-60 object-contain rounded-xl bg-slate-50 border border-slate-200"
              />
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500 text-center">
                No featured image attached yet.
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="bg-slate-50 rounded-xl p-2.5">
                <p className="text-[10px] font-bold text-slate-500">Organization</p>
                <p className="font-bold text-slate-900">{previewPost.organizationEn || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <p className="text-[10px] font-bold text-slate-500">Vacancies / Benefit</p>
                <p className="font-bold text-slate-900">{previewPost.totalVacancies || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <p className="text-[10px] font-bold text-slate-500">Last Date</p>
                <p className="font-bold text-slate-900">{previewPost.applicationLastDate || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <p className="text-[10px] font-bold text-slate-500">Start Date</p>
                <p className="font-bold text-slate-900">{previewPost.applicationStartDate || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <p className="text-[10px] font-bold text-slate-500">Fee</p>
                <p className="font-bold text-slate-900">{previewPost.applicationFee || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <p className="text-[10px] font-bold text-slate-500">Updated</p>
                <p className="font-bold text-slate-900">{formatFirestoreDate(previewPost.updatedAt) || '—'}</p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700">
              <p className="font-bold text-slate-900">Summary</p>
              <RichMarkdownArticle content={previewPost.shortSummaryHi || previewPost.shortSummaryEn || '—'} />
              {previewPost.eligibility && (
                <>
                  <p className="font-bold text-slate-900 pt-1">Eligibility</p>
                  <RichMarkdownArticle content={previewPost.eligibility} />
                </>
              )}
              {(previewPost.fullContentHi || previewPost.fullContentEn) && (
                <>
                  <p className="font-bold text-slate-900 pt-1">Article Preview</p>
                  <div className="max-h-64 overflow-y-auto p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <RichMarkdownArticle content={previewPost.fullContentHi || previewPost.fullContentEn} />
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap gap-2 text-xs pt-2 border-t border-slate-200">
              {isSafeHttpUrl(previewPost.officialSourceUrl) && (
                <a
                  href={previewPost.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B235B] text-white font-bold"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Official Source
                </a>
              )}
              {isSafeHttpUrl(previewPost.officialPdfUrl) && (
                <a
                  href={previewPost.officialPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-900 border border-blue-200 font-bold"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Official PDF
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  const p = previewPost;
                  setPreviewPost(null);
                  onEditPost(p);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 font-bold cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Post
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Publish Confirmation Modal */}
      {publishPlan && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-lg font-extrabold text-slate-900">
                Confirm Selective Bulk Publish
              </h3>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setPublishPlan(null)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-slate-500 font-bold">Total reviewed</p>
                <p className="text-xl font-extrabold text-slate-900">{publishPlan.totalReviewed}</p>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <p className="text-emerald-700 font-bold">Verified &amp; ready</p>
                <p className="text-xl font-extrabold text-emerald-800">{publishPlan.verifiedAndReady}</p>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-amber-700 font-bold">HOLD</p>
                <p className="text-xl font-extrabold text-amber-800">{publishPlan.holdCount}</p>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
                <p className="text-rose-700 font-bold">Incorrect</p>
                <p className="text-xl font-extrabold text-rose-800">{publishPlan.incorrectCount}</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-slate-600 font-bold">Unreviewed</p>
                <p className="text-xl font-extrabold text-slate-800">{publishPlan.unreviewedCount}</p>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                <p className="text-blue-700 font-bold">Already published (unchanged)</p>
                <p className="text-xl font-extrabold text-blue-900">{publishPlan.skippedAlreadyPublishedCount}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#071535] text-white text-xs space-y-1">
              <p className="flex justify-between">
                <span>Will be published:</span>
                <strong className="text-yellow-300">{publishPlan.willPublishCount} posts</strong>
              </p>
              <p className="flex justify-between">
                <span>Will remain Draft:</span>
                <strong>{publishPlan.willRemainDraftCount} posts</strong>
              </p>
              <p className="flex justify-between text-blue-200">
                <span>Duplicates skipped:</span>
                <strong>{publishPlan.skippedDuplicateCount}</strong>
              </p>
            </div>

            {publishProgress && (
              <div className="space-y-1">
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all"
                    style={{
                      width: `${Math.round((publishProgress.done / Math.max(1, publishProgress.total)) * 100)}%`
                    }}
                  />
                </div>
                <p className="text-[11px] text-slate-600 font-semibold">
                  Publishing {publishProgress.done} / {publishProgress.total}...
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setPublishPlan(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBusy || publishPlan.willPublishCount === 0}
                onClick={handleConfirmBulkPublish}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isBusy
                  ? 'Publishing...'
                  : `Confirm & Publish ${publishPlan.willPublishCount} Verified Posts`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

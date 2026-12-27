import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Download,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Info,
  ChevronDown,
  ChevronUp,
  Globe
} from 'lucide-react';
import { CmsPost, isSafeHttpUrl } from '../types/cms';
import {
  AiEngineHealth,
  autoVerifyPostWithAi,
  checkAiEngineHealth
} from '../services/aiCmsService';
import {
  AutoReviewBatchReport,
  AutoReviewItemOutcome,
  buildAutoReviewReportJson,
  clearAutoReviewCheckpoint,
  loadAutoReviewCheckpoint,
  runAutoReviewBatch,
  saveAutoReviewCheckpoint
} from '../services/autoReviewBatchService';
import {
  logAdminActivity,
  persistAutoReviewPostOutcome
} from '../services/firestoreService';
import { useApp } from '../context/AppContext';

interface AdminAutoReviewBarProps {
  posts: CmsPost[];
  publishedPosts: CmsPost[];
  onRefreshAll: () => Promise<void>;
  showToast: (msg: string) => void;
}

const OUTCOME_BADGE: Record<AutoReviewItemOutcome, { label: string; cls: string }> = {
  published: { label: 'PUBLISHED', cls: 'bg-emerald-600 text-white' },
  verified_draft: { label: 'VERIFIED (DRAFT)', cls: 'bg-emerald-100 text-emerald-900 border border-emerald-300' },
  hold_draft: { label: 'HOLD (DRAFT)', cls: 'bg-amber-100 text-amber-900 border border-amber-300' },
  incorrect_draft: { label: 'INCORRECT (DRAFT)', cls: 'bg-rose-100 text-rose-900 border border-rose-300' },
  skipped_duplicate: { label: 'DUPLICATE SKIPPED', cls: 'bg-slate-200 text-slate-800' },
  protected_live: { label: 'LIVE (PROTECTED)', cls: 'bg-blue-100 text-blue-900' },
  failed: { label: 'FAILED', cls: 'bg-red-100 text-red-900 border border-red-300' }
};

function formatEvidenceMode(mode?: string): string {
  switch (mode) {
    case 'direct_official_pdf':
      return 'Official PDF';
    case 'direct_official_page':
      return 'Official Notice Page';
    case 'search_grounded_official_source':
      return 'Search-Grounded Official Source';
    case 'homepage_only_no_matching_notice':
      return 'Homepage Only (No Matching PDF)';
    case 'inaccessible_source':
      return 'Inaccessible Source';
    case 'no_official_source':
      return 'No Official URL';
    default:
      return '—';
  }
}

export const AdminAutoReviewBar: React.FC<AdminAutoReviewBarProps> = ({
  posts,
  publishedPosts,
  onRefreshAll,
  showToast
}) => {
  const { authUser } = useApp();
  const pauseRef = useRef(false);

  const [health, setHealth] = useState<AiEngineHealth | null>(null);
  const [allowAutoPublish, setAllowAutoPublish] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [currentTitle, setCurrentTitle] = useState('');
  const [report, setReport] = useState<AutoReviewBatchReport | null>(() =>
    loadAutoReviewCheckpoint()
  );
  const [showReportDetails, setShowReportDetails] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    checkAiEngineHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const draftCount = posts.filter((p) => p.publicationStatus !== 'published').length;
  const processedSet = new Set((report?.items || []).map((i) => i.postId));
  const pendingDraftCount = posts.filter(
    (p) => p.publicationStatus !== 'published' && !processedSet.has(p.id)
  ).length;
  const failedCount = (report?.items || []).filter((i) => i.outcome === 'failed').length;

  const startBatch = async (mode: 'fresh_or_continue' | 'retry_failed') => {
    if (!authUser) {
      showToast('Please sign in as Master Admin first.');
      return;
    }
    if (draftCount === 0) {
      showToast('There are no draft posts waiting for AI review.');
      return;
    }
    if (health && !health.aiEngineAvailable) {
      setErrorMsg(
        health.aiConfigMessage ||
          'GEMINI_API_KEY is not configured on the server. Add it in Settings → Secrets before running AI Auto Review.'
      );
      return;
    }

    setErrorMsg('');
    pauseRef.current = false;
    setIsRunning(true);
    setShowReportDetails(true);

    try {
      const finalReport = await runAutoReviewBatch({
        posts,
        allPublishedPosts: publishedPosts,
        allowAutoPublish,
        actorUid: authUser.uid,
        actorEmail: authUser.email || '',
        existingReport: mode === 'retry_failed' ? report : report,
        retryFailedOnly: mode === 'retry_failed',
        delayBetweenAiCallsMs: 3500,
        verifyOne: autoVerifyPostWithAi,
        persistPost: persistAutoReviewPostOutcome,
        isPauseRequested: () => pauseRef.current,
        onProgress: (partial, title) => {
          setCurrentTitle(title);
          setReport(partial);
          saveAutoReviewCheckpoint(partial);
        },
        onLogBatchSummary: async (rep) => {
          await logAdminActivity(
            'AI_AUTO_REVIEW_BATCH',
            'post',
            `AI Auto Review processed ${rep.totalProcessed}/${rep.totalQueue}: ${rep.verifiedCount} verified, ${rep.publishedCount} published, ${rep.holdCount} HOLD, ${rep.incorrectCount} incorrect, ${rep.duplicateSkippedCount} duplicate, ${rep.failedCount} failed${rep.paused ? ' [PAUSED]' : ''}`
          );
        }
      });

      setReport(finalReport);
      saveAutoReviewCheckpoint(finalReport);
      await onRefreshAll();

      if (finalReport.paused) {
        showToast(finalReport.pausedReason || 'AI Auto Review paused safely.');
      } else {
        showToast(
          `AI Auto Review finished: ${finalReport.publishedCount} published, ${finalReport.holdCount} HOLD, ${finalReport.incorrectCount} incorrect.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI Auto Review encountered an error.');
    } finally {
      setIsRunning(false);
      setCurrentTitle('');
    }
  };

  const handlePause = () => {
    pauseRef.current = true;
    showToast('Pausing safely after the current post finishes...');
  };

  const handleClearReport = () => {
    if (isRunning) return;
    clearAutoReviewCheckpoint();
    setReport(null);
    setErrorMsg('');
    showToast('Cleared saved AI Auto Review progress report.');
  };

  const handleExportJson = () => {
    if (!report) return;
    const blob = new Blob([buildAutoReviewReportJson(report)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scheme2u-ai-auto-review-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const progressPct =
    report && report.totalQueue > 0
      ? Math.min(100, Math.round((report.totalProcessed / report.totalQueue) * 100))
      : 0;

  return (
    <section className="bg-white border-2 border-[#0B235B]/15 rounded-2xl overflow-hidden shadow-xs">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#071535] via-[#0B235B] to-[#1740A0] text-white p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-yellow-300 shrink-0" />
              <span>AI Auto Review &amp; Selective Auto-Publish</span>
            </h2>
            <p className="text-xs text-blue-100 max-w-2xl">
              Automatically checks all imported draft posts against live official government sources &amp; PDFs, classifies each as <strong>VERIFIED</strong>, <strong>HOLD</strong>, or <strong>INCORRECT</strong>, corrects factual typos backed by official evidence, and publishes <strong>only</strong> verified posts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isRunning ? (
              <>
                <button
                  type="button"
                  disabled={draftCount === 0}
                  onClick={() => startBatch('fresh_or_continue')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-[#071535] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  <span>
                    {report && report.totalProcessed > 0 && pendingDraftCount > 0
                      ? `Resume AI Auto Review (${pendingDraftCount} left)`
                      : `AI Auto Review All Posts (${draftCount})`}
                  </span>
                </button>
                {failedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => startBatch('retry_failed')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry Failed ({failedCount})</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={handlePause}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071535] text-xs font-extrabold cursor-pointer"
              >
                <Pause className="w-4 h-4" />
                <span>Pause Safely</span>
              </button>
            )}
          </div>
        </div>

        {/* Options & Honest Capability Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/15 text-[11px]">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allowAutoPublish}
              disabled={isRunning}
              onChange={(e) => setAllowAutoPublish(e.target.checked)}
              className="rounded border-white/40 cursor-pointer"
            />
            <span className="font-semibold text-blue-50">
              Auto-publish VERIFIED posts (HOLD, INCORRECT, unverified &amp; duplicates stay locked in Draft)
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold ${
                health?.aiEngineAvailable
                  ? 'bg-emerald-500/25 text-emerald-100 border border-emerald-300/30'
                  : 'bg-rose-500/30 text-rose-100 border border-rose-300/30'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              {health?.aiEngineAvailable ? `AI: ${health.model || 'Active'}` : 'AI Key Unavailable'}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold bg-emerald-500/25 text-emerald-100 border border-emerald-300/30">
              <Globe className="w-3 h-3" /> Direct Official URL/PDF Fetch: Active
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold ${
                health?.googleSearchGroundingEnabled
                  ? 'bg-emerald-500/25 text-emerald-100 border border-emerald-300/30'
                  : 'bg-amber-500/25 text-amber-100 border border-amber-300/40'
              }`}
            >
              <Info className="w-3 h-3" />
              {health?.googleSearchGroundingEnabled
                ? 'Live Google Search: Enabled'
                : 'Live Google Search: Off (Free Tier HTTP 429)'}
            </span>
          </div>
        </div>
      </div>

      {/* Honest API Limitation Notice */}
      {health && !health.googleSearchGroundingEnabled && (
        <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <p>
            <strong>Honest Live-Verification Mode:</strong> Google Search grounding is currently disabled on this Free Tier Gemini key because it returns HTTP 429. AI Auto Review still genuinely fetches and reads <strong>direct official government URLs and PDFs</strong>. Posts with <strong>only a generic homepage URL</strong> (and no matching PDF on that page) or blocked sites will automatically be placed on <strong>HOLD</strong> — never falsely marked Verified.
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="px-5 py-3 bg-rose-50 border-b border-rose-200 text-xs text-rose-900 font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Live Progress Bar & Report Summary */}
      {(isRunning || report) && (
        <div className="p-5 space-y-4">
          {isRunning && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#0B235B]">
                <span className="inline-flex items-center gap-2 truncate pr-4">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span className="truncate">
                    Checking: {currentTitle || 'Preparing next post...'}
                  </span>
                </span>
                <span className="tabular-nums shrink-0">
                  {report?.totalProcessed || 0} / {report?.totalQueue || draftCount} ({progressPct}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-[#0B235B] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {report && (
            <>
              {report.paused && report.pausedReason && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 font-semibold">
                  Paused: {report.pausedReason}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
                {[
                  { label: 'Processed', val: report.totalProcessed, cls: 'bg-slate-50 text-slate-900 border-slate-200' },
                  { label: 'Verified', val: report.verifiedCount, cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
                  { label: 'Published', val: report.publishedCount, cls: 'bg-emerald-600 text-white border-emerald-700' },
                  { label: 'HOLD (Draft)', val: report.holdCount, cls: 'bg-amber-50 text-amber-900 border-amber-200' },
                  { label: 'Incorrect', val: report.incorrectCount, cls: 'bg-rose-50 text-rose-900 border-rose-200' },
                  { label: 'Duplicates', val: report.duplicateSkippedCount, cls: 'bg-slate-100 text-slate-800 border-slate-200' },
                  { label: 'Failed', val: report.failedCount, cls: 'bg-red-50 text-red-900 border-red-200' }
                ].map((c) => (
                  <div key={c.label} className={`rounded-xl border px-3 py-2 ${c.cls}`}>
                    <p className="text-[10px] font-bold opacity-80">{c.label}</p>
                    <p className="text-lg font-extrabold tabular-nums">{c.val}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowReportDetails((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B235B] cursor-pointer"
                >
                  {showReportDetails ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>
                    {showReportDetails ? 'Hide' : 'Show'} Detailed Verification Report ({report.items.length} posts)
                  </span>
                </button>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export JSON Report
                  </button>
                  {!isRunning && (
                    <button
                      type="button"
                      onClick={handleClearReport}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-xs font-bold text-slate-700 hover:text-rose-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Clear Progress
                    </button>
                  )}
                </div>
              </div>

              {showReportDetails && report.items.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-96 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="px-3 py-2">Post</th>
                        <th className="px-3 py-2">Outcome</th>
                        <th className="px-3 py-2">Source Evidence &amp; Corrections</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.items.map((item) => {
                        const badge = OUTCOME_BADGE[item.outcome];
                        const aiLabel =
                          item.aiCalled === true
                            ? { text: 'AI Started', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' }
                            : item.aiCalled === false
                            ? { text: 'AI Not Started', cls: 'bg-slate-100 text-slate-600 border-slate-200' }
                            : null;
                        const failedAttempts = (item.fetchAttempts || []).filter((a) => !a.ok);
                        return (
                          <tr key={item.postId} className="align-top hover:bg-slate-50/70">
                            <td className="px-3 py-2.5 max-w-xs space-y-1">
                              <p className="font-bold text-slate-900 line-clamp-2">{item.title}</p>
                              <p className="text-[10px] text-slate-500">
                                {formatEvidenceMode(item.evidenceMode)}
                                {item.currentStatus && item.currentStatus !== 'unknown'
                                  ? ` · Status: ${item.currentStatus.toUpperCase()}`
                                  : ''}
                                {item.claimsCheckedCount > 0
                                  ? ` · ${item.claimsCheckedCount} claim(s)`
                                  : ''}
                              </p>
                              {aiLabel && (
                                <span
                                  className={`inline-block px-1.5 py-0.5 rounded border text-[9px] font-bold ${aiLabel.cls}`}
                                >
                                  {aiLabel.text}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap space-y-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold ${badge.cls}`}
                              >
                                {badge.label}
                              </span>
                              {item.primaryFailureCode && (
                                <p className="text-[9px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                                  {item.primaryFailureCode.toUpperCase()}
                                </p>
                              )}
                            </td>
                            <td className="px-3 py-2.5 space-y-1.5 text-[11px] text-slate-700">
                              {item.decisionReason && (
                                <p className="font-bold text-slate-900">{item.decisionReason}</p>
                              )}
                              <p>{item.explanation || item.error || '—'}</p>

                              {item.noticePagesScanned && item.noticePagesScanned.length > 0 && (
                                <p className="text-[10px] text-slate-600">
                                  <strong>Notice pages scanned:</strong> {item.noticePagesScanned.length}
                                  {item.discoveredPdfCandidatesChecked
                                    ? ` · PDF candidates checked: ${item.discoveredPdfCandidatesChecked}`
                                    : ''}
                                </p>
                              )}

                              {failedAttempts.length > 0 && (
                                <div className="space-y-0.5 rounded-lg bg-slate-50 border border-slate-200 p-2 text-[10px]">
                                  <p className="font-bold text-slate-700">Fetch Diagnosis:</p>
                                  {failedAttempts.slice(0, 4).map((fa, idx) => (
                                    <p key={idx} className="text-slate-600 break-all">
                                      <span className="font-bold text-amber-900">
                                        [{(fa.failureCode || (fa.statusCode ? `HTTP ${fa.statusCode}` : 'error')).toUpperCase()}]
                                      </span>{' '}
                                      {fa.url} — {fa.reason || 'Unavailable'}
                                    </p>
                                  ))}
                                </div>
                              )}

                              {item.claimsEvidenceSample.length > 0 && (
                                <div className="space-y-1 rounded-lg bg-emerald-50/50 border border-emerald-200/70 p-2 text-[10px]">
                                  <p className="font-bold text-slate-800">Claims Checked ({item.claimsCheckedCount}):</p>
                                  {item.claimsEvidenceSample.slice(0, 5).map((cl, idx) => (
                                    <div key={idx} className="text-slate-700 leading-snug">
                                      <span className="font-bold uppercase text-[9px] text-[#0B235B]">
                                        [{cl.status}]
                                      </span>{' '}
                                      <strong>{cl.field}:</strong>{' '}
                                      {cl.postValue ? `Post "${cl.postValue}"` : ''}
                                      {cl.officialValue ? ` vs Official "${cl.officialValue}"` : ''}
                                      {cl.pageReference ? ` (${cl.pageReference})` : ''}
                                      {cl.supportingText && (
                                        <span className="block text-slate-500 italic">
                                          &ldquo;{cl.supportingText.slice(0, 140)}&rdquo;
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}

                              {item.corrections.length > 0 && (
                                <div className="space-y-0.5 text-emerald-800 font-semibold">
                                  {item.corrections.map((c, idx) => (
                                    <p key={idx}>
                                      <CheckCircle2 className="w-3 h-3 inline mr-1" />
                                      Corrected {c.field}: &ldquo;{c.oldValue || 'empty'}&rdquo; → &ldquo;{c.newValue}&rdquo;
                                    </p>
                                  ))}
                                </div>
                              )}

                              {item.sourceUrls.length > 0 && (
                                <div className="flex flex-wrap gap-2 pt-0.5">
                                  {item.sourceUrls.slice(0, 4).map(
                                    (u) =>
                                      isSafeHttpUrl(u) && (
                                        <a
                                          key={u}
                                          href={u}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#0B235B] hover:underline"
                                        >
                                          <ExternalLink className="w-2.5 h-2.5" />
                                          {u.length > 56 ? `${u.slice(0, 56)}...` : u}
                                        </a>
                                      )
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
};

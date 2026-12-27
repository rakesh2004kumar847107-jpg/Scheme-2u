import React, { useMemo, useRef, useState } from 'react';
import {
  UploadCloud,
  Play,
  Pause,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  FileJson,
  FileSpreadsheet,
  Database,
  Trash2,
  Loader2,
  Layers,
  Filter,
  ListOrdered
} from 'lucide-react';
import {
  BulkImportArchiveSummary,
  BulkImportCheckpoint,
  BulkImportFinalReport,
  BulkImportPreparedItem,
  BulkImportProgress,
  BulkRecordStatus,
  DEFAULT_MANUAL_BATCH_SIZE,
  MAX_MANUAL_BATCH_SIZE,
  MIN_MANUAL_BATCH_SIZE,
  applyCheckpointToItems,
  clampManualBatchSize,
  clearCheckpoint,
  createInfrastructureSampleArchive,
  exportReportAsCsv,
  exportReportAsJson,
  extractArchiveRecords,
  loadCheckpoint,
  prepareImportArchive,
  runManualBatchImport,
  selectNextBatchItems
} from '../services/bulkImportService';
import { fetchExistingPostIndex } from '../services/firestoreService';
import { auditLegacyPosts, legacyPostToCmsDraft } from '../services/legacyReviewService';
import { useApp } from '../context/AppContext';

interface AdminBulkImportPanelProps {
  onImportCompleted: () => Promise<void>;
}

type TableFilter = 'all' | BulkRecordStatus;

const STATUS_BADGE: Record<BulkRecordStatus, string> = {
  ready: 'bg-blue-50 text-blue-800 border border-blue-200',
  imported: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  duplicate: 'bg-amber-50 text-amber-800 border border-amber-200',
  invalid: 'bg-red-50 text-red-800 border border-red-200',
  failed: 'bg-rose-100 text-rose-900 border border-rose-300'
};

function tierBadgeClass(tier: number): string {
  if (tier === 1) return 'bg-[#0B235B] text-yellow-300';
  if (tier === 2) return 'bg-indigo-100 text-indigo-900';
  if (tier <= 4) return 'bg-blue-100 text-blue-900';
  if (tier <= 7) return 'bg-emerald-50 text-emerald-800 border border-emerald-200';
  if (tier === 8) return 'bg-slate-200 text-slate-800';
  return 'bg-slate-100 text-slate-600 border border-slate-200';
}

export const AdminBulkImportPanel: React.FC<AdminBulkImportPanelProps> = ({
  onImportCompleted
}) => {
  const { adminCmsPosts, showToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pauseRequestedRef = useRef(false);

  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [rawRecords, setRawRecords] = useState<unknown[] | null>(null);
  const [items, setItems] = useState<BulkImportPreparedItem[]>([]);
  const [summary, setSummary] = useState<BulkImportArchiveSummary | null>(null);
  const [checkpoint, setCheckpoint] = useState<BulkImportCheckpoint | null>(null);
  const [manualBatchLimit, setManualBatchLimit] = useState<number>(DEFAULT_MANUAL_BATCH_SIZE);
  const [progress, setProgress] = useState<BulkImportProgress | null>(null);
  const [report, setReport] = useState<BulkImportFinalReport | null>(null);
  const [tableFilter, setTableFilter] = useState<TableFilter>('all');
  const [isPreparing, setIsPreparing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const prepareLoadedRecords = async (records: unknown[], label: string) => {
    setErrorMsg('');
    setReport(null);
    setProgress(null);
    setIsPreparing(true);
    try {
      const existingIndex = await fetchExistingPostIndex(5000);
      const prepared = await prepareImportArchive(records, existingIndex, {
        manualBatchLimit
      });
      const savedCp = loadCheckpoint(prepared.summary.archiveSignature);
      const syncedItems = applyCheckpointToItems(prepared.items, savedCp);
      const alreadyImported = syncedItems.filter((i) => i.status === 'imported').length;
      const readyLeft = syncedItems.filter((i) => i.status === 'ready').length;

      setRawRecords(records);
      setSourceLabel(`${label} (scanned ${existingIndex.totalScanned} DB posts)`);
      setItems(syncedItems);
      setCheckpoint(savedCp);
      setSummary({
        ...prepared.summary,
        alreadyImported,
        readyToImport: readyLeft
      });

      if (savedCp && alreadyImported > 0) {
        showToast(
          `Loaded & prioritized ${prepared.summary.total} records. Restored checkpoint: ${alreadyImported} already imported, ${readyLeft} remaining.`
        );
      } else {
        showToast(
          `Loaded & sorted ${prepared.summary.total} records by Bihar priority: ${readyLeft} eligible, ${prepared.summary.skippedDuplicates} duplicates, ${prepared.summary.invalid} invalid. Ready for manual batch import.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to validate archive against Firestore index.');
    } finally {
      setIsPreparing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      if (file.size > 25 * 1024 * 1024) {
        throw new Error('Archive JSON file exceeds the 25 MB browser safety limit.');
      }
      const text = await file.text();
      const parsed = JSON.parse(text);
      const records = extractArchiveRecords(parsed);
      await prepareLoadedRecords(records, `File: ${file.name}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid JSON archive file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLoadLegacyQueue = async () => {
    const legacyAudit = auditLegacyPosts(adminCmsPosts);
    const records = legacyAudit.map((entry) => ({
      ...legacyPostToCmsDraft(entry, 'pending_verification'),
      publicationStatus: 'draft',
      verificationStatus: 'unverified'
    }));
    await prepareLoadedRecords(records, `Legacy Repo Queue (${records.length} items)`);
  };

  const handleLoadSampleArchive = async () => {
    const sample = createInfrastructureSampleArchive();
    await prepareLoadedRecords(sample, '3-Item Infrastructure Test Sample (Not real 2026 data)');
  };

  const handleBatchAction = async (mode: 'next_batch' | 'resume_batch' | 'retry_failed') => {
    if (!summary || items.length === 0) return;
    setErrorMsg('');
    setIsRunning(true);
    pauseRequestedRef.current = false;

    try {
      const safeLimit = clampManualBatchSize(manualBatchLimit);
      const result = await runManualBatchImport({
        items,
        archiveSignature: summary.archiveSignature,
        mode,
        manualBatchLimit: safeLimit,
        internalBatchSize: summary.recommendedBatchSize,
        shouldPause: () => pauseRequestedRef.current,
        onProgress: (p) => setProgress(p),
        onItemsUpdated: (updated) => setItems(updated)
      });

      setItems(result.items);
      setReport(result.report);
      const freshCp = loadCheckpoint(summary.archiveSignature);
      setCheckpoint(freshCp);
      await onImportCompleted();

      if (result.report.status === 'completed') {
        showToast(
          `Archive complete! ${result.report.importedCount} total posts imported as Draft + Unverified.`
        );
      } else if (result.report.status === 'batch_completed') {
        showToast(
          `Batch #${result.report.batchNumber} complete (${result.report.batchImportedCount} drafts). Stopped safely for manual review.`
        );
      } else if (result.report.status === 'paused') {
        showToast(
          `Batch #${result.report.batchNumber} paused safely. Resume anytime to finish this batch.`
        );
      } else {
        showToast(`Import halted: ${result.report.haltReason || 'non-retryable error'}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bulk import failed unexpectedly.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleClearCheckpoint = () => {
    clearCheckpoint();
    setCheckpoint(null);
    setReport(null);
    setProgress(null);
    if (rawRecords) {
      prepareLoadedRecords(rawRecords, sourceLabel.split(' (scanned')[0]);
    } else {
      showToast('Saved bulk import checkpoint cleared.');
    }
  };

  const hasPausedCurrentBatch = Boolean(
    checkpoint?.activeBatchIds && checkpoint.activeBatchIds.length > 0
  );

  const nextBatchPreview = useMemo(() => {
    if (items.length === 0) return [];
    return selectNextBatchItems(
      items,
      manualBatchLimit,
      hasPausedCurrentBatch ? checkpoint?.activeBatchIds : null
    );
  }, [items, manualBatchLimit, hasPausedCurrentBatch, checkpoint]);

  const liveCounts = useMemo(() => {
    const total = items.length;
    const totalAlreadyImported = items.filter((i) => i.status === 'imported').length;
    const remainingEligible = items.filter((i) => i.status === 'ready').length;
    const duplicates = items.filter((i) => i.status === 'duplicate').length;
    const invalid = items.filter((i) => i.status === 'invalid').length;
    const failed = items.filter((i) => i.status === 'failed').length;
    const totalTarget = totalAlreadyImported + remainingEligible + failed;
    const progressPct =
      totalTarget === 0 ? 0 : Math.min(100, Math.round((totalAlreadyImported / totalTarget) * 100));
    const currentBatchNumber =
      isRunning && progress
        ? progress.batchNumber
        : hasPausedCurrentBatch && checkpoint?.activeBatchNumber
        ? checkpoint.activeBatchNumber
        : (checkpoint?.completedBatchCount || 0) + (remainingEligible > 0 ? 1 : 0);
    const batchImportedSuccessfully = report?.batchImportedCount ?? progress?.batchImportedCount ?? 0;

    return {
      total,
      totalAlreadyImported,
      remainingEligible,
      currentBatchNumber,
      nextBatchCount: nextBatchPreview.length,
      batchImportedSuccessfully,
      duplicates,
      invalid,
      failed,
      progressPct
    };
  }, [items, nextBatchPreview.length, isRunning, progress, hasPausedCurrentBatch, checkpoint, report]);

  const filteredItems = useMemo(() => {
    if (tableFilter === 'all') return items;
    return items.filter((i) => i.status === tableFilter);
  }, [items, tableFilter]);

  const importButtonLabel = useMemo(() => {
    if (liveCounts.remainingEligible === 0) return 'All Eligible Posts Imported';
    if (liveCounts.nextBatchCount < MIN_MANUAL_BATCH_SIZE) {
      return `Import Final ${liveCounts.nextBatchCount} Post${liveCounts.nextBatchCount === 1 ? '' : 's'} (Batch #${liveCounts.currentBatchNumber})`;
    }
    return `Import Next ${liveCounts.nextBatchCount} Posts (Batch #${liveCounts.currentBatchNumber})`;
  }, [liveCounts]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Manual Batch Bulk Import</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Upload your archive → auto-sorted by Bihar priority → import 50–60 drafts per click → review, add images &amp; publish manually.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>Strict Draft + Unverified Lock (Max {MAX_MANUAL_BATCH_SIZE}/click)</span>
        </div>
      </div>

      {/* Archive Source Loaders */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Database className="w-4 h-4 text-[#0B235B]" />
            <span>1. Load Archive (Nothing Auto-Imports on Upload)</span>
          </h2>
          {sourceLabel && (
            <span className="text-[11px] font-semibold text-slate-500">{sourceLabel}</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-[#0B235B]/30 bg-blue-50/40 hover:bg-blue-50 text-xs font-extrabold text-[#0B235B] cursor-pointer transition-colors">
            <UploadCloud className="w-4 h-4 shrink-0" />
            <span>Upload Archive JSON</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileUpload}
              disabled={isPreparing || isRunning}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            disabled={isPreparing || isRunning}
            onClick={handleLoadLegacyQueue}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-50"
          >
            <Layers className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Load Legacy Repo Queue</span>
          </button>

          <button
            type="button"
            disabled={isPreparing || isRunning}
            onClick={handleLoadSampleArchive}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-50"
          >
            <FileJson className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Load 3-Item Test Sample</span>
          </button>
        </div>

        {isPreparing && (
          <div className="flex items-center gap-2 text-xs font-bold text-[#0B235B] bg-blue-50 border border-blue-200 rounded-xl px-3.5 py-2.5">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Scanning Firestore, sorting by Bihar priority, and checking SHA-256 duplicates...</span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2 text-xs font-bold text-red-800 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Dashboard Metrics & Manual Batch Controls */}
      {summary && (
        <>
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Total Archive Posts', val: liveCounts.total, cls: 'text-[#0B235B]' },
              { label: 'Total Already Imported', val: liveCounts.totalAlreadyImported, cls: 'text-emerald-700' },
              { label: 'Remaining Eligible', val: liveCounts.remainingEligible, cls: 'text-indigo-700' },
              { label: 'Current Batch Number', val: liveCounts.currentBatchNumber > 0 ? `#${liveCounts.currentBatchNumber}` : '—', cls: 'text-slate-900' },
              { label: 'Ready in Next Batch', val: liveCounts.nextBatchCount, cls: 'text-blue-700' },
              { label: 'Imported (This Batch)', val: liveCounts.batchImportedSuccessfully, cls: 'text-emerald-800' },
              { label: 'Duplicates Skipped', val: liveCounts.duplicates, cls: 'text-amber-800' },
              { label: 'Failed Posts', val: liveCounts.failed, cls: 'text-rose-800' },
              { label: 'Invalid Rejected', val: liveCounts.invalid, cls: 'text-red-700' },
              { label: 'Overall Progress', val: `${liveCounts.progressPct}%`, cls: 'text-[#0B235B]' }
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs"
              >
                <p className="text-[11px] font-bold text-slate-500">{kpi.label}</p>
                <p className={`text-xl font-extrabold mt-1 tabular-nums ${kpi.cls}`}>{kpi.val}</p>
              </div>
            ))}
          </section>

          <p className="text-[11px] text-slate-500 -mt-2">
            Internal Firestore safety batch size: <strong>{summary.recommendedBatchSize} docs/commit</strong> (sequential, automatic within the selected manual batch).
            Every post is locked to <strong>publicationStatus = &quot;draft&quot;</strong> and <strong>verificationStatus = &quot;unverified&quot;</strong>.
          </p>

          {/* Batch Controls Card */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                <span className="text-slate-800">
                  {progress?.lastMessage ||
                    (hasPausedCurrentBatch
                      ? `Batch #${checkpoint?.activeBatchNumber || 1} is paused with ${nextBatchPreview.length} post(s) remaining. Click Resume to finish only this batch.`
                      : liveCounts.remainingEligible > 0
                      ? `Ready to import Batch #${liveCounts.currentBatchNumber} (${liveCounts.nextBatchCount} prioritized post${liveCounts.nextBatchCount === 1 ? '' : 's'}).`
                      : 'All eligible archive posts have been imported as Draft + Unverified.')}
                </span>
                <span className="text-[#0B235B] tabular-nums">{liveCounts.progressPct}%</span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                <div
                  className="h-full bg-[#0B235B] transition-all duration-300"
                  style={{ width: `${liveCounts.progressPct}%` }}
                />
              </div>
            </div>

            {progress?.phase === 'halted' && progress.haltReason && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-900">
                Batch halted safely: {progress.haltReason}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Target Selector (strictly 50-60) */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
                <span>Batch Limit:</span>
                <select
                  aria-label="Manual batch limit"
                  value={manualBatchLimit}
                  disabled={isRunning || hasPausedCurrentBatch}
                  onChange={(e) => setManualBatchLimit(clampManualBatchSize(Number(e.target.value)))}
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-extrabold text-[#0B235B] cursor-pointer disabled:opacity-50"
                >
                  <option value={50}>50 posts</option>
                  <option value={55}>55 posts</option>
                  <option value={60}>60 posts (max)</option>
                </select>
              </div>

              <button
                type="button"
                disabled={isPreparing || isRunning || !rawRecords}
                onClick={() => rawRecords && prepareLoadedRecords(rawRecords, sourceLabel.split(' (scanned')[0])}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Re-Validate</span>
              </button>

              {!isRunning ? (
                hasPausedCurrentBatch ? (
                  <button
                    type="button"
                    onClick={() => handleBatchAction('resume_batch')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                  >
                    <Play className="w-3.5 h-3.5 text-yellow-300" />
                    <span>Resume Current Batch #{checkpoint?.activeBatchNumber || 1} ({nextBatchPreview.length} left)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={liveCounts.nextBatchCount === 0}
                    onClick={() => handleBatchAction('next_batch')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    <Play className="w-3.5 h-3.5 text-yellow-300" />
                    <span>{importButtonLabel}</span>
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    pauseRequestedRef.current = true;
                    showToast('Pause requested — stopping safely after current Firestore sub-batch.');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause Current Batch</span>
                </button>
              )}

              {!isRunning && liveCounts.failed > 0 && (
                <button
                  type="button"
                  onClick={() => handleBatchAction('retry_failed')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry Failed Posts ({liveCounts.failed})</span>
                </button>
              )}

              {(checkpoint || liveCounts.totalAlreadyImported > 0) && !isRunning && (
                <button
                  type="button"
                  onClick={handleClearCheckpoint}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-red-50 text-xs font-bold text-slate-700 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset Checkpoint</span>
                </button>
              )}

              {report && (
                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => exportReportAsJson(report)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>Download JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportReportAsCsv(report)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Download CSV</span>
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Clear Batch Complete / Archive Complete Banner */}
          {report && (report.status === 'batch_completed' || report.status === 'completed') && (
            <section className="rounded-2xl p-4 sm:p-5 border bg-emerald-50 border-emerald-300 text-emerald-950 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                <span>
                  {report.status === 'completed'
                    ? `Archive Complete! All ${report.importedCount} eligible post(s) imported as Draft + Unverified.`
                    : `Batch #${report.batchNumber} Complete — Stopped Automatically for Your Manual Review`}
                </span>
              </div>
              <p className="text-xs text-emerald-900">
                {report.batchImportedCount} post(s) imported in this batch as <strong>draft + unverified</strong> (0 auto-published, 0 auto-verified).{' '}
                {report.status === 'batch_completed' && (
                  <>
                    Please go to <strong>Draft Posts</strong> to review, correct, add featured images, and publish them.
                    When ready, return here and click <strong>Import Next {Math.min(manualBatchLimit, report.remainingCount)} Posts</strong> ({report.remainingCount} remaining).
                  </>
                )}
                {' '}Duplicates skipped: {report.skippedDuplicates} · Failed: {report.failedCount}.
              </p>
            </section>
          )}

          {/* Dedicated Next Batch Preview */}
          {nextBatchPreview.length > 0 && (
            <section className="bg-white border border-blue-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="px-4 py-3 bg-blue-50/70 border-b border-blue-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#0B235B]">
                  <ListOrdered className="w-4 h-4 shrink-0" />
                  <span>
                    {hasPausedCurrentBatch
                      ? `Remaining Posts in Paused Batch #${checkpoint?.activeBatchNumber || 1} (${nextBatchPreview.length})`
                      : `Preview: Next Batch #${liveCounts.currentBatchNumber} (${nextBatchPreview.length} Prioritized Posts)`}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-blue-900">
                  Sorted: Bihar Jobs → Scholarships → BSEB/Exams → Universities → Schemes/DBT → RTPS/IDs → Public Services → All India
                </span>
              </div>
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="px-4 py-2">Rank</th>
                      <th className="px-4 py-2">Priority Tier</th>
                      <th className="px-4 py-2">Title &amp; Slug</th>
                      <th className="px-4 py-2">Scope / Category</th>
                      <th className="px-4 py-2">Import Lock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {nextBatchPreview.map((it, idx) => (
                      <tr key={`preview-${it.id}`} className="hover:bg-blue-50/30">
                        <td className="px-4 py-2 font-bold text-slate-600 tabular-nums">{idx + 1}</td>
                        <td className="px-4 py-2 whitespace-nowrap">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold ${tierBadgeClass(it.priorityTier)}`}>
                            {it.priorityLabel}
                          </span>
                        </td>
                        <td className="px-4 py-2 max-w-sm">
                          <p className="font-bold text-slate-900 line-clamp-1">{it.title}</p>
                          <p className="text-[10px] text-slate-500 truncate">{it.slug}</p>
                        </td>
                        <td className="px-4 py-2 text-slate-700 whitespace-nowrap">
                          {it.stateScope} · {it.category}
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-[10px] font-bold text-amber-800">
                          draft + unverified
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Full Archive Inspection Table */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <Filter className="w-3.5 h-3.5 text-[#0B235B]" />
                <span>Full Archive Queue ({filteredItems.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'ready', 'imported', 'duplicate', 'invalid', 'failed'] as TableFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTableFilter(f)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                      tableFilter === f
                        ? 'bg-[#0B235B] text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="px-4 py-2.5">Priority</th>
                    <th className="px-4 py-2.5">Title &amp; Slug</th>
                    <th className="px-4 py-2.5">Scope / Category</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Notes / Rejection Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.slice(0, 250).map((it) => (
                    <tr key={`${it.rowIndex}-${it.id}`} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold ${tierBadgeClass(it.priorityTier)}`}>
                          T{it.priorityTier}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 max-w-xs">
                        <p className="font-bold text-slate-900 line-clamp-1">{it.title}</p>
                        <p className="text-[10px] text-slate-500 truncate">{it.slug || it.id}</p>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 font-medium whitespace-nowrap">
                        {it.stateScope} · {it.category}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${STATUS_BADGE[it.status]}`}>
                          {it.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[11px] text-slate-600 max-w-md">
                        {it.errorMessage ? (
                          <span className="text-rose-700 font-semibold">{it.errorMessage}</span>
                        ) : it.reasons.length > 0 ? (
                          it.reasons.join(' • ')
                        ) : (
                          <span className="text-slate-400">Draft/Unverified lock ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No records match this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {filteredItems.length > 250 && (
              <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500">
                Showing first 250 of {filteredItems.length} rows. Download JSON/CSV for the complete report.
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

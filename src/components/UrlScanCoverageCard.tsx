import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  FileText,
  Table2,
  List,
  Layers,
  BookOpen,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldAlert
} from 'lucide-react';
import type {
  AutoSourceScanReport,
  AutoSourceCoverageItem,
  AutoExtractionStatus,
  AutoFourStagePipelineStatus,
  AutoArticleCoverageReport,
  AutoMissingInfoCategorized
} from '../services/autoPublishService';

interface UrlScanCoverageCardProps {
  scanReport?: AutoSourceScanReport;
  coverageItems?: AutoSourceCoverageItem[];
  fourStageStatus?: AutoFourStagePipelineStatus;
  articleCoverageReport?: AutoArticleCoverageReport;
  missingCategorized?: AutoMissingInfoCategorized;
  chunksProcessed?: number;
  chunksSentToAi?: number;
  promptTruncated?: boolean;
  onRescan?: () => void;
  isRescanning?: boolean;
  defaultShowAll?: boolean;
}

function resolveExtractionStatus(
  item: AutoSourceCoverageItem,
  scanStatus: AutoSourceScanReport['scanStatus']
): AutoExtractionStatus {
  if (item.extractionStatus) return item.extractionStatus;
  if (item.status === 'Included') return 'Successfully Extracted';
  if (item.status === 'Missing') return 'Not Extracted';
  if (item.status === 'Unverified') {
    return scanStatus !== 'COMPLETE' ? 'Partially Extracted' : 'Unable to Verify';
  }
  return scanStatus !== 'COMPLETE' ? 'Unable to Verify' : 'Not Available in Source';
}

function getStatusBadgeClass(status: AutoExtractionStatus): string {
  switch (status) {
    case 'Successfully Extracted':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'Partially Extracted':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'Not Extracted':
      return 'bg-red-100 text-red-900 border-red-300';
    case 'Unable to Verify':
      return 'bg-orange-100 text-orange-900 border-orange-300';
    case 'Not Available in Source':
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
}

function getStatusIcon(status: AutoExtractionStatus) {
  switch (status) {
    case 'Successfully Extracted':
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />;
    case 'Partially Extracted':
      return <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />;
    case 'Not Extracted':
      return <XCircle className="w-3.5 h-3.5 text-red-700 shrink-0" />;
    case 'Unable to Verify':
      return <ShieldAlert className="w-3.5 h-3.5 text-orange-700 shrink-0" />;
    case 'Not Available in Source':
    default:
      return <HelpCircle className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
  }
}

function getStatusHindiExplain(status: AutoExtractionStatus): string {
  switch (status) {
    case 'Successfully Extracted':
      return 'सफलतापूर्वक पढ़ी गई';
    case 'Partially Extracted':
      return 'अधूरी / आंशिक मिली';
    case 'Not Extracted':
      return 'Source में थी लेकिन Scan में छूट गई';
    case 'Unable to Verify':
      return 'Scan अधूरा / सत्यापित नहीं हो सकी';
    case 'Not Available in Source':
    default:
      return 'Source में मौजूद नहीं';
  }
}

export const UrlScanCoverageCard: React.FC<UrlScanCoverageCardProps> = ({
  scanReport,
  coverageItems = [],
  fourStageStatus,
  articleCoverageReport,
  missingCategorized,
  chunksProcessed,
  chunksSentToAi,
  promptTruncated,
  onRescan,
  isRescanning = false,
  defaultShowAll = false
}) => {
  const [showAllChecked, setShowAllChecked] = useState(defaultShowAll);
  const [showFactLedger, setShowFactLedger] = useState(false);

  if (!scanReport && coverageItems.length === 0 && !fourStageStatus) return null;

  const scanStatus = scanReport?.scanStatus || 'PARTIAL';
  const sectionsTotal =
    typeof scanReport?.sectionsTotal === 'number'
      ? scanReport.sectionsTotal
      : scanReport?.headingsCount ?? 0;
  const sectionsRead =
    typeof scanReport?.sectionsRead === 'number'
      ? scanReport.sectionsRead
      : scanStatus === 'COMPLETE'
      ? sectionsTotal
      : Math.max(0, sectionsTotal - (scanReport?.expandableSectionsCount || 0));
  const sectionsUnread =
    typeof scanReport?.sectionsUnread === 'number'
      ? scanReport.sectionsUnread
      : Math.max(0, sectionsTotal - sectionsRead);

  const tablesCount = scanReport?.tablesCount ?? 0;
  const tablesRead =
    typeof scanReport?.tablesRead === 'boolean'
      ? scanReport.tablesRead
      : tablesCount > 0 && (scanReport?.tableRowsCount ?? 0) > 0;
  const listItemsCount = scanReport?.listItemsCount ?? 0;
  const listsRead =
    typeof scanReport?.listsRead === 'boolean' ? scanReport.listsRead : listItemsCount > 0;

  const linkedPdfsAttempted =
    typeof scanReport?.linkedPdfsAttempted === 'number'
      ? scanReport.linkedPdfsAttempted
      : scanReport?.pdfsAccessedCount ?? 0;
  const linkedPdfsRead =
    typeof scanReport?.linkedPdfsRead === 'number'
      ? scanReport.linkedPdfsRead
      : scanReport?.pdfsAccessedCount ?? 0;
  const linkedPdfsFailed =
    typeof scanReport?.linkedPdfsFailed === 'number' ? scanReport.linkedPdfsFailed : 0;
  const pdfsFoundCount = scanReport?.pdfsFoundCount ?? 0;
  const linkedPdfNotes = scanReport?.linkedPdfNotes || [];
  const accessIssues = scanReport?.accessIssues || [];

  const applicableItems = coverageItems.filter((item) => item.status !== 'लागू नहीं');
  const enrichedItems = applicableItems.map((item) => ({
    ...item,
    resolvedStatus: resolveExtractionStatus(item, scanStatus)
  }));

  const extractedOkItems = enrichedItems.filter(
    (item) => item.resolvedStatus === 'Successfully Extracted'
  );
  const notExtractedItems = enrichedItems.filter(
    (item) => item.resolvedStatus === 'Not Extracted'
  );
  const partiallyExtractedItems = enrichedItems.filter(
    (item) => item.resolvedStatus === 'Partially Extracted'
  );
  const unableToVerifyItems = enrichedItems.filter(
    (item) => item.resolvedStatus === 'Unable to Verify'
  );
  const notAvailableItems = enrichedItems.filter(
    (item) => item.resolvedStatus === 'Not Available in Source'
  );
  const attentionItems = [
    ...notExtractedItems,
    ...partiallyExtractedItems,
    ...unableToVerifyItems,
    ...notAvailableItems
  ];

  // Never display 100% unless the scan is genuinely COMPLETE with zero unread/failed/missed items
  const hasAnyIncompleteFlag =
    scanStatus !== 'COMPLETE' ||
    Boolean(scanReport?.truncated) ||
    sectionsUnread > 0 ||
    linkedPdfsFailed > 0 ||
    accessIssues.length > 0 ||
    notExtractedItems.length > 0 ||
    partiallyExtractedItems.length > 0;

  let rawPercent: number;
  if (typeof scanReport?.coveragePercent === 'number') {
    rawPercent = scanReport.coveragePercent;
  } else if (scanStatus === 'FAILED') {
    rawPercent = 0;
  } else if (scanStatus === 'COMPLETE') {
    rawPercent = 100;
  } else {
    rawPercent = 65;
  }
  const coveragePercent = hasAnyIncompleteFlag
    ? Math.max(0, Math.min(95, Math.round(rawPercent)))
    : Math.max(0, Math.min(100, Math.round(rawPercent)));

  const isFullyComplete = scanStatus === 'COMPLETE' && !hasAnyIncompleteFlag && coveragePercent === 100;
  const isFailed = scanStatus === 'FAILED' || coveragePercent === 0;

  const containerTone = isFullyComplete
    ? 'bg-emerald-50/70 border-emerald-300'
    : isFailed
    ? 'bg-red-50 border-red-300'
    : 'bg-amber-50/80 border-amber-300';

  const barTone = isFullyComplete
    ? 'bg-emerald-600'
    : isFailed
    ? 'bg-red-600'
    : coveragePercent >= 70
    ? 'bg-amber-500'
    : 'bg-orange-600';

  const scanBadgeTone = isFullyComplete
    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
    : isFailed
    ? 'bg-red-100 text-red-900 border-red-300'
    : 'bg-amber-100 text-amber-900 border-amber-300';

  const scanBadgeLabel = isFullyComplete
    ? 'Complete Scan (100%)'
    : isFailed
    ? 'Scan Failed / Incomplete'
    : 'Partial Scan (अधूरा स्कैन)';

  const hasWarningDetails =
    hasAnyIncompleteFlag ||
    Boolean(scanReport?.incompleteReason) ||
    (scanReport?.missedContent?.length || 0) > 0 ||
    linkedPdfNotes.length > 0;

  return (
    <div
      className={`rounded-xl border p-3.5 sm:p-4 space-y-3.5 text-xs ${containerTone}`}
      data-testid="url-scan-coverage-card"
    >
      {/* Header: Coverage % + Status Badge + Re-scan */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-extrabold text-sm sm:text-base text-slate-900">
              URL Scan Coverage: {coveragePercent}%
            </h4>
            <span
              className={`px-2 py-0.5 rounded-md border text-[11px] font-extrabold whitespace-nowrap ${scanBadgeTone}`}
            >
              {scanBadgeLabel}
            </span>
          </div>
          {scanReport?.sourceUrl && (
            <p className="text-[11px] text-slate-600 break-all">
              Source: {scanReport.sourceUrl}
            </p>
          )}
        </div>

        {onRescan && (
          <button
            type="button"
            onClick={onRescan}
            disabled={isRescanning}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-60 text-[11px] font-extrabold text-[#0B235B] shrink-0 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRescanning ? 'animate-spin' : ''}`} />
            {isRescanning ? 'Re-scanning...' : 'Re-scan URL'}
          </button>
        )}
      </div>

      {/* 5 SEPARATE HONEST PIPELINE STATUSES (No misleading single blended percentage) */}
      {fourStageStatus && (
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${fourStageStatus.finalQualityStatus ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-2`}
          data-testid="five-stage-status-grid"
        >
          {/* 1. Page Fetch Coverage */}
          <div className={`p-2.5 rounded-lg border bg-white space-y-1 ${
            fourStageStatus.pageFetchStatus.status === 'OPENED'
              ? 'border-emerald-300'
              : fourStageStatus.pageFetchStatus.status === 'BLOCKED'
              ? 'border-amber-300'
              : 'border-red-300'
          }`}>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase">1. Page Fetch</span>
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                fourStageStatus.pageFetchStatus.status === 'OPENED'
                  ? 'bg-emerald-100 text-emerald-900'
                  : fourStageStatus.pageFetchStatus.status === 'BLOCKED'
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-red-100 text-red-900'
              }`}>
                {fourStageStatus.pageFetchStatus.status}
              </span>
            </div>
            <p className="font-extrabold text-slate-900 text-xs">{fourStageStatus.pageFetchStatus.labelHi}</p>
            <p className="text-[10px] text-slate-600 leading-snug">{fourStageStatus.pageFetchStatus.detailHi}</p>
          </div>

          {/* 2. Content Extraction Coverage */}
          <div className={`p-2.5 rounded-lg border bg-white space-y-1 ${
            fourStageStatus.contentExtractionStatus.status === 'COMPLETE'
              ? 'border-emerald-300'
              : fourStageStatus.contentExtractionStatus.status === 'PARTIAL'
              ? 'border-amber-300'
              : 'border-red-300'
          }`}>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase">2. Source Extract</span>
              <span className="font-extrabold text-xs text-slate-900">
                {fourStageStatus.contentExtractionStatus.percent}%
              </span>
            </div>
            <p className="font-extrabold text-slate-900 text-xs">{fourStageStatus.contentExtractionStatus.labelHi}</p>
            <p className="text-[10px] text-slate-600 leading-snug">
              {fourStageStatus.contentExtractionStatus.detailHi}
            </p>
            {promptTruncated && (
              <p className="text-[10px] font-bold text-red-700">
                चेतावनी: कुछ chunks AI आकार सीमा के कारण छोड़े गए।
              </p>
            )}
          </div>

          {/* 3. Important Facts Extraction */}
          <div className={`p-2.5 rounded-lg border bg-white space-y-1 ${
            fourStageStatus.factExtractionStatus.status === 'COMPLETE'
              ? 'border-emerald-300'
              : fourStageStatus.factExtractionStatus.status === 'NONE'
              ? 'border-slate-300'
              : 'border-amber-300'
          }`}>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase">3. Facts Found</span>
              <span className="font-extrabold text-xs text-slate-900">
                {fourStageStatus.factExtractionStatus.totalFacts} facts
              </span>
            </div>
            <p className="font-extrabold text-slate-900 text-xs">{fourStageStatus.factExtractionStatus.labelHi}</p>
            <p className="text-[10px] text-slate-600 leading-snug">{fourStageStatus.factExtractionStatus.detailHi}</p>
          </div>

          {/* 4. Article Content Coverage */}
          <div className={`p-2.5 rounded-lg border bg-white space-y-1 ${
            fourStageStatus.articleCoverageStatus.status === 'COMPLETE'
              ? 'border-emerald-300'
              : fourStageStatus.articleCoverageStatus.status === 'PARTIAL'
              ? 'border-amber-300'
              : 'border-red-300'
          }`}>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase">4. Article Cover</span>
              <span className="font-extrabold text-xs text-slate-900">
                {fourStageStatus.articleCoverageStatus.percent}%
              </span>
            </div>
            <p className="font-extrabold text-slate-900 text-xs">{fourStageStatus.articleCoverageStatus.labelHi}</p>
            <p className="text-[10px] text-slate-600 leading-snug">{fourStageStatus.articleCoverageStatus.detailHi}</p>
          </div>

          {/* 5. Final Quality Status */}
          {fourStageStatus.finalQualityStatus && (
            <div className={`p-2.5 rounded-lg border bg-white space-y-1 ${
              fourStageStatus.finalQualityStatus.status === 'READY_FOR_REVIEW'
                ? 'border-emerald-300'
                : fourStageStatus.finalQualityStatus.status === 'NEEDS_REVIEW'
                ? 'border-amber-300'
                : 'border-red-300'
            }`}>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase">5. Final Quality</span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                  fourStageStatus.finalQualityStatus.status === 'READY_FOR_REVIEW'
                    ? 'bg-emerald-100 text-emerald-900'
                    : fourStageStatus.finalQualityStatus.status === 'NEEDS_REVIEW'
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-red-100 text-red-900'
                }`}>
                  {fourStageStatus.finalQualityStatus.status === 'READY_FOR_REVIEW' &&
                  fourStageStatus.finalQualityStatus.publishEligible !== false
                    ? 'READY'
                    : fourStageStatus.finalQualityStatus.status === 'NEEDS_REVIEW'
                    ? 'REVIEW'
                    : 'NOT READY'}
                </span>
              </div>
              <p className="font-extrabold text-slate-900 text-xs">
                {fourStageStatus.finalQualityStatus.labelHi}
              </p>
              <p className="text-[10px] text-slate-600 leading-snug">
                {fourStageStatus.finalQualityStatus.detailHi}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Real Progress Bar */}
      <div className="space-y-1">
        <div className="w-full h-2.5 rounded-full bg-white/90 border border-slate-200 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${barTone}`}
            style={{ width: `${coveragePercent}%` }}
            role="progressbar"
            aria-valuenow={coveragePercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`URL Scan Coverage ${coveragePercent}%`}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-700 font-semibold">
          <span>
            Page Opened: <strong>{scanReport?.pageOpened ? 'YES' : 'NO'}</strong> · Chars Read:{' '}
            <strong>{(scanReport?.extractedChars || 0).toLocaleString('en-IN')}</strong>
            {typeof chunksProcessed === 'number' && chunksProcessed > 0 && (
              <>
                {' '}· Chunks Sent to AI:{' '}
                <strong>
                  {typeof chunksSentToAi === 'number' ? chunksSentToAi : chunksProcessed}/{chunksProcessed}
                </strong>
              </>
            )}
          </span>
          {enrichedItems.length > 0 && (
            <span>
              Extracted Fields: <strong>{extractedOkItems.length}</strong> / {enrichedItems.length}
            </span>
          )}
        </div>
      </div>

      {/* Real Extraction Metrics Grid (Mobile 2 cols -> Tablet 3 -> Desktop 5) */}
      {scanReport && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-0.5 min-w-0">
            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase">
              <Layers className="w-3.5 h-3.5 text-[#0B235B] shrink-0" />
              <span className="truncate">Sections</span>
            </div>
            <p className="font-extrabold text-slate-900 text-xs sm:text-sm">
              {sectionsRead} / {sectionsTotal}
            </p>
            <p className={`text-[10px] font-semibold ${sectionsUnread > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
              {sectionsUnread > 0 ? `${sectionsUnread} अधूरे / Unread` : 'सभी पढ़े गए'}
            </p>
          </div>

          <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-0.5 min-w-0">
            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase">
              <Table2 className="w-3.5 h-3.5 text-[#0B235B] shrink-0" />
              <span className="truncate">Tables</span>
            </div>
            <p className="font-extrabold text-slate-900 text-xs sm:text-sm">
              {tablesCount === 0 ? 'None' : tablesRead ? 'Read' : 'Partial / No'}
            </p>
            <p className="text-[10px] text-slate-600 font-semibold">
              {tablesCount === 0
                ? 'Source में Table नहीं'
                : `${tablesCount} Table · ${scanReport.tableRowsCount || 0} rows`}
            </p>
          </div>

          <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-0.5 min-w-0">
            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase">
              <List className="w-3.5 h-3.5 text-[#0B235B] shrink-0" />
              <span className="truncate">Lists</span>
            </div>
            <p className="font-extrabold text-slate-900 text-xs sm:text-sm">
              {listItemsCount === 0 ? 'None' : listsRead ? 'Read' : 'Not Read'}
            </p>
            <p className="text-[10px] text-slate-600 font-semibold">
              {listItemsCount === 0 ? 'Source में List नहीं' : `${listItemsCount} items`}
            </p>
          </div>

          <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-0.5 min-w-0">
            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase">
              <FileText className="w-3.5 h-3.5 text-[#0B235B] shrink-0" />
              <span className="truncate">Linked PDFs</span>
            </div>
            <p className="font-extrabold text-slate-900 text-xs sm:text-sm">
              {linkedPdfsAttempted > 0
                ? `${linkedPdfsRead} / ${linkedPdfsAttempted} Read`
                : pdfsFoundCount > 0
                ? `${pdfsFoundCount} Found`
                : 'None'}
            </p>
            <p
              className={`text-[10px] font-semibold ${
                linkedPdfsFailed > 0 ? 'text-red-700' : 'text-slate-600'
              }`}
            >
              {linkedPdfsFailed > 0
                ? `${linkedPdfsFailed} PDF पढ़ी नहीं जा सकी`
                : linkedPdfsAttempted > 0
                ? 'डॉक्यूमेंट पढ़ा गया'
                : pdfsFoundCount > 0
                ? 'लिंक मिला (Ref Only)'
                : 'कोई PDF नहीं मिली'}
            </p>
          </div>

          <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-0.5 col-span-2 sm:col-span-1 min-w-0">
            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase">
              <BookOpen className="w-3.5 h-3.5 text-[#0B235B] shrink-0" />
              <span className="truncate">Pages Read</span>
            </div>
            <p className="font-extrabold text-slate-900 text-xs sm:text-sm">
              {scanReport.paginationPagesScanned || 0} / {Math.max(1, scanReport.paginationPagesFound || 1)}
            </p>
            <p className={`text-[10px] font-semibold ${scanReport.truncated ? 'text-red-700' : 'text-slate-600'}`}>
              {scanReport.truncated ? 'Content Truncated' : `${scanReport.paragraphsCount || 0} paragraphs`}
            </p>
          </div>
        </div>
      )}

      {/* Warning Banner when scan is incomplete, unread sections exist, or site access failed */}
      {hasWarningDetails && (
        <div className="p-3 rounded-lg bg-white border border-amber-300 space-y-1.5">
          <p className="font-extrabold text-amber-950 flex items-center gap-1.5 text-[11px] sm:text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            चेतावनी: URL का कुछ हिस्सा पूरी तरह नहीं पढ़ा जा सका या कुछ जानकारी छूट गई है।
          </p>
          {scanReport?.incompleteReason && (
            <p className="text-[11px] font-bold text-red-800 break-words">
              {scanReport.incompleteReason}
            </p>
          )}
          {accessIssues.length > 0 && (
            <div className="space-y-0.5">
              <p className="text-[10px] font-extrabold text-red-900 uppercase">
                Access / Read Issues:
              </p>
              <ul className="list-disc pl-4 text-[11px] text-red-800 space-y-0.5 break-words">
                {accessIssues.map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            </div>
          )}
          {(scanReport?.missedContent?.length || 0) > 0 && (
            <ul className="list-disc pl-4 text-[11px] text-slate-700 space-y-0.5 break-words">
              {scanReport!.missedContent.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          )}
          {linkedPdfNotes.length > 0 && (
            <div className="space-y-0.5">
              <p className="text-[10px] font-extrabold text-slate-700 uppercase">
                Linked PDF / Document Status:
              </p>
              <ul className="list-disc pl-4 text-[11px] text-slate-700 space-y-0.5 break-words">
                {linkedPdfNotes.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[11px] text-slate-600 pt-0.5">
            कृपया ऊपर दिए <strong>Re-scan URL</strong> बटन से दोबारा स्कैन करें या छूटी जानकारी नीचे Edit में मैनुअल जोड़ें।
          </p>
        </div>
      )}

      {/* A / B / C Categorized Missing Information Report */}
      {missingCategorized &&
        (missingCategorized.missingInArticle.length > 0 ||
          missingCategorized.scannerUnread.length > 0 ||
          missingCategorized.notInSource.length > 0) && (
          <div className="p-3 rounded-lg bg-white border border-slate-300 space-y-2.5" data-testid="missing-abc-report">
            <h5 className="font-extrabold text-xs text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <Info className="w-4 h-4 text-[#0B235B] shrink-0" />
              Missing Information Report (A / B / C वर्गीकरण)
            </h5>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
              {/* Bucket A: Source में मौजूद, Article में छूट गई */}
              <div className="p-2.5 rounded-lg border border-red-200 bg-red-50/60 space-y-1.5">
                <p className="text-[11px] font-extrabold text-red-900">
                  A. Article में छूटी ({missingCategorized.missingInArticle.length})
                </p>
                <p className="text-[10px] text-red-800">Source में मौजूद थी लेकिन लेख में छूट गई</p>
                {missingCategorized.missingInArticle.length === 0 ? (
                  <p className="text-[10px] text-emerald-800 font-bold">कोई मुख्य जानकारी छूटी नहीं।</p>
                ) : (
                  <ul className="space-y-1 text-[10px] text-red-950 list-disc pl-3.5">
                    {missingCategorized.missingInArticle.slice(0, 10).map((it, i) => (
                      <li key={i}>
                        <strong>{it.labelHi}</strong> — {it.reasonHi}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Bucket B: Source में थी, Scanner पढ़ नहीं पाया */}
              <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/60 space-y-1.5">
                <p className="text-[11px] font-extrabold text-amber-900">
                  B. Scanner नहीं पढ़ पाया ({missingCategorized.scannerUnread.length})
                </p>
                <p className="text-[10px] text-amber-800">तकनीकी सीमा, PDF/JS गेट या अधूरा स्कैन</p>
                {missingCategorized.scannerUnread.length === 0 ? (
                  <p className="text-[10px] text-emerald-800 font-bold">Scanner ने पूरा पेज सफलतापूर्वक पढ़ा।</p>
                ) : (
                  <ul className="space-y-1 text-[10px] text-amber-950 list-disc pl-3.5">
                    {missingCategorized.scannerUnread.slice(0, 10).map((it, i) => (
                      <li key={i}>
                        <strong>{it.labelHi}</strong> — {it.reasonHi}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Bucket C: Source में उपलब्ध ही नहीं */}
              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                <p className="text-[11px] font-extrabold text-slate-800">
                  C. Source में उपलब्ध नहीं ({missingCategorized.notInSource.length})
                </p>
                <p className="text-[10px] text-slate-600">AI ने अनुमान से नहीं जोड़ा</p>
                {missingCategorized.notInSource.length === 0 ? (
                  <p className="text-[10px] text-slate-600 font-semibold">सभी प्रासंगिक सेक्शन Source में मिले।</p>
                ) : (
                  <ul className="space-y-1 text-[10px] text-slate-800 list-disc pl-3.5">
                    {missingCategorized.notInSource.slice(0, 10).map((it, i) => (
                      <li key={i}>
                        <strong>{it.labelHi}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

      {/* Fact-by-Fact Verification Ledger */}
      {articleCoverageReport && articleCoverageReport.entries.length > 0 && (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => setShowFactLedger((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#0B235B] hover:underline cursor-pointer"
          >
            {showFactLedger ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {showFactLedger
              ? 'Fact-by-Fact सत्यापन सूची छिपाएँ'
              : `Fact-by-Fact सत्यापन देखें (शामिल: ${articleCoverageReport.includedFacts}/${articleCoverageReport.totalFacts}, आंशिक: ${articleCoverageReport.partiallyIncludedFacts}, छूटे: ${articleCoverageReport.missingFacts}${articleCoverageReport.ambiguousFacts ? `, संदिग्ध: ${articleCoverageReport.ambiguousFacts}` : ''}${articleCoverageReport.conflictFacts ? `, विरोधाभास: ${articleCoverageReport.conflictFacts}` : ''}${articleCoverageReport.notApplicableFacts ? `, लागू नहीं: ${articleCoverageReport.notApplicableFacts}` : ''})`}
          </button>
          {showFactLedger && (
            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {articleCoverageReport.entries.map((fe, idx) => (
                <div key={idx} className="p-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div>
                      <span className="font-bold text-slate-900">{fe.labelHi}:</span>{' '}
                      <span className="text-slate-700 break-words">{fe.value}</span>
                    </div>
                    {(fe.sourceHeading || fe.articleSectionRefHi) && (
                      <p className="text-[10px] text-slate-500 break-words">
                        {fe.sourceHeading ? `Source: ${fe.sourceHeading}` : ''}
                        {fe.sourceHeading && fe.articleSectionRefHi ? ' · ' : ''}
                        {fe.articleSectionRefHi ? `Article: ${fe.articleSectionRefHi}` : ''}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold whitespace-nowrap border ${
                      fe.status === 'included'
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : fe.status === 'partial'
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : fe.status === 'ambiguous'
                        ? 'bg-yellow-100 text-yellow-900 border-yellow-300'
                        : fe.status === 'conflict'
                        ? 'bg-orange-100 text-orange-900 border-orange-300'
                        : fe.status === 'missing'
                        ? 'bg-red-100 text-red-900 border-red-300'
                        : 'bg-slate-100 text-slate-700 border-slate-300'
                    }`}
                  >
                    {fe.status === 'included'
                      ? 'Included'
                      : fe.status === 'partial'
                      ? 'Partial'
                      : fe.status === 'ambiguous'
                      ? 'Ambiguous'
                      : fe.status === 'conflict'
                      ? 'Conflict'
                      : fe.status === 'not_applicable'
                      ? 'Not Applicable'
                      : fe.status === 'missing'
                      ? 'Missing'
                      : 'Unverified'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MISSING / NOT EXTRACTED INFORMATION Report */}
      {!missingCategorized && attentionItems.length > 0 && (
        <div className="p-3 rounded-lg bg-white border border-red-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h5 className="font-extrabold text-xs text-red-900 uppercase tracking-wide flex items-center gap-1.5">
              <Info className="w-4 h-4 text-red-700 shrink-0" />
              MISSING / NOT EXTRACTED INFORMATION ({attentionItems.length})
            </h5>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
              {notExtractedItems.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-900 border border-red-300">
                  Not Extracted: {notExtractedItems.length}
                </span>
              )}
              {partiallyExtractedItems.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                  Partially Extracted: {partiallyExtractedItems.length}
                </span>
              )}
              {unableToVerifyItems.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-900 border border-orange-300">
                  Unable to Verify: {unableToVerifyItems.length}
                </span>
              )}
              {notAvailableItems.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300">
                  Not Available in Source: {notAvailableItems.length}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {attentionItems.map((item) => (
              <div
                key={item.key}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {getStatusIcon(item.resolvedStatus)}
                    <span className="font-bold text-slate-900 break-words">{item.labelHi}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-extrabold whitespace-nowrap ${getStatusBadgeClass(
                      item.resolvedStatus
                    )}`}
                  >
                    {item.resolvedStatus}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-700">
                  {getStatusHindiExplain(item.resolvedStatus)}
                </p>
                <p className="text-[10px] text-slate-600 leading-snug break-words">
                  {item.sourceHintHi || item.noteHi}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expandable Full Section Status Audit */}
      {enrichedItems.length > 0 && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowAllChecked((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#0B235B] hover:underline cursor-pointer"
          >
            {showAllChecked ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
            {showAllChecked
              ? `सभी जाँचे गए Sections छिपाएँ (${enrichedItems.length})`
              : `सभी जाँचे गए Sections देखें (${enrichedItems.length} — Successfully Extracted: ${extractedOkItems.length})`}
          </button>

          {showAllChecked && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {enrichedItems.map((item) => (
                <div
                  key={item.key}
                  className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {getStatusIcon(item.resolvedStatus)}
                      <span className="font-bold text-slate-900 break-words">{item.labelHi}</span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-extrabold whitespace-nowrap ${getStatusBadgeClass(
                        item.resolvedStatus
                      )}`}
                    >
                      {item.resolvedStatus}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-600 leading-snug break-words">
                    {item.noteHi}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

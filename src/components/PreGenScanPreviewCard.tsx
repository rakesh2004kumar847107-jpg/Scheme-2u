import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Zap,
  FileSearch,
  Eraser,
  Scale,
  Loader2,
  X
} from 'lucide-react';
import type { AutoUrlSourceScanSummary } from '../services/autoPublishService';
import { UrlScanCoverageCard } from './UrlScanCoverageCard';

interface PreGenScanPreviewCardProps {
  scan: AutoUrlSourceScanSummary;
  isGenerating: boolean;
  onGenerateFromScan: () => void;
  onRescan: () => void;
  onClose: () => void;
}

export const PreGenScanPreviewCard: React.FC<PreGenScanPreviewCardProps> = ({
  scan,
  isGenerating,
  onGenerateFromScan,
  onRescan,
  onClose
}) => {
  const keyFacts = scan.facts.filter((f) => f.field !== 'official_url').slice(0, 12);

  return (
    <div
      className="bg-white border-2 border-[#0B235B]/20 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 text-xs"
      data-testid="pregen-scan-preview-card"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-sm text-[#0B235B]">
              <FileSearch className="w-4 h-4 shrink-0" />
              Step 1 Complete — Source Scan Report (0 AI Tokens)
            </span>
            <span
              className={`px-2 py-0.5 rounded border text-[10px] font-extrabold ${
                scan.officialDomainConfirmed
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}
            >
              {scan.officialDomainConfirmed ? 'Official Domain Confirmed' : 'Third-Party Reference URL'}
            </span>
          </div>
          {scan.pageTitle && (
            <p className="font-bold text-slate-900 break-words">{scan.pageTitle}</p>
          )}
          <p className="text-[11px] text-slate-600 break-all">
            Chunks: <strong>{scan.chunksProcessed}</strong> · Cleaned Text:{' '}
            <strong>{scan.totalCleanedChars.toLocaleString('en-IN')}</strong> chars · PDFs Read:{' '}
            <strong>{scan.pdfsReadCount}</strong>/{scan.pdfsFoundCount} · Clean Links:{' '}
            <strong>{scan.relevantLinksCount}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isGenerating}
            onClick={onGenerateFromScan}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-yellow-300" />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5 text-yellow-300" />
                <span>Generate Scheme 2U Post</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scan preview"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Real URL Scan Coverage Card */}
      <UrlScanCoverageCard
        scanReport={scan.scanReport}
        onRescan={onRescan}
        isRescanning={isGenerating}
      />

      {/* Detected Sections Matrix */}
      {scan.sectionPreview.length > 0 && (
        <div className="space-y-2">
          <p className="font-extrabold text-slate-800 text-xs">
            Detected Source Sections ({scan.sectionPreview.length})
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {scan.sectionPreview.map((sec) => (
              <div
                key={sec.key}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1 min-w-0"
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {sec.status === 'Successfully Extracted' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    ) : sec.status === 'Partially Extracted' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    ) : (
                      <HelpCircle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className="font-bold text-slate-900 break-words">{sec.labelHi}</span>
                  </div>
                </div>
                <p className="text-[10px] font-bold text-slate-700">{sec.status}</p>
                <p className="text-[10px] text-slate-600 line-clamp-2 break-words">{sec.hintHi}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Extracted Facts Ledger + Conflicts + Branding Scrubbed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {keyFacts.length > 0 && (
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
            <p className="font-extrabold text-slate-900 text-[11px] uppercase">
              Extracted Source Facts ({keyFacts.length})
            </p>
            <ul className="space-y-1 text-[11px]">
              {keyFacts.map((f, idx) => (
                <li key={idx} className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-200/70 pb-1 last:border-b-0">
                  <span className="font-semibold text-slate-700">{f.labelHi}:</span>
                  <span className="font-extrabold text-[#0B235B] break-words">{f.value}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-2.5">
          {scan.conflicts.length > 0 && (
            <div className="p-3 rounded-xl border border-red-300 bg-red-50 space-y-1.5">
              <p className="font-extrabold text-red-900 text-[11px] flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 shrink-0" />
                Contradictory Facts Detected ({scan.conflicts.length})
              </p>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-red-800 break-words">
                {scan.conflicts.map((c, i) => (
                  <li key={i}>{c.messageHi}</li>
                ))}
              </ul>
            </div>
          )}

          {(scan.brandingReport.removedLinesCount > 0 || scan.brandingReport.removedLinksCount > 0) && (
            <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-1">
              <p className="font-extrabold text-emerald-950 text-[11px] flex items-center gap-1.5">
                <Eraser className="w-3.5 h-3.5 shrink-0" />
                Competitor Branding Removed Before Generation
              </p>
              <p className="text-[11px] text-emerald-900 break-words">
                {scan.brandingReport.removedLinesCount} promotional lines &amp;{' '}
                {scan.brandingReport.removedLinksCount} social/competitor links scrubbed
                {scan.brandingReport.removedSocialMentions.length > 0
                  ? ` (${scan.brandingReport.removedSocialMentions.join(', ')})`
                  : ''}
                {scan.brandingReport.competitorDomainFiltered
                  ? ` · Filtered domain: ${scan.brandingReport.competitorDomainFiltered}`
                  : ''}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Eraser,
  Scale
} from 'lucide-react';
import type {
  AutoFinalQualityAuditResult,
  AutoBrandingRemovalReport,
  AutoSourceConflictRecord
} from '../services/autoPublishService';

interface FinalQualityAuditCardProps {
  audit?: AutoFinalQualityAuditResult;
  brandingReport?: AutoBrandingRemovalReport;
  conflicts?: AutoSourceConflictRecord[];
  chunksProcessed?: number;
}

export const FinalQualityAuditCard: React.FC<FinalQualityAuditCardProps> = ({
  audit,
  brandingReport,
  conflicts = [],
  chunksProcessed
}) => {
  const [expanded, setExpanded] = useState(Boolean(audit && (!audit.passed || audit.warningCount > 0)));

  if (!audit) return null;

  const tone = !audit.passed
    ? 'bg-red-50 border-red-300'
    : audit.warningCount > 0
    ? 'bg-amber-50/70 border-amber-300'
    : 'bg-emerald-50/70 border-emerald-300';

  const scoreTone = !audit.passed
    ? 'bg-red-100 text-red-900 border-red-300'
    : audit.warningCount > 0
    ? 'bg-amber-100 text-amber-900 border-amber-300'
    : 'bg-emerald-100 text-emerald-900 border-emerald-300';

  return (
    <div className={`rounded-xl border p-3.5 sm:p-4 space-y-3 text-xs ${tone}`} data-testid="final-quality-audit-card">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0B235B] shrink-0" />
              Final Quality Check ({audit.score}%)
            </h4>
            <span className={`px-2 py-0.5 rounded border text-[10px] font-extrabold ${scoreTone}`}>
              {!audit.passed
                ? `${audit.blockingCount} Blocking Issues`
                : audit.warningCount > 0
                ? `${audit.warningCount} Warnings`
                : `All ${audit.checks.length} Passed`}
            </span>
          </div>
          <p className="text-[11px] font-semibold text-slate-700 break-words">{audit.summaryHi}</p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-800 cursor-pointer shrink-0"
        >
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {expanded ? 'Hide Checks' : `View All ${audit.checks.length} Checks`}
        </button>
      </div>

      {/* Compact meta chips: Chunks, Branding scrubbed, Conflicts */}
      <div className="flex flex-wrap gap-2 text-[10px] font-bold">
        {typeof chunksProcessed === 'number' && chunksProcessed > 0 && (
          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
            Chunks Processed: {chunksProcessed}
          </span>
        )}
        {brandingReport && (brandingReport.removedLinesCount > 0 || brandingReport.removedLinksCount > 0) && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-900">
            <Eraser className="w-3 h-3 shrink-0" />
            Source Branding Scrubbed: {brandingReport.removedLinesCount} lines / {brandingReport.removedLinksCount} links
            {brandingReport.removedSocialMentions.length > 0
              ? ` (${brandingReport.removedSocialMentions.slice(0, 3).join(', ')})`
              : ''}
          </span>
        )}
        {conflicts.length > 0 && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-100 border border-red-300 text-red-900">
            <Scale className="w-3 h-3 shrink-0" />
            Conflicts Detected: {conflicts.length}
          </span>
        )}
      </div>

      {expanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
          {audit.checks.map((chk) => (
            <div
              key={chk.id}
              className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1 min-w-0"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                {chk.status === 'pass' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                ) : chk.status === 'warning' ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-red-700 shrink-0" />
                )}
                <span className="font-bold text-slate-900 break-words">{chk.labelHi}</span>
              </div>
              <p className="text-[10px] text-slate-600 leading-snug break-words">{chk.detailHi}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

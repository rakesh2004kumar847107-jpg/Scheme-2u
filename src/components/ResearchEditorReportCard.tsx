import React, { useState } from 'react';
import {
  SearchCheck,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Link2
} from 'lucide-react';
import type {
  AutoAiResearchBrief,
  AutoVerifiedFactRecord,
  AutoProfessionalEditorReport
} from '../services/autoPublishService';

interface ResearchEditorReportCardProps {
  researchBrief?: AutoAiResearchBrief;
  verifiedFactLedger?: AutoVerifiedFactRecord[];
  editorReport?: AutoProfessionalEditorReport;
  reusedScannedSession?: boolean;
}

export const ResearchEditorReportCard: React.FC<ResearchEditorReportCardProps> = ({
  researchBrief,
  verifiedFactLedger = [],
  editorReport,
  reusedScannedSession
}) => {
  const [showFacts, setShowFacts] = useState(false);
  const [showSectionPlan, setShowSectionPlan] = useState(false);

  if (!researchBrief && verifiedFactLedger.length === 0 && !editorReport) return null;

  const confirmedCount =
    researchBrief?.sourceConfirmedCount ??
    verifiedFactLedger.filter((f) => f.verificationStatus === 'Source Confirmed').length;
  const unverifiedCount =
    researchBrief?.unverifiedCount ??
    verifiedFactLedger.filter((f) => f.verificationStatus === 'Unverified').length;
  const conflictingCount =
    researchBrief?.conflictingCount ??
    verifiedFactLedger.filter((f) => f.verificationStatus === 'Conflicting Information').length;

  return (
    <div
      className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 sm:p-4 space-y-3 text-xs"
      data-testid="research-editor-report-card"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <SearchCheck className="w-4 h-4 text-[#0B235B] shrink-0" />
          <h4 className="font-extrabold text-sm text-[#0B235B]">
            AI Researcher, Fact Checker &amp; Editor रिपोर्ट
          </h4>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
          {reusedScannedSession && (
            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
              Scan Data Reused (No Re-fetch)
            </span>
          )}
          {researchBrief && (
            <span className="px-2 py-0.5 rounded bg-white text-[#0B235B] border border-indigo-300">
              {researchBrief.categoryLabelHi}
            </span>
          )}
        </div>
      </div>

      {/* 3-State Fact Checker Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="p-2.5 rounded-lg bg-white border border-emerald-200 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold text-emerald-800 uppercase">Source Confirmed</p>
            <p className="text-sm font-extrabold text-emerald-900">{confirmedCount}</p>
          </div>
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
        </div>
        <div className="p-2.5 rounded-lg bg-white border border-amber-200 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold text-amber-800 uppercase">Unverified</p>
            <p className="text-sm font-extrabold text-amber-900">{unverifiedCount}</p>
          </div>
          <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
        </div>
        <div className="p-2.5 rounded-lg bg-white border border-red-200 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold text-red-800 uppercase">Conflicting Info</p>
            <p className="text-sm font-extrabold text-red-900">{conflictingCount}</p>
          </div>
          <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
        </div>
      </div>

      {/* Professional Editor Audit Summary */}
      {editorReport && (
        <div
          className={`p-3 rounded-lg border bg-white space-y-1.5 ${
            editorReport.generationIncomplete
              ? 'border-red-300'
              : editorReport.autoEditApplied
              ? 'border-emerald-300'
              : 'border-slate-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#0B235B]" />
              Professional Editor जांच व Auto-Edit
            </p>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                editorReport.generationIncomplete
                  ? 'bg-red-100 text-red-900 border-red-300'
                  : editorReport.autoEditApplied
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                  : 'bg-slate-100 text-slate-800 border-slate-300'
              }`}
            >
              {editorReport.generationIncomplete
                ? 'Incomplete AI Output'
                : editorReport.autoEditApplied
                ? 'Auto-Edited'
                : 'Checked Clean'}
            </span>
          </div>
          <p className="text-[11px] text-slate-700 font-semibold">{editorReport.autoEditNoteHi}</p>
          {editorReport.movedPdfUrlsFromProse.length > 0 && (
            <p className="text-[11px] text-[#0B235B] font-bold flex items-center gap-1">
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              लेख टेक्स्ट से {editorReport.movedPdfUrlsFromProse.length} PDF लिंक हटाकर Important Links में रखे गए।
            </p>
          )}
          {editorReport.issuesAfterRepair.length > 0 && (
            <ul className="list-disc pl-4 text-[10px] text-slate-700 space-y-0.5 pt-0.5">
              {editorReport.issuesAfterRepair.slice(0, 6).map((iss, idx) => (
                <li
                  key={idx}
                  className={
                    iss.severity === 'high'
                      ? 'text-red-800 font-bold'
                      : iss.severity === 'medium'
                      ? 'text-amber-900 font-semibold'
                      : 'text-slate-600'
                  }
                >
                  {iss.messageHi}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Expandable Dynamic Category Section Plan */}
      {researchBrief && researchBrief.sectionPlan.length > 0 && (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => setShowSectionPlan((p) => !p)}
            className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0B235B] hover:underline cursor-pointer"
          >
            {showSectionPlan ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            Category-Based Section Plan ({researchBrief.sectionPlan.filter((s) => s.presentInSource).length}/
            {researchBrief.sectionPlan.length} स्रोत में मिले)
          </button>
          {showSectionPlan && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
              {researchBrief.sectionPlan.map((sp) => (
                <div
                  key={sp.key}
                  className={`p-2 rounded border bg-white text-[10px] ${
                    sp.presentInSource ? 'border-emerald-200' : 'border-slate-200'
                  }`}
                >
                  <p className="font-bold text-slate-900">{sp.headingHi}</p>
                  <p className={sp.presentInSource ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                    {sp.presentInSource ? 'स्रोत में उपलब्ध — शामिल करें' : sp.noteHi}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Expandable 3-State Verified Facts Table */}
      {verifiedFactLedger.length > 0 && (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => setShowFacts((p) => !p)}
            className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0B235B] hover:underline cursor-pointer"
          >
            {showFacts ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            3-State Fact Checker सूची देखें ({verifiedFactLedger.length} तथ्य)
          </button>
          {showFacts && (
            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {verifiedFactLedger.map((vf, idx) => (
                <div key={idx} className="p-2 flex flex-wrap items-start justify-between gap-2 text-[11px]">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-slate-900">
                      <span className="font-bold">{vf.labelHi}:</span>{' '}
                      <span className="break-words">{vf.value}</span>
                    </p>
                    <p className="text-[10px] text-slate-500 break-all">{vf.reasonHi}</p>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold whitespace-nowrap border ${
                      vf.verificationStatus === 'Source Confirmed'
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : vf.verificationStatus === 'Conflicting Information'
                        ? 'bg-red-100 text-red-900 border-red-300'
                        : 'bg-amber-100 text-amber-900 border-amber-300'
                    }`}
                  >
                    {vf.verificationStatus}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

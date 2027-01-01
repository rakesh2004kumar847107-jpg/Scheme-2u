import React, { useState, useMemo } from 'react';
import {
  ExternalLink,
  Pencil,
  Trash2,
  Plus,
  Save,
  X,
  Check,
  AlertTriangle,
  Globe,
  FileText,
  Send,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Link2,
  Sparkles,
  UserCheck
} from 'lucide-react';
import {
  isSafeHttpUrl,
  isPdfLinkEntry,
  generateSafeLinkId,
  deriveLegacyLinkFields,
  type CmsImportantLinkEntry
} from '../types/cms';
import {
  isOfficialDomainUrl,
  normalizeLinkKey,
  detectLinkTopicMismatch
} from '../utils/markdownRenderer';

export type ImportantLinkSlotKey = 'officialWebsiteUrl' | 'officialApplicationUrl' | 'officialPdfUrl';

export interface ImportantLinksValues {
  officialWebsiteUrl: string;
  officialApplicationUrl: string;
  officialPdfUrl: string;
}

export interface ImportantLinksLabels {
  officialWebsiteUrl?: string;
  officialApplicationUrl?: string;
  officialPdfUrl?: string;
}

export interface ImportantLinksTypes {
  officialWebsiteUrl?: string;
  officialApplicationUrl?: string;
  officialPdfUrl?: string;
}

const LINK_TYPE_SUGGESTIONS = [
  'Official Website',
  'Direct Apply Online',
  'Notification PDF',
  'Application Form PDF',
  'Self Declaration PDF',
  'Syllabus PDF',
  'Exam Pattern PDF',
  'Guidelines PDF',
  'Information Brochure PDF',
  'Undertaking PDF',
  'Required Documents PDF',
  'Merit List PDF',
  'Admit Card',
  'Result',
  'Answer Key',
  'Correction Link',
  'Fee Payment Link',
  'Helpline / Contact'
];

interface ImportantLinksEditorProps {
  /** Unlimited entries array (preferred mode). */
  entries?: CmsImportantLinkEntry[];
  onChangeEntries?: (nextEntries: CmsImportantLinkEntry[]) => void;
  /** Legacy 3-slot props kept for backward compatibility. */
  values?: ImportantLinksValues;
  labels?: ImportantLinksLabels;
  types?: ImportantLinksTypes;
  onChange?: (
    nextValues: ImportantLinksValues,
    nextLabels?: ImportantLinksLabels,
    nextTypes?: ImportantLinksTypes
  ) => void;
  topicTitle?: string;
  onSaveChanges?: (
    nextValues: ImportantLinksValues,
    nextLabels?: ImportantLinksLabels,
    nextTypes?: ImportantLinksTypes,
    nextEntries?: CmsImportantLinkEntry[]
  ) => Promise<void> | void;
  isSaving?: boolean;
  manuallyEdited?: boolean;
  compact?: boolean;
  headingHi?: string;
}

function buildEntriesFromLegacyProps(
  values?: ImportantLinksValues,
  labels?: ImportantLinksLabels,
  types?: ImportantLinksTypes
): CmsImportantLinkEntry[] {
  if (!values) return [];
  const out: CmsImportantLinkEntry[] = [];
  const push = (
    url: string,
    id: string,
    label: string,
    type: string,
    isDirectPdf: boolean
  ) => {
    const clean = (url || '').trim();
    if (!clean) return;
    out.push({
      id,
      label,
      type,
      url: clean,
      origin: 'ai',
      isDirectPdf,
      order: out.length
    });
  };
  push(
    values.officialWebsiteUrl,
    'legacy_official_website',
    labels?.officialWebsiteUrl || 'आधिकारिक वेबसाइट (Official Website)',
    types?.officialWebsiteUrl || 'Official Website',
    false
  );
  push(
    values.officialApplicationUrl,
    'legacy_apply_online',
    labels?.officialApplicationUrl || 'डायरेक्ट ऑनलाइन आवेदन (Apply Online)',
    types?.officialApplicationUrl || 'Direct Apply Online',
    false
  );
  push(
    values.officialPdfUrl,
    'legacy_notification_pdf',
    labels?.officialPdfUrl || 'नोटिफिकेशन / गाइडलाइन्स PDF',
    types?.officialPdfUrl || 'Notification PDF',
    true
  );
  return out;
}

function buildLegacyFromEntries(entries: CmsImportantLinkEntry[]): {
  values: ImportantLinksValues;
  labels: ImportantLinksLabels;
  types: ImportantLinksTypes;
} {
  const derived = deriveLegacyLinkFields(entries);
  const firstWeb = entries.find((e) => e.url.trim() === derived.officialWebsiteUrl);
  const firstApp = entries.find((e) => e.url.trim() === derived.officialApplicationUrl);
  const firstPdf = entries.find((e) => e.url.trim() === derived.officialPdfUrl);
  return {
    values: derived,
    labels: {
      officialWebsiteUrl: firstWeb?.label,
      officialApplicationUrl: firstApp?.label,
      officialPdfUrl: firstPdf?.label
    },
    types: {
      officialWebsiteUrl: firstWeb?.type,
      officialApplicationUrl: firstApp?.type,
      officialPdfUrl: firstPdf?.type
    }
  };
}

function getTypeIcon(entry: { type?: string; url?: string; isDirectPdf?: boolean }) {
  const isPdf = isPdfLinkEntry(entry);
  if (isPdf) return <FileText className="w-3.5 h-3.5 shrink-0" />;
  const lower = (entry.type || '').toLowerCase();
  if (/official\s*website|website|पोर्टल|वेबसाइट/.test(lower)) {
    return <Globe className="w-3.5 h-3.5 shrink-0" />;
  }
  if (/apply|registration|आवेदन|admit|result|answer/.test(lower)) {
    return <Send className="w-3.5 h-3.5 shrink-0" />;
  }
  return <Link2 className="w-3.5 h-3.5 shrink-0" />;
}

function getTypeBadgeStyle(entry: { type?: string; url?: string; isDirectPdf?: boolean }): string {
  if (isPdfLinkEntry(entry)) return 'bg-red-50 text-red-800 border-red-200';
  const lower = (entry.type || '').toLowerCase();
  if (/official\s*website|website|पोर्टल|वेबसाइट/.test(lower)) {
    return 'bg-blue-50 text-[#0B235B] border-blue-200';
  }
  if (/apply|registration|आवेदन/.test(lower)) {
    return 'bg-[#0B235B] text-[#FACC15] border-[#0B235B]';
  }
  return 'bg-indigo-50 text-indigo-900 border-indigo-200';
}

export const ImportantLinksEditor: React.FC<ImportantLinksEditorProps> = ({
  entries: propEntries,
  onChangeEntries,
  values,
  labels,
  types,
  topicTitle,
  onChange,
  onSaveChanges,
  isSaving = false,
  manuallyEdited = false,
  compact = false,
  headingHi = 'Unlimited Important Links एडिटर (Manual Add / Edit / Delete)'
}) => {
  // Use controlled unlimited entries when supplied; fallback to legacy 3-slot props cleanly
  const currentEntries: CmsImportantLinkEntry[] = useMemo(() => {
    if (Array.isArray(propEntries)) {
      return [...propEntries].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    }
    return buildEntriesFromLegacyProps(values, labels, types);
  }, [propEntries, values, labels, types]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editType, setEditType] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [editDuplicateConfirmed, setEditDuplicateConfirmed] = useState(false);

  const [addingOpen, setAddingOpen] = useState(false);
  const [addType, setAddType] = useState('');
  const [addLabel, setAddLabel] = useState('');
  const [addUrl, setAddUrl] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [addDuplicateConfirmed, setAddDuplicateConfirmed] = useState(false);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const emitChange = (nextList: CmsImportantLinkEntry[]) => {
    const reordered = nextList.map((item, idx) => ({ ...item, order: idx }));
    if (onChangeEntries) {
      onChangeEntries(reordered);
    }
    if (onChange) {
      const leg = buildLegacyFromEntries(reordered);
      onChange(leg.values, leg.labels, leg.types);
    }
  };

  const normalizedUrlCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of currentEntries) {
      const u = (item.url || '').trim();
      if (!u) continue;
      const k = normalizeLinkKey(u);
      if (k) counts.set(k, (counts.get(k) || 0) + 1);
    }
    return counts;
  }, [currentEntries]);

  const stats = useMemo(() => {
    let pdfs = 0;
    let official = 0;
    let manual = 0;
    let ai = 0;
    for (const item of currentEntries) {
      if (isPdfLinkEntry(item)) pdfs += 1;
      if (isSafeHttpUrl(item.url) && isOfficialDomainUrl(item.url)) official += 1;
      if (item.origin === 'manual') manual += 1;
      else ai += 1;
    }
    return { total: currentEntries.length, pdfs, official, manual, ai };
  }, [currentEntries]);

  const validateUrlInput = (rawUrl: string): string | null => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return 'कृपया लिंक URL दर्ज करें।';
    if (!isSafeHttpUrl(trimmed)) {
      return 'अमान्य URL — केवल https:// या http:// URL ही डालें।';
    }
    if (/\s/.test(trimmed)) {
      return 'URL में स्पेस नहीं होना चाहिए।';
    }
    return null;
  };

  const findDuplicateEntry = (url: string, excludeId?: string): CmsImportantLinkEntry | undefined => {
    const targetKey = normalizeLinkKey(url);
    if (!targetKey) return undefined;
    return currentEntries.find((item) => {
      if (excludeId && item.id === excludeId) return false;
      const existing = (item.url || '').trim();
      return existing && normalizeLinkKey(existing) === targetKey;
    });
  };

  const addDuplicateMatch = useMemo(() => {
    if (!addingOpen || !addUrl.trim() || !isSafeHttpUrl(addUrl.trim())) return undefined;
    return findDuplicateEntry(addUrl.trim());
  }, [addingOpen, addUrl, currentEntries]);

  const editDuplicateMatch = useMemo(() => {
    if (!editingId || !editUrl.trim() || !isSafeHttpUrl(editUrl.trim())) return undefined;
    return findDuplicateEntry(editUrl.trim(), editingId);
  }, [editingId, editUrl, currentEntries]);

  const startEdit = (item: CmsImportantLinkEntry) => {
    setFeedback(null);
    setEditError(null);
    setEditDuplicateConfirmed(false);
    setAddingOpen(false);
    setEditingId(item.id);
    setEditLabel(item.label || '');
    setEditType(item.type || '');
    setEditUrl(item.url || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditError(null);
    setEditDuplicateConfirmed(false);
  };

  const applyInlineEdit = (targetId: string) => {
    const err = validateUrlInput(editUrl);
    if (err) {
      setEditError(err);
      return;
    }
    const cleanUrl = editUrl.trim();
    const cleanType = editType.trim() || 'Important Link';
    const cleanLabel = editLabel.trim() || cleanType;
    const dup = findDuplicateEntry(cleanUrl, targetId);
    if (dup && !editDuplicateConfirmed) {
      setEditError(
        `चेतावनी: यह URL पहले से "${dup.label}" में मौजूद है। इसे बदलने के लिए सुधारें या "Keep Duplicate" चुनकर सेव करें।`
      );
      return;
    }

    const nextList = currentEntries.map((item) =>
      item.id === targetId
        ? {
            ...item,
            label: cleanLabel.slice(0, 240),
            type: cleanType.slice(0, 120),
            url: cleanUrl.slice(0, 1000),
            origin: 'manual' as const,
            isDirectPdf: isPdfLinkEntry({ type: cleanType, url: cleanUrl })
          }
        : item
    );

    emitChange(nextList);
    setEditingId(null);
    setEditError(null);
    setEditDuplicateConfirmed(false);
    setHasUnsavedChanges(true);
    setFeedback({
      type: 'ok',
      text: onSaveChanges
        ? `"${cleanLabel}" अपडेट हो गया। स्थायी रूप से सेव करने के लिए "Save Changes" दबाएँ।`
        : `"${cleanLabel}" अपडेट हो गया। पोस्ट Save/Publish करने पर यह लिंक सुरक्षित रहेगा।`
    });
  };

  const handleDeleteEntry = (targetId: string, label: string) => {
    setFeedback(null);
    if (editingId === targetId) {
      setEditingId(null);
      setEditError(null);
      setEditDuplicateConfirmed(false);
    }
    const nextList = currentEntries.filter((item) => item.id !== targetId);
    emitChange(nextList);
    setHasUnsavedChanges(true);
    setFeedback({
      type: 'ok',
      text: onSaveChanges
        ? `"${label}" हटाया गया। बाकी सभी लिंक सुरक्षित हैं — बदलाव सेव करने के लिए "Save Changes" दबाएँ।`
        : `"${label}" हटाया गया। बाकी सभी लिंक सुरक्षित हैं।`
    });
  };

  const openAddNew = () => {
    setFeedback(null);
    setEditError(null);
    setEditingId(null);
    setAddError(null);
    setAddDuplicateConfirmed(false);
    setAddType('');
    setAddLabel('');
    setAddUrl('');
    setAddingOpen(true);
  };

  const handleAddLinkSubmit = () => {
    const cleanType = addType.trim() || 'Important Link';
    const cleanLabel = addLabel.trim();
    if (!cleanLabel) {
      setAddError('कृपया Link Name लिखें (जैसे: Application Form PDF, Self Declaration PDF, Syllabus PDF)।');
      return;
    }
    const err = validateUrlInput(addUrl);
    if (err) {
      setAddError(err);
      return;
    }
    const cleanUrl = addUrl.trim();
    const dup = findDuplicateEntry(cleanUrl);
    if (dup && !addDuplicateConfirmed) {
      setAddError(
        `चेतावनी: यह URL पहले से "${dup.label}" में मौजूद है। आप URL बदल सकते हैं या "Keep Duplicate" चुनकर फिर भी जोड़ सकते हैं।`
      );
      return;
    }

    const newEntry: CmsImportantLinkEntry = {
      id: generateSafeLinkId('man'),
      label: cleanLabel.slice(0, 240),
      type: cleanType.slice(0, 120),
      url: cleanUrl.slice(0, 1000),
      origin: 'manual',
      isDirectPdf: isPdfLinkEntry({ type: cleanType, url: cleanUrl }),
      order: currentEntries.length
    };

    // Always APPEND as a brand-new independent link — NEVER replace any existing entry!
    const nextList = [...currentEntries, newEntry];
    emitChange(nextList);

    setAddingOpen(false);
    setAddError(null);
    setAddDuplicateConfirmed(false);
    setAddType('');
    setAddLabel('');
    setAddUrl('');
    setHasUnsavedChanges(true);
    setFeedback({
      type: 'ok',
      text: onSaveChanges
        ? `नया लिंक "${cleanLabel}" (${cleanType}) जुड़ गया! कुल लिंक: ${nextList.length}। स्थायी सेव करने के लिए "Save Changes" दबाएँ।`
        : `नया लिंक "${cleanLabel}" (${cleanType}) जुड़ गया! कुल लिंक: ${nextList.length}। कोई पुराना लिंक नहीं बदला गया।`
    });
  };

  const handleSaveAllClick = async () => {
    if (!onSaveChanges) return;
    setFeedback(null);
    try {
      const leg = buildLegacyFromEntries(currentEntries);
      await onSaveChanges(leg.values, leg.labels, leg.types, currentEntries);
      setHasUnsavedChanges(false);
      setFeedback({
        type: 'ok',
        text: `सभी ${currentEntries.length} Important Links सुरक्षित रूप से सेव हो गए हैं। AI इन मैन्युअल लिंक्स को कभी Delete या Overwrite नहीं करेगा।`
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'लिंक सेव करने में त्रुटि हुई।'
      });
    }
  };

  return (
    <div className={`rounded-2xl border border-[#CBD5E1] bg-white overflow-hidden ${compact ? '' : 'shadow-xs'}`}>
      {/* Header Bar */}
      <div className="px-4 py-2.5 bg-[#0B235B] text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <ExternalLink className="w-4 h-4 text-[#FACC15] shrink-0" />
          <span className="text-xs sm:text-sm font-extrabold break-words">{headingHi}</span>
          <span className="px-2 py-0.5 rounded bg-white/15 text-[#FACC15] text-[10px] font-extrabold shrink-0">
            कोई सीमा नहीं · {stats.total} Links
          </span>
          {(manuallyEdited || stats.manual > 0) && (
            <span className="px-2 py-0.5 rounded bg-[#FACC15]/20 border border-[#FACC15]/60 text-[#FACC15] text-[10px] font-bold shrink-0">
              {stats.manual} Manual
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={openAddNew}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Link</span>
          </button>
          {onSaveChanges && (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveAllClick}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer disabled:opacity-60 ${
                hasUnsavedChanges
                  ? 'bg-[#FACC15] hover:bg-yellow-300 text-[#071535]'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Changes</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-3.5 sm:p-4 space-y-3 bg-[#F8FAFC]">
        {/* Live Counts Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <p className="leading-relaxed">
            एक पोस्ट में जितने चाहें उतने <strong>PDF</strong>, <strong>Official Website</strong>, <strong>Apply Online</strong> या कस्टम प्रकार के लिंक जोड़ें — कोई भी नया लिंक पुराने लिंक को Replace नहीं करेगा।
          </p>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0 font-bold">
            <span className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-800">
              {stats.pdfs} PDF
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
              {stats.official} Official
            </span>
            <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0B235B]">
              {stats.ai} AI
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900">
              {stats.manual} Manual
            </span>
          </div>
        </div>

        {feedback && (
          <div
            className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Close message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Unlimited Links List */}
        {currentEntries.length === 0 ? (
          <div className="p-4 rounded-xl bg-white border border-dashed border-slate-300 text-center text-xs text-slate-600 space-y-2">
            <p className="font-semibold">अभी कोई Important Link जोड़ा नहीं गया है।</p>
            <p className="text-[11px] text-slate-500">
              <strong>+ Add Link</strong> दबाकर कितने भी PDF, Official Website, Apply Link या कस्टम प्रकार के लिंक जोड़ें।
            </p>
            <button
              type="button"
              onClick={openAddNew}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B235B] hover:bg-[#071535] text-white text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>Add First Link</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {currentEntries.map((item, idx) => {
              const rawUrl = (item.url || '').trim();
              const safe = isSafeHttpUrl(rawUrl);
              const official = safe && isOfficialDomainUrl(rawUrl);
              const isDup = (normalizedUrlCounts.get(normalizeLinkKey(rawUrl)) || 0) > 1;
              const mismatch = detectLinkTopicMismatch(rawUrl, item.label, topicTitle);
              const isEditingThis = editingId === item.id;
              const badgeCls = getTypeBadgeStyle(item);
              const isManual = item.origin === 'manual';

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border bg-white p-3 space-y-2 ${
                    !safe
                      ? 'border-red-300 bg-red-50/40'
                      : mismatch || isDup
                      ? 'border-amber-300 bg-amber-50/30'
                      : 'border-[#CBD5E1]'
                  }`}
                >
                  {isEditingThis ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-extrabold ${badgeCls}`}>
                          {getTypeIcon(item)}
                          <span>#{idx + 1} · Edit Link</span>
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">
                          Save करते ही यह लिंक Manual के रूप में सुरक्षित रहेगा
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Link Name (नाम) *
                          </label>
                          <input
                            type="text"
                            value={editLabel}
                            onChange={(e) => setEditLabel(e.target.value)}
                            placeholder="उदा. Self Declaration Form PDF"
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Link Type (कोई भी प्रकार लिखें)
                          </label>
                          <input
                            type="text"
                            list="scheme2u-link-type-suggestions"
                            value={editType}
                            onChange={(e) => setEditType(e.target.value)}
                            placeholder="उदा. Syllabus PDF, Undertaking PDF"
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            URL (https:// या http://) *
                          </label>
                          <input
                            type="url"
                            value={editUrl}
                            onChange={(e) => {
                              setEditUrl(e.target.value);
                              setEditError(null);
                              setEditDuplicateConfirmed(false);
                            }}
                            placeholder="https://example.gov.in/file.pdf"
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>
                      {editDuplicateMatch && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-1.5">
                          <span className="flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            यह URL पहले से "{editDuplicateMatch.label}" में मौजूद है (Duplicate URL)।
                          </span>
                          <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editDuplicateConfirmed}
                              onChange={(e) => {
                                setEditDuplicateConfirmed(e.target.checked);
                                setEditError(null);
                              }}
                              className="rounded border-amber-500"
                            />
                            Keep Duplicate
                          </label>
                        </div>
                      )}
                      {editError && (
                        <p className="text-[11px] font-bold text-red-700">{editError}</p>
                      )}
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => applyInlineEdit(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B235B] hover:bg-[#071535] text-white text-xs font-extrabold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 text-[#FACC15]" />
                          <span>Update Link</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-700 text-[10px] font-extrabold">
                              #{idx + 1}
                            </span>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-extrabold ${badgeCls}`}>
                              {getTypeIcon(item)}
                              <span>{item.type || 'Important Link'}</span>
                            </span>
                            {isManual ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-950 text-[10px] font-bold">
                                <UserCheck className="w-3 h-3" />
                                Manual
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-900 text-[10px] font-bold">
                                <Sparkles className="w-3 h-3" />
                                AI Found
                              </span>
                            )}
                            {official ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                <ShieldCheck className="w-3 h-3" />
                                आधिकारिक डोमेन
                              </span>
                            ) : safe ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-50 border border-slate-300 text-slate-700 text-[10px] font-bold">
                                <ShieldAlert className="w-3 h-3" />
                                बाहरी / गैर-सरकारी
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 border border-red-300 text-red-900 text-[10px] font-bold">
                                <AlertTriangle className="w-3 h-3" />
                                अमान्य URL
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-slate-900 break-words">
                            {item.label}
                          </p>
                          <p className="text-[11px] text-blue-800 break-all font-mono">
                            {rawUrl}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {safe && (
                            <a
                              href={rawUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-blue-50 text-[#0B235B] text-[11px] font-bold"
                              title="Open / Test Link in new tab"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open / Test</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0B235B] text-[11px] font-bold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(item.id, item.label)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>

                      {(mismatch || isDup) && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {mismatch
                              ? `चेतावनी: यह लिंक किसी दूसरी योजना/परीक्षा (${mismatch}) जैसा दिख रहा है — कृपया जाँचें।`
                              : 'चेतावनी: यह URL पहले से एक अन्य लिंक में मौजूद है (Duplicate URL)। आप इसे रख सकते हैं या Edit करके बदल सकते हैं।'}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add Blank New Link Form (Always appends — NEVER replaces) */}
        {addingOpen ? (
          <div className="rounded-xl border-2 border-[#0B235B]/35 bg-white p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#0B235B]">
                नया लिंक जोड़ें (Entry #{currentEntries.length + 1} · पुराने लिंक सुरक्षित रहेंगे)
              </p>
              <button
                type="button"
                onClick={() => {
                  setAddingOpen(false);
                  setAddError(null);
                  setAddDuplicateConfirmed(false);
                }}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                aria-label="Cancel add link"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Link Name (अपनी मर्जी से लिखें) *
                </label>
                <input
                  type="text"
                  value={addLabel}
                  onChange={(e) => {
                    setAddLabel(e.target.value);
                    setAddError(null);
                  }}
                  placeholder="उदा. Self Declaration Form PDF"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Link Type (कोई भी प्रकार लिखें — Fixed Dropdown नहीं)
                </label>
                <input
                  type="text"
                  list="scheme2u-link-type-suggestions"
                  value={addType}
                  onChange={(e) => {
                    setAddType(e.target.value);
                    setAddError(null);
                  }}
                  placeholder="उदा. Notification PDF, Syllabus PDF, Undertaking"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  URL (https:// या http://) *
                </label>
                <input
                  type="url"
                  value={addUrl}
                  onChange={(e) => {
                    setAddUrl(e.target.value);
                    setAddError(null);
                    setAddDuplicateConfirmed(false);
                  }}
                  placeholder="https://example.gov.in/document.pdf"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            {addDuplicateMatch && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-1.5">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  चेतावनी: यह URL पहले से "{addDuplicateMatch.label}" में मौजूद है (Duplicate URL)।
                </span>
                <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addDuplicateConfirmed}
                    onChange={(e) => {
                      setAddDuplicateConfirmed(e.target.checked);
                      setAddError(null);
                    }}
                    className="rounded border-amber-500"
                  />
                  Keep Duplicate & Add
                </label>
              </div>
            )}

            {addError && <p className="text-[11px] font-bold text-red-700">{addError}</p>}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddingOpen(false);
                  setAddError(null);
                  setAddDuplicateConfirmed(false);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddLinkSubmit}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#0B235B] hover:bg-[#071535] text-white text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#FACC15]" />
                <span>Add Link to Post</span>
              </button>
            </div>
          </div>
        ) : (
          currentEntries.length > 0 && (
            <button
              type="button"
              onClick={openAddNew}
              className="w-full py-2 rounded-xl border border-dashed border-[#0B235B]/40 bg-white hover:bg-blue-50/60 text-[#0B235B] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Another Link (बिना सीमा — PDF / Website / Apply / Custom Type)</span>
            </button>
          )
        )}
      </div>

      {/* Shared free-text suggestions for Link Type (never restricts manual typing) */}
      <datalist id="scheme2u-link-type-suggestions">
        {LINK_TYPE_SUGGESTIONS.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
    </div>
  );
};

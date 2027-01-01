import React, { useState, useEffect } from 'react';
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
  ShieldCheck
} from 'lucide-react';
import { isSafeHttpUrl } from '../types/cms';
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
  'Guidelines',
  'Merit List',
  'Admit Card',
  'Result',
  'Answer Key',
  'Syllabus',
  'Correction Link'
];

interface ImportantLinksEditorProps {
  values: ImportantLinksValues;
  labels?: ImportantLinksLabels;
  types?: ImportantLinksTypes;
  topicTitle?: string;
  onChange: (
    nextValues: ImportantLinksValues,
    nextLabels?: ImportantLinksLabels,
    nextTypes?: ImportantLinksTypes
  ) => void;
  onSaveChanges?: (
    nextValues: ImportantLinksValues,
    nextLabels?: ImportantLinksLabels,
    nextTypes?: ImportantLinksTypes
  ) => Promise<void> | void;
  isSaving?: boolean;
  manuallyEdited?: boolean;
  compact?: boolean;
  headingHi?: string;
}

interface SlotMeta {
  key: ImportantLinkSlotKey;
  priority: number;
  titleHi: string;
  defaultLabel: string;
  placeholder: string;
  hintHi: string;
  badgeText: string;
  badgeClass: string;
}

const SLOT_ORDER: SlotMeta[] = [
  {
    key: 'officialWebsiteUrl',
    priority: 1,
    titleHi: 'Official Website (आधिकारिक वेबसाइट)',
    defaultLabel: 'आधिकारिक वेबसाइट (Official Website)',
    placeholder: 'https://scholarships.gov.in',
    hintHi: 'संबंधित विभाग या योजना का वास्तविक आधिकारिक पोर्टल URL।',
    badgeText: '1 · Official Website',
    badgeClass: 'bg-blue-50 text-[#0B235B] border-blue-200'
  },
  {
    key: 'officialApplicationUrl',
    priority: 2,
    titleHi: 'Direct Apply Online (आवेदन लिंक)',
    defaultLabel: 'डायरेक्ट ऑनलाइन आवेदन (Apply Online)',
    placeholder: 'https://... (केवल इसी पोस्ट का सही आवेदन पोर्टल)',
    hintHi: 'केवल तभी जोड़ें जब इसी भर्ती/योजना का सही आवेदन पोर्टल उपलब्ध हो।',
    badgeText: '2 · Direct Apply',
    badgeClass: 'bg-[#0B235B] text-[#FACC15] border-[#0B235B]'
  },
  {
    key: 'officialPdfUrl',
    priority: 3,
    titleHi: 'Notification / Guidelines PDF (केवल एक PDF)',
    defaultLabel: 'नोटिफिकेशन / गाइडलाइन्स PDF',
    placeholder: 'https://.../notification.pdf',
    hintHi: 'हर पोस्ट में केवल एक सही व संबंधित Notification / Guidelines PDF रखें।',
    badgeText: '3 · Single PDF',
    badgeClass: 'bg-red-50 text-red-800 border-red-200'
  }
];

function getDefaultLinkTypeForSlot(key: ImportantLinkSlotKey): string {
  if (key === 'officialWebsiteUrl') return 'Official Website';
  if (key === 'officialApplicationUrl') return 'Direct Apply Online';
  return 'Notification PDF';
}

function inferSlotFromManualType(rawType: string, rawUrl: string, fallback: ImportantLinkSlotKey): ImportantLinkSlotKey {
  const t = `${rawType || ''}`.toLowerCase().trim();
  const u = `${rawUrl || ''}`.toLowerCase().trim();
  if (/pdf|guideline|notification|notice|syllabus|merit\s*list|brochure|अधिसूचना|नोटिस|गाइडलाइन/.test(t) || /\.pdf(?:$|[?#])/.test(u)) {
    return 'officialPdfUrl';
  }
  if (/official\s*website|website|homepage|home\s*page|वेबसाइट|मुख्य\s*पोर्टल/.test(t)) {
    return 'officialWebsiteUrl';
  }
  if (/apply|registration|admit\s*card|result|answer\s*key|correction|login|आवेदन|प्रवेश\s*पत्र|रिजल्ट|परिणाम/.test(t)) {
    return 'officialApplicationUrl';
  }
  return fallback;
}

function getSlotIcon(key: ImportantLinkSlotKey) {
  if (key === 'officialWebsiteUrl') return <Globe className="w-3.5 h-3.5 shrink-0" />;
  if (key === 'officialApplicationUrl') return <Send className="w-3.5 h-3.5 shrink-0" />;
  return <FileText className="w-3.5 h-3.5 shrink-0" />;
}

export const ImportantLinksEditor: React.FC<ImportantLinksEditorProps> = ({
  values,
  labels,
  types,
  topicTitle,
  onChange,
  onSaveChanges,
  isSaving = false,
  manuallyEdited = false,
  compact = false,
  headingHi = 'स्मार्ट Important Links एडिटर (Manual Edit / Delete / Add)'
}) => {
  const [localLabels, setLocalLabels] = useState<ImportantLinksLabels>({
    officialWebsiteUrl: labels?.officialWebsiteUrl || SLOT_ORDER[0].defaultLabel,
    officialApplicationUrl: labels?.officialApplicationUrl || SLOT_ORDER[1].defaultLabel,
    officialPdfUrl: labels?.officialPdfUrl || SLOT_ORDER[2].defaultLabel
  });
  const [localTypes, setLocalTypes] = useState<ImportantLinksTypes>({
    officialWebsiteUrl: types?.officialWebsiteUrl || getDefaultLinkTypeForSlot('officialWebsiteUrl'),
    officialApplicationUrl: types?.officialApplicationUrl || getDefaultLinkTypeForSlot('officialApplicationUrl'),
    officialPdfUrl: types?.officialPdfUrl || getDefaultLinkTypeForSlot('officialPdfUrl')
  });

  useEffect(() => {
    setLocalLabels({
      officialWebsiteUrl: labels?.officialWebsiteUrl || SLOT_ORDER[0].defaultLabel,
      officialApplicationUrl: labels?.officialApplicationUrl || SLOT_ORDER[1].defaultLabel,
      officialPdfUrl: labels?.officialPdfUrl || SLOT_ORDER[2].defaultLabel
    });
  }, [labels?.officialWebsiteUrl, labels?.officialApplicationUrl, labels?.officialPdfUrl]);

  useEffect(() => {
    setLocalTypes({
      officialWebsiteUrl: types?.officialWebsiteUrl || getDefaultLinkTypeForSlot('officialWebsiteUrl'),
      officialApplicationUrl: types?.officialApplicationUrl || getDefaultLinkTypeForSlot('officialApplicationUrl'),
      officialPdfUrl: types?.officialPdfUrl || getDefaultLinkTypeForSlot('officialPdfUrl')
    });
  }, [types?.officialWebsiteUrl, types?.officialApplicationUrl, types?.officialPdfUrl]);

  const [editingKey, setEditingKey] = useState<ImportantLinkSlotKey | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editType, setEditType] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [addingOpen, setAddingOpen] = useState(false);
  const [addSlot, setAddSlot] = useState<ImportantLinkSlotKey>('officialApplicationUrl');
  const [addType, setAddType] = useState('');
  const [addLabel, setAddLabel] = useState('');
  const [addUrl, setAddUrl] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [slotManuallyChosen, setSlotManuallyChosen] = useState(false);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const normalizedUrlCounts = (() => {
    const counts = new Map<string, number>();
    for (const slot of SLOT_ORDER) {
      const u = (values[slot.key] || '').trim();
      if (!u) continue;
      const k = normalizeLinkKey(u);
      if (k) counts.set(k, (counts.get(k) || 0) + 1);
    }
    return counts;
  })();

  const activeSlots = SLOT_ORDER.filter((s) => (values[s.key] || '').trim().length > 0);
  const availableEmptySlots = SLOT_ORDER.filter((s) => !(values[s.key] || '').trim());

  const validateUrlInput = (rawUrl: string): string | null => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return 'कृपया लिंक URL दर्ज करें।';
    if (!isSafeHttpUrl(trimmed)) {
      return 'केवल मान्य https:// या http:// URL ही अनुमति प्राप्त हैं।';
    }
    if (/\s/.test(trimmed)) {
      return 'URL में स्पेस नहीं होना चाहिए।';
    }
    return null;
  };

  const isDuplicateOfAnotherSlot = (url: string, targetSlot: ImportantLinkSlotKey): boolean => {
    const targetKey = normalizeLinkKey(url);
    if (!targetKey) return false;
    return SLOT_ORDER.some((s) => {
      if (s.key === targetSlot) return false;
      const existing = (values[s.key] || '').trim();
      return existing && normalizeLinkKey(existing) === targetKey;
    });
  };

  const startEdit = (slot: SlotMeta) => {
    setFeedback(null);
    setEditError(null);
    setAddingOpen(false);
    setEditingKey(slot.key);
    setEditLabel(localLabels[slot.key] || slot.defaultLabel);
    setEditType(localTypes[slot.key] || getDefaultLinkTypeForSlot(slot.key));
    setEditUrl(values[slot.key] || '');
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditError(null);
  };

  const applyInlineEdit = (slotKey: ImportantLinkSlotKey) => {
    const err = validateUrlInput(editUrl);
    if (err) {
      setEditError(err);
      return;
    }
    const cleanUrl = editUrl.trim();
    if (isDuplicateOfAnotherSlot(cleanUrl, slotKey)) {
      setEditError('यह URL पहले से किसी दूसरे Important Link में मौजूद है (Duplicate URL अनुमत नहीं है)।');
      return;
    }
    const slotMeta = SLOT_ORDER.find((s) => s.key === slotKey)!;
    const nextValues: ImportantLinksValues = { ...values, [slotKey]: cleanUrl };
    const nextLabels: ImportantLinksLabels = {
      ...localLabels,
      [slotKey]: editLabel.trim() || slotMeta.defaultLabel
    };
    const nextTypes: ImportantLinksTypes = {
      ...localTypes,
      [slotKey]: editType.trim() || getDefaultLinkTypeForSlot(slotKey)
    };
    setLocalLabels(nextLabels);
    setLocalTypes(nextTypes);
    onChange(nextValues, nextLabels, nextTypes);
    setEditingKey(null);
    setEditError(null);
    setHasUnsavedChanges(true);
    setFeedback({
      type: 'ok',
      text: onSaveChanges
        ? 'लिंक अपडेट हो गया है। इसे स्थायी रूप से सुरक्षित रखने के लिए "Save Changes" दबाएँ।'
        : 'लिंक अपडेट हो गया है। पोस्ट Save/Publish करने पर यही लिंक सुरक्षित होगा।'
    });
  };

  const handleDeleteSlot = (slotKey: ImportantLinkSlotKey) => {
    setFeedback(null);
    if (editingKey === slotKey) {
      setEditingKey(null);
      setEditError(null);
    }
    const nextValues: ImportantLinksValues = { ...values, [slotKey]: '' };
    onChange(nextValues, localLabels, localTypes);
    setHasUnsavedChanges(true);
    setFeedback({
      type: 'ok',
      text: onSaveChanges
        ? 'लिंक हटाया गया। बदलाव सुरक्षित रखने के लिए "Save Changes" दबाएँ।'
        : 'लिंक हटाया गया। Save/Publish करने पर यह हटा ही रहेगा।'
    });
  };

  const openAddNew = () => {
    setFeedback(null);
    setEditError(null);
    setEditingKey(null);
    setAddError(null);
    const preferred = availableEmptySlots[0]?.key || 'officialApplicationUrl';
    setAddSlot(preferred);
    setSlotManuallyChosen(false);
    setAddType(getDefaultLinkTypeForSlot(preferred));
    setAddLabel('');
    setAddUrl('');
    setAddingOpen(true);
  };

  const handleAddLinkSubmit = () => {
    const err = validateUrlInput(addUrl);
    if (err) {
      setAddError(err);
      return;
    }
    const cleanUrl = addUrl.trim();
    const targetSlot = slotManuallyChosen
      ? addSlot
      : inferSlotFromManualType(addType, cleanUrl, addSlot);
    if (isDuplicateOfAnotherSlot(cleanUrl, targetSlot)) {
      setAddError('यह URL पहले से किसी दूसरे लिंक में जुड़ा हुआ है (Duplicate URL से बचने के लिए अलग लिंक दें)।');
      return;
    }
    const slotMeta = SLOT_ORDER.find((s) => s.key === targetSlot)!;
    const finalType = addType.trim() || getDefaultLinkTypeForSlot(targetSlot);
    const nextValues: ImportantLinksValues = { ...values, [targetSlot]: cleanUrl };
    const nextLabels: ImportantLinksLabels = {
      ...localLabels,
      [targetSlot]: addLabel.trim() || slotMeta.defaultLabel
    };
    const nextTypes: ImportantLinksTypes = {
      ...localTypes,
      [targetSlot]: finalType
    };
    setLocalLabels(nextLabels);
    setLocalTypes(nextTypes);
    onChange(nextValues, nextLabels, nextTypes);
    setAddingOpen(false);
    setAddError(null);
    setAddType('');
    setAddLabel('');
    setAddUrl('');
    setSlotManuallyChosen(false);
    setHasUnsavedChanges(true);
    setFeedback({
      type: 'ok',
      text: onSaveChanges
        ? `${finalType} (${slotMeta.titleHi}) अपडेट हो गया। स्थायी रूप से सेव करने के लिए "Save Changes" दबाएँ।`
        : `${finalType} (${slotMeta.titleHi}) जोड़ा/बदला गया। पोस्ट Save/Publish करने पर यही लिंक रहेगा।`
    });
  };

  const handleSaveAllClick = async () => {
    if (!onSaveChanges) return;
    setFeedback(null);
    try {
      await onSaveChanges(values, localLabels, localTypes);
      setHasUnsavedChanges(false);
      setFeedback({
        type: 'ok',
        text: 'सभी Important Links सुरक्षित रूप से सेव हो गए हैं। AI इन मैन्युअल बदलावों को ओवरराइट नहीं करेगा।'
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
        <div className="flex items-center gap-2 min-w-0">
          <ExternalLink className="w-4 h-4 text-[#FACC15] shrink-0" />
          <span className="text-xs sm:text-sm font-extrabold truncate">{headingHi}</span>
          {manuallyEdited && (
            <span className="px-2 py-0.5 rounded bg-[#FACC15]/20 border border-[#FACC15]/60 text-[#FACC15] text-[10px] font-bold shrink-0">
              Admin Edited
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
            <span>Add New Link</span>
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
        <p className="text-[11px] text-slate-600 leading-relaxed">
          प्राथमिकता: <strong>1. Official Website</strong> → <strong>2. Direct Apply Online</strong> (केवल सही/उपलब्ध होने पर) → <strong>3. Notification / Guidelines PDF</strong> (केवल एक)। गलत लिंक को <strong>Edit</strong> या <strong>Delete</strong> करें।
        </p>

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

        {/* Active Links List */}
        {activeSlots.length === 0 ? (
          <div className="p-4 rounded-xl bg-white border border-dashed border-slate-300 text-center text-xs text-slate-600 space-y-2">
            <p className="font-semibold">अभी कोई Important Link जोड़ा नहीं गया है।</p>
            <p className="text-[11px] text-slate-500">
              ऊपर <strong>+ Add New Link</strong> दबाकर Official Website, Direct Apply Online या एक Notification PDF जोड़ें।
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {activeSlots.map((slot) => {
              const rawUrl = (values[slot.key] || '').trim();
              const safe = isSafeHttpUrl(rawUrl);
              const official = safe && isOfficialDomainUrl(rawUrl);
              const displayLabel = localLabels[slot.key] || slot.defaultLabel;
              const isDup = (normalizedUrlCounts.get(normalizeLinkKey(rawUrl)) || 0) > 1;
              const mismatch = detectLinkTopicMismatch(rawUrl, displayLabel, topicTitle);
              const isEditingThis = editingKey === slot.key;

              return (
                <div
                  key={slot.key}
                  className={`rounded-xl border bg-white p-3 space-y-2 ${
                    mismatch || isDup || !safe
                      ? 'border-red-300 bg-red-50/30'
                      : 'border-[#CBD5E1]'
                  }`}
                >
                  {isEditingThis ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-extrabold ${slot.badgeClass}`}>
                          {getSlotIcon(slot.key)}
                          <span>{slot.badgeText}</span>
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">Edit Link</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Link Type (मैन्युअल प्रकार लिखें)
                          </label>
                          <input
                            type="text"
                            list="scheme2u-link-type-suggestions"
                            value={editType}
                            onChange={(e) => setEditType(e.target.value)}
                            placeholder="उदा. Merit List, Guidelines, Result"
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Link Name (नाम बदलें)
                          </label>
                          <input
                            type="text"
                            value={editLabel}
                            onChange={(e) => setEditLabel(e.target.value)}
                            placeholder={slot.defaultLabel}
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Link URL (सही URL पेस्ट करें)
                          </label>
                          <input
                            type="url"
                            value={editUrl}
                            onChange={(e) => {
                              setEditUrl(e.target.value);
                              setEditError(null);
                            }}
                            placeholder={slot.placeholder}
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>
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
                          onClick={() => applyInlineEdit(slot.key)}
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
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-extrabold ${slot.badgeClass}`}>
                              {getSlotIcon(slot.key)}
                              <span>{slot.priority} · {localTypes[slot.key] || getDefaultLinkTypeForSlot(slot.key)}</span>
                            </span>
                            {official ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                <ShieldCheck className="w-3 h-3" />
                                आधिकारिक डोमेन
                              </span>
                            ) : safe ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-bold">
                                <ShieldAlert className="w-3 h-3" />
                                गैर-आधिकारिक — जाँच करें
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 border border-red-300 text-red-900 text-[10px] font-bold">
                                <AlertTriangle className="w-3 h-3" />
                                अमान्य URL
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-slate-900 break-words">
                            {displayLabel}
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
                            onClick={() => startEdit(slot)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0B235B] text-[11px] font-bold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSlot(slot.key)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>

                      {(mismatch || isDup) && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-red-800 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {mismatch
                              ? `सावधान: यह लिंक किसी दूसरी योजना/परीक्षा (${mismatch}) जैसा दिख रहा है — कृपया Edit या Delete करें।`
                              : 'सावधान: यह URL किसी अन्य बटन में भी दोहराया गया है (Duplicate URL)।'}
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

        {/* Add New Link Form */}
        {addingOpen && (
          <div className="rounded-xl border-2 border-[#0B235B]/30 bg-white p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#0B235B]">
                नया Important Link जोड़ें या बदलें (Add / Replace Link)
              </p>
              <button
                type="button"
                onClick={() => {
                  setAddingOpen(false);
                  setAddError(null);
                }}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                aria-label="Cancel add link"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Link Type (मैन्युअल प्रकार लिखें)
                </label>
                <input
                  type="text"
                  list="scheme2u-link-type-suggestions"
                  value={addType}
                  onChange={(e) => {
                    const next = e.target.value;
                    setAddType(next);
                    if (!slotManuallyChosen) {
                      setAddSlot(inferSlotFromManualType(next, addUrl, addSlot));
                    }
                    setAddError(null);
                  }}
                  placeholder="उदा. Official Website, Merit List"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Link Name (नाम)
                </label>
                <input
                  type="text"
                  value={addLabel}
                  onChange={(e) => setAddLabel(e.target.value)}
                  placeholder={SLOT_ORDER.find((s) => s.key === addSlot)?.defaultLabel}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Link URL (https://...)
                </label>
                <input
                  type="url"
                  value={addUrl}
                  onChange={(e) => {
                    const nextUrl = e.target.value;
                    setAddUrl(nextUrl);
                    if (!slotManuallyChosen) {
                      setAddSlot(inferSlotFromManualType(addType, nextUrl, addSlot));
                    }
                    setAddError(null);
                  }}
                  placeholder={SLOT_ORDER.find((s) => s.key === addSlot)?.placeholder}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Position Slot (वैकल्पिक)
                </label>
                <select
                  value={addSlot}
                  onChange={(e) => {
                    setSlotManuallyChosen(true);
                    setAddSlot(e.target.value as ImportantLinkSlotKey);
                    setAddError(null);
                  }}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                >
                  {SLOT_ORDER.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.priority} · {s.key === 'officialWebsiteUrl' ? 'Official Website' : s.key === 'officialApplicationUrl' ? 'Direct Apply' : 'Single PDF'}
                      {(values[s.key] || '').trim() ? ' (Replace)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {(values[addSlot] || '').trim() && (
              <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                {addSlot === 'officialPdfUrl'
                  ? 'हर पोस्ट में केवल एक PDF लिंक रखा जाता है। इसे जोड़ने पर पुराना PDF लिंक बदल जाएगा।'
                  : 'इस स्लॉट में पहले से एक लिंक मौजूद है। Save करने पर वह नए लिंक से Replace हो जाएगा।'}
              </p>
            )}
            {addError && <p className="text-[11px] font-bold text-red-700">{addError}</p>}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddingOpen(false);
                  setAddError(null);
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
                <span>{(values[addSlot] || '').trim() ? 'Replace Link' : 'Add Link'}</span>
              </button>
            </div>
          </div>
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

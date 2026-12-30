import React, { useMemo, useState } from 'react';
import {
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  FolderOpen,
  X,
  Search,
  ChevronDown,
  ChevronUp,
  UserCheck
} from 'lucide-react';
import {
  LOCAL_IMAGE_ASSETS,
  ORIGINAL_PRESENTER_ASSET_PATH,
  isUsableImageInput,
  toFirestoreSafeImageUrl
} from '../utils/localAssets';

interface FreeImageManagerProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  altText?: string;
  placeholder?: string;
  compact?: boolean;
  onSelectLocal?: (assetPath: string, label: string) => void;
}

export const FreeImageManager: React.FC<FreeImageManagerProps> = ({
  value,
  onChange,
  label = 'Image URL (HTTPS या /public/images/ Local Asset — Free, No Storage Required)',
  altText = 'Image preview',
  placeholder = 'https://example.com/banner.jpg या नीचे Local Asset चुनें',
  compact = false,
  onSelectLocal
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerFilter, setPickerFilter] = useState('all');
  const [pickerSearch, setPickerSearch] = useState('');
  const [imgStatus, setImgStatus] = useState<'idle' | 'loaded' | 'error'>('idle');
  const [lastCheckedUrl, setLastCheckedUrl] = useState('');

  const cleanValue = value.trim();
  const isValidSyntax = isUsableImageInput(cleanValue);
  const displayStatus = cleanValue === lastCheckedUrl ? imgStatus : cleanValue ? 'idle' : 'idle';

  const categories = useMemo(() => {
    const set = new Set(LOCAL_IMAGE_ASSETS.map((a) => a.category));
    return ['all', ...Array.from(set)];
  }, []);

  const filteredAssets = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return LOCAL_IMAGE_ASSETS.filter((asset) => {
      if (pickerFilter !== 'all' && asset.category !== pickerFilter) return false;
      if (q) {
        return (
          asset.label.toLowerCase().includes(q) ||
          asset.category.toLowerCase().includes(q) ||
          asset.keywords.some((k) => k.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [pickerFilter, pickerSearch]);

  const handleInputChange = (next: string) => {
    setImgStatus('idle');
    onChange(next);
  };

  const handleSelectAsset = (assetPath: string, assetLabel: string) => {
    const firestoreUrl = toFirestoreSafeImageUrl(assetPath);
    setImgStatus('idle');
    onChange(firestoreUrl);
    onSelectLocal?.(assetPath, assetLabel);
    setPickerOpen(false);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-[#0B235B]" />
          <span>{label}</span>
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleSelectAsset(ORIGINAL_PRESENTER_ASSET_PATH, 'Scheme 2U Original Presenter Photo')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-900 cursor-pointer"
          >
            <UserCheck className="w-3 h-3" />
            <span>Presenter Photo</span>
          </button>
          {LOCAL_IMAGE_ASSETS.length > 0 && (
            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 border border-slate-300 text-[11px] font-bold text-slate-800 cursor-pointer"
            >
              <FolderOpen className="w-3 h-3 text-[#0B235B]" />
              <span>Local Assets ({LOCAL_IMAGE_ASSETS.length})</span>
              {pickerOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}
        </div>
      </div>

      {/* HTTPS Image URL Paste Input */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          inputMode="url"
          value={value}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 focus:border-[#0B235B] focus:outline-none text-xs sm:text-sm text-slate-900 min-w-0"
        />
        {cleanValue && (
          <button
            type="button"
            onClick={() => handleInputChange('')}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Instant Validation Message */}
      {cleanValue && !isValidSyntax && (
        <p className="text-[11px] font-bold text-red-700 flex items-center gap-1">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>कृपया मान्य HTTPS URL (https://...) या /images/... लोकल पाथ दर्ज करें।</span>
        </p>
      )}

      {/* Instant Live Preview (Zero Fake Success — real browser onLoad / onError) */}
      {cleanValue && isValidSyntax && (
        <div className={`flex flex-col sm:flex-row items-start gap-3 p-2.5 rounded-xl border bg-slate-50 ${displayStatus === 'error' ? 'border-red-300' : 'border-slate-200'}`}>
          <div className={`${compact ? 'w-32' : 'w-full sm:w-52'} aspect-video rounded-lg overflow-hidden border border-slate-200 bg-[#061433] shrink-0`}>
            <img
              key={cleanValue}
              src={cleanValue}
              alt={altText}
              referrerPolicy="no-referrer"
              onLoad={() => {
                setLastCheckedUrl(cleanValue);
                setImgStatus('loaded');
              }}
              onError={() => {
                setLastCheckedUrl(cleanValue);
                setImgStatus('error');
              }}
              className={`w-full h-full block ${
                cleanValue.includes('/images/scheme2u-founder.png')
                  ? 'object-contain object-center bg-[#0A1D47]'
                  : 'object-cover object-top'
              }`}
            />
          </div>
          <div className="text-[11px] space-y-1 min-w-0 flex-1">
            {displayStatus === 'loaded' ? (
              <p className="font-extrabold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Image Loaded &amp; Ready (Free — Zero Storage Cost)</span>
              </p>
            ) : displayStatus === 'error' ? (
              <p className="font-extrabold text-red-700 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Image लोड नहीं हो सकी। कृपया URL जाँचें या Local Asset चुनें।</span>
              </p>
            ) : (
              <p className="font-semibold text-slate-600">Preview loading...</p>
            )}
            <p className="text-slate-500 break-all line-clamp-2">{cleanValue}</p>
            {cleanValue.includes('/images/scheme2u-founder.png') && (
              <p className="text-amber-800 font-bold">Original presenter photo — unaltered.</p>
            )}
          </div>
        </div>
      )}

      {/* Existing /public/images/ Visual Picker */}
      {pickerOpen && LOCAL_IMAGE_ASSETS.length > 0 && (
        <div className="p-3 rounded-xl border border-slate-300 bg-white space-y-2.5 shadow-sm">
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search local banners (bihar, nsp, ssc...)"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
              />
            </div>
            <select
              value={pickerFilter}
              onChange={(e) => setPickerFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'all' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-64 overflow-y-auto">
            {filteredAssets.map((asset) => {
              const selected = cleanValue.endsWith(asset.path);
              return (
                <button
                  key={asset.path}
                  type="button"
                  onClick={() => handleSelectAsset(asset.path, asset.label)}
                  className={`text-left rounded-lg overflow-hidden border transition-colors cursor-pointer bg-slate-50 ${
                    selected ? 'border-emerald-600 ring-2 ring-emerald-500/30' : 'border-slate-200 hover:border-[#0B235B]'
                  }`}
                >
                  <div className="aspect-video bg-[#061433] overflow-hidden">
                    <img
                      src={asset.path}
                      alt={asset.label}
                      loading="lazy"
                      className="w-full h-full object-cover object-top block"
                    />
                  </div>
                  <p className="px-1.5 py-1 text-[10px] font-bold text-slate-800 line-clamp-2 leading-tight">
                    {asset.label}
                  </p>
                </button>
              );
            })}
          </div>
          {filteredAssets.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-3">कोई स्थानीय इमेज नहीं मिली।</p>
          )}
        </div>
      )}
    </div>
  );
};

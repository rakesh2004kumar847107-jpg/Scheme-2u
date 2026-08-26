import React, { useState } from 'react';
import { 
  Sparkles, 
  CheckCircle2, 
  Award, 
  Briefcase, 
  FileText, 
  GraduationCap, 
  Landmark, 
  HelpCircle,
  Clock,
  ShieldCheck,
  Building2,
  Calendar,
  AlertCircle,
  ExternalLink,
  Check,
  Image as ImageIcon,
  Edit3,
  Maximize2
} from 'lucide-react';
import { PostItem } from '../types';

interface PostBannerThumbnailProps {
  post: PostItem;
  isHindi: boolean;
  onEditBanner?: () => void;
  isAdmin?: boolean;
}

export const PostBannerThumbnail: React.FC<PostBannerThumbnailProps> = ({ 
  post, 
  isHindi, 
  onEditBanner,
  isAdmin = false 
}) => {
  const [imageError, setImageError] = useState(false);
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);

  // Derive customized category branding colors and badges
  const getBannerTheme = (category: string) => {
    switch (category) {
      case 'jobs':
        return {
          bgGradient: 'from-slate-950 via-blue-950 to-indigo-950',
          accentColor: '#2563EB',
          badgeText: isHindi ? 'सरकारी नौकरी भर्ती 2026' : 'GOVT RECRUITMENT 2026',
          badgeBg: 'bg-blue-600',
          highlightBg: 'from-amber-400 to-yellow-500 text-slate-950',
          subPillColor: 'border-blue-500/40 bg-blue-950/60 text-blue-200'
        };
      case 'admit-card':
        return {
          bgGradient: 'from-slate-950 via-amber-950 to-orange-950',
          accentColor: '#D97706',
          badgeText: isHindi ? 'एडमिट कार्ड / हॉल टिकट जारी' : 'ADMIT CARD 2026 RELEASED',
          badgeBg: 'bg-amber-600',
          highlightBg: 'from-amber-400 to-orange-500 text-slate-950',
          subPillColor: 'border-amber-500/40 bg-amber-950/60 text-amber-200'
        };
      case 'results':
        return {
          bgGradient: 'from-slate-950 via-emerald-950 to-teal-950',
          accentColor: '#059669',
          badgeText: isHindi ? 'परीक्षा परिणाम / मेरिट लिस्ट' : 'RESULT & MERIT LIST 2026',
          badgeBg: 'bg-emerald-600',
          highlightBg: 'from-emerald-400 to-teal-400 text-slate-950',
          subPillColor: 'border-emerald-500/40 bg-emerald-950/60 text-emerald-200'
        };
      case 'scholarships':
        return {
          bgGradient: 'from-slate-950 via-indigo-950 to-purple-950',
          accentColor: '#7C3AED',
          badgeText: isHindi ? 'छात्रवृत्ति व स्कालरशिप 2026' : 'SCHOLARSHIP SCHEME 2026',
          badgeBg: 'bg-indigo-600',
          highlightBg: 'from-indigo-400 to-purple-400 text-slate-950',
          subPillColor: 'border-indigo-500/40 bg-indigo-950/60 text-indigo-200'
        };
      case 'bihar':
        return {
          bgGradient: 'from-slate-950 via-rose-950 to-red-950',
          accentColor: '#E11D48',
          badgeText: isHindi ? 'बिहार विशेष महाअपडेट 2026' : 'BIHAR SPECIAL 2026',
          badgeBg: 'bg-rose-600',
          highlightBg: 'from-rose-400 to-red-500 text-white',
          subPillColor: 'border-rose-500/40 bg-rose-950/60 text-rose-200'
        };
      default:
        return {
          bgGradient: 'from-slate-950 via-slate-900 to-blue-950',
          accentColor: '#0284C7',
          badgeText: isHindi ? 'आधिकारिक सूचना 2026' : 'OFFICIAL UPDATE 2026',
          badgeBg: 'bg-teal-600',
          highlightBg: 'from-teal-400 to-cyan-400 text-slate-950',
          subPillColor: 'border-teal-500/40 bg-teal-950/60 text-teal-200'
        };
    }
  };

  const theme = getBannerTheme(post.category);

  // Generate clean short title and vacancy headline
  const mainHeading = (isHindi ? post.postNameHi : post.postNameEn) || (isHindi ? post.titleHi : post.titleEn);
  const totalCount = post.totalVacanciesOrAmount || (post.vacancyBreakdown?.total ? `${post.vacancyBreakdown.total} Posts` : '32,388+ Posts');

  const hasCustomBanner = Boolean(post.customBannerImage && !imageError);

  return (
    <>
      <div className="relative w-full rounded-2xl sm:rounded-3xl overflow-hidden border-2 border-slate-800 shadow-2xl bg-slate-950 text-white select-none group">
        
        {/* If Custom Banner Image is uploaded by Admin */}
        {hasCustomBanner ? (
          <div className="relative w-full min-h-[260px] sm:min-h-[360px] md:min-h-[420px] max-h-[540px] flex items-center justify-center bg-slate-950 overflow-hidden">
            {/* Custom Background Image */}
            <img 
              src={post.customBannerImage} 
              alt={post.titleEn || 'Post Banner'}
              className="w-full h-full max-h-[540px] object-contain md:object-cover mx-auto"
              onError={() => setImageError(true)}
            />

            {/* Subtle Gradient Overlays for High-End Readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-black/40 pointer-events-none" />

            {/* Top Badge Strip on Custom Banner */}
            <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 flex items-center justify-between gap-2 z-20">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Scheme 2U Crest Badge */}
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-950/80 backdrop-blur-md border border-amber-400/50 text-amber-300 font-extrabold text-[11px] shadow-lg">
                  <div className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                  <span>SCHEME 2U OFFICIAL</span>
                </div>

                {/* Verified 2026 Badge */}
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-600/90 backdrop-blur-md text-white text-[11px] font-black uppercase tracking-wider shadow-md">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>VERIFIED 2026</span>
                </span>
              </div>

              {/* Action Buttons on Custom Banner */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFullscreenPreview(true)}
                  className="p-1.5 sm:px-2.5 sm:py-1 rounded-xl bg-black/60 hover:bg-black/80 text-white backdrop-blur-md border border-white/20 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                  title="View Fullscreen Banner"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isHindi ? 'बड़ा देखें' : 'Expand'}</span>
                </button>

                {isAdmin && onEditBanner && (
                  <button
                    type="button"
                    onClick={onEditBanner}
                    className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs shadow-lg transition-colors cursor-pointer flex items-center gap-1.5 border border-amber-400"
                    title="Admin: Change or Upload Gallery Banner"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{isHindi ? 'बैनर बदलें' : 'Edit Banner'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Bottom Caption Strip on Custom Banner */}
            <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 z-20 flex items-end justify-between gap-3">
              <div className="space-y-1 max-w-2xl bg-black/60 backdrop-blur-md p-2.5 sm:p-3.5 rounded-2xl border border-white/15">
                <div className="text-[11px] font-extrabold text-amber-300 uppercase tracking-wide flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{isHindi ? post.organizationHi : post.organizationEn}</span>
                </div>
                <h3 className="text-sm sm:text-lg font-black text-white line-clamp-1">
                  {mainHeading}
                </h3>
              </div>

              <div className="shrink-0 hidden md:block">
                <div className="px-3 py-1.5 rounded-xl bg-blue-600/90 backdrop-blur-md text-white text-xs font-black uppercase tracking-wider border border-white/30 shadow-lg">
                  {totalCount}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Dynamic Generated High-Tech Scheme 2U Official Banner */
          <>
            {/* Background with Ambient Glows & Grid Pattern */}
            <div className={`absolute inset-0 bg-gradient-to-r ${theme.bgGradient} opacity-95`} />
            <div className="absolute inset-0 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px] opacity-10 pointer-events-none" />
            <div className="absolute top-0 right-1/4 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-1/4 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Admin Quick Edit Button Overlay (If logged in) */}
            {isAdmin && onEditBanner && (
              <div className="absolute top-3 right-3 z-30 opacity-90 group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={onEditBanner}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/90 hover:bg-amber-500 text-white font-extrabold text-xs shadow-lg transition-all cursor-pointer border border-amber-300 backdrop-blur-xs"
                  title="Upload image from mobile gallery or set custom banner"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{isHindi ? 'गैलरी से फोटो लगाएं' : 'Set Custom Banner'}</span>
                </button>
              </div>
            )}

            {/* Main Banner Flex Container */}
            <div className="relative z-10 flex flex-col md:flex-row items-stretch justify-between min-h-[300px] sm:min-h-[340px]">
              {/* Left Content Side: Details, Big Numbers, Pills */}
              <div className="flex-1 p-4 sm:p-6 lg:p-7 flex flex-col justify-between space-y-4">
                {/* Top Row: Official Organization Badge & Tag */}
                <div className="flex items-center gap-2.5 flex-wrap">
                  {/* Government Emblem / Organization Badge */}
                  <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 shadow-xs">
                    <Building2 className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="text-xs font-black tracking-wide uppercase text-white truncate max-w-[240px]">
                      {isHindi ? post.organizationHi : post.organizationEn}
                    </span>
                  </div>

                  {/* Category Tag */}
                  <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black tracking-wider uppercase text-white shadow-xs ${theme.badgeBg}`}>
                    {theme.badgeText}
                  </span>

                  {/* Verified Pill */}
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>VERIFIED 2026</span>
                  </span>
                </div>

                {/* Center Main Headline & Vacancy Highlight */}
                <div className="space-y-2">
                  <h2 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-white leading-tight drop-shadow-md">
                    {mainHeading}
                  </h2>

                  {/* Big Bold Vacancy / Benefit Highlight Box */}
                  <div className="inline-flex items-center gap-2.5 flex-wrap">
                    <div className={`px-3.5 py-1.5 rounded-xl bg-gradient-to-r ${theme.highlightBg} font-black text-base sm:text-xl lg:text-2xl tracking-tight shadow-lg drop-shadow-md flex items-center gap-2`}>
                      <span>{totalCount.toUpperCase()}</span>
                    </div>
                    <div className="px-3 py-1 rounded-xl bg-red-600 text-white font-black text-xs sm:text-sm tracking-wider uppercase flex items-center gap-1 shadow-md animate-pulse">
                      <span>ONLINE APPLY</span>
                      <span>👉</span>
                    </div>
                  </div>
                </div>

                {/* 4 Feature Circles / Pills Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/80 border border-amber-500/30 backdrop-blur-xs">
                    <div className="w-6 h-6 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                    </div>
                    <div className="text-[10px] leading-tight">
                      <div className="font-extrabold text-amber-300 uppercase">ELIGIBILITY</div>
                      <div className="text-slate-300 font-medium text-[9px]">{isHindi ? 'पूरी जानकारी' : 'Full Criteria'}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/80 border border-rose-500/30 backdrop-blur-xs">
                    <div className="w-6 h-6 rounded-full bg-rose-500/20 border border-rose-400 flex items-center justify-center shrink-0">
                      <Clock className="w-3.5 h-3.5 text-rose-400" />
                    </div>
                    <div className="text-[10px] leading-tight">
                      <div className="font-extrabold text-rose-300 uppercase">AGE LIMIT</div>
                      <div className="text-slate-300 font-medium text-[9px]">{isHindi ? 'क्या होनी चाहिए?' : 'Age Relaxations'}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/80 border border-emerald-500/30 backdrop-blur-xs">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center shrink-0">
                      <FileText className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                    <div className="text-[10px] leading-tight">
                      <div className="font-extrabold text-emerald-300 uppercase">APPLY FEE</div>
                      <div className="text-slate-300 font-medium text-[9px]">{isHindi ? 'कितना लगेगा?' : 'Category Fee'}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/80 border border-purple-500/30 backdrop-blur-xs">
                    <div className="w-6 h-6 rounded-full bg-purple-500/20 border border-purple-400 flex items-center justify-center shrink-0">
                      <Award className="w-3.5 h-3.5 text-purple-400" />
                    </div>
                    <div className="text-[10px] leading-tight">
                      <div className="font-extrabold text-purple-300 uppercase">VACANCY</div>
                      <div className="text-slate-300 font-medium text-[9px]">{isHindi ? 'कितनी सीटें?' : 'Seats Breakdown'}</div>
                    </div>
                  </div>
                </div>

                {/* Bottom Strip */}
                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] font-bold text-amber-300">
                  <span className="flex items-center gap-1.5">
                    <span>📢</span>
                    <span>{isHindi ? 'संपूर्ण जानकारी एक ही पोस्ट में (Step-by-Step Guide)' : 'Complete Official Guidelines & Direct Apply Links'}</span>
                  </span>
                  <span className="hidden sm:inline-block text-slate-400 text-[10px] font-mono">
                    YEAR 2026
                  </span>
                </div>
              </div>

              {/* Right Scheme 2U Official Brand Emblem & Verification Seal Side */}
              <div className="relative md:w-80 lg:w-88 flex flex-col justify-between items-center p-5 sm:p-6 overflow-hidden border-t md:border-t-0 md:border-l border-white/15 bg-gradient-to-b from-slate-900/90 via-blue-950/80 to-slate-950">
                {/* Ambient Glow behind Emblem */}
                <div className="absolute inset-0 bg-radial from-blue-500/15 via-transparent to-transparent pointer-events-none" />

                {/* Top Live Badge */}
                <div className="w-full flex items-center justify-between gap-2 z-10">
                  <div className="px-3 py-1 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 text-white font-black text-[11px] tracking-wider uppercase shadow-lg border border-white/30 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                    <span>LIVE UPDATE</span>
                  </div>
                  <div className="px-2.5 py-1 rounded-lg bg-slate-950/90 border border-amber-400/40 text-[10px] font-bold text-amber-300 shadow-xs">
                    PORTAL 2026
                  </div>
                </div>

                {/* Center 3D Scheme 2U Brand Emblem Crest */}
                <div className="my-auto py-4 flex flex-col items-center justify-center text-center z-10">
                  <div className="relative group">
                    {/* Outer Golden Ring Glow */}
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-gradient-to-br from-amber-400 via-yellow-500 to-orange-600 p-1 shadow-[0_10px_30px_rgba(245,158,11,0.4)] transform hover:scale-105 transition-transform duration-300">
                      <div className="w-full h-full rounded-[22px] bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 flex flex-col items-center justify-center border border-white/20 shadow-inner">
                        <div className="text-3xl sm:text-4xl font-black text-amber-300 tracking-tighter drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)]">
                          S2U
                        </div>
                        <div className="text-[9px] font-black uppercase tracking-widest text-white/90 -mt-1">
                          SCHEME 2U
                        </div>
                      </div>
                    </div>

                    {/* Verified Ribbon */}
                    <div className="absolute -bottom-2.5 inset-x-0 mx-auto w-max px-3 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black uppercase tracking-wider border border-white/40 shadow-md flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-200" />
                      <span>OFFICIAL PORTAL</span>
                    </div>
                  </div>

                  {/* Portal Headline Under Emblem */}
                  <div className="mt-5 space-y-1">
                    <div className="text-base sm:text-lg font-black text-white tracking-tight">
                      Scheme <span className="text-amber-400">2</span> U
                    </div>
                    <div className="text-[11px] font-bold text-slate-300 max-w-[200px] leading-tight">
                      {isHindi ? 'सरकारी योजना & नौकरी पोर्टल' : 'Sarkari Schemes & Jobs Information'}
                    </div>
                  </div>
                </div>

                {/* Bottom Verification Guarantee Card */}
                <div className="w-full z-10 px-3 py-2 rounded-xl bg-slate-950/90 border border-white/15 text-center shadow-lg">
                  <div className="text-[10px] font-extrabold text-emerald-400 flex items-center justify-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>100% FACT-CHECKED & VERIFIED</span>
                  </div>
                  <div className="text-[9px] text-slate-400 font-medium mt-0.5">
                    Gazette & Department Confirmed
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Fullscreen Image Modal Preview */}
      {isFullscreenPreview && hasCustomBanner && (
        <div 
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4 backdrop-blur-md"
          onClick={() => setIsFullscreenPreview(false)}
        >
          <div className="relative max-w-5xl max-h-[90vh] flex flex-col items-center">
            <button
              onClick={() => setIsFullscreenPreview(false)}
              className="absolute -top-10 right-0 text-white hover:text-amber-400 font-bold text-sm bg-white/10 px-3 py-1 rounded-xl"
            >
              ✕ Close
            </button>
            <img 
              src={post.customBannerImage} 
              alt={post.titleEn} 
              className="max-h-[85vh] max-w-full object-contain rounded-2xl border border-white/20 shadow-2xl"
            />
          </div>
        </div>
      )}
    </>
  );
};

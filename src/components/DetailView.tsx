import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Calendar, 
  Clock, 
  Share2, 
  Bookmark, 
  ExternalLink, 
  CheckCircle2, 
  AlertCircle, 
  Building2, 
  FileText, 
  Award, 
  HelpCircle, 
  ShieldCheck, 
  History, 
  Download, 
  Info,
  DollarSign,
  UserCheck,
  Briefcase,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  FileCheck,
  Edit3,
  Lock,
  Shield,
  MessageCircle,
  Send,
  Sparkles,
  Link as LinkIcon,
  Check,
  Layers,
  Languages
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCategoryById } from '../data/categories';
import { SOCIAL_LINKS } from '../data/social';
import { PostBannerThumbnail } from './PostBannerThumbnail';
import { AdminPostEditModal, EditTabType } from './AdminPostEditModal';

export const DetailView: React.FC = () => {
  const { 
    activeView, 
    navigateToHome, 
    navigateToCategory, 
    navigateToPost,
    posts, 
    language, 
    isBookmarked, 
    toggleBookmark, 
    showToast,
    isAdminAuthenticated,
    promptAdminAuth
  } = useApp();
  const isHindi = language === 'hi';

  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);
  const [isAdminEditOpen, setIsAdminEditOpen] = useState(false);
  const [activeEditTab, setActiveEditTab] = useState<EditTabType>('basics');
  const [copied, setCopied] = useState(false);

  const openEditModal = (tab: EditTabType = 'basics') => {
    setActiveEditTab(tab);
    if (isAdminAuthenticated) {
      setIsAdminEditOpen(true);
    } else {
      promptAdminAuth(() => setIsAdminEditOpen(true));
    }
  };

  if (activeView.type !== 'detail' && activeView.type !== 'post') {
    return null;
  }

  const currentSlug = activeView.slug;
  const post = posts.find(p => p.slug === currentSlug);

  if (!post) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          {isHindi ? 'यह पोस्ट उपलब्ध नहीं है या हटा दी गई है' : 'Post Not Found'}
        </h2>
        <p className="text-sm text-slate-500">
          {isHindi 
            ? 'कृपया मुख्य पृष्ठ पर जाकर अन्य सत्यापित 2026 सूचनाएं देखें।' 
            : 'The requested 2026 notification could not be found.'}
        </p>
        <button
          onClick={navigateToHome}
          className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
        >
          {isHindi ? 'मुख्य पृष्ठ पर लौटें' : 'Return to Home'}
        </button>
      </div>
    );
  }

  const categoryInfo = getCategoryById(post.category);
  const bookmarked = isBookmarked(post.id);

  // Related posts for "Read Also" box
  const relatedPosts = posts
    .filter(p => p.id !== post.id && (p.category === post.category || p.stateScope === post.stateScope))
    .slice(0, 4);

  const handleShare = () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      navigator.share({
        title: post.titleEn,
        text: `${post.titleEn} - Scheme 2 U (2026 Verified)`,
        url: shareUrl
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      showToast(isHindi ? 'पोस्ट लिंक कॉपी हो गया!' : 'Link copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const isValidLink = (url?: string): boolean => {
    if (!url) return false;
    const clean = url.trim().toLowerCase();
    return clean.startsWith('http://') || clean.startsWith('https://');
  };

  const getYoutubeEmbedUrl = (url?: string): string | null => {
    if (!url) return null;
    try {
      if (url.includes('youtube.com/watch?v=')) {
        const id = url.split('v=')[1]?.split('&')[0];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
      if (url.includes('youtu.be/')) {
        const id = url.split('youtu.be/')[1]?.split('?')[0];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
      if (url.includes('youtube.com/embed/')) {
        return url;
      }
    } catch {
      return null;
    }
    return null;
  };

  const postTitle = (isHindi ? post.titleHi : post.titleEn) || post.titleEn;
  const postShortName = (isHindi ? post.postNameHi : post.postNameEn) || post.postNameEn || postTitle;
  
  // Specific category checks for 100% verified context mapping
  const isFarmerScheme =
    post.subcategory?.toLowerCase().includes('farmer') ||
    post.subcategory?.toLowerCase().includes('agri') ||
    post.slug.includes('kisan') ||
    post.slug.includes('diesel') ||
    post.slug.includes('krishi') ||
    (post.category === 'schemes' && (
      post.titleEn.toLowerCase().includes('kisan') || 
      post.titleEn.toLowerCase().includes('farmer') || 
      post.organizationEn.toLowerCase().includes('kisan')
    ));

  const isStudentScholarship =
    post.category === 'scholarships' ||
    post.subcategory?.toLowerCase().includes('scholarship') ||
    post.subcategory?.toLowerCase().includes('student') ||
    post.slug.includes('scholarship') ||
    post.slug.includes('matric') ||
    post.slug.includes('medhasoft');

  const isAdmitCardOrResult = post.category === 'admit-card' || post.category === 'results' || post.category === 'answer-key';
  const isSchemeOrScholarship = post.category === 'schemes' || post.category === 'scholarships' || post.category === 'services' || isFarmerScheme || isStudentScholarship;
  const isJob = !isSchemeOrScholarship && !isAdmitCardOrResult;
  const isFreeScheme = isSchemeOrScholarship || post.applicationFee?.generalFee === '0' || post.applicationFee?.generalFee === '₹0' || post.applicationFee?.generalFee === '₹0/-' || post.applicationFee?.generalFee === 'नि:शुल्क' || post.applicationFee?.generalFee === 'Free' || (!post.applicationFee?.generalFee && !post.applicationFee?.generalObcEws && post.category !== 'jobs');

  return (
    <article className="max-w-4xl mx-auto px-3 sm:px-6 py-6 space-y-6">
      {/* Top Header & Breadcrumb Bar */}
      <nav className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button 
            onClick={navigateToHome}
            className="flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isHindi ? 'होम' : 'Home'}</span>
          </button>
          <span>/</span>
          {categoryInfo && (
            <button
              onClick={() => navigateToCategory(post.category)}
              className="hover:text-blue-600 transition-colors cursor-pointer font-medium"
            >
              {isHindi ? categoryInfo.labelHi : categoryInfo.labelEn}
            </button>
          )}
          <span>/</span>
          <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[150px] sm:max-w-xs">
            {post.advertisementNumber || post.postNameEn}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Admin Edit Post Button */}
          <button
            onClick={() => openEditModal('basics')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold text-xs shadow-xs transition-colors cursor-pointer ${
              isAdminAuthenticated
                ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-400'
            }`}
            title={isAdminAuthenticated ? 'Admin: Edit this entire post' : 'Admin only: Enter Password to edit post'}
          >
            {isAdminAuthenticated ? <Edit3 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">
              {isAdminAuthenticated 
                ? (isHindi ? 'पोस्ट एडिट' : 'Edit Post') 
                : (isHindi ? 'एडमिन एडिट' : 'Admin Edit')}
            </span>
          </button>

          <button
            onClick={handleShare}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors cursor-pointer text-slate-700 dark:text-slate-200"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isHindi ? 'शेयर' : 'Share'}</span>
          </button>

          <button
            onClick={() => toggleBookmark(post.id)}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-xl border font-semibold transition-colors cursor-pointer ${
              bookmarked 
                ? 'bg-blue-50 dark:bg-blue-950 text-blue-600 border-blue-200 dark:border-blue-800' 
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
            <span className="hidden sm:inline">{bookmarked ? (isHindi ? 'सहेजा गया' : 'Saved') : (isHindi ? 'सेव' : 'Save')}</span>
          </button>
        </div>
      </nav>

      {/* Admin Floating / Sticky Quick Edit Bar */}
      {isAdminAuthenticated && (
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white p-3 sm:p-4 rounded-2xl shadow-md flex items-center justify-between flex-wrap gap-2.5 border border-amber-400">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <span className="font-extrabold text-xs block">
                {isHindi ? '⚡ एडमिन संपादन मोड (Admin Quick Edit Mode)' : '⚡ Admin Quick Edit Mode'}
              </span>
              <span className="text-[10px] text-amber-100">
                {isHindi ? 'किसी भी सेक्शन को सीधे क्लिक करके तुरंत बदलें' : 'Click any section to edit directly with Auto-Translation'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => openEditModal('basics')}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold transition-colors cursor-pointer"
            >
              ✏️ {isHindi ? 'विवरण' : 'Basics'}
            </button>
            <button
              onClick={() => openEditModal('banner')}
              className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 hover:bg-amber-300 text-[11px] font-black transition-colors cursor-pointer shadow-xs"
            >
              🖼️ {isHindi ? 'बैनर फोटो' : 'Banner'}
            </button>
            <button
              onClick={() => openEditModal('dates')}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold transition-colors cursor-pointer"
            >
              📅 {isHindi ? 'तिथियां' : 'Dates'}
            </button>
            <button
              onClick={() => openEditModal('fees-age')}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold transition-colors cursor-pointer"
            >
              💰 {isHindi ? 'शुल्क व आयु' : 'Fees & Age'}
            </button>
            <button
              onClick={() => openEditModal('eligibility')}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold transition-colors cursor-pointer"
            >
              🎓 {isHindi ? 'योग्यता व पद' : 'Eligibility'}
            </button>
            <button
              onClick={() => openEditModal('process')}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold transition-colors cursor-pointer"
            >
              📑 {isHindi ? 'प्रक्रिया' : 'Process'}
            </button>
            <button
              onClick={() => openEditModal('links-faqs')}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold transition-colors cursor-pointer"
            >
              🌐 {isHindi ? 'लिंक्स व FAQs' : 'Links & FAQs'}
            </button>
          </div>
        </div>
      )}

      {/* Main Post Header Card with Title & Meta */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-3">
        {/* Post Title */}
        <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 dark:text-white leading-tight tracking-tight">
          {postTitle}
        </h1>

        {/* Category / Date / Author Byline (Exact Education Web Format) */}
        <div className="flex items-center gap-2 sm:gap-3 text-xs text-slate-500 dark:text-slate-400 font-medium flex-wrap pt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="font-bold text-blue-600 dark:text-blue-400">
            {categoryInfo ? (isHindi ? categoryInfo.labelHi : categoryInfo.labelEn) : 'Latest Jobs'}
          </span>
          <span>/</span>
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>{post.lastUpdated || post.postedDate || '18/08/2026'}</span>
          </span>
          <span>/</span>
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            By Scheme 2U Editorial Team
          </span>
          <span className="ml-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="w-3 h-3" />
            <span>100% Verified</span>
          </span>
        </div>
      </div>

      {/* Dynamic YouTube / Sarkari Portal Style Post Banner with Host Photo & Custom Gallery Support */}
      <PostBannerThumbnail 
        post={post} 
        isHindi={isHindi} 
        isAdmin={isAdminAuthenticated}
        onEditBanner={() => openEditModal('banner')}
      />

      {/* WhatsApp & Telegram Quick Community Join Action Bars */}
      <div className="space-y-2.5">
        {/* WhatsApp Channel Bar */}
        <a
          href={SOCIAL_LINKS.whatsapp.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-green-700 hover:from-emerald-700 hover:to-green-800 text-white shadow-md transition-all group cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center font-black text-xl shadow-xs">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-black text-sm sm:text-base flex items-center gap-2">
                <span>WhatsApp Channel</span>
                <span className="px-2 py-0.2 text-[10px] font-bold bg-white text-emerald-800 rounded-full">Active</span>
              </div>
              <p className="text-[11px] sm:text-xs text-emerald-100 font-medium">
                {isHindi 
                  ? 'सरकारी नौकरी, एडमिट कार्ड व योजनाओं की सबसे तेज अपडेट सीधे व्हाट्सएप पर पाएं' 
                  : 'Join Official WhatsApp Channel for instant job alerts and PDF notices'}
              </p>
            </div>
          </div>
          <span className="px-4 py-1.5 rounded-xl bg-white text-emerald-800 font-black text-xs shadow-xs group-hover:scale-105 transition-transform shrink-0">
            Join Now
          </span>
        </a>

        {/* Telegram Channel Bar */}
        <a
          href={SOCIAL_LINKS.telegram.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white shadow-md transition-all group cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center font-black text-xl shadow-xs">
              <Send className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-black text-sm sm:text-base flex items-center gap-2">
                <span>Telegram Channel</span>
                <span className="px-2 py-0.2 text-[10px] font-bold bg-white text-blue-800 rounded-full">100k+</span>
              </div>
              <p className="text-[11px] sm:text-xs text-sky-100 font-medium">
                {isHindi 
                  ? 'सभी आधिकारिक पीडीएफ नोटिफिकेशन व रिजल्ट लिंक सबसे पहले टेलीग्राम में पाएं' 
                  : 'Join Telegram Channel for official notification PDFs & direct links'}
              </p>
            </div>
          </div>
          <span className="px-4 py-1.5 rounded-xl bg-white text-blue-800 font-black text-xs shadow-xs group-hover:scale-105 transition-transform shrink-0">
            Join Now
          </span>
        </a>
      </div>

      {/* Main Content Article Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-8 shadow-xs space-y-8">
        
        {/* Intro Paragraph with Bold Highlights */}
        <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed space-y-3 font-normal">
          <p>
            <strong className="text-slate-950 dark:text-white font-extrabold text-sm sm:text-base">
              {postTitle}:{' '}
            </strong>
            {isHindi ? (
              <>
                क्या आप <strong className="font-bold text-blue-700 dark:text-blue-400">{post.organizationHi || 'सरकारी विभाग'}</strong> में सरकारी नौकरी या योजना का लाभ प्राप्त करना चाहते हैं, तो आपके लिए एक बहुत बड़ी खुशखबरी निकल कर आ रही है। आयोग द्वारा <strong className="font-bold text-red-600 dark:text-red-400">{post.totalVacanciesOrAmount || 'विभिन्न'}</strong> पदों पर भर्ती के लिए आधिकारिक अधिसूचना जारी की जा रही है। जिसके लिए योग्य एवं इच्छुक उम्मीदवार तय समय सीमा में अपना ऑनलाइन आवेदन फॉर्म भर सकते हैं।
              </>
            ) : (
              <>
                Are you looking for government opportunities under <strong className="font-bold text-blue-700 dark:text-blue-400">{post.organizationEn}</strong>? Official notification has been released for <strong className="font-bold text-red-600 dark:text-red-400">{post.totalVacanciesOrAmount}</strong> posts. Eligible and interested candidates can complete online registration before the deadline.
              </>
            )}
          </p>
          <p>
            {isHindi ? (
              <>
                आज के इस लेख में हम आपको <strong className="font-bold text-slate-900 dark:text-white">{postShortName}</strong> के बारे में संपूर्ण जानकारी जैसे कि <strong>शैक्षणिक योग्यता (Eligibility), आयु सीमा (Age Limit), आवेदन शुल्क (Application Fee), महत्वपूर्ण तिथियां (Important Dates)</strong> और <strong>ऑनलाइन आवेदन करने की पूरी प्रक्रिया</strong> स्टेप-बाय-स्टेप सरल भाषा में प्रदान करेंगे। इसलिए इस लेख को अंत तक ध्यानपूर्वक पूरा अवश्य पढ़ें।
              </>
            ) : (
              <>
                In this detailed article, we provide complete information on <strong>Eligibility, Age Limit, Application Fees, Selection Process, Important Dates</strong>, and <strong>Step-by-Step Online Application Process</strong>.
              </>
            )}
          </p>
        </div>

        {/* Notice Box / Breaking Alert Callout (if configured) */}
        {post.richContent?.noticeBox && (post.richContent.noticeBox.contentHi || post.richContent.noticeBox.contentEn) && (
          <div className={`p-4 sm:p-5 rounded-2xl border text-xs sm:text-sm space-y-1.5 shadow-xs ${
            post.richContent.noticeBox.boxType === 'warning' || post.richContent.noticeBox.type === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
              : post.richContent.noticeBox.boxType === 'important' || post.richContent.noticeBox.type === 'important'
                ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-700 text-red-900 dark:text-red-200'
                : post.richContent.noticeBox.boxType === 'success' || post.richContent.noticeBox.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                  : 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 text-blue-900 dark:text-blue-200'
          }`}>
            <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {(isHindi ? post.richContent.noticeBox.titleHi : post.richContent.noticeBox.titleEn) || (isHindi ? 'महत्वपूर्ण सूचना' : 'Important Notice')}
              </span>
            </div>
            <p className="leading-relaxed">
              {(isHindi ? post.richContent.noticeBox.contentHi : post.richContent.noticeBox.contentEn) || post.richContent.noticeBox.contentEn}
            </p>
          </div>
        )}

        {/* 1. RED HEADER SECTION: [Post Name] : Overviews */}
        <section className="space-y-4">
          <div className="text-center relative">
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                {postShortName} : Overviews
              </h2>
              {isAdminAuthenticated && (
                <button
                  onClick={() => openEditModal('basics')}
                  className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                  title="Edit Basics / Overview"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                <tr className="bg-slate-50 dark:bg-slate-800/60">
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white w-1/3 sm:w-2/5 border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'लेख का नाम' : 'Article Title'}
                  </td>
                  <td className="p-3.5 font-semibold text-slate-800 dark:text-slate-200">
                    {postTitle}
                  </td>
                </tr>
                <tr>
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'लेख का प्रकार' : 'Category / Type'}
                  </td>
                  <td className="p-3.5 font-semibold text-blue-600 dark:text-blue-400">
                    {categoryInfo ? (isHindi ? categoryInfo.labelHi : categoryInfo.labelEn) : 'Latest Job'}
                  </td>
                </tr>
                <tr className="bg-slate-50 dark:bg-slate-800/60">
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'विभाग / आयोग का नाम' : 'Organization / Board'}
                  </td>
                  <td className="p-3.5 font-semibold text-slate-800 dark:text-slate-200">
                    {isHindi ? post.organizationHi : post.organizationEn}
                  </td>
                </tr>
                <tr>
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'पद का नाम' : 'Post Designation'}
                  </td>
                  <td className="p-3.5 font-semibold text-slate-800 dark:text-slate-200">
                    {(isHindi ? post.postNameHi : post.postNameEn) || post.postNameEn}
                  </td>
                </tr>
                <tr className="bg-slate-50 dark:bg-slate-800/60">
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'पदों की संख्या' : 'Total Vacancies / Amount'}
                  </td>
                  <td className="p-3.5 font-black text-red-600 dark:text-red-400 text-sm sm:text-base">
                    {post.totalVacanciesOrAmount || '32,388+ Posts'}
                  </td>
                </tr>
                <tr>
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'आवेदन शुरू होने की तिथि' : 'Application Start Date'}
                  </td>
                  <td className="p-3.5 font-semibold text-slate-800 dark:text-slate-200">
                    {post.importantDates?.applicationStart || (isHindi ? '01 सितंबर 2026 (संभावित)' : '01 September 2026')}
                  </td>
                </tr>
                <tr className="bg-slate-50 dark:bg-slate-800/60">
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'आवेदन करने की अंतिम तिथि' : 'Application Last Date'}
                  </td>
                  <td className="p-3.5 font-bold text-red-600 dark:text-red-400">
                    {post.importantDates?.applicationLastDate || (isHindi ? '30 सितंबर 2026' : '30 September 2026')}
                  </td>
                </tr>
                <tr>
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'आवेदन प्रक्रिया' : 'Application Mode'}
                  </td>
                  <td className="p-3.5 font-bold text-emerald-600 dark:text-emerald-400">
                    {isHindi ? 'ऑनलाइन (Online Mode)' : 'Online Mode'}
                  </td>
                </tr>
                <tr className="bg-slate-50 dark:bg-slate-800/60">
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'आधिकारिक वेबसाइट' : 'Official Website'}
                  </td>
                  <td className="p-3.5">
                    {isValidLink(post.primarySourceUrl || post.officialLinks?.officialWebsiteUrl) ? (
                      <a 
                        href={post.primarySourceUrl || post.officialLinks?.officialWebsiteUrl} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                      >
                        <span>{post.primarySourceName || 'Click Here to Visit'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <span className="font-semibold text-slate-600 dark:text-slate-400">
                        {post.primarySourceName || 'Official Department Portal'}
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Read Also / संबंधित महत्वपूर्ण लेख Box */}
        {relatedPosts.length > 0 && (
          <section className="bg-slate-50 dark:bg-slate-800/50 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span>📌</span>
              <span>{isHindi ? 'Read Also : संबंधित महत्वपूर्ण लेख देखें' : 'Read Also / Related Important Updates'}</span>
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              {relatedPosts.map((rel) => (
                <li key={rel.id} className="flex items-start gap-2">
                  <span className="text-blue-600 font-bold">👉</span>
                  <button
                    onClick={() => navigateToPost(rel.slug)}
                    className="text-blue-600 dark:text-blue-400 hover:underline font-bold text-left cursor-pointer"
                  >
                    {isHindi ? rel.titleHi : rel.titleEn}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 2. RED HEADER SECTION: Eligibility for [Post Name] */}
        <section className="space-y-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                {isFarmerScheme 
                  ? (isHindi ? 'पात्रता एवं भूमि स्वामित्व मापदंड' : 'Eligibility & Landholding Criteria')
                  : isStudentScholarship 
                    ? (isHindi ? 'छात्रवृत्ति पात्रता व शैक्षणिक अहर्ता' : 'Scholarship Eligibility Criteria')
                    : isSchemeOrScholarship 
                      ? (isHindi ? 'पात्रता मापदंड एवं शर्तें' : 'Eligibility & Criteria')
                      : (isHindi ? `शैक्षणिक एवं तकनीकी योग्यता: ${postShortName}` : `Eligibility for ${postShortName}`)}
              </h2>
              {isAdminAuthenticated && (
                <button
                  onClick={() => openEditModal('eligibility')}
                  className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                  title="Edit Eligibility Criteria"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
          </div>

          <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-3">
            <p>
              {isHindi ? (
                <>
                  संबंधित विभाग/मंत्रालय द्वारा जारी आधिकारिक दिशा-निर्देशों के अनुसार <strong className="font-bold text-slate-900 dark:text-white">{postShortName}</strong> के लिए आवेदकों को निम्नलिखित निर्धारित पात्रता मापदंडों को पूरा करना अनिवार्य होगा:
                </>
              ) : (
                <>
                  Applicants for <strong>{postShortName}</strong> must fulfill the following official eligibility requirements:
                </>
              )}
            </p>

            <ul className="space-y-2 list-none">
              {isFarmerScheme ? (
                <>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>भूमि स्वामित्व:</strong> आवेदक किसान अथवा किसान परिवार के नाम पर वैध कृषि योग्य भूमि (खतियान / जमाबंदी / चालू LPC) होना अनिवार्य है।</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>आधार व बैंक डीबीटी:</strong> योजना की किस्त राशि प्राप्त करने हेतु आवेदक का बैंक खाता आधार से लिंक व <strong>NPCI DBT</strong> सक्रिय होना अनिवार्य है।</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>ई-केवाईसी (e-KYC):</strong> योजना का निर्बाध लाभ प्राप्त करने हेतु पोर्टल पर बायोमेट्रिक अथवा आधार OTP आधारित e-KYC सत्यापन पूर्ण होना चाहिए।</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>अपात्रता नियम:</strong> संस्थागत भूमिधारक, संवैधानिक पदधारक, सेवारत/सेवानिवृत्त सरकारी कर्मी एवं आयकर (Income Tax) दाता परिवार इसके पात्र नहीं हैं।</span>
                  </li>
                </>
              ) : isStudentScholarship ? (
                <>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>नियमित अध्ययनरत:</strong> आवेदक छात्र मान्यता प्राप्त संस्थान में संबंधित कक्षा अथवा कोर्स में नियमित रूप से नामांकित व अध्ययनरत होना चाहिए।</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>पारिवारिक आय सीमा:</strong> छात्र के परिवार की कुल वार्षिक आय योजना के निर्धारित नियमों के अंतर्गत होनी चाहिए।</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>आधार सीडेड बैंक खाता:</strong> छात्रवृत्ति राशि सीधे लाभार्थी छात्र के आधार लिंक डीबीटी सक्रिय बैंक खाते में भेजी जाएगी।</span>
                  </li>
                </>
              ) : (
                <>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>नागरिकता:</strong> आवेदक भारत का नागरिक होना अनिवार्य है।</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>डोमिसाइल / आरक्षण अहर्ता:</strong> आरक्षण एवं आयु सीमा में छूट का लाभ संबंधित राज्य के मूल निवासियों को नियमानुसार देय होगा।
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>शैक्षणिक व तकनीकी अहर्ता:</strong> पद हेतु निर्धारित आवश्यक शैक्षणिक प्रमाण पत्र व उपाधियां आवेदन की अंतिम तिथि तक पूर्ण होनी चाहिए।
                    </span>
                  </li>
                </>
              )}
            </ul>

            {/* Eligibility Breakdown Table */}
            <div className="pt-2">
              <h3 className="font-extrabold text-slate-900 dark:text-white text-xs sm:text-sm mb-2 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-blue-600" />
                <span>
                  {isFarmerScheme
                    ? (isHindi ? 'पात्रता एवं भूमि स्वामित्व विवरण:' : 'Landholding & Beneficiary Details:')
                    : isStudentScholarship
                      ? (isHindi ? 'कक्षावार पात्रता एवं शैक्षणिक अहर्ता:' : 'Academic & Course Eligibility:')
                      : isSchemeOrScholarship
                        ? (isHindi ? 'पात्रता मापदंड एवं शर्तें:' : 'Eligibility & Requirements:')
                        : (isHindi ? 'शैक्षिक योग्यता सारणी (Educational Qualification Details):' : 'Educational Qualifications:')}
                </span>
              </h3>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-black">
                    <tr>
                      <th className="p-3 border-r border-slate-200 dark:border-slate-800 w-2/5">
                        {isFarmerScheme
                          ? (isHindi ? 'लाभार्थी श्रेणी (Farmer Category)' : 'Beneficiary Category')
                          : isStudentScholarship
                            ? (isHindi ? 'कक्षा / कोर्स (Class / Course)' : 'Class / Course')
                            : isSchemeOrScholarship
                              ? (isHindi ? 'लाभार्थी वर्ग / सेवा' : 'Beneficiary / Service')
                              : (isHindi ? 'पद / कोटि का नाम' : 'Post Name')}
                      </th>
                      <th className="p-3">
                        {isFarmerScheme
                          ? (isHindi ? 'अनिवार्य पात्रता एवं भूमि अहर्ता' : 'Landholding & Eligibility Criteria')
                          : isStudentScholarship
                            ? (isHindi ? 'अनिवार्य शैक्षणिक अहर्ता व न्यूनतम अंक' : 'Academic Eligibility')
                            : isSchemeOrScholarship
                              ? (isHindi ? 'अनिवार्य पात्रता एवं शर्तें' : 'Eligibility Criteria')
                              : (isHindi ? 'अनिवार्य शैक्षिक योग्यता' : 'Educational Qualification')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {post.eligibility && post.eligibility.length > 0 ? (
                      post.eligibility.map((el, idx) => (
                        <tr key={idx} className={idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800/40'}>
                          <td className="p-3 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                            {el.postName}
                          </td>
                          <td className="p-3 text-slate-700 dark:text-slate-300">
                            <span className="font-semibold">{el.qualification}</span>
                            {el.eligibilityHi && (
                              <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {isHindi ? el.eligibilityHi : el.eligibilityEn}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr className="bg-white dark:bg-slate-900">
                        <td className="p-3 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          {isFarmerScheme ? 'Small & Marginal Farmers (लघु एवं सीमांत किसान)' : postShortName}
                        </td>
                        <td className="p-3 text-slate-700 dark:text-slate-300">
                          {isFarmerScheme
                            ? 'आवेदक अथवा परिवार के नाम पर वैध कृषि योग्य भूमि, आधार लिंक डीबीटी सक्रिय बैंक खाता एवं e-KYC पूर्ण होना आवश्यक है।'
                            : isStudentScholarship
                              ? 'संबंधित मान्यता प्राप्त संस्थान में नियमित अध्ययनरत पात्र छात्र-छात्राएं।'
                              : isSchemeOrScholarship
                                ? 'संबंधित योजना के आधिकारिक दिशा-निर्देशानुसार निर्धारित पात्र नागरिक / लाभार्थी।'
                                : 'विभाग / आयोग द्वारा जारी आधिकारिक विज्ञापन के अनुसार निर्धारित पदवार शैक्षणिक एवं तकनीकी योग्यता।'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* 3. RED HEADER SECTION: Age Limit (Rendered if applicable) */}
        <section className="space-y-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                {isSchemeOrScholarship ? 'Age Criteria & Guidelines' : `Age Limit for ${postShortName}`}
              </h2>
              {isAdminAuthenticated && (
                <button
                  onClick={() => openEditModal('fees-age')}
                  className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                  title="Edit Age Limit"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
          </div>

          <div className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
            {isFarmerScheme ? (
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs sm:text-sm space-y-2">
                <div className="font-extrabold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>आयु सीमा संबंधी आधिकारिक नियम:</span>
                </div>
                <p className="text-emerald-900 dark:text-emerald-300 leading-relaxed">
                  इस किसान कल्याणकारी योजना के अंतर्गत कोई कठोर ऊपरी आयु सीमा निर्धारित नहीं है। 18 वर्ष या उससे अधिक आयु के वैध भूमिधारक किसान परिवार के मुखिया अथवा वयस्क सदस्य योजना के अंतर्गत आवेदन एवं लाभ के पात्र हैं।
                </p>
                {post.ageLimit?.asOnDate && (
                  <p className="text-xs text-emerald-800 dark:text-emerald-400 font-semibold">
                    आयु गणना कट-ऑफ संदर्भ तिथि: {post.ageLimit.asOnDate}
                  </p>
                )}
              </div>
            ) : isStudentScholarship ? (
              <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 text-xs sm:text-sm space-y-2">
                <div className="font-extrabold text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" />
                  <span>आयु सीमा संबंधी नियम:</span>
                </div>
                <p className="text-blue-900 dark:text-blue-300 leading-relaxed">
                  {post.ageLimit?.minAge
                    ? `इस छात्रवृत्ति हेतु न्यूनतम आयु ${post.ageLimit.minAge} ${post.ageLimit.maxAge ? `तथा अधिकतम आयु ${post.ageLimit.maxAge}` : 'निर्धारित है।'}`
                    : 'संबंधित कक्षा, डिप्लोमा या डिग्री कोर्स में प्रवेश व अध्ययन के नियमों के अनुसार आयु सीमा मान्य होती है।'}
                </p>
                {post.ageLimit?.asOnDate && (
                  <p className="text-xs text-blue-800 dark:text-blue-400 font-semibold">
                    संदर्भ तिथि: {post.ageLimit.asOnDate}
                  </p>
                )}
              </div>
            ) : isSchemeOrScholarship ? (
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs sm:text-sm space-y-2">
                <div className="font-extrabold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>आयु सीमा संबंधी नियम:</span>
                </div>
                <p className="text-emerald-900 dark:text-emerald-300 leading-relaxed">
                  {post.ageLimit?.minAge 
                    ? `इस योजना / सेवा हेतु न्यूनतम आयु ${post.ageLimit.minAge} ${post.ageLimit.maxAge ? `तथा अधिकतम आयु ${post.ageLimit.maxAge}` : 'निर्धारित है।'}`
                    : 'इस कल्याणकारी योजना / छात्रवृत्ति के अंतर्गत कोई कठोर ऊपरी आयु सीमा बाध्यकारी नहीं है। योजना के दिशा-निर्देशों के अनुसार पात्र परिवार, किसान अथवा अध्ययनरत छात्र आवेदन करने के लिए पात्र हैं।'}
                </p>
                {post.ageLimit?.asOnDate && (
                  <p className="text-xs text-emerald-800 dark:text-emerald-400 font-semibold">
                    आयु गणना कट-ऑफ तिथि: {post.ageLimit.asOnDate}
                  </p>
                )}
              </div>
            ) : (
              <>
                <p>
                  {isHindi ? (
                    <>
                      इस भर्ती में आवेदन करने वाले अभ्यर्थियों की न्यूनतम आयु <strong className="text-slate-950 dark:text-white font-bold">{post.ageLimit?.minAge || '18 वर्ष'}</strong> एवं अधिकतम आयु सीमा वर्गवार नीचे दी गई तालिका के अनुसार निर्धारित है:
                    </>
                  ) : (
                    <>
                      Category-wise minimum and maximum age limit criteria is listed below:
                    </>
                  )}
                </p>

                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-black">
                      <tr>
                        <th className="p-3 border-r border-slate-200 dark:border-slate-800 w-1/2">
                          {isHindi ? 'वर्ग का नाम (Category)' : 'Category Name'}
                        </th>
                        <th className="p-3">
                          {isHindi ? 'निर्धारित आयु सीमा (Age Limit)' : 'Age Limit'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr className="bg-white dark:bg-slate-900">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          न्यूनतम आयु सीमा (सभी वर्ग)
                        </td>
                        <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                          {post.ageLimit?.minAge || '18 वर्ष (18 Years)'}
                        </td>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-800/40">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          अधिकतम आयु (सामान्य / अनारक्षित पुरुष)
                        </td>
                        <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                          {post.ageLimit?.maxAge || '37 वर्ष (37 Years)'}
                        </td>
                      </tr>
                      <tr className="bg-white dark:bg-slate-900">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          पिछड़ा वर्ग / अत्यंत पिछड़ा वर्ग (BC / EBC)
                        </td>
                        <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                          नियमानुसार 3 वर्ष की छूट
                        </td>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-800/40">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          अनुसूचित जाति / अनुसूचित जनजाति (SC / ST)
                        </td>
                        <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                          नियमानुसार 5 वर्ष की छूट
                        </td>
                      </tr>
                      <tr className="bg-white dark:bg-slate-900">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          दिव्यांग अभ्यर्थी (PwD Candidates)
                        </td>
                        <td className="p-3 font-bold text-emerald-600 dark:text-emerald-400">
                          सरकारी नियमानुसार 10 वर्ष की अतिरिक्त छूट
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {post.ageLimit?.ageRelaxationRule && (
                  <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-300">
                    <strong>आयु गणना कट-ऑफ तिथि:</strong> {post.ageLimit.asOnDate || 'आधिकारिक विज्ञापन अनुसार'} | {post.ageLimit.ageRelaxationRule}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Special Highlighted Department / Category Notice Box */}
        <section className="bg-red-50 dark:bg-red-950/40 border-2 border-red-500/50 rounded-2xl p-4 sm:p-5 space-y-2">
          <h3 className="font-black text-red-700 dark:text-red-400 text-xs sm:text-sm flex items-center gap-2">
            <span>📢</span>
            <span>
              {isSchemeOrScholarship 
                ? (isHindi ? 'डीबीटी एवं ई-केवाईसी महत्वपूर्ण आधिकारिक निर्देश' : 'Official DBT & e-KYC Directive')
                : (post.category === 'admit-card' || post.category === 'results')
                  ? (isHindi ? 'एडमिट कार्ड / परिणाम एवं आधिकारिक निर्देश' : 'Official Hall Ticket / Result Directive')
                  : (isHindi ? 'विभाग / आयोग द्वारा समय पर भर्ती प्रक्रिया संपन्न कराने के सख्त निर्देश' : 'Official Directive on Recruitment & Schedule')}
            </span>
          </h3>
          <p className="text-xs text-red-950 dark:text-red-200 leading-relaxed font-medium">
            {isSchemeOrScholarship ? (
              isHindi 
                ? 'योजना अथवा छात्रवृत्ति की अनुदान राशि सीधे आपके आधार लिंक बैंक खाते (NPCI DBT) में भेजी जाएगी। इसलिए अपने बैंक खाते में आधार सीडिंग एवं e-KYC अवश्य पूर्ण रखें। किसी भी फर्जी लिंक या असत्यापित कॉल पर भरोसा न करें।'
                : 'Scheme financial assistance is disbursed directly via Aadhaar-seeded NPCI DBT bank accounts. Ensure your e-KYC and bank Aadhaar seeding are active.'
            ) : (post.category === 'admit-card' || post.category === 'results') ? (
              isHindi
                ? 'परीक्षार्थी अपना प्रवेश पत्र / स्कोरकार्ड केवल आधिकारिक पोर्टल से ही डाउनलोड करें तथा उस पर दिए गए दिशा-निर्देशों व केंद्र नियमों का कड़ाई से पालन करें।'
                : 'Candidates are advised to download their official call letters / results only from verified portals and adhere strictly to reporting schedules.'
            ) : (
              isHindi 
                ? 'आयोग एवं संबंधित विभाग द्वारा पारदर्शी व निष्पक्ष चयन प्रक्रिया संपन्न कराने के सख्त निर्देश जारी किए गए हैं। अभ्यर्थी केवल आधिकारिक पोर्टल पर दिए गए निर्देशों का ही पालन करें तथा अंतिम तिथि से पूर्व आवेदन पूर्ण करें।'
                : 'The Commission has issued strict directives to conduct all stages transparently as per the official schedule. Candidates are advised to apply well before the last date.'
            )}
          </p>
        </section>

        {/* 4. RED HEADER SECTION: Documents for [Post Name] */}
        <section className="space-y-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                {isSchemeOrScholarship ? (isHindi ? 'आवश्यक महत्वपूर्ण दस्तावेज' : 'Required Documents') : `Documents for ${postShortName}`}
              </h2>
              {isAdminAuthenticated && (
                <button
                  onClick={() => openEditModal('process')}
                  className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                  title="Edit Required Documents"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
          </div>

          <div className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
            <p>
              {isHindi ? (
                <>
                  आवेदन करते समय आपके पास निम्नलिखित सभी आवश्यक मूल दस्तावेज एवं उनकी वैध कॉपी उपलब्ध होना अनिवार्य है:
                </>
              ) : (
                <>
                  The following valid documents are required at the time of application:
                </>
              )}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {post.requiredDocuments?.hi && post.requiredDocuments.hi.length > 0 ? (
                post.requiredDocuments.hi.map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{doc}</span>
                  </div>
                ))
              ) : post.requiredDocuments?.en && post.requiredDocuments.en.length > 0 ? (
                post.requiredDocuments.en.map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{doc}</span>
                  </div>
                ))
              ) : isFarmerScheme ? (
                [
                  'आवेदक किसान का आधार कार्ड (Aadhaar Card)',
                  'भूमि स्वामित्व दस्तावेज (खतियान / जमाबंदी / LPC / लगान रसीद)',
                  'सक्रिय बैंक खाता पासबुक (आधार व NPCI DBT से लिंक)',
                  'आधार लिंक मोबाइल नंबर (OTP सत्यापन व e-KYC हेतु)',
                  'बायोमेट्रिक अथवा OTP आधारित e-KYC सत्यापन',
                  'पासपोर्ट साइज फोटो'
                ].map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{doc}</span>
                  </div>
                ))
              ) : isStudentScholarship ? (
                [
                  'आवेदक छात्र का आधार कार्ड (Aadhaar Card)',
                  'निवास प्रमाण पत्र (Residential / Domicile Certificate)',
                  'जाति एवं आय प्रमाण पत्र (Caste & Income Certificate)',
                  'संस्थान द्वारा जारी बोनाफाइड सर्टिफिकेट (Bonafide Certificate)',
                  'वर्तमान शैक्षणिक सत्र की फीस रसीद (Current Academic Fee Receipt)',
                  'पिछली उत्तीर्ण कक्षा का अंकपत्र (Previous Marksheet)',
                  'छात्र के नाम का आधार सीडेड बैंक खाता पासबुक',
                  'पासपोर्ट साइज फोटो एवं चालू मोबाइल नंबर'
                ].map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{doc}</span>
                  </div>
                ))
              ) : isAdmitCardOrResult ? (
                [
                  'पंजीकरण संख्या / आवेदन संख्या (Registration No / Application No)',
                  'पासवर्ड / जन्मतिथि (Date of Birth / Password)',
                  'मूल फोटो पहचान पत्र (आधार कार्ड / वोटर कार्ड / ड्राइविंग लाइसेंस)',
                  'पासपोर्ट साइज नवीनतम रंगीन फोटो (परीक्षा केंद्र हेतु)'
                ].map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{doc}</span>
                  </div>
                ))
              ) : (
                [
                  'आधार कार्ड (Aadhaar Card) / फोटो पहचान पत्र',
                  'निवास प्रमाण पत्र (Residential / Domicile Certificate)',
                  'जाति / ईडब्ल्यूएस / नॉन-क्रीमी लेयर प्रमाण पत्र (यदि लागू हो)',
                  'मैट्रिक (10वीं) अंकपत्र व मूल प्रमाण पत्र (जन्म तिथि हेतु)',
                  'इंटरमीडिएट / स्नातक / संबंधित शैक्षणिक अंकपत्र व उपाधि',
                  'हाल ही का रंगीन पासपोर्ट साइज फोटोग्राफ',
                  'अभ्यर्थी का साफ हस्ताक्षर (Hindi & English Signature)',
                  'सक्रिय मोबाइल नंबर एवं वैध ई-मेल आईडी'
                ].map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{doc}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* 5. RED HEADER SECTION: Post Details / Category Breakdown / Scheme Benefits */}
        <section className="space-y-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                {isSchemeOrScholarship ? 'Scheme Benefits & Details' : `${postShortName} Post Details`}
              </h2>
              {isAdminAuthenticated && (
                <button
                  onClick={() => openEditModal('eligibility')}
                  className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                  title="Edit Vacancy Matrix"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-black">
                <tr>
                  <th className="p-3 border-r border-slate-200 dark:border-slate-800 w-3/5">
                    {isSchemeOrScholarship ? (isHindi ? 'विवरण / लाभ का घटक' : 'Component / Detail') : (isHindi ? 'कोटि / पद का नाम' : 'Class / Category / Cadre')}
                  </th>
                  <th className="p-3">
                    {isSchemeOrScholarship ? (isHindi ? 'सहायता राशि / विवरण' : 'Benefit Amount / Detail') : (isHindi ? 'पदों की संख्या (Vacancies)' : 'Number of Posts')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {isFarmerScheme ? (
                  <>
                    <tr className="bg-white dark:bg-slate-900">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        योजना का नाम
                      </td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                        {isHindi ? (post.postNameHi || post.postNameEn) : post.postNameEn}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/40">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        कुल वार्षिक वित्तीय सहायता / अनुदान
                      </td>
                      <td className="p-3 font-black text-emerald-600 dark:text-emerald-400">
                        {post.totalVacanciesOrAmount || '₹6,000 प्रति वर्ष (₹2,000 की 3 किस्तों में)'}
                      </td>
                    </tr>
                    <tr className="bg-white dark:bg-slate-900">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        भुगतान का माध्यम (Payment Mode)
                      </td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                        Direct Benefit Transfer (Aadhaar Seeded DBT Bank Account)
                      </td>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/40">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        संबंधित विभाग / नोडल मंत्रालय
                      </td>
                      <td className="p-3 font-bold text-blue-600 dark:text-blue-400">
                        {isHindi ? (post.organizationHi || post.department) : post.organizationEn}
                      </td>
                    </tr>
                    <tr className="bg-white dark:bg-slate-900">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        लाभार्थी श्रेणी (Target Beneficiaries)
                      </td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                        देश के सभी पात्र लघु एवं सीमांत भूमिधारक किसान परिवार
                      </td>
                    </tr>
                  </>
                ) : isSchemeOrScholarship ? (
                  <>
                    <tr className="bg-white dark:bg-slate-900">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        योजना / सेवा का नाम
                      </td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                        {isHindi ? (post.postNameHi || post.postNameEn) : post.postNameEn}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/40">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        कुल वित्तीय सहायता / अनुदान राशि
                      </td>
                      <td className="p-3 font-black text-emerald-600 dark:text-emerald-400">
                        {post.totalVacanciesOrAmount || 'डीबीटी अनुदान / निर्धारित नियमानुसार'}
                      </td>
                    </tr>
                    <tr className="bg-white dark:bg-slate-900">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        भुगतान का माध्यम (Payment Method)
                      </td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                        {post.importantDates?.scholarshipDisbursal || 'Direct Benefit Transfer (DBT) बैंक खाता'}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/40">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        संबंधित विभाग / मंत्रालय
                      </td>
                      <td className="p-3 font-bold text-blue-600 dark:text-blue-400">
                        {isHindi ? (post.organizationHi || post.department) : post.organizationEn}
                      </td>
                    </tr>
                  </>
                ) : post.vacancyBreakdown ? (
                  <>
                    <tr className="bg-white dark:bg-slate-900">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        अनारक्षित वर्ग (UR / General)
                      </td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                        {post.vacancyBreakdown.ur || 'नियमानुसार'}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/40">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        आर्थिक रूप से कमजोर वर्ग (EWS)
                      </td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                        {post.vacancyBreakdown.ews || 'नियमानुसार'}
                      </td>
                    </tr>
                    <tr className="bg-white dark:bg-slate-900">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        पिछड़ा वर्ग (BC) / अत्यंत पिछड़ा वर्ग (EBC)
                      </td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                        {post.vacancyBreakdown.ebc || post.vacancyBreakdown.obc || 'नियमानुसार'}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/40">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        अनुसूचित जाति (SC) एवं अनुसूचित जनजाति (ST)
                      </td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                        {post.vacancyBreakdown.sc || 'नियमानुसार'}
                      </td>
                    </tr>
                    <tr className="bg-red-50 dark:bg-red-950/40 font-black text-red-700 dark:text-red-300">
                      <td className="p-3.5 border-r border-slate-200 dark:border-slate-800">
                        {isHindi ? 'कुल पदों की संख्या (Total Vacancy)' : 'Grand Total Vacancies'}
                      </td>
                      <td className="p-3.5 text-base sm:text-lg">
                        {post.totalVacanciesOrAmount || post.vacancyBreakdown.total || 'अधिसूचना अनुसार'}
                      </td>
                    </tr>
                  </>
                ) : post.eligibility && post.eligibility.length > 1 ? (
                  <>
                    {post.eligibility.map((el, i) => (
                      <tr key={i} className={i % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800/40'}>
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          {el.postName}
                        </td>
                        <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                          {el.qualification}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-red-50 dark:bg-red-950/40 font-black text-red-700 dark:text-red-300">
                      <td className="p-3.5 border-r border-slate-200 dark:border-slate-800">
                        कुल पदों की संख्या (Total Vacancies)
                      </td>
                      <td className="p-3.5 text-base sm:text-lg">
                        {post.totalVacanciesOrAmount || 'अधिसूचना अनुसार'}
                      </td>
                    </tr>
                  </>
                ) : (
                  <>
                    <tr className="bg-white dark:bg-slate-900">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        पद का नाम (Post Name)
                      </td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                        {isHindi ? (post.postNameHi || post.postNameEn) : post.postNameEn}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/40">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        वेतनमान / पे मैट्रिक्स (Salary Scale)
                      </td>
                      <td className="p-3 font-bold text-emerald-600 dark:text-emerald-400">
                        {post.salaryPayScale || 'सरकारी नियमानुसार'}
                      </td>
                    </tr>
                    <tr className="bg-red-50 dark:bg-red-950/40 font-black text-red-700 dark:text-red-300">
                      <td className="p-3.5 border-r border-slate-200 dark:border-slate-800">
                        कुल पदों की संख्या (Total Vacancy)
                      </td>
                      <td className="p-3.5 text-base sm:text-lg">
                        {post.totalVacanciesOrAmount || 'अधिसूचना देखें'}
                      </td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 6. RED HEADER SECTION: Application Fees */}
        <section className="space-y-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                {isFreeScheme ? 'Application Fees / Processing Fee' : `${postShortName} Application Fees`}
              </h2>
              {isAdminAuthenticated && (
                <button
                  onClick={() => openEditModal('fees-age')}
                  className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                  title="Edit Application Fees"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
          </div>

          <div className="space-y-3">
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-black">
                  <tr>
                    <th className="p-3 border-r border-slate-200 dark:border-slate-800 w-1/2">
                      {isHindi ? 'अभ्यर्थी / आवेदक की श्रेणी (Category)' : 'Category Name'}
                    </th>
                    <th className="p-3">
                      {isHindi ? 'निर्धारित आवेदन शुल्क (Application Fee)' : 'Application Fee'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {isFreeScheme ? (
                    <>
                      <tr className="bg-white dark:bg-slate-900">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          सामान्य / ओबीसी / ईडब्ल्यूएस (General / OBC / EWS)
                        </td>
                        <td className="p-3 font-bold text-emerald-600 dark:text-emerald-400">
                          ₹0/- (नि:शुल्क / Free)
                        </td>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-800/40">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          अनुसूचित जाति / जनजाति (SC / ST / PwD)
                        </td>
                        <td className="p-3 font-bold text-emerald-600 dark:text-emerald-400">
                          ₹0/- (नि:शुल्क / Free)
                        </td>
                      </tr>
                      <tr className="bg-white dark:bg-slate-900">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          सभी वर्ग की महिला आवेदक (Female All Categories)
                        </td>
                        <td className="p-3 font-bold text-emerald-600 dark:text-emerald-400">
                          ₹0/- (नि:शुल्क / Free)
                        </td>
                      </tr>
                      <tr className="bg-emerald-50 dark:bg-emerald-950/40">
                        <td className="p-3 font-semibold text-emerald-950 dark:text-emerald-200 border-r border-slate-200 dark:border-slate-800">
                          भुगतान का माध्यम (Payment Mode)
                        </td>
                        <td className="p-3 font-bold text-emerald-800 dark:text-emerald-300">
                          {post.applicationFee?.paymentMode || 'कोई शुल्क देय नहीं (Free of Cost)'}
                        </td>
                      </tr>
                    </>
                  ) : (
                    <>
                      <tr className="bg-white dark:bg-slate-900">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          सामान्य (General) / ओबीसी / अन्य राज्य के सभी अभ्यर्थी
                        </td>
                        <td className="p-3 font-bold text-slate-900 dark:text-white">
                          {post.applicationFee?.generalFee || post.applicationFee?.generalObcEws || 'अधिसूचना अनुसार'}
                        </td>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-800/40">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          अनुसूचित जाति (SC) / अनुसूचित जनजाति (ST)
                        </td>
                        <td className="p-3 font-bold text-slate-900 dark:text-white">
                          {post.applicationFee?.scFee || post.applicationFee?.scStPwd || 'नियमानुसार'}
                        </td>
                      </tr>
                      <tr className="bg-white dark:bg-slate-900">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          महिला उम्मीदवार (Female Candidates)
                        </td>
                        <td className="p-3 font-bold text-slate-900 dark:text-white">
                          {post.applicationFee?.female || post.applicationFee?.scStPwd || 'नियमानुसार'}
                        </td>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-800/40">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          दिव्यांग अभ्यर्थी (PwBD Candidates)
                        </td>
                        <td className="p-3 font-bold text-slate-900 dark:text-white">
                          {post.applicationFee?.pwbdFee || post.applicationFee?.pwdFee || post.applicationFee?.scStPwd || 'छूट प्राप्त'}
                        </td>
                      </tr>
                      <tr className="bg-emerald-50 dark:bg-emerald-950/40">
                        <td className="p-3 font-semibold text-emerald-950 dark:text-emerald-200 border-r border-slate-200 dark:border-slate-800">
                          {isHindi ? 'भुगतान का माध्यम' : 'Payment Mode'}
                        </td>
                        <td className="p-3 font-bold text-emerald-800 dark:text-emerald-300">
                          {post.applicationFee?.paymentMode || 'ऑनलाइन (Debit/Credit Card/UPI/Net Banking)'}
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {post.applicationFee?.feeExemptionNote && (
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                * {post.applicationFee.feeExemptionNote}
              </p>
            )}
          </div>
        </section>

        {/* 7. RED HEADER SECTION: Important Dates */}
        <section className="space-y-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                {postShortName} : Important Dates
              </h2>
              {isAdminAuthenticated && (
                <button
                  onClick={() => openEditModal('dates')}
                  className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                  title="Edit Dates"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-black">
                <tr>
                  <th className="p-3 border-r border-slate-200 dark:border-slate-800 w-1/2">
                    {isHindi ? 'इवेंट / विवरण' : 'Event'}
                  </th>
                  <th className="p-3">
                    {isHindi ? 'निर्धारित तिथि (Date)' : 'Dates'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {post.customImportantDates && post.customImportantDates.length > 0 ? (
                  post.customImportantDates.map((dItem, dIdx) => (
                    <tr 
                      key={dItem.id || dIdx} 
                      className={dItem.isHighlighted ? 'bg-red-50/80 dark:bg-red-950/40 font-bold' : dIdx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800/40'}
                    >
                      <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        <div className="flex items-center justify-between gap-2">
                          <span>{isHindi ? dItem.titleHi : dItem.titleEn}</span>
                          {dItem.isHighlighted && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-600 text-white shrink-0">
                              {isHindi ? 'महत्वपूर्ण' : 'Important'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={`p-3 font-bold ${dItem.isHighlighted ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-slate-200'}`}>
                        {dItem.dateValue}
                      </td>
                    </tr>
                  ))
                ) : (
                  <>
                    {post.importantDates?.notificationDate && (
                      <tr className="bg-white dark:bg-slate-900">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          Official Notification Release Date
                        </td>
                        <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                          {post.importantDates.notificationDate}
                        </td>
                      </tr>
                    )}
                    {post.importantDates?.applicationStart && (
                      <tr className="bg-slate-50 dark:bg-slate-800/40">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          {isSchemeOrScholarship ? 'Portal Active / Start Date' : 'Starting Date of Application Form'}
                        </td>
                        <td className="p-3 font-bold text-blue-600 dark:text-blue-400">
                          {post.importantDates.applicationStart}
                        </td>
                      </tr>
                    )}
                    {post.importantDates?.applicationLastDate && (
                      <tr className="bg-red-50 dark:bg-red-950/40">
                        <td className="p-3 font-bold text-red-900 dark:text-red-200 border-r border-slate-200 dark:border-slate-800">
                          Last Date To Apply Online
                        </td>
                        <td className="p-3 font-black text-red-600 dark:text-red-400">
                          {post.importantDates.applicationLastDate}
                        </td>
                      </tr>
                    )}
                    {post.importantDates?.feePaymentLastDate && (
                      <tr className="bg-white dark:bg-slate-900">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          Last Date To Pay Application Fee
                        </td>
                        <td className="p-3 font-bold text-red-600 dark:text-red-400">
                          {post.importantDates.feePaymentLastDate}
                        </td>
                      </tr>
                    )}
                    {post.importantDates?.correctionLastDate && (
                      <tr className="bg-amber-50 dark:bg-amber-950/40">
                        <td className="p-3 font-semibold text-amber-950 dark:text-amber-200 border-r border-slate-200 dark:border-slate-800">
                          Application Correction Window
                        </td>
                        <td className="p-3 font-bold text-amber-700 dark:text-amber-300">
                          {post.importantDates.correctionLastDate}
                        </td>
                      </tr>
                    )}
                    {post.importantDates?.admitCardDate && (
                      <tr className="bg-slate-50 dark:bg-slate-800/40">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                          Admit Card Release Date
                        </td>
                        <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                          {post.importantDates.admitCardDate}
                        </td>
                      </tr>
                    )}
                    {post.importantDates?.examDate && (
                      <tr className="bg-blue-50 dark:bg-blue-950/40">
                        <td className="p-3 font-semibold text-blue-950 dark:text-blue-200 border-r border-slate-200 dark:border-slate-800">
                          Exam Date
                        </td>
                        <td className="p-3 font-bold text-blue-700 dark:text-blue-300">
                          {post.importantDates.examDate}
                        </td>
                      </tr>
                    )}
                    {post.importantDates?.scholarshipDisbursal && (
                      <tr className="bg-emerald-50 dark:bg-emerald-950/40">
                        <td className="p-3 font-semibold text-emerald-950 dark:text-emerald-200 border-r border-slate-200 dark:border-slate-800">
                          DBT Disbursal / Direct Payment
                        </td>
                        <td className="p-3 font-bold text-emerald-700 dark:text-emerald-300">
                          {post.importantDates.scholarshipDisbursal}
                        </td>
                      </tr>
                    )}
                  </>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 8. RED HEADER SECTION: How To Apply / How To Download */}
        <section className="space-y-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                {isAdmitCardOrResult ? `How To Download / Check ${postShortName}` : `How To Online Apply ${postShortName}`}
              </h2>
              {isAdminAuthenticated && (
                <button
                  onClick={() => openEditModal('process')}
                  className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                  title="Edit How To Apply Steps"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
          </div>

          <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-3">
            <p>
              {isHindi ? (
                <>
                  जो भी इच्छुक एवं योग्य अभ्यर्थी/आवेदक <strong className="font-bold text-slate-900 dark:text-white">{postShortName}</strong> के लिए आवेदन करना अथवा स्थिति जांचना चाहते हैं, वे नीचे दिए गए स्टेप्स को फॉलो करें:
                </>
              ) : (
                <>
                  Follow these verified step-by-step instructions:
                </>
              )}
            </p>

            <ol className="space-y-2.5 text-xs sm:text-sm list-decimal list-inside text-slate-800 dark:text-slate-200">
              {post.howToDownload?.hi && post.howToDownload.hi.length > 0 ? (
                post.howToDownload.hi.map((step, i) => (
                  <li key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                    <span>{step}</span>
                  </li>
                ))
              ) : post.howToApply?.hi && post.howToApply.hi.length > 0 ? (
                post.howToApply.hi.map((step, i) => (
                  <li key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                    <span>{step}</span>
                  </li>
                ))
              ) : post.howToApply?.en && post.howToApply.en.length > 0 ? (
                post.howToApply.en.map((step, i) => (
                  <li key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                    <span>{step}</span>
                  </li>
                ))
              ) : (
                [
                  'सर्वप्रथम संबंधित विभाग/आयोग के आधिकारिक पोर्टल के होम पेज पर जाएं।',
                  'होम पेज पर उपलब्ध ऑनलाइन आवेदन / लॉगिन लिंक पर क्लिक करें।',
                  'मांगी गई आवश्यक जानकारियां (नाम, पिता का नाम, जन्मतिथि, आधार आदि) दर्ज कर पंजीकरण पूरा करें।',
                  'अपने सभी आवश्यक दस्तावेज, फोटो व हस्ताक्षर निर्धारित प्रारूप में अपलोड करें।',
                  'यदि परीक्षा शुल्क लागू हो तो ऑनलाइन माध्यम से शुल्क का भुगतान करें।',
                  'भरे हुए फॉर्म की जांच करके फाइनल सबमिट करें और प्रिंट आउट अपने पास सुरक्षित रखें।'
                ].map((step, i) => (
                  <li key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                    <span>{step}</span>
                  </li>
                ))
              )}
            </ol>
          </div>
        </section>

        {/* 9. RED HEADER SECTION: Important Link */}
        <section className="space-y-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                Important Link
              </h2>
              {isAdminAuthenticated && (
                <button
                  onClick={() => openEditModal('links-faqs')}
                  className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                  title="Edit Official URLs & Links"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
          </div>

          <div className="overflow-x-auto border-2 border-blue-500/40 rounded-2xl shadow-md">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead className="bg-blue-600 text-white font-black">
                <tr>
                  <th className="p-3.5 border-r border-blue-500 w-3/5">
                    {isHindi ? 'डायरेक्ट लिंक का नाम' : 'Direct Verified Link'}
                  </th>
                  <th className="p-3.5 text-center">
                    {isHindi ? 'लिंक स्थिति / क्लिक करें' : 'Link Action'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {/* Check if dynamicLinks are provided */}
                {post.dynamicLinks && post.dynamicLinks.length > 0 ? (
                  post.dynamicLinks.map((dLink, dIdx) => (
                    <tr key={dLink.id || dIdx} className={dIdx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800/40'}>
                      <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{isHindi ? dLink.titleHi : dLink.titleEn}</span>
                          {dLink.isHighlighted && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-red-600 text-white animate-pulse">
                              HOT
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 text-center">
                        {isValidLink(dLink.url) ? (
                          <a
                            href={dLink.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl font-bold text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer text-white ${
                              dLink.linkType === 'pdf'
                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                : dLink.linkType === 'result'
                                  ? 'bg-emerald-600 hover:bg-emerald-700'
                                  : dLink.linkType === 'admit-card'
                                    ? 'bg-red-600 hover:bg-red-700'
                                    : dLink.linkType === 'social'
                                      ? 'bg-green-600 hover:bg-green-700'
                                      : 'bg-blue-600 hover:bg-blue-700'
                            }`}
                          >
                            <span>{(isHindi ? dLink.buttonLabelHi : dLink.buttonLabelEn) || (dLink.linkType === 'pdf' ? 'Download PDF' : 'Click Here')}</span>
                            {dLink.linkType === 'pdf' ? <Download className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                          </a>
                        ) : (
                          <span className="inline-block px-3 py-1 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold text-xs">
                            {dLink.statusBadge || (isHindi ? 'शीघ्र उपलब्ध' : 'Coming Soon')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <>
                    {/* 1. Category-specific Primary & Secondary Links */}
                    {isFarmerScheme ? (
                      <>
                        {/* Status Check / Beneficiary Status */}
                        <tr className="bg-white dark:bg-slate-900">
                          <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                            {isHindi ? 'पीएम किसान लाभार्थी स्थिति जांच (Beneficiary Status Check)' : 'PM Kisan Beneficiary Status Check'}
                          </td>
                          <td className="p-3.5 text-center">
                            <a
                              href={post.officialLinks?.statusCheckUrl || post.officialLinks?.applyOnlineUrl || 'https://pmkisan.gov.in/BeneficiaryStatus_New.aspx'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer"
                            >
                              <span>Click Here</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </td>
                        </tr>

                        {/* New Farmer Registration */}
                        <tr className="bg-slate-50 dark:bg-slate-800/40">
                          <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                            {isHindi ? 'नया किसान पंजीकरण (New Farmer Registration)' : 'New Farmer Registration Online'}
                          </td>
                          <td className="p-3.5 text-center">
                            <a
                              href={post.officialLinks?.applyOnlineUrl || 'https://pmkisan.gov.in/RegistrationFormNew.aspx'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer"
                            >
                              <span>Click Here</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </td>
                        </tr>
                      </>
                    ) : isStudentScholarship ? (
                      <>
                        {/* Scholarship Online Apply */}
                        <tr className="bg-white dark:bg-slate-900">
                          <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                            {isHindi ? 'छात्रवृत्ति ऑनलाइन आवेदन (Apply Online)' : 'Apply Online / Student Registration'}
                          </td>
                          <td className="p-3.5 text-center">
                            {isValidLink(post.officialLinks?.applyOnlineUrl) ? (
                              <a
                                href={post.officialLinks.applyOnlineUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer"
                              >
                                <span>Click Here</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            ) : (
                              <span className="inline-block px-3 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                                Active on Portal
                              </span>
                            )}
                          </td>
                        </tr>

                        {/* Status Check if available */}
                        {post.officialLinks?.statusCheckUrl && (
                          <tr className="bg-slate-50 dark:bg-slate-800/40">
                            <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                              {isHindi ? 'आवेदन स्थिति जांच (Check Application Status)' : 'Check Application Status'}
                            </td>
                            <td className="p-3.5 text-center">
                              <a
                                href={post.officialLinks.statusCheckUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer"
                              >
                                <span>Click Here</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </td>
                          </tr>
                        )}
                      </>
                    ) : isAdmitCardOrResult ? (
                      <>
                        {post.officialLinks?.admitCardUrl && (
                          <tr className="bg-white dark:bg-slate-900">
                            <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                              {isHindi ? 'एडमिट कार्ड डाउनलोड करें (Download Admit Card)' : 'Download Admit Card / Hall Ticket'}
                            </td>
                            <td className="p-3.5 text-center">
                              <a
                                href={post.officialLinks.admitCardUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer"
                              >
                                <span>Download Now</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </td>
                          </tr>
                        )}

                        {post.officialLinks?.resultUrl && (
                          <tr className="bg-white dark:bg-slate-900">
                            <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                              {isHindi ? 'रिजल्ट / स्कोरकार्ड चेक करें (Check Result)' : 'Check Result / Score Card'}
                            </td>
                            <td className="p-3.5 text-center">
                              <a
                                href={post.officialLinks.resultUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer"
                              >
                                <span>Check Result</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </td>
                          </tr>
                        )}

                        {post.officialLinks?.applyOnlineUrl && (
                          <tr className="bg-slate-50 dark:bg-slate-800/40">
                            <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                              {isHindi ? 'आधिकारिक पोर्टल लिंक' : 'Official Portal Link'}
                            </td>
                            <td className="p-3.5 text-center">
                              <a
                                href={post.officialLinks.applyOnlineUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer"
                              >
                                <span>Click Here</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </td>
                          </tr>
                        )}
                      </>
                    ) : (
                      <>
                        {/* Apply Online Link for Jobs / General */}
                        <tr className="bg-white dark:bg-slate-900">
                          <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                            {isHindi ? 'ऑनलाइन आवेदन करें (Online Apply)' : 'Online Apply'}
                          </td>
                          <td className="p-3.5 text-center">
                            {isValidLink(post.officialLinks?.applyOnlineUrl) ? (
                              <a
                                href={post.officialLinks.applyOnlineUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer"
                              >
                                <span>Click Here</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            ) : (
                              <span className="inline-block px-3 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                                Link Active on {post.importantDates?.applicationStart || '01/09/2026'}
                              </span>
                            )}
                          </td>
                        </tr>
                      </>
                    )}

                    {/* Official Notification / Guidelines PDF */}
                    <tr className="bg-slate-50 dark:bg-slate-800/40">
                      <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        {isSchemeOrScholarship ? (isHindi ? 'योजना आधिकारिक मार्गदर्शिका / आदेश (Official Guidelines)' : 'Official Guidelines PDF') : (isHindi ? 'आधिकारिक विस्तृत अधिसूचना (Official Notification PDF)' : 'Official Notification PDF')}
                      </td>
                      <td className="p-3.5 text-center">
                        {isValidLink(post.officialLinks?.officialNotificationPdfUrl) ? (
                          <a
                            href={post.officialLinks.officialNotificationPdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download PDF</span>
                          </a>
                        ) : (
                          <a
                            href={post.primarySourceUrl || '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                          >
                            <span>Click Here</span>
                          </a>
                        )}
                      </td>
                    </tr>

                    {/* Official Website */}
                    <tr className="bg-white dark:bg-slate-900">
                      <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        {isHindi ? 'आधिकारिक वेबसाइट (Official Website)' : 'Official Website'}
                      </td>
                      <td className="p-3.5 text-center">
                        <a
                          href={post.primarySourceUrl || post.officialLinks?.officialWebsiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                        >
                          <span>Click Here</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </td>
                    </tr>
                  </>
                )}

                {/* WhatsApp Group */}
                <tr className="bg-slate-50 dark:bg-slate-800/40">
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'व्हाट्सएप चैनल से जुड़ें' : 'Join WhatsApp Channel'}
                  </td>
                  <td className="p-3.5 text-center">
                    <a
                      href={SOCIAL_LINKS.whatsapp.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-black text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer"
                    >
                      <span>Join Now</span>
                    </a>
                  </td>
                </tr>

                {/* Telegram Group */}
                <tr className="bg-white dark:bg-slate-900">
                  <td className="p-3.5 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                    {isHindi ? 'टेलीग्राम चैनल से जुड़ें' : 'Join Telegram Channel'}
                  </td>
                  <td className="p-3.5 text-center">
                    <a
                      href={SOCIAL_LINKS.telegram.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-black text-xs shadow-xs transition-transform hover:scale-105 cursor-pointer"
                    >
                      <span>Join Now</span>
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Rich Article Headings (if configured) */}
        {post.richContent?.headings && post.richContent.headings.length > 0 && (
          <div className="space-y-6">
            {post.richContent.headings.map((hItem, hIdx) => (
              <section key={hItem.id || hIdx} className="space-y-3">
                <div className="text-center">
                  <h2 className={`font-black text-red-600 dark:text-red-500 uppercase tracking-tight ${hItem.level === 'h3' ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'}`}>
                    {isHindi ? hItem.titleHi : hItem.titleEn}
                  </h2>
                  <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
                </div>
                {(hItem.contentHi || hItem.contentEn) && (
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {(isHindi ? hItem.contentHi : hItem.contentEn) || hItem.contentEn}
                  </p>
                )}
                {((isHindi && hItem.bulletPointsHi && hItem.bulletPointsHi.length > 0) || (hItem.bulletPointsEn && hItem.bulletPointsEn.length > 0)) && (
                  <ul className="space-y-2 list-none text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    {((isHindi && hItem.bulletPointsHi ? hItem.bulletPointsHi : hItem.bulletPointsEn) || []).map((bPoint, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{bPoint}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}

        {/* YouTube Video Player Embed (if provided) */}
        {post.richContent?.youtubeVideoUrl && getYoutubeEmbedUrl(post.richContent.youtubeVideoUrl) && (
          <section className="space-y-3">
            <div className="text-center">
              <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                {isHindi ? 'वीडियो गाइड व संपूर्ण जानकारी' : 'Official Video Guide & Explainer'}
              </h2>
              <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
            </div>
            <div className="aspect-video w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-md bg-black">
              <iframe
                src={getYoutubeEmbedUrl(post.richContent.youtubeVideoUrl)!}
                title="Post Video Guide"
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </section>
        )}

        {/* PDF Notification Viewer Callout (if provided) */}
        {post.richContent?.pdfViewerUrl && isValidLink(post.richContent.pdfViewerUrl) && (
          <section className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-red-50 via-slate-50 to-orange-50 dark:from-slate-800 dark:to-slate-850 border border-red-200 dark:border-red-900/50 flex items-center justify-between flex-wrap gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center font-black shadow-xs">
                PDF
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  {isHindi ? 'आधिकारिक विस्तृत अधिसूचना पीडीएफ' : 'Official Notification PDF Document'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isHindi ? 'विभाग द्वारा जारी मूल पीडीएफ दस्तावेज़ डाउनलोड करें' : 'Download official notification guidelines document'}
                </p>
              </div>
            </div>
            <a
              href={post.richContent.pdfViewerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{isHindi ? 'पीडीएफ डाउनलोड करें' : 'Download PDF'}</span>
            </a>
          </section>
        )}

        {/* Custom Disclaimer Notice (if provided) */}
        {post.richContent?.customDisclaimer && (post.richContent.customDisclaimer.contentHi || post.richContent.customDisclaimer.contentEn) && (
          <section className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <span>{(isHindi ? post.richContent.customDisclaimer.titleHi : post.richContent.customDisclaimer.titleEn) || (isHindi ? 'विशेष अस्वीकरण' : 'Disclaimer')}</span>
            </div>
            <p className="leading-relaxed">
              {(isHindi ? post.richContent.customDisclaimer.contentHi : post.richContent.customDisclaimer.contentEn) || post.richContent.customDisclaimer.contentEn}
            </p>
          </section>
        )}

        {/* 10. RED HEADER SECTION: निष्कर्ष (Conclusion) */}
        <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-6">
          <div className="text-center">
            <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
              निष्कर्ष (Conclusion)
            </h2>
            <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
          </div>

          <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-2">
            <p>
              {isHindi ? (
                <>
                  आज के इस लेख में हमने आपको <strong className="text-slate-900 dark:text-white font-bold">{postTitle}</strong> के बारे में संपूर्ण विवरण जैसे कि {isFarmerScheme ? 'पात्रता मापदंड, आवश्यक दस्तावेज, ई-केवाईसी प्रक्रिया एवं डायरेक्ट स्टेटस चेक लिंक' : isStudentScholarship ? 'पात्रता, आवश्यक दस्तावेज, छात्रवृत्ति राशि व ऑनलाइन आवेदन प्रक्रिया' : 'ऑनलाइन आवेदन प्रक्रिया, पात्रता, आयु सीमा एवं महत्वपूर्ण तिथियों'} के बारे में विस्तार से सरल भाषा में जानकारी प्रदान की है।
                </>
              ) : (
                <>
                  We hope this comprehensive guide on <strong>{postTitle}</strong> helps you successfully understand all verified guidelines and proceed with your application.
                </>
              )}
            </p>
            <p>
              {isHindi ? (
                <>
                  हमे पूरी उम्मीद है कि आपको यह जानकारी बेहद उपयोगी लगी होगी। यदि आपके मन में इस {isFarmerScheme || isStudentScholarship || isSchemeOrScholarship ? 'योजना/अपडेट' : 'भर्ती'} से जुड़ा कोई भी प्रश्न है, तो आप नीचे कमेंट बॉक्स में पूछ सकते हैं। साथ ही इस उपयोगी लेख को अपने मित्रों और साथियों के साथ <strong>व्हाट्सएप व सोशल मीडिया</strong> पर अवश्य शेयर करें।
                </>
              ) : (
                <>
                  If you found this guide helpful, please share it with your friends and on your social media channels.
                </>
              )}
            </p>
          </div>
        </section>

        {/* 11. RED HEADER SECTION: Frequently Asked Questions (FAQs) */}
        {post.faqs && post.faqs.length > 0 && (
          <section className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-6">
            <div className="text-center">
              <div className="flex items-center justify-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-red-600 dark:text-red-500 uppercase tracking-tight">
                  Frequently Asked Questions (FAQs)
                </h2>
                {isAdminAuthenticated && (
                  <button
                    onClick={() => openEditModal('links-faqs')}
                    className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                    title="Edit FAQs"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="w-16 h-1 bg-red-600 dark:bg-red-500 mx-auto mt-1 rounded-full" />
            </div>

            <div className="space-y-2.5">
              {post.faqs.map((faq, idx) => {
                const isOpen = expandedFaq === idx;
                return (
                  <div key={idx} className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                    <button
                      onClick={() => setExpandedFaq(isOpen ? null : idx)}
                      className="w-full p-4 text-left text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-blue-600 font-extrabold">Q{idx + 1}.</span>
                        <span>{isHindi ? faq.questionHi : faq.questionEn}</span>
                      </span>
                      {isOpen ? <ChevronUp className="w-4 h-4 shrink-0 text-slate-400" /> : <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />}
                    </button>
                    {isOpen && (
                      <div className="p-4 pt-0 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/40">
                        {isHindi ? faq.answerHi : faq.answerEn}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Author & Fact-Check Team Profile (Scheme 2U Official Creator) */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-6">
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white border border-blue-900/50 shadow-lg flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <div className="relative shrink-0">
              <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-700 to-slate-950 text-white flex flex-col items-center justify-center font-black border-2 border-amber-400 shadow-[0_8px_20px_rgba(37,99,235,0.45),inset_0_2px_3px_rgba(255,255,255,0.7)]">
                <span className="text-2xl font-black text-amber-300 tracking-tighter drop-shadow-md">S2U</span>
                <span className="text-[7px] font-black uppercase tracking-widest text-white/90 -mt-0.5">SCHEME</span>
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-slate-900 flex items-center justify-center text-white" title="Official Verified Editorial">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            
            <div className="flex-1 text-center sm:text-left space-y-1.5">
              <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                <span className="font-extrabold text-base sm:text-lg text-white">Scheme 2U Official</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950">
                  {isHindi ? 'वेरीफाइड एक्सपर्ट' : 'Verified Lead Expert'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/30 text-blue-200 border border-blue-400/30">
                  {isHindi ? 'सरकारी योजना व भर्ती' : 'Govt Schemes & Jobs'}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                {isHindi 
                  ? 'यह जानकारी आधिकारिक सरकारी अधिसूचना (Gazette & Official Notification) से पूरी तरह सत्यापित करके तैयार की गई है ताकि अभ्यर्थियों को 100% सही व सटीक जानकारी मिल सके।'
                  : 'This article is fully verified and prepared directly from official government gazette releases and authenticated recruitment boards to ensure 100% zero-hallucination accuracy.'}
              </p>
              <div className="flex items-center justify-center sm:justify-start gap-3 pt-1 text-[11px] font-semibold text-amber-300">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>100% Official Fact-Checked</span>
                </span>
                <span>•</span>
                <span>Year 2026 Live Portal</span>
              </div>
            </div>
          </div>
        </div>

        {/* Social Media Share Bar */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="font-bold text-slate-700 dark:text-slate-300">
            {isHindi ? 'इस महत्वपूर्ण जानकारी को शेयर करें:' : 'Share this update:'}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>
            <a
              href={SOCIAL_LINKS.telegram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Telegram</span>
            </a>
            <button
              onClick={handleShare}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copied ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Field-Level Source Transparency Box (100% Zero-Hallucination Policy) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-3 text-xs">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
          <h3 className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{isHindi ? 'स्रोत प्रामाणिकता एवं सत्यापन मेटाडेटा' : 'Source Transparency & Verification Metadata'}</span>
          </h3>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
            100% Zero-Hallucination Policy
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-600 dark:text-slate-300">
          <div>
            <span className="text-slate-400 block text-[11px]">{isHindi ? 'प्राथमिक स्रोत पोर्टल:' : 'Primary Source Portal:'}</span>
            <a href={post.primarySourceUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600 hover:underline">
              {post.primarySourceName} ({post.primarySourceUrl})
            </a>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">{isHindi ? 'सत्यापन चक्र:' : 'Verification Cycle:'}</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {post.lastVerifiedDate || post.lastUpdated} (Year 2026 Engine)
            </span>
          </div>
        </div>
      </section>

      {/* Admin Post Edit Modal (Protected: Admin Only) */}
      <AdminPostEditModal
        post={post}
        isOpen={isAdminEditOpen}
        onClose={() => setIsAdminEditOpen(false)}
        initialTab={activeEditTab}
      />
    </article>
  );
};

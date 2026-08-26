import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Save, 
  Lock, 
  Key, 
  Calendar, 
  DollarSign, 
  FileText, 
  ExternalLink, 
  CheckCircle2, 
  AlertCircle, 
  ShieldCheck, 
  Trash2, 
  Eye, 
  EyeOff,
  RefreshCw,
  Sparkles,
  Building2,
  Clock,
  Layers,
  ChevronRight,
  Plus,
  HelpCircle,
  Award,
  Check,
  Languages,
  ArrowRightLeft,
  Loader2,
  Image as ImageIcon,
  Upload,
  Link2,
  Trash
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PostItem, CategoryType, VerificationStatus, ComputedStatus, EligibilityItem, FaqItem } from '../types';
import { CATEGORIES } from '../data/categories';
import { translateText, autoTranslatePost } from '../utils/translator';

export type EditTabType = 'basics' | 'banner' | 'dates' | 'fees-age' | 'eligibility' | 'process' | 'links-faqs';

interface AdminPostEditModalProps {
  post: PostItem;
  isOpen: boolean;
  onClose: () => void;
  onPostUpdated?: (updatedPost: PostItem) => void;
  initialTab?: EditTabType;
}

export const AdminPostEditModal: React.FC<AdminPostEditModalProps> = ({
  post,
  isOpen,
  onClose,
  onPostUpdated,
  initialTab = 'basics'
}) => {
  const { 
    isAdminAuthenticated, 
    loginAdmin, 
    resetAdminPassword,
    updatePost, 
    deletePost, 
    showToast, 
    language,
    navigateToHome
  } = useApp();

  const isHindi = language === 'hi';

  // Single Password State for unlocking post editor
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Active Edit Form Tab
  const [activeTab, setActiveTab] = useState<EditTabType>(initialTab);

  // Working copy of post data
  const [formData, setFormData] = useState<PostItem>({ ...post });

  // Translation State
  const [isTranslating, setIsTranslating] = useState(false);
  const [activeTranslatingField, setActiveTranslatingField] = useState<string | null>(null);

  // Banner State & Upload Refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast(isHindi ? 'कृपया एक वैध फोटो / इमेज फ़ाइल चुनें।' : 'Please select a valid image file.');
      return;
    }

    // Read file and compress image using HTML5 Canvas for ultra fast rendering
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1200;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          setFormData(prev => ({
            ...prev,
            customBannerImage: dataUrl,
            bannerType: 'custom'
          }));
          showToast(isHindi ? '✅ गैलरी से बैनर फोटो सफलतापूर्वक सेट हो गई!' : '✅ Banner photo loaded from gallery!');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleApplyImageUrl = () => {
    if (!imageUrlInput.trim()) return;
    setFormData(prev => ({
      ...prev,
      customBannerImage: imageUrlInput.trim(),
      bannerType: 'custom'
    }));
    setImageUrlInput('');
    showToast(isHindi ? '✅ इमेज URL से बैनर सेट कर दिया गया!' : '✅ Banner image updated from URL!');
  };

  const handleResetToDynamicBanner = () => {
    setFormData(prev => ({
      ...prev,
      customBannerImage: undefined,
      bannerType: 'dynamic'
    }));
    showToast(isHindi ? 'डिफ़ॉल्ट स्मार्ट स्कीम बैनर पर रीसेट किया गया।' : 'Reset to default smart Scheme 2U banner.');
  };

  // Sync state whenever modal is opened or post/initialTab prop changes
  useEffect(() => {
    if (isOpen && post) {
      setFormData({
        ...post,
        importantDates: { ...(post.importantDates || {}) },
        applicationFee: { ...(post.applicationFee || {}) },
        ageLimit: { ...(post.ageLimit || {}) },
        officialLinks: { ...(post.officialLinks || { officialWebsiteUrl: 'https://bihar.gov.in' }) },
        vacancyBreakdown: { ...(post.vacancyBreakdown || { total: post.totalVacanciesOrAmount || '' }) },
        eligibility: post.eligibility ? [...post.eligibility] : [],
        faqs: post.faqs ? [...post.faqs] : [],
        requiredDocuments: {
          en: post.requiredDocuments?.en ? [...post.requiredDocuments.en] : ['Aadhaar Card', 'Photo & Signature', 'Certificates'],
          hi: post.requiredDocuments?.hi ? [...post.requiredDocuments.hi] : ['आधार कार्ड', 'फोटो व हस्ताक्षर', 'शैक्षणिक प्रमाण पत्र']
        },
        selectionProcess: {
          en: post.selectionProcess?.en ? [...post.selectionProcess.en] : ['Written Examination', 'Document Verification'],
          hi: post.selectionProcess?.hi ? [...post.selectionProcess.hi] : ['लिखित परीक्षा', 'दस्तावेज सत्यापन']
        },
        howToApply: {
          en: post.howToApply?.en ? [...post.howToApply.en] : ['Visit official website', 'Fill online application form', 'Submit and download printout'],
          hi: post.howToApply?.hi ? [...post.howToApply.hi] : ['आधिकारिक वेबसाइट पर जाएं', 'ऑनलाइन फॉर्म भरें', 'सबमिट करें और प्रिंट आउट निकालें']
        }
      });
      if (initialTab) {
        setActiveTab(initialTab);
      }
    }
  }, [isOpen, post, initialTab]);

  if (!isOpen) return null;

  const handleAdminAuth = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const trimmedPass = passcodeInput.trim();

    if (!trimmedPass) {
      setLoginError(isHindi ? 'कृपया एडमिन पासवर्ड दर्ज करें।' : 'Please enter Admin Password.');
      return;
    }

    setIsVerifying(true);
    setTimeout(() => {
      const ok = loginAdmin(trimmedPass);
      setIsVerifying(false);
      if (!ok) {
        setLoginError(isHindi ? 'गलत पासवर्ड! कृपया सही एडमिन पासवर्ड दर्ज करें।' : 'Invalid Admin Password.');
      } else {
        setLoginError(null);
        setPasscodeInput('');
        showToast(isHindi ? 'एडमिन सत्यापन सफल! अब आप पोस्ट एडिट कर सकते हैं।' : 'Admin verified! You can now edit this post.');
      }
    }, 150);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.titleEn && !formData.titleHi) {
      alert(isHindi ? 'कृपया शीर्षक भरें।' : 'Please provide post title.');
      return;
    }

    // Auto-fill reciprocal title if only one was provided
    const finalTitleEn = formData.titleEn || formData.titleHi || '';
    const finalTitleHi = formData.titleHi || formData.titleEn || '';

    const updated: PostItem = {
      ...formData,
      titleEn: finalTitleEn,
      titleHi: finalTitleHi,
      lastUpdated: new Date().toISOString().split('T')[0],
      lastVerifiedDate: new Date().toISOString().split('T')[0]
    };

    updatePost(updated);
    if (onPostUpdated) {
      onPostUpdated(updated);
    }
    showToast(isHindi ? 'पोस्ट सफलतापूर्वक अपडेट हो गई!' : 'Post updated successfully by Admin!');
    onClose();
  };

  const handleDelete = () => {
    const confirmMsg = isHindi 
      ? `क्या आप वाकई "${formData.titleHi || formData.titleEn}" को हटाना चाहते हैं?` 
      : `Are you sure you want to delete "${formData.titleEn}"?`;
    if (window.confirm(confirmMsg)) {
      deletePost(formData.id);
      showToast(isHindi ? 'पोस्ट हटा दी गई।' : 'Post deleted.');
      onClose();
      navigateToHome();
    }
  };

  // Master Auto-Translate All Fields (English ⇄ Hindi)
  const handleAutoTranslateAll = async (targetLang: 'en' | 'hi') => {
    setIsTranslating(true);
    showToast(
      targetLang === 'hi' 
        ? '🤖 AI द्वारा सभी फ़ील्ड्स का हिंदी में अनुवाद किया जा रहा है...' 
        : '🤖 Auto-translating all fields into English...'
    );

    try {
      const translated = await autoTranslatePost(formData, targetLang);
      setFormData(prev => ({
        ...prev,
        ...translated
      }));
      showToast(
        targetLang === 'hi' 
          ? '✅ सभी फ़ील्ड्स का हिंदी में अनुवाद पूरा हो गया!' 
          : '✅ All fields translated to English successfully!'
      );
    } catch (err) {
      console.error('Translation error:', err);
      showToast(isHindi ? 'अनुवाद में त्रुटि आई।' : 'Translation error occurred.');
    } finally {
      setIsTranslating(false);
    }
  };

  // Single Field Quick Translate helper
  const handleTranslateSingleField = async (
    text: string, 
    sourceLang: 'en' | 'hi', 
    targetLang: 'en' | 'hi', 
    fieldKey: string,
    onSuccess: (translated: string) => void
  ) => {
    if (!text || !text.trim()) {
      showToast(isHindi ? 'कृपया पहले मूल फ़ील्ड में टेक्स्ट लिखें।' : 'Please type text in source field first.');
      return;
    }
    setActiveTranslatingField(fieldKey);
    try {
      const result = await translateText(text, sourceLang, targetLang);
      if (result) {
        onSuccess(result);
        showToast(isHindi ? 'फ़ील्ड अनुवादित हो गया!' : 'Field translated!');
      }
    } catch (err) {
      console.error('Single field translation error:', err);
    } finally {
      setActiveTranslatingField(null);
    }
  };

  // Helper functions for dynamic lists (eligibility, faqs, documents, selection steps, how to apply)
  const addEligibilityRow = () => {
    const newRow: EligibilityItem = {
      postName: 'General Post',
      qualification: 'Graduate / 10+2 / 10th',
      eligibilityEn: 'Passed with required percentage from recognized Board/University',
      eligibilityHi: 'मान्यता प्राप्त बोर्ड / विश्वविद्यालय से उत्तीर्ण'
    };
    setFormData({
      ...formData,
      eligibility: [...(formData.eligibility || []), newRow]
    });
  };

  const removeEligibilityRow = (index: number) => {
    const current = [...(formData.eligibility || [])];
    current.splice(index, 1);
    setFormData({ ...formData, eligibility: current });
  };

  const addFaqRow = () => {
    const newFaq: FaqItem = {
      questionEn: 'What is the last date to apply?',
      questionHi: 'आवेदन करने की अंतिम तिथि क्या है?',
      answerEn: 'Please refer to the Important Dates table above for verified schedule.',
      answerHi: 'सत्यापित कार्यक्रम के लिए ऊपर दी गई महत्वपूर्ण तिथियों की तालिका देखें।'
    };
    setFormData({
      ...formData,
      faqs: [...(formData.faqs || []), newFaq]
    });
  };

  const removeFaqRow = (index: number) => {
    const current = [...(formData.faqs || [])];
    current.splice(index, 1);
    setFormData({ ...formData, faqs: current });
  };

  const addArrayItem = (field: 'requiredDocuments' | 'selectionProcess' | 'howToApply', lang: 'en' | 'hi', defaultVal: string) => {
    const currentObj = formData[field] || { en: [], hi: [] };
    const currentList = currentObj[lang] ? [...currentObj[lang]] : [];
    currentList.push(defaultVal);
    setFormData({
      ...formData,
      [field]: {
        ...currentObj,
        [lang]: currentList
      }
    });
  };

  const removeArrayItem = (field: 'requiredDocuments' | 'selectionProcess' | 'howToApply', lang: 'en' | 'hi', index: number) => {
    const currentObj = formData[field] || { en: [], hi: [] };
    const currentList = currentObj[lang] ? [...currentObj[lang]] : [];
    currentList.splice(index, 1);
    setFormData({
      ...formData,
      [field]: {
        ...currentObj,
        [lang]: currentList
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/80 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto max-h-[94vh] flex flex-col">
        
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                  {isHindi ? 'एडमिन पोस्ट एडिटर (Edit Any Field)' : 'Admin Post Editor (Comprehensive)'}
                </h3>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  2026 Verified
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate max-w-lg">
                {formData.titleHi || formData.titleEn || formData.advertisementNumber}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        {!isAdminAuthenticated ? (
          /* Locked State - Prompt Login */
          <div className="p-6 sm:p-8 max-w-md mx-auto text-center space-y-5 my-auto">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto border border-amber-200 dark:border-amber-800">
              <Lock className="w-7 h-7" />
            </div>

            <div>
              <h4 className="text-lg font-black text-slate-900 dark:text-white">
                {isHindi ? 'एडमिन पासवर्ड आवश्यक' : 'Admin Password Required'}
              </h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {isHindi 
                  ? 'इस पोस्ट को संपादित करने के लिए अपना एडमिन पासवर्ड दर्ज करें।'
                  : 'Enter your Admin Password to unlock post editor.'}
              </p>
            </div>

            <form onSubmit={handleAdminAuth} className="space-y-4 text-left">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  {isHindi ? 'एडमिन पासवर्ड:' : 'Admin Password:'}
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    autoFocus
                    className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode(!showPasscode)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
                    title={showPasscode ? "Hide Password" : "Show Password"}
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isVerifying}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isVerifying ? (
                  <span>{isHindi ? 'सत्यापित हो रहा है...' : 'Verifying...'}</span>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isHindi ? 'अनलॉक करें (Unlock)' : 'Unlock Post Editor'}</span>
                  </>
                )}
              </button>

              {/* Reset Helper */}
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    resetAdminPassword();
                    setPasscodeInput('admin123');
                    setLoginError(null);
                    showToast(isHindi ? 'पासवर्ड डिफ़ॉल्ट (admin123) पर रीसेट कर दिया गया।' : 'Password reset to default (admin123).');
                  }}
                  className="text-[11px] font-semibold text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors cursor-pointer"
                >
                  {isHindi ? 'पासवर्ड भूल गए? डिफ़ॉल्ट पर रीसेट करें (admin123)' : 'Forgot Password? Reset to default (admin123)'}
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Unlocked Admin Post Editor Form */
          <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
            
            {/* Automatic Bidirectional AI Translation Banner */}
            <div className="px-5 py-2.5 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 dark:from-blue-950/50 dark:via-indigo-950/40 dark:to-purple-950/50 border-b border-blue-200 dark:border-blue-800 flex items-center justify-between gap-3 flex-wrap shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold">
                  <Languages className="w-3.5 h-3.5" />
                </div>
                <div>
                  <span className="font-extrabold text-xs text-blue-950 dark:text-blue-200">
                    {isHindi ? 'ऑटो भाषा अनुवाद (Auto Translate):' : 'Bilingual Auto-Translate:'}
                  </span>
                  <span className="text-[11px] text-blue-700 dark:text-blue-300 ml-1">
                    {isHindi ? 'एक भाषा में लिखें, दूसरी भाषा में स्वचालित रूप से भरें' : 'Type in one language, auto-fill the other'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={() => handleAutoTranslateAll('hi')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                  title="Translate all English fields to Hindi automatically"
                >
                  {isTranslating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>🇬🇧 ➔ 🇮🇳 {isHindi ? 'अंग्रेजी से हिंदी अनुवाद करें' : 'English ➔ Hindi'}</span>
                </button>

                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={() => handleAutoTranslateAll('en')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                  title="Translate all Hindi fields to English automatically"
                >
                  {isTranslating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowRightLeft className="w-3.5 h-3.5" />}
                  <span>🇮🇳 ➔ 🇬🇧 {isHindi ? 'हिंदी से अंग्रेजी अनुवाद करें' : 'Hindi ➔ English'}</span>
                </button>
              </div>
            </div>

            {/* Editor Navigation Tabs */}
            <div className="flex items-center gap-1.5 px-5 py-2.5 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700/80 overflow-x-auto text-xs font-bold shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('basics')}
                className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'basics'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>{isHindi ? '१. मुख्य विवरण (Basics)' : '1. Basics'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('banner')}
                className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'banner'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-800 dark:text-amber-300 bg-amber-100/60 dark:bg-amber-950/40 hover:bg-amber-200 dark:hover:bg-amber-900/60'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{isHindi ? '🖼️ २. बैनर फोटो (Banner)' : '🖼️ 2. Banner Photo'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('dates')}
                className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'dates'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{isHindi ? '३. तिथियां (Dates)' : '3. Dates'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('fees-age')}
                className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'fees-age'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>{isHindi ? '४. शुल्क व आयु (Fees & Age)' : '4. Fees & Age'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('eligibility')}
                className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'eligibility'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>{isHindi ? '५. योग्यता व सीटें (Eligibility)' : '5. Eligibility'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('process')}
                className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'process'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isHindi ? '६. प्रक्रिया व दस्तावेज (Process)' : '6. Process & Docs'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('links-faqs')}
                className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'links-faqs'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isHindi ? '७. लिंक्स एवं FAQs' : '7. Links & FAQs'}</span>
              </button>
            </div>

            {/* Scrollable Content Container */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
              
              {/* TAB 1: Basics */}
              {activeTab === 'basics' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'वर्ष (Year):' : 'Year:'}
                      </label>
                      <input
                        type="number"
                        value={formData.year || 2026}
                        onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value, 10) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'श्रेणी (Category):' : 'Category:'}
                      </label>
                      <select
                        value={formData.category}
                        onChange={(e) => setFormData({ ...formData, category: e.target.value as CategoryType })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {isHindi ? c.labelHi : c.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'राज्य / दायरा:' : 'State Scope:'}
                      </label>
                      <select
                        value={formData.stateScope || 'Bihar'}
                        onChange={(e) => setFormData({ ...formData, stateScope: e.target.value as any })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="Bihar">Bihar (बिहार)</option>
                        <option value="Central">Central (केंद्र सरकार)</option>
                        <option value="All India">All India (अखिल भारतीय)</option>
                        <option value="State Specific">State Specific</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'स्थिति (Status Badge):' : 'Status Badge:'}
                      </label>
                      <select
                        value={formData.computedStatus || 'LIVE'}
                        onChange={(e) => setFormData({ ...formData, computedStatus: e.target.value as ComputedStatus })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-blue-600"
                      >
                        <option value="LIVE">LIVE (सक्रिय)</option>
                        <option value="UPCOMING">UPCOMING (आगामी)</option>
                        <option value="LAST_DATE_NEAR">LAST_DATE_NEAR (अंतिम तिथि निकट)</option>
                        <option value="ADMIT_CARD">ADMIT_CARD (प्रवेश पत्र जारी)</option>
                        <option value="EXAM">EXAM (परीक्षा जारी)</option>
                        <option value="ANSWER_KEY">ANSWER_KEY (उत्तर कुंजी जारी)</option>
                        <option value="RESULT">RESULT (रिजल्ट जारी)</option>
                        <option value="COUNSELLING">COUNSELLING (काउंसलिंग जारी)</option>
                        <option value="CLOSED">CLOSED (समाप्त)</option>
                      </select>
                    </div>
                  </div>

                  {/* English & Hindi Titles with single-click translation buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">
                          {isHindi ? 'शीर्षक (English Title):' : 'English Title:'} <span className="text-red-500">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleTranslateSingleField(
                            formData.titleEn || '', 
                            'en', 
                            'hi', 
                            'titleEn_to_hi',
                            (res) => setFormData(prev => ({ ...prev, titleHi: res }))
                          )}
                          className="text-[11px] text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {activeTranslatingField === 'titleEn_to_hi' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                          <span>हिंदी में अनुवाद ➔</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formData.titleEn || ''}
                        onChange={(e) => setFormData({ ...formData, titleEn: e.target.value })}
                        placeholder="e.g. BPSC TRE 4.0 Teacher Recruitment 2026 Apply Online"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">
                          {isHindi ? 'शीर्षक (हिंदी Title):' : 'Hindi Title:'} <span className="text-red-500">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleTranslateSingleField(
                            formData.titleHi || '', 
                            'hi', 
                            'en', 
                            'titleHi_to_en',
                            (res) => setFormData(prev => ({ ...prev, titleEn: res }))
                          )}
                          className="text-[11px] text-purple-600 hover:text-purple-800 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {activeTranslatingField === 'titleHi_to_en' ? <Loader2 className="w-3 h-3 animate-spin" /> : <ArrowRightLeft className="w-3 h-3" />}
                          <span>➔ Translate to English</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formData.titleHi || ''}
                        onChange={(e) => setFormData({ ...formData, titleHi: e.target.value })}
                        placeholder="e.g. बीपीएससी टीआरई 4.0 शिक्षक भर्ती 2026 ऑनलाइन आवेदन"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                      />
                    </div>
                  </div>

                  {/* Organizations & Advertisement Number */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">
                          {isHindi ? 'संगठन (Org En):' : 'Organization (En):'}
                        </label>
                        <button
                          type="button"
                          onClick={() => handleTranslateSingleField(
                            formData.organizationEn || '',
                            'en',
                            'hi',
                            'orgEn_to_hi',
                            (res) => setFormData(prev => ({ ...prev, organizationHi: res }))
                          )}
                          className="text-[10px] text-blue-600 hover:underline font-bold"
                        >
                          ➔ हिंदी
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formData.organizationEn || ''}
                        onChange={(e) => setFormData({ ...formData, organizationEn: e.target.value })}
                        placeholder="BPSC, CSBC, SSC, BSEB"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">
                          {isHindi ? 'संगठन (Org Hi):' : 'Organization (Hi):'}
                        </label>
                        <button
                          type="button"
                          onClick={() => handleTranslateSingleField(
                            formData.organizationHi || '',
                            'hi',
                            'en',
                            'orgHi_to_en',
                            (res) => setFormData(prev => ({ ...prev, organizationEn: res }))
                          )}
                          className="text-[10px] text-purple-600 hover:underline font-bold"
                        >
                          ➔ En
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formData.organizationHi || ''}
                        onChange={(e) => setFormData({ ...formData, organizationHi: e.target.value })}
                        placeholder="बिहार लोक सेवा आयोग"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'विज्ञापन / अधिसूचना संख्या:' : 'Advt / Notification No:'}
                      </label>
                      <input
                        type="text"
                        value={formData.advertisementNumber || ''}
                        onChange={(e) => setFormData({ ...formData, advertisementNumber: e.target.value })}
                        placeholder="Advt No. 01/2026"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                      />
                    </div>
                  </div>

                  {/* Post Names & Total Vacancy */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">
                          {isHindi ? 'पद का नाम (Post Name En):' : 'Post Name (En):'}
                        </label>
                        <button
                          type="button"
                          onClick={() => handleTranslateSingleField(
                            formData.postNameEn || '',
                            'en',
                            'hi',
                            'postEn_to_hi',
                            (res) => setFormData(prev => ({ ...prev, postNameHi: res }))
                          )}
                          className="text-[10px] text-blue-600 hover:underline font-bold"
                        >
                          ➔ हिंदी
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formData.postNameEn || ''}
                        onChange={(e) => setFormData({ ...formData, postNameEn: e.target.value })}
                        placeholder="Teacher (Class 1-12), Constable, SDM"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">
                          {isHindi ? 'पद का नाम (Post Name Hi):' : 'Post Name (Hi):'}
                        </label>
                        <button
                          type="button"
                          onClick={() => handleTranslateSingleField(
                            formData.postNameHi || '',
                            'hi',
                            'en',
                            'postHi_to_en',
                            (res) => setFormData(prev => ({ ...prev, postNameEn: res }))
                          )}
                          className="text-[10px] text-purple-600 hover:underline font-bold"
                        >
                          ➔ En
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formData.postNameHi || ''}
                        onChange={(e) => setFormData({ ...formData, postNameHi: e.target.value })}
                        placeholder="अध्यापक (कक्षा 1-12), सिपाही, विभिन्न पद"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'कुल पद / लाभ राशि (Total Vacancy):' : 'Total Vacancy / Benefit:'}
                      </label>
                      <input
                        type="text"
                        value={formData.totalVacanciesOrAmount || ''}
                        onChange={(e) => setFormData({ ...formData, totalVacanciesOrAmount: e.target.value })}
                        placeholder="1,245 Posts / ₹25,000"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'वेतनमान / सैलरी (Salary / Pay Scale):' : 'Salary / Pay Scale:'}
                      </label>
                      <input
                        type="text"
                        value={formData.salaryPayScale || ''}
                        onChange={(e) => setFormData({ ...formData, salaryPayScale: e.target.value })}
                        placeholder="Level-7 (₹44,900 - ₹1,42,400) / As per rules"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'सत्यापन स्थिति (Verification):' : 'Verification Status:'}
                      </label>
                      <select
                        value={formData.verificationStatus || 'OFFICIAL_VERIFIED'}
                        onChange={(e) => setFormData({ ...formData, verificationStatus: e.target.value as VerificationStatus })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-emerald-600"
                      >
                        <option value="OFFICIAL_VERIFIED">OFFICIAL_VERIFIED (100% आधिकारिक सत्यापित)</option>
                        <option value="PARTIALLY_VERIFIED">PARTIALLY_VERIFIED (आंशिक सत्यापित)</option>
                        <option value="PENDING_VERIFICATION">PENDING_VERIFICATION (सत्यापन प्रक्रियाधीन)</option>
                      </select>
                    </div>
                  </div>

                  {/* Summaries with translation triggers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">
                          {isHindi ? 'संक्षिप्त विवरण (Summary En):' : 'Short Summary (En):'}
                        </label>
                        <button
                          type="button"
                          onClick={() => handleTranslateSingleField(
                            formData.shortSummaryEn || '',
                            'en',
                            'hi',
                            'summaryEn_to_hi',
                            (res) => setFormData(prev => ({ ...prev, shortSummaryHi: res }))
                          )}
                          className="text-[10px] text-blue-600 hover:underline font-bold"
                        >
                          ➔ हिंदी में अनुवाद
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={formData.shortSummaryEn || ''}
                        onChange={(e) => setFormData({ ...formData, shortSummaryEn: e.target.value })}
                        placeholder="Brief summary of the official notification in English..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">
                          {isHindi ? 'संक्षिप्त विवरण (Summary Hi):' : 'Short Summary (Hi):'}
                        </label>
                        <button
                          type="button"
                          onClick={() => handleTranslateSingleField(
                            formData.shortSummaryHi || '',
                            'hi',
                            'en',
                            'summaryHi_to_en',
                            (res) => setFormData(prev => ({ ...prev, shortSummaryEn: res }))
                          )}
                          className="text-[10px] text-purple-600 hover:underline font-bold"
                        >
                          ➔ Translate to English
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={formData.shortSummaryHi || ''}
                        onChange={(e) => setFormData({ ...formData, shortSummaryHi: e.target.value })}
                        placeholder="अधिसूचना का संक्षिप्त विवरण हिंदी में..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Custom Post Banner & Gallery Upload */}
              {activeTab === 'banner' && (
                <div className="space-y-5">
                  {/* Top Explanatory Banner */}
                  <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-slate-700 dark:text-amber-200 text-xs flex items-start gap-2.5">
                    <div className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 font-bold">
                      <ImageIcon className="w-3.5 h-3.5" />
                    </div>
                    <div className="space-y-0.5">
                      <div className="font-extrabold text-amber-900 dark:text-amber-200">
                        {isHindi ? 'पोस्ट हेडर बैनर (Custom Scheme Banner Upload)' : 'Post Top Banner Customization'}
                      </div>
                      <p className="text-[11px] leading-relaxed opacity-90">
                        {isHindi 
                          ? 'आप अपने मोबाइल या कंप्यूटर की गैलरी से कोई भी कस्टम बैनर/पोस्टर फोटो अपलोड कर सकते हैं, या इमेज URL पेस्ट कर सकते हैं। यदि नहीं तो Scheme 2U का स्मार्ट ऑटो-जेनरेटेड बैनर दिखेगा।'
                          : 'Upload a custom scheme poster/banner photo from your mobile gallery or paste an image URL. If no custom image is provided, Scheme 2U displays the smart auto-generated dynamic banner.'}
                      </p>
                    </div>
                  </div>

                  {/* Banner Source Mode Selection Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Option 1: Custom Image from Gallery / URL */}
                    <div 
                      onClick={() => setFormData(prev => ({ ...prev, bannerType: 'custom' }))}
                      className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                        formData.customBannerImage || formData.bannerType === 'custom'
                          ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/30 shadow-md'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                            <Upload className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-black text-slate-900 dark:text-white text-xs">
                              {isHindi ? 'गैलरी / कस्टम फोटो बैनर' : 'Gallery / Custom Image Banner'}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {isHindi ? 'अपनी गैलरी से फोटो अपलोड करें' : 'Upload from phone/PC storage'}
                            </div>
                          </div>
                        </div>

                        {formData.customBannerImage && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200 text-[10px] font-bold">
                            Active
                          </span>
                        )}
                      </div>

                      {/* File Upload Trigger */}
                      <div>
                        <input 
                          type="file"
                          ref={fileInputRef}
                          onChange={handleImageFileUpload}
                          accept="image/*"
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Upload className="w-4 h-4" />
                          <span>{isHindi ? '📁 गैलरी से फोटो चुनें (Choose from Gallery)' : '📁 Select Photo from Gallery'}</span>
                        </button>
                        <p className="text-[10px] text-center text-slate-400 mt-1">
                          Supports PNG, JPG, JPEG, WEBP (Auto-optimized)
                        </p>
                      </div>
                    </div>

                    {/* Option 2: Smart Auto-Generated Scheme 2U Banner */}
                    <div 
                      onClick={() => setFormData(prev => ({ ...prev, bannerType: 'dynamic' }))}
                      className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                        !formData.customBannerImage && formData.bannerType !== 'custom'
                          ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 shadow-md'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                            <Sparkles className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-black text-slate-900 dark:text-white text-xs">
                              {isHindi ? 'Scheme 2U स्मार्ट डायनामिक बैनर' : 'Scheme 2U Smart Dynamic Banner'}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {isHindi ? 'श्रेणी और विवरण अनुसार ऑटो-तैयार' : 'High-definition 3D branded theme'}
                            </div>
                          </div>
                        </div>

                        {!formData.customBannerImage && (
                          <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 text-[10px] font-bold">
                            Active
                          </span>
                        )}
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={handleResetToDynamicBanner}
                          className="w-full py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-extrabold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer border border-slate-300 dark:border-slate-600"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{isHindi ? 'स्मार्ट बैनर पर स्विच करें (Use Smart Banner)' : 'Use Smart Dynamic Banner'}</span>
                        </button>
                        <p className="text-[10px] text-center text-slate-400 mt-1">
                          Includes Gazette seal, verified tag, and key pills
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Or Direct Image Web URL Option */}
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850/60 space-y-2.5">
                    <label className="block font-bold text-slate-700 dark:text-slate-300 text-xs">
                      {isHindi ? 'या सीधे वेब इमेज URL डालें (Direct Image URL):' : 'Or Paste Direct Banner Image URL:'}
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="url"
                          value={imageUrlInput}
                          onChange={(e) => setImageUrlInput(e.target.value)}
                          placeholder="https://example.com/banner-poster-image.jpg"
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleApplyImageUrl}
                        disabled={!imageUrlInput.trim()}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isHindi ? 'URL लागू करें' : 'Apply URL'}
                      </button>
                    </div>
                  </div>

                  {/* Current Active Banner Preview Box */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-blue-600" />
                        <span>{isHindi ? 'वर्तमान बैनर लाइव प्रीव्यू (Live Preview):' : 'Current Banner Live Preview:'}</span>
                      </h4>

                      {formData.customBannerImage && (
                        <button
                          type="button"
                          onClick={handleResetToDynamicBanner}
                          className="flex items-center gap-1 text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          <Trash className="w-3 h-3" />
                          <span>{isHindi ? 'कस्टम फोटो हटाएं' : 'Remove Custom Image'}</span>
                        </button>
                      )}
                    </div>

                    <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 dark:border-slate-700 bg-slate-950 max-h-[320px] flex items-center justify-center">
                      {formData.customBannerImage ? (
                        <div className="relative w-full h-[240px] flex items-center justify-center bg-slate-950">
                          <img 
                            src={formData.customBannerImage} 
                            alt="Custom Banner Preview"
                            className="w-full h-full object-contain"
                          />
                          <div className="absolute top-2 left-2 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-xs text-amber-300 text-[10px] font-bold border border-amber-400/40">
                            Custom Gallery Banner
                          </div>
                        </div>
                      ) : (
                        <div className="w-full p-6 text-center text-white bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 flex flex-col items-center justify-center space-y-2">
                          <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg font-black text-sm">
                            S2U
                          </div>
                          <div className="font-black text-base text-white">
                            {formData.titleHi || formData.titleEn || 'Scheme 2U Smart Banner'}
                          </div>
                          <div className="text-xs text-amber-400 font-bold">
                            {formData.totalVacanciesOrAmount || '32,388+ Posts'}
                          </div>
                          <span className="text-[10px] text-slate-400">
                            {isHindi ? '(डिफ़ॉल्ट स्मार्ट 3D स्कीम 2U बैनर सक्रिय है)' : '(Default Smart 3D Scheme 2U Banner Active)'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Important Dates */}
              {activeTab === 'dates' && (
                <div className="space-y-4">
                  <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-slate-600 dark:text-slate-300 text-xs">
                    {isHindi ? 'सभी महत्वपूर्ण तिथियां यहां संपादित करें। यदि कोई तिथि अभी घोषित नहीं हुई है तो "To be notified" या "Not Announced" लिखें।' : 'Edit all key dates here. Use "Not Announced" or "To be notified" if pending official notice.'}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'अधिसूचना जारी तिथि:' : 'Notification Date:'}
                      </label>
                      <input
                        type="text"
                        value={formData.importantDates?.notificationDate || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          importantDates: { ...formData.importantDates, notificationDate: e.target.value }
                        })}
                        placeholder="2026-02-01 / जारी हो चुका है"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'आवेदन शुरू तिथि:' : 'Application Start Date:'}
                      </label>
                      <input
                        type="text"
                        value={formData.importantDates?.applicationStart || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          importantDates: { ...formData.importantDates, applicationStart: e.target.value }
                        })}
                        placeholder="Active Now / 01/03/2026"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-red-600 dark:text-red-400 mb-1">
                        {isHindi ? 'आवेदन की अंतिम तिथि (Last Date):' : 'Application Last Date:'}
                      </label>
                      <input
                        type="text"
                        value={formData.importantDates?.applicationLastDate || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          importantDates: { ...formData.importantDates, applicationLastDate: e.target.value }
                        })}
                        placeholder="31/03/2026"
                        className="w-full px-3 py-2 rounded-xl border border-red-300 dark:border-red-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'शुल्क भुगतान अंतिम तिथि:' : 'Fee Payment Last Date:'}
                      </label>
                      <input
                        type="text"
                        value={formData.importantDates?.feePaymentLastDate || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          importantDates: { ...formData.importantDates, feePaymentLastDate: e.target.value }
                        })}
                        placeholder="31/03/2026"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'फॉर्म संशोधन अंतिम तिथि (Correction):' : 'Correction Last Date:'}
                      </label>
                      <input
                        type="text"
                        value={formData.importantDates?.correctionLastDate || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          importantDates: { ...formData.importantDates, correctionLastDate: e.target.value }
                        })}
                        placeholder="05/04/2026"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-purple-600 dark:text-purple-400 mb-1">
                        {isHindi ? 'प्रवेश पत्र जारी तिथि (Admit Card):' : 'Admit Card Date:'}
                      </label>
                      <input
                        type="text"
                        value={formData.importantDates?.admitCardDate || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          importantDates: { ...formData.importantDates, admitCardDate: e.target.value }
                        })}
                        placeholder="Available Now / May 2026"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'परीक्षा तिथि (Exam Date):' : 'Exam Date:'}
                      </label>
                      <input
                        type="text"
                        value={formData.importantDates?.examDate || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          importantDates: { ...formData.importantDates, examDate: e.target.value }
                        })}
                        placeholder="15-20 June 2026"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                        {isHindi ? 'रिजल्ट जारी तिथि (Result Date):' : 'Result Date:'}
                      </label>
                      <input
                        type="text"
                        value={formData.importantDates?.resultDate || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          importantDates: { ...formData.importantDates, resultDate: e.target.value }
                        })}
                        placeholder="Declared / July 2026"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'तिथि विस्तार नोट (Extension Note):' : 'Extension Note:'}
                      </label>
                      <input
                        type="text"
                        value={formData.importantDates?.extensionNote || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          importantDates: { ...formData.importantDates, extensionNote: e.target.value }
                        })}
                        placeholder="अंतिम तिथि 31 मार्च तक बढ़ाई गई"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Fees & Age */}
              {activeTab === 'fees-age' && (
                <div className="space-y-5">
                  {/* Application Fees */}
                  <div className="space-y-3">
                    <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5 border-b pb-2 border-slate-200 dark:border-slate-800">
                      <DollarSign className="w-4 h-4 text-emerald-600" />
                      <span>{isHindi ? 'आवेदन शुल्क संरचना (Application Fee Details):' : 'Application Fee Structure:'}</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          General / OBC / EWS / Other:
                        </label>
                        <input
                          type="text"
                          value={formData.applicationFee?.generalObcEws || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            applicationFee: { ...formData.applicationFee, generalObcEws: e.target.value }
                          })}
                          placeholder="₹750/- / ₹600/-"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          SC / ST (बिहार राज्य):
                        </label>
                        <input
                          type="text"
                          value={formData.applicationFee?.scStPwd || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            applicationFee: { ...formData.applicationFee, scStPwd: e.target.value }
                          })}
                          placeholder="₹200/- / ₹150/-"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          दिव्यांग अभ्यर्थी (PwBD - 40%+):
                        </label>
                        <input
                          type="text"
                          value={formData.applicationFee?.pwbdFee || formData.applicationFee?.pwdFee || '₹100/-'}
                          onChange={(e) => setFormData({
                            ...formData,
                            applicationFee: { ...formData.applicationFee, pwbdFee: e.target.value, pwdFee: e.target.value }
                          })}
                          placeholder="₹100/-"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-emerald-600"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          सभी महिला अभ्यर्थी (बिहार निवासी):
                        </label>
                        <input
                          type="text"
                          value={formData.applicationFee?.female || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            applicationFee: { ...formData.applicationFee, female: e.target.value }
                          })}
                          placeholder="₹200/- / ₹150/-"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isHindi ? 'भुगतान का माध्यम (Payment Mode):' : 'Payment Mode:'}
                        </label>
                        <input
                          type="text"
                          value={formData.applicationFee?.paymentMode || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            applicationFee: { ...formData.applicationFee, paymentMode: e.target.value }
                          })}
                          placeholder="Online Net Banking / Debit / Credit Card / UPI"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isHindi ? 'शुल्क छूट / अन्य नोट:' : 'Fee Note / Exemption:'}
                        </label>
                        <input
                          type="text"
                          value={formData.applicationFee?.feeExemptionNote || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            applicationFee: { ...formData.applicationFee, feeExemptionNote: e.target.value }
                          })}
                          placeholder="अभ्यर्थी को बायोमेट्रिक शुल्क के रूप में ₹200 अलग से देय होगा"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Age Limits */}
                  <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5 border-b pb-2 border-slate-200 dark:border-slate-800">
                      <Clock className="w-4 h-4 text-blue-600" />
                      <span>{isHindi ? 'आयु सीमा (Age Limit Criteria):' : 'Age Limit Criteria:'}</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isHindi ? 'न्यूनतम आयु (Minimum Age):' : 'Minimum Age:'}
                        </label>
                        <input
                          type="text"
                          value={formData.ageLimit?.minAge || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            ageLimit: { ...formData.ageLimit, minAge: e.target.value }
                          })}
                          placeholder="18 Years / 21 Years"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isHindi ? 'अधिकतम आयु (Maximum Age):' : 'Maximum Age:'}
                        </label>
                        <input
                          type="text"
                          value={formData.ageLimit?.maxAge || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            ageLimit: { ...formData.ageLimit, maxAge: e.target.value }
                          })}
                          placeholder="37 Years (Male) / 40 Years (Female)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isHindi ? 'आयु गणना तिथि (As On Date):' : 'Age Calculation As On:'}
                        </label>
                        <input
                          type="text"
                          value={formData.ageLimit?.asOnDate || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            ageLimit: { ...formData.ageLimit, asOnDate: e.target.value }
                          })}
                          placeholder="01/08/2026"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'आयु में छूट के नियम (Age Relaxation Rules):' : 'Age Relaxation Rules:'}
                      </label>
                      <input
                        type="text"
                        value={formData.ageLimit?.ageRelaxationRule || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          ageLimit: { ...formData.ageLimit, ageRelaxationRule: e.target.value }
                        })}
                        placeholder="BC / EBC: 3 Years, SC / ST: 5 Years, PwBD: 10 Years as per Govt Rules"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: Eligibility & Vacancy Matrix */}
              {activeTab === 'eligibility' && (
                <div className="space-y-5">
                  {/* Category-wise Vacancy Breakdown Matrix */}
                  <div className="space-y-3">
                    <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5 border-b pb-2 border-slate-200 dark:border-slate-800">
                      <Layers className="w-4 h-4 text-blue-600" />
                      <span>{isHindi ? 'कोटिवार रिक्ति विवरण (Category-Wise Vacancy Breakdown):' : 'Category-Wise Vacancy Matrix:'}</span>
                    </h4>

                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">UR (अनारक्षित)</label>
                        <input
                          type="text"
                          value={formData.vacancyBreakdown?.ur || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            vacancyBreakdown: { ...formData.vacancyBreakdown, ur: e.target.value }
                          })}
                          placeholder="550"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">EWS (आर्थिक कमजोर)</label>
                        <input
                          type="text"
                          value={formData.vacancyBreakdown?.ews || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            vacancyBreakdown: { ...formData.vacancyBreakdown, ews: e.target.value }
                          })}
                          placeholder="150"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">BC / OBC (पिछड़ा)</label>
                        <input
                          type="text"
                          value={formData.vacancyBreakdown?.obc || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            vacancyBreakdown: { ...formData.vacancyBreakdown, obc: e.target.value }
                          })}
                          placeholder="200"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">EBC (अत्यंत पिछड़ा)</label>
                        <input
                          type="text"
                          value={formData.vacancyBreakdown?.ebc || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            vacancyBreakdown: { ...formData.vacancyBreakdown, ebc: e.target.value }
                          })}
                          placeholder="270"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">SC (अनु. जाति)</label>
                        <input
                          type="text"
                          value={formData.vacancyBreakdown?.sc || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            vacancyBreakdown: { ...formData.vacancyBreakdown, sc: e.target.value }
                          })}
                          placeholder="240"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">ST (अनु. जनजाति)</label>
                        <input
                          type="text"
                          value={formData.vacancyBreakdown?.st || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            vacancyBreakdown: { ...formData.vacancyBreakdown, st: e.target.value }
                          })}
                          placeholder="20"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Female (महिला)</label>
                        <input
                          type="text"
                          value={formData.vacancyBreakdown?.female || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            vacancyBreakdown: { ...formData.vacancyBreakdown, female: e.target.value }
                          })}
                          placeholder="35% (525)"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-red-600 dark:text-red-400 mb-1">Total (कुल पद)</label>
                        <input
                          type="text"
                          value={formData.vacancyBreakdown?.total || formData.totalVacanciesOrAmount || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            vacancyBreakdown: { ...formData.vacancyBreakdown, total: e.target.value },
                            totalVacanciesOrAmount: e.target.value
                          })}
                          placeholder="1,500"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-800 text-center font-black text-red-600 dark:text-red-400"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Post-Wise Eligibility Rows with Add / Delete and Translate */}
                  <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-amber-600" />
                        <span>{isHindi ? 'पदवार शैक्षणिक योग्यता (Post-wise Eligibility Criteria):' : 'Post-wise Eligibility:'}</span>
                      </h4>
                      <button
                        type="button"
                        onClick={addEligibilityRow}
                        className="px-3 py-1 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 hover:bg-blue-100 text-xs font-bold flex items-center gap-1 cursor-pointer border border-blue-200 dark:border-blue-800"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isHindi ? '+ नया पद / योग्यता जोड़ें' : '+ Add Eligibility Row'}</span>
                      </button>
                    </div>

                    <div className="space-y-3">
                      {(formData.eligibility || []).map((item, idx) => (
                        <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-[11px] text-blue-700 dark:text-blue-400">
                              #{idx + 1} {item.postName || 'General'}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeEligibilityRow(idx)}
                              className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                              title="Delete Row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Post Name / Category</label>
                              <input
                                type="text"
                                value={item.postName}
                                onChange={(e) => {
                                  const updated = [...(formData.eligibility || [])];
                                  updated[idx].postName = e.target.value;
                                  setFormData({ ...formData, eligibility: updated });
                                }}
                                placeholder="Primary Teacher (Class 1-5)"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Qualification / Total Posts</label>
                              <input
                                type="text"
                                value={item.qualification}
                                onChange={(e) => {
                                  const updated = [...(formData.eligibility || [])];
                                  updated[idx].qualification = e.target.value;
                                  setFormData({ ...formData, eligibility: updated });
                                }}
                                placeholder="12th Pass + D.El.Ed + CTET Paper 1"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <div className="flex items-center justify-between mb-0.5">
                                <label className="text-[10px] font-bold text-slate-500">Eligibility Detail (Hindi)</label>
                                <button
                                  type="button"
                                  onClick={() => handleTranslateSingleField(
                                    item.eligibilityEn || item.qualification || '',
                                    'en',
                                    'hi',
                                    `elig_${idx}`,
                                    (res) => {
                                      const updated = [...(formData.eligibility || [])];
                                      updated[idx].eligibilityHi = res;
                                      setFormData({ ...formData, eligibility: updated });
                                    }
                                  )}
                                  className="text-[9px] text-blue-600 hover:underline font-bold"
                                >
                                  ➔ ऑटो हिंदी
                                </button>
                              </div>
                              <textarea
                                rows={2}
                                value={item.eligibilityHi || ''}
                                onChange={(e) => {
                                  const updated = [...(formData.eligibility || [])];
                                  updated[idx].eligibilityHi = e.target.value;
                                  setFormData({ ...formData, eligibility: updated });
                                }}
                                placeholder="12वीं 50% अंकों के साथ + 2 वर्षीय डीएलएड + सीटेट / बीटेट पेपर-1 उत्तीर्ण"
                                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                            </div>

                            <div>
                              <div className="flex items-center justify-between mb-0.5">
                                <label className="text-[10px] font-bold text-slate-500">Eligibility Detail (English)</label>
                                <button
                                  type="button"
                                  onClick={() => handleTranslateSingleField(
                                    item.eligibilityHi || '',
                                    'hi',
                                    'en',
                                    `elig_en_${idx}`,
                                    (res) => {
                                      const updated = [...(formData.eligibility || [])];
                                      updated[idx].eligibilityEn = res;
                                      setFormData({ ...formData, eligibility: updated });
                                    }
                                  )}
                                  className="text-[9px] text-purple-600 hover:underline font-bold"
                                >
                                  ➔ Auto EN
                                </button>
                              </div>
                              <textarea
                                rows={2}
                                value={item.eligibilityEn || ''}
                                onChange={(e) => {
                                  const updated = [...(formData.eligibility || [])];
                                  updated[idx].eligibilityEn = e.target.value;
                                  setFormData({ ...formData, eligibility: updated });
                                }}
                                placeholder="Intermediate with 50% + 2 Year D.El.Ed + CTET Paper 1 passed"
                                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: Selection Process, Documents & How to Apply */}
              {activeTab === 'process' && (
                <div className="space-y-6">
                  {/* Selection Process */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>{isHindi ? 'चयन प्रक्रिया (Selection Process Steps):' : 'Selection Process:'}</span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          addArrayItem('selectionProcess', 'hi', 'लिखित परीक्षा (वस्तुनिष्ठ)');
                          addArrayItem('selectionProcess', 'en', 'Written Examination (Objective)');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer border border-emerald-200 dark:border-emerald-800"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ चरण जोड़ें</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Hindi Steps */}
                      <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <span className="font-bold text-xs text-slate-700 dark:text-slate-300">चरण (Hindi Steps)</span>
                        {(formData.selectionProcess?.hi || []).map((step, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={step}
                              onChange={(e) => {
                                const list = [...(formData.selectionProcess?.hi || [])];
                                list[idx] = e.target.value;
                                setFormData({
                                  ...formData,
                                  selectionProcess: { ...formData.selectionProcess, en: formData.selectionProcess?.en || [], hi: list }
                                });
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => removeArrayItem('selectionProcess', 'hi', idx)}
                              className="p-1 text-red-500 hover:text-red-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* English Steps */}
                      <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <span className="font-bold text-xs text-slate-700 dark:text-slate-300">Steps (English)</span>
                        {(formData.selectionProcess?.en || []).map((step, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={step}
                              onChange={(e) => {
                                const list = [...(formData.selectionProcess?.en || [])];
                                list[idx] = e.target.value;
                                setFormData({
                                  ...formData,
                                  selectionProcess: { ...formData.selectionProcess, hi: formData.selectionProcess?.hi || [], en: list }
                                });
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => removeArrayItem('selectionProcess', 'en', idx)}
                              className="p-1 text-red-500 hover:text-red-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Required Documents */}
                  <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-blue-600" />
                        <span>{isHindi ? 'आवश्यक दस्तावेज (Required Documents Checklist):' : 'Required Documents:'}</span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          addArrayItem('requiredDocuments', 'hi', 'आधार कार्ड / फोटो पहचान पत्र');
                          addArrayItem('requiredDocuments', 'en', 'Aadhaar Card / Photo ID');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 text-xs font-bold flex items-center gap-1 cursor-pointer border border-blue-200 dark:border-blue-800"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ दस्तावेज जोड़ें</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Hindi Docs */}
                      <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <span className="font-bold text-xs text-slate-700 dark:text-slate-300">दस्तावेज सूची (Hindi)</span>
                        {(formData.requiredDocuments?.hi || []).map((doc, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={doc}
                              onChange={(e) => {
                                const list = [...(formData.requiredDocuments?.hi || [])];
                                list[idx] = e.target.value;
                                setFormData({
                                  ...formData,
                                  requiredDocuments: { ...formData.requiredDocuments, en: formData.requiredDocuments?.en || [], hi: list }
                                });
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => removeArrayItem('requiredDocuments', 'hi', idx)}
                              className="p-1 text-red-500 hover:text-red-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* English Docs */}
                      <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <span className="font-bold text-xs text-slate-700 dark:text-slate-300">Documents List (English)</span>
                        {(formData.requiredDocuments?.en || []).map((doc, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={doc}
                              onChange={(e) => {
                                const list = [...(formData.requiredDocuments?.en || [])];
                                list[idx] = e.target.value;
                                setFormData({
                                  ...formData,
                                  requiredDocuments: { ...formData.requiredDocuments, hi: formData.requiredDocuments?.hi || [], en: list }
                                });
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => removeArrayItem('requiredDocuments', 'en', idx)}
                              className="p-1 text-red-500 hover:text-red-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* How to Apply Steps */}
                  <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-purple-600" />
                        <span>{isHindi ? 'आवेदन कैसे करें (How to Apply Step-by-Step):' : 'How to Apply Steps:'}</span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          addArrayItem('howToApply', 'hi', 'आधिकारिक वेबसाइट पर जाएं और ऑनलाइन आवेदन लिंक पर क्लिक करें।');
                          addArrayItem('howToApply', 'en', 'Visit official website and click on online application link.');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 text-xs font-bold flex items-center gap-1 cursor-pointer border border-purple-200 dark:border-purple-800"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ नया स्टेप जोड़ें</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Hindi Steps */}
                      <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <span className="font-bold text-xs text-slate-700 dark:text-slate-300">आवेदन स्टेप्स (Hindi)</span>
                        {(formData.howToApply?.hi || []).map((step, idx) => (
                          <div key={idx} className="flex items-start gap-1.5">
                            <span className="text-[10px] font-bold text-slate-400 mt-2">{idx + 1}.</span>
                            <textarea
                              rows={2}
                              value={step}
                              onChange={(e) => {
                                const list = [...(formData.howToApply?.hi || [])];
                                list[idx] = e.target.value;
                                setFormData({
                                  ...formData,
                                  howToApply: { ...formData.howToApply, en: formData.howToApply?.en || [], hi: list }
                                });
                              }}
                              className="flex-1 p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => removeArrayItem('howToApply', 'hi', idx)}
                              className="p-1 text-red-500 hover:text-red-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* English Steps */}
                      <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <span className="font-bold text-xs text-slate-700 dark:text-slate-300">How to Apply (English)</span>
                        {(formData.howToApply?.en || []).map((step, idx) => (
                          <div key={idx} className="flex items-start gap-1.5">
                            <span className="text-[10px] font-bold text-slate-400 mt-2">{idx + 1}.</span>
                            <textarea
                              rows={2}
                              value={step}
                              onChange={(e) => {
                                const list = [...(formData.howToApply?.en || [])];
                                list[idx] = e.target.value;
                                setFormData({
                                  ...formData,
                                  howToApply: { ...formData.howToApply, hi: formData.howToApply?.hi || [], en: list }
                                });
                              }}
                              className="flex-1 p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => removeArrayItem('howToApply', 'en', idx)}
                              className="p-1 text-red-500 hover:text-red-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 6: Official Links & FAQs */}
              {activeTab === 'links-faqs' && (
                <div className="space-y-5">
                  {/* Official Links URLs */}
                  <div className="space-y-3">
                    <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5 border-b pb-2 border-slate-200 dark:border-slate-800">
                      <ExternalLink className="w-4 h-4 text-blue-600" />
                      <span>{isHindi ? 'आधिकारिक वेब लिंक्स (Official Direct URLs):' : 'Official Links & Portals:'}</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block font-bold text-blue-600 dark:text-blue-400 mb-1">
                          Direct Apply Online URL (ऑनलाइन आवेदन लिंक):
                        </label>
                        <input
                          type="url"
                          value={formData.officialLinks?.applyOnlineUrl || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            officialLinks: { ...formData.officialLinks, applyOnlineUrl: e.target.value }
                          })}
                          placeholder="https://onlinebpsc.bihar.gov.in"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-red-600 dark:text-red-400 mb-1">
                          Official Notification PDF URL (अधिसूचना पीडीएफ):
                        </label>
                        <input
                          type="url"
                          value={formData.officialLinks?.officialNotificationPdfUrl || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            officialLinks: { ...formData.officialLinks, officialNotificationPdfUrl: e.target.value }
                          })}
                          placeholder="https://bpsc.bihar.gov.in/notices/advt_01_2026.pdf"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Official Website URL (आधिकारिक वेबसाइट):
                        </label>
                        <input
                          type="url"
                          value={formData.officialLinks?.officialWebsiteUrl || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            officialLinks: { ...formData.officialLinks, officialWebsiteUrl: e.target.value }
                          })}
                          placeholder="https://bpsc.bihar.gov.in"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-purple-600 dark:text-purple-400 mb-1">
                          Admit Card / Hall Ticket URL:
                        </label>
                        <input
                          type="url"
                          value={formData.officialLinks?.admitCardUrl || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            officialLinks: { ...formData.officialLinks, admitCardUrl: e.target.value }
                          })}
                          placeholder="https://onlinebpsc.bihar.gov.in/admit-card"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                          Result / Merit List URL:
                        </label>
                        <input
                          type="url"
                          value={formData.officialLinks?.resultUrl || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            officialLinks: { ...formData.officialLinks, resultUrl: e.target.value }
                          })}
                          placeholder="https://bpsc.bihar.gov.in/results/2026.pdf"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-blue-600 dark:text-blue-400 mb-1">
                          Syllabus / Answer Key URL:
                        </label>
                        <input
                          type="url"
                          value={formData.officialLinks?.syllabusPdfUrl || formData.officialLinks?.answerKeyUrl || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            officialLinks: { ...formData.officialLinks, syllabusPdfUrl: e.target.value }
                          })}
                          placeholder="https://bpsc.bihar.gov.in/syllabus/2026.pdf"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Primary Source Reference */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'प्राथमिक आधिकारिक स्रोत नाम:' : 'Primary Source Portal Name:'}
                      </label>
                      <input
                        type="text"
                        value={formData.primarySourceName || ''}
                        onChange={(e) => setFormData({ ...formData, primarySourceName: e.target.value })}
                        placeholder="Bihar Public Service Commission (bpsc.bihar.gov.in)"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isHindi ? 'प्राथमिक स्रोत URL:' : 'Primary Source Portal URL:'}
                      </label>
                      <input
                        type="url"
                        value={formData.primarySourceUrl || ''}
                        onChange={(e) => setFormData({ ...formData, primarySourceUrl: e.target.value })}
                        placeholder="https://bpsc.bihar.gov.in"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Frequently Asked Questions (FAQs) */}
                  <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <HelpCircle className="w-4 h-4 text-purple-600" />
                        <span>{isHindi ? 'अक्सर पूछे जाने वाले प्रश्न (FAQs):' : 'Frequently Asked Questions (FAQs):'}</span>
                      </h4>
                      <button
                        type="button"
                        onClick={addFaqRow}
                        className="px-3 py-1 rounded-lg bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 hover:bg-purple-100 text-xs font-bold flex items-center gap-1 cursor-pointer border border-purple-200 dark:border-purple-800"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isHindi ? '+ नया FAQ जोड़ें' : '+ Add FAQ'}</span>
                      </button>
                    </div>

                    <div className="space-y-3">
                      {(formData.faqs || []).map((faq, idx) => (
                        <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-[11px] text-purple-700 dark:text-purple-400">
                              FAQ #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeFaqRow(idx)}
                              className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                              title="Delete FAQ"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <div className="flex items-center justify-between mb-0.5">
                                <label className="text-[10px] font-bold text-slate-500">Question (Hindi)</label>
                                <button
                                  type="button"
                                  onClick={() => handleTranslateSingleField(
                                    faq.questionEn || '',
                                    'en',
                                    'hi',
                                    `faq_q_${idx}`,
                                    (res) => {
                                      const updated = [...(formData.faqs || [])];
                                      updated[idx].questionHi = res;
                                      setFormData({ ...formData, faqs: updated });
                                    }
                                  )}
                                  className="text-[9px] text-blue-600 hover:underline font-bold"
                                >
                                  ➔ हिंदी
                                </button>
                              </div>
                              <input
                                type="text"
                                value={faq.questionHi}
                                onChange={(e) => {
                                  const updated = [...(formData.faqs || [])];
                                  updated[idx].questionHi = e.target.value;
                                  setFormData({ ...formData, faqs: updated });
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                              />
                            </div>

                            <div>
                              <div className="flex items-center justify-between mb-0.5">
                                <label className="text-[10px] font-bold text-slate-500">Question (English)</label>
                                <button
                                  type="button"
                                  onClick={() => handleTranslateSingleField(
                                    faq.questionHi || '',
                                    'hi',
                                    'en',
                                    `faq_qe_${idx}`,
                                    (res) => {
                                      const updated = [...(formData.faqs || [])];
                                      updated[idx].questionEn = res;
                                      setFormData({ ...formData, faqs: updated });
                                    }
                                  )}
                                  className="text-[9px] text-purple-600 hover:underline font-bold"
                                >
                                  ➔ EN
                                </button>
                              </div>
                              <input
                                type="text"
                                value={faq.questionEn}
                                onChange={(e) => {
                                  const updated = [...(formData.faqs || [])];
                                  updated[idx].questionEn = e.target.value;
                                  setFormData({ ...formData, faqs: updated });
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <div className="flex items-center justify-between mb-0.5">
                                <label className="text-[10px] font-bold text-slate-500">Answer (Hindi)</label>
                                <button
                                  type="button"
                                  onClick={() => handleTranslateSingleField(
                                    faq.answerEn || '',
                                    'en',
                                    'hi',
                                    `faq_a_${idx}`,
                                    (res) => {
                                      const updated = [...(formData.faqs || [])];
                                      updated[idx].answerHi = res;
                                      setFormData({ ...formData, faqs: updated });
                                    }
                                  )}
                                  className="text-[9px] text-blue-600 hover:underline font-bold"
                                >
                                  ➔ हिंदी
                                </button>
                              </div>
                              <textarea
                                rows={2}
                                value={faq.answerHi}
                                onChange={(e) => {
                                  const updated = [...(formData.faqs || [])];
                                  updated[idx].answerHi = e.target.value;
                                  setFormData({ ...formData, faqs: updated });
                                }}
                                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                            </div>

                            <div>
                              <div className="flex items-center justify-between mb-0.5">
                                <label className="text-[10px] font-bold text-slate-500">Answer (English)</label>
                                <button
                                  type="button"
                                  onClick={() => handleTranslateSingleField(
                                    faq.answerHi || '',
                                    'hi',
                                    'en',
                                    `faq_ae_${idx}`,
                                    (res) => {
                                      const updated = [...(formData.faqs || [])];
                                      updated[idx].answerEn = res;
                                      setFormData({ ...formData, faqs: updated });
                                    }
                                  )}
                                  className="text-[9px] text-purple-600 hover:underline font-bold"
                                >
                                  ➔ EN
                                </button>
                              </div>
                              <textarea
                                rows={2}
                                value={faq.answerEn}
                                onChange={(e) => {
                                  const updated = [...(formData.faqs || [])];
                                  updated[idx].answerEn = e.target.value;
                                  setFormData({ ...formData, faqs: updated });
                                }}
                                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Sticky Footer Actions */}
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={handleDelete}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs font-bold transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isHindi ? 'पोस्ट हटाएं (Delete)' : 'Delete Post'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>

                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isHindi ? 'परिवर्तन सुरक्षित करें (Save & Live)' : 'Save & Publish'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};

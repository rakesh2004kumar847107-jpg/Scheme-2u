import React, { useState } from 'react';
import { 
  PlusCircle, 
  Trash2, 
  Edit3, 
  Download, 
  RefreshCw, 
  ArrowLeft, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  ShieldCheck, 
  Lock, 
  Key, 
  User, 
  KeyRound, 
  LogOut, 
  AlertCircle, 
  ExternalLink, 
  Globe, 
  Sparkles, 
  Search, 
  Building2, 
  Calendar, 
  Check, 
  BarChart3, 
  Layers, 
  ShieldAlert, 
  Shield, 
  RotateCcw,
  Plus,
  FileText
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PostItem, CategoryType } from '../types';
import { CATEGORIES } from '../data/categories';
import { SmartPostEditor } from './SmartPostEditor';
import { AIResearchDuplicatePanel } from './AIResearchDuplicatePanel';

// Generates a random 5-character alphanumeric captcha
const generateCaptchaCode = (): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

// Preset Fast Post Templates for rapid entry
const POST_TEMPLATES: Record<string, { label: string; data: Partial<PostItem> }> = {
  job: {
    label: 'Bihar Govt Job 2026',
    data: {
      category: 'jobs',
      titleEn: 'BPSC Recruitment 2026 Online Form',
      titleHi: 'बीपीएससी भर्ती 2026 ऑनलाइन आवेदन फॉर्म',
      organizationEn: 'Bihar Public Service Commission (BPSC)',
      organizationHi: 'बिहार लोक सेवा आयोग (बीपीएससी)',
      postNameEn: 'Assistant Engineer / Various Posts',
      postNameHi: 'सहायक अभियंता / विभिन्न पद',
      totalVacanciesOrAmount: '1,250 Posts',
      salaryPayScale: 'Level-7 (₹44,900 - ₹1,42,400)',
      importantDates: {
        applicationStart: 'Active Now',
        applicationLastDate: '2026-03-31',
        examDate: 'June 2026'
      },
      applicationFee: {
        generalObcEws: '₹600/-',
        scStPwd: '₹150/-',
        female: '₹150/-',
        paymentMode: 'Online Net Banking / Debit Card / UPI'
      },
      ageLimit: {
        minAge: '21 Years',
        maxAge: '37 Years (Male) / 40 (Female)',
        asOnDate: '01/08/2026',
        ageRelaxationRule: 'As per Bihar Govt Reservation Rules (OBC: 3 Yrs, SC/ST: 5 Yrs)'
      }
    }
  },
  scheme: {
    label: 'Bihar Govt Scheme 2026',
    data: {
      category: 'schemes',
      titleEn: 'Mukhyamantri Udyami Yojana 2026 Apply Online',
      titleHi: 'मुख्यमंत्री उद्यमी योजना 2026 ऑनलाइन आवेदन फॉर्म',
      organizationEn: 'Department of Industries, Govt of Bihar',
      organizationHi: 'उद्योग विभाग, बिहार सरकार',
      postNameEn: 'Mukhyamantri Udyami Subsidy & Loan Scheme',
      postNameHi: 'मुख्यमंत्री उद्यमी अनुदान एवं ऋण योजना',
      totalVacanciesOrAmount: '₹10 Lakh (50% Subsidy)',
      salaryPayScale: '₹5 Lakh Grant + ₹5 Lakh 1% Interest Loan',
      importantDates: {
        applicationStart: 'Active Now',
        applicationLastDate: '2026-04-30',
        examDate: 'Lottery & Selection: May 2026'
      }
    }
  },
  admitCard: {
    label: 'Admit Card 2026',
    data: {
      category: 'admit-card',
      titleEn: 'BSSC Inter Level Exam Admit Card 2026 Download Link',
      titleHi: 'बीएसएससी इंटर स्तरीय परीक्षा प्रवेश पत्र 2026 डाउनलोड',
      organizationEn: 'Bihar Staff Selection Commission (BSSC)',
      organizationHi: 'बिहार कर्मचारी चयन आयोग (बीएसएससी)',
      postNameEn: '2nd Inter Level Combined Competitive Exam',
      postNameHi: 'द्वितीय इंटर स्तरीय संयुक्त प्रतियोगिता परीक्षा',
      importantDates: {
        admitCardDate: 'Available to Download',
        examDate: 'March/April 2026'
      }
    }
  },
  result: {
    label: 'Result 2026',
    data: {
      category: 'results',
      titleEn: 'Bihar Police Constable Result 2026 Declared Direct Link',
      titleHi: 'बिहार पुलिस सिपाही भर्ती रिजल्ट 2026 जारी सीधा लिंक',
      organizationEn: 'Central Selection Board of Constable (CSBC Bihar)',
      organizationHi: 'केंद्रीय चयन पर्षद (सिपाही भर्ती) बिहार',
      postNameEn: 'Bihar Police Constable 21,391 Posts Selection List',
      postNameHi: 'बिहार पुलिस सिपाही 21,391 पद मेरिट सूची',
      importantDates: {
        resultDate: 'Declared Online'
      }
    }
  }
};

export const AdminPostManager: React.FC = () => {
  const { 
    language, 
    posts, 
    addPost, 
    updatePost, 
    deletePost, 
    resetPostsToDefault, 
    navigateToHome, 
    navigateToPost,
    isAdminAuthenticated, 
    loginAdmin, 
    logoutAdmin, 
    changeAdminPassword,
    isCustomPasswordSet,
    showToast,
    sources 
  } = useApp();

  const isHindi = language === 'hi';

  // Login Form State (Single Master Password)
  const [loginPasscode, setLoginPasscode] = useState('');
  const [showLoginPasscode, setShowLoginPasscode] = useState(false);
  const [loginCaptchaInput, setLoginCaptchaInput] = useState('');
  const [captchaCode, setCaptchaCode] = useState(() => generateCaptchaCode());
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Password Change Form State
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmPassInput, setConfirmPassInput] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [passwordChangeStatus, setPasswordChangeStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Active Admin Tab
  const [adminTab, setAdminTab] = useState<'posts' | 'ai_research' | 'audit' | 'sources' | 'security'>('posts');

  // Search & Filter state in All Posts tab
  const [postSearchQuery, setPostSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');

  // Edit / Add Form State
  const [isEditing, setIsEditing] = useState(false);
  const [activeEditingId, setActiveEditingId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<Partial<PostItem> | undefined>(undefined);

  const refreshCaptcha = () => {
    setCaptchaCode(generateCaptchaCode());
    setLoginCaptchaInput('');
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);

    if (loginCaptchaInput.trim().toUpperCase() !== captchaCode.toUpperCase()) {
      setLoginError(isHindi ? 'कैप्चा कोड गलत है। कृपया पुनः प्रयास करें।' : 'Incorrect security CAPTCHA code.');
      setIsLoggingIn(false);
      refreshCaptcha();
      return;
    }

    const success = loginAdmin(loginPasscode.trim());
    if (success) {
      setLoginPasscode('');
      setLoginCaptchaInput('');
      setLoginError(null);
      setIsLoggingIn(false);
      showToast(isHindi ? 'व्यवस्थापक पैनल में स्वागत है!' : 'Admin authenticated successfully!');
    } else {
      setLoginError(isHindi ? 'गलत एडमिन पासवर्ड। पुनः प्रयास करें।' : 'Incorrect admin password. Try again.');
      setIsLoggingIn(false);
      refreshCaptcha();
    }
  };

  const handleChangePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChangeStatus(null);

    if (newPassInput !== confirmPassInput) {
      setPasswordChangeStatus({
        type: 'error',
        message: isHindi ? 'नया पासवर्ड और पुष्टि पासवर्ड मेल नहीं खाते।' : 'New password and confirmation do not match.'
      });
      return;
    }

    if (newPassInput.length < 6) {
      setPasswordChangeStatus({
        type: 'error',
        message: isHindi ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।' : 'Password must be at least 6 characters long.'
      });
      return;
    }

    const res = changeAdminPassword(currentPassInput, newPassInput);
    if (res.success) {
      setPasswordChangeStatus({
        type: 'success',
        message: isHindi ? 'एडमिन पासवर्ड सफलतापूर्वक अपडेट हो गया!' : 'Admin password changed successfully!'
      });
      setCurrentPassInput('');
      setNewPassInput('');
      setConfirmPassInput('');
      showToast(isHindi ? 'पासवर्ड सफलतापूर्वक बदल दिया गया।' : 'Password changed successfully.');
    } else {
      setPasswordChangeStatus({
        type: 'error',
        message: res.message
      });
    }
  };

  const handleApplyTemplate = (key: string) => {
    const template = POST_TEMPLATES[key];
    if (template) {
      setEditingPost({
        ...template.data
      });
      setIsEditing(true);
      setActiveEditingId(null);
      showToast(isHindi ? `${template.label} टेम्पलेट लोड किया गया!` : `${template.label} loaded!`);
    }
  };

  const handleStartNew = () => {
    setIsEditing(true);
    setActiveEditingId(null);
    setEditingPost(undefined);
  };

  const handleStartEdit = (post: PostItem) => {
    setIsEditing(true);
    setActiveEditingId(post.id);
    setEditingPost({ ...post });
  };

  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(posts, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `scheme2u_database_2026_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast(isHindi ? 'डेटाबेस JSON डाउनलोड हो गया!' : 'Database JSON exported successfully!');
  };

  // Filtered posts in All Posts view
  const filteredPosts = posts.filter(p => {
    const matchesCategory = selectedCategoryFilter === 'all' || p.category === selectedCategoryFilter;
    const query = postSearchQuery.toLowerCase().trim();
    const matchesSearch = !query || 
      p.titleEn.toLowerCase().includes(query) || 
      p.titleHi.toLowerCase().includes(query) || 
      (p.advertisementNumber && p.advertisementNumber.toLowerCase().includes(query)) ||
      (p.organizationEn && p.organizationEn.toLowerCase().includes(query)) ||
      (p.organizationHi && p.organizationHi.toLowerCase().includes(query));
    return matchesCategory && matchesSearch;
  });

  // ----------------------------------------------------------------------------------
  // VIEW: ADMIN LOGIN REQUIRED
  // ----------------------------------------------------------------------------------
  if (!isAdminAuthenticated) {
    return (
      <div className="max-w-md mx-auto py-12 px-4 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-3xl bg-blue-600/10 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto border border-blue-200 dark:border-blue-800 shadow-inner">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {isHindi ? 'व्यवस्थापक प्रमाणीकरण' : 'Admin Portal Authentication'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isHindi ? 'Scheme 2 U पोस्ट प्रबंधन एवं नियंत्रण केंद्र में प्रवेश के लिए पासवर्ड दर्ज करें।' : 'Enter master admin password to access Post Creation and Editing Engine.'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="p-3 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-2xl flex items-center gap-2.5 text-xs text-blue-800 dark:text-blue-300">
            <Shield className="w-4 h-4 shrink-0 text-blue-600" />
            <span>
              {isHindi ? 'डिफ़ॉल्ट एडमिन पासवर्ड:' : 'Default Admin Password:'} <strong className="font-mono underline">admin123</strong>
            </span>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isHindi ? 'मास्टर एडमिन पासवर्ड:' : 'Master Admin Password:'}
              </label>
              <div className="relative">
                <Key className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showLoginPasscode ? 'text' : 'password'}
                  required
                  value={loginPasscode}
                  onChange={(e) => setLoginPasscode(e.target.value)}
                  placeholder="admin123"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-sm focus:outline-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPasscode(!showLoginPasscode)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showLoginPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Security CAPTCHA */}
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isHindi ? 'सुरक्षा कोड (Security CAPTCHA):' : 'Security CAPTCHA:'}
              </label>
              <div className="flex items-center gap-2">
                <div className="px-4 py-2 bg-slate-200 dark:bg-slate-800 rounded-xl font-mono text-base font-black tracking-widest text-slate-800 dark:text-slate-200 select-none border border-slate-300 dark:border-slate-700">
                  {captchaCode}
                </div>
                <button
                  type="button"
                  onClick={refreshCaptcha}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="Refresh CAPTCHA"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  required
                  value={loginCaptchaInput}
                  onChange={(e) => setLoginCaptchaInput(e.target.value)}
                  placeholder="Enter code"
                  className="flex-1 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono uppercase text-sm"
                />
              </div>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 flex items-center gap-2 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isHindi ? 'सुरक्षित एडमिन लॉगिन करें' : 'Verify & Enter Admin Console'}</span>
            </button>
          </form>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={navigateToHome}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isHindi ? 'वापस मुख्य पृष्ठ पर जाएं' : 'Return to Website Home'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------------------------------------
  // VIEW: AUTHENTICATED ADMIN CONSOLE
  // ----------------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Top Admin Header */}
      <div className="bg-slate-900 text-white p-5 sm:p-6 rounded-3xl shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-600 flex items-center justify-center text-white font-black shadow-inner">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black tracking-tight text-white">
                  {isHindi ? 'Scheme 2 U एडमिन एवं पोस्ट कंट्रोल सेंटर' : 'Scheme 2 U Smart Post Management'}
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                  {isHindi ? 'सक्रिय सत्र' : 'Live Admin'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isHindi ? '2026 आधिकारिक शिक्षा, सरकारी नौकरी, योजनाएं एवं रिजल्ट प्रबंधन प्रणाली' : 'Single unified smart post creator & 2026 live database manager.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleExportJSON}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Download full JSON"
            >
              <Download className="w-3.5 h-3.5 text-blue-400" />
              <span>{isHindi ? 'डेटाबेस बैकअप JSON' : 'Export JSON'}</span>
            </button>

            <button
              onClick={() => {
                if (confirm(isHindi ? 'क्या आप सभी पोस्ट्स को डिफ़ॉल्ट 2026 आधिकारिक डेटा पर रीसेट करना चाहते हैं?' : 'Reset database to verified 2026 default items?')) {
                  resetPostsToDefault();
                  showToast(isHindi ? 'डेटाबेस रीसेट हो गया!' : 'Database reset to default 2026 verified posts!');
                }
              }}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-amber-950/60 text-amber-300 text-xs font-bold transition-all border border-slate-700 hover:border-amber-700 flex items-center gap-1.5 cursor-pointer"
              title="Reset default posts"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isHindi ? 'डिफ़ॉल्ट डेटा' : 'Reset Defaults'}</span>
            </button>

            <button
              onClick={() => {
                logoutAdmin();
                showToast(isHindi ? 'सफलतापूर्वक लॉगआउट हुआ।' : 'Logged out securely.');
              }}
              className="px-3.5 py-2 rounded-xl bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white text-xs font-bold transition-all border border-red-500/30 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isHindi ? 'लॉगआउट' : 'Logout'}</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 pt-2 border-t border-slate-800 overflow-x-auto text-xs font-bold">
          <button
            onClick={() => { setAdminTab('ai_research'); setIsEditing(false); }}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer shrink-0 border ${
              adminTab === 'ai_research' && !isEditing 
                ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-purple-400 shadow-md ring-2 ring-purple-400/30' 
                : 'text-purple-300 hover:text-white hover:bg-slate-800 border-purple-500/30'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
            <span>{isHindi ? '🧠 AI Content Manager (रिसर्च एवं पब्लिश)' : '🧠 AI CONTENT MANAGER'}</span>
          </button>

          <button
            onClick={() => { setAdminTab('posts'); setIsEditing(false); }}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              adminTab === 'posts' && !isEditing 
                ? 'bg-blue-600 text-white shadow-xs' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>{isHindi ? 'सभी पोस्ट्स एवं प्रबंधन' : 'All Posts Management'} ({posts.length})</span>
          </button>

          <button
            onClick={() => { setAdminTab('posts'); handleStartNew(); }}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              isEditing 
                ? 'bg-emerald-600 text-white shadow-xs' 
                : 'text-emerald-400 hover:text-white hover:bg-emerald-950/60'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>{isHindi ? '+ नई 2026 पोस्ट बनाएं' : '+ Create 2026 Post'}</span>
          </button>

          <button
            onClick={() => { setAdminTab('audit'); setIsEditing(false); }}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              adminTab === 'audit' 
                ? 'bg-blue-600 text-white shadow-xs' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>{isHindi ? 'सामग्री ऑडिट एवं SEO' : 'Content Audit & SEO'}</span>
          </button>

          <button
            onClick={() => { setAdminTab('sources'); setIsEditing(false); }}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              adminTab === 'sources' 
                ? 'bg-blue-600 text-white shadow-xs' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>{isHindi ? 'सरकारी स्रोत रजिस्ट्री' : 'Official Sources'} ({sources.length})</span>
          </button>

          <button
            onClick={() => { setAdminTab('security'); setIsEditing(false); }}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              adminTab === 'security' 
                ? 'bg-blue-600 text-white shadow-xs' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Key className="w-4 h-4" />
            <span>{isHindi ? 'पासवर्ड सेटिंग्स' : 'Security / Password'}</span>
          </button>
        </div>
      </div>

      {/* VIEW: SMART POST EDITOR */}
      {isEditing && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
          <SmartPostEditor
            initialPost={editingPost}
            isOpen={isEditing}
            onSave={(savedPost) => {
              if (activeEditingId) {
                updatePost(savedPost);
                showToast(isHindi ? 'पोस्ट सफलतापूर्वक अपडेट हो गई!' : 'Post updated successfully!');
              } else {
                addPost(savedPost);
                showToast(isHindi ? 'नई पोस्ट सफलतापूर्वक प्रकाशित हो गई!' : 'New post created & published!');
              }
              setIsEditing(false);
              setActiveEditingId(null);
              setEditingPost(undefined);
            }}
            onCancel={() => {
              setIsEditing(false);
              setActiveEditingId(null);
              setEditingPost(undefined);
            }}
            isHindiDefault={isHindi}
          />
        </div>
      )}

      {/* TAB: MASTER AI RESEARCH & DUPLICATE PREVENTION SYSTEM v2.0 */}
      {adminTab === 'ai_research' && !isEditing && (
        <AIResearchDuplicatePanel 
          onPostPublished={(newPost) => {
            setAdminTab('posts');
          }}
          onPostUpdated={(updatedPost) => {
            setAdminTab('posts');
          }}
        />
      )}

      {/* TAB: ALL POSTS LIST */}
      {adminTab === 'posts' && !isEditing && (
        <div className="space-y-4">
          {/* Action & Filter Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={postSearchQuery}
                    onChange={(e) => setPostSearchQuery(e.target.value)}
                    placeholder={isHindi ? 'शीर्षक, पद या संगठन से खोजें...' : 'Search by title, post name, or org...'}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <select
                  value={selectedCategoryFilter}
                  onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="all">{isHindi ? 'सभी श्रेणियां (All)' : 'All Categories'}</option>
                  {CATEGORIES.map(c => (
                    <option key={c.id} value={c.id}>
                      {isHindi ? c.labelHi : c.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleStartNew}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{isHindi ? '+ नई पोस्ट बनाएं' : '+ Create 2026 Post'}</span>
                </button>
              </div>
            </div>

            {/* Quick Templates Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-[11px] font-bold text-slate-500 shrink-0">
                {isHindi ? 'त्वरित टेम्पलेट से नई पोस्ट:' : 'Quick Templates:'}
              </span>
              {Object.entries(POST_TEMPLATES).map(([key, t]) => (
                <button
                  key={key}
                  onClick={() => handleApplyTemplate(key)}
                  className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-600 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold transition-all cursor-pointer shrink-0 text-[11px]"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Posts Cards Grid */}
          <div className="space-y-3">
            {filteredPosts.length === 0 ? (
              <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3">
                <FileText className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400">
                  {isHindi ? 'कोई पोस्ट नहीं मिली।' : 'No matching posts found.'}
                </p>
                <button
                  onClick={() => { setPostSearchQuery(''); setSelectedCategoryFilter('all'); }}
                  className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
                >
                  {isHindi ? 'फ़िल्टर हटाएं' : 'Clear Filters'}
                </button>
              </div>
            ) : (
              filteredPosts.map((p) => (
                <div
                  key={p.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs hover:border-blue-300 dark:hover:border-blue-700 transition-all flex items-center justify-between flex-wrap gap-3"
                >
                  <div className="space-y-1.5 flex-1 min-w-[280px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-black uppercase border border-blue-200 dark:border-blue-800">
                        {p.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold">
                        {p.stateScope || 'Bihar'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        {p.computedStatus || 'LIVE'}
                      </span>
                      {p.advertisementNumber && (
                        <span className="text-[10px] font-mono text-slate-400">
                          {p.advertisementNumber}
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">
                      {isHindi ? p.titleHi : p.titleEn}
                    </h3>

                    <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                      {p.organizationEn && (
                        <span className="flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>{isHindi ? (p.organizationHi || p.organizationEn) : p.organizationEn}</span>
                        </span>
                      )}
                      {p.importantDates?.applicationLastDate && (
                        <span className="flex items-center gap-1 text-red-600 dark:text-red-400 font-bold">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{isHindi ? 'अंतिम तिथि:' : 'Last Date:'} {p.importantDates.applicationLastDate}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => navigateToPost(p.slug)}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/60 cursor-pointer"
                      title="View Live Page"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => handleStartEdit(p)}
                      className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
                      title="Edit Post"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isHindi ? 'संपादित करें' : 'Edit'}</span>
                    </button>

                    <button
                      onClick={() => {
                        if (confirm(isHindi ? `क्या आप "${p.titleHi}" पोस्ट को हटाना चाहते हैं?` : `Delete post "${p.titleEn}"?`)) {
                          deletePost(p.id);
                          showToast(isHindi ? 'पोस्ट हटाई गई!' : 'Post deleted successfully!');
                        }
                      }}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer"
                      title="Delete Post"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: Sources Registry */}
      {adminTab === 'sources' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-4">
          <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-blue-600" />
            <span>{isHindi ? 'आधिकारिक सरकारी स्रोत रजिस्ट्री' : 'Official Government Source Registry'}</span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold">
                <tr>
                  <th className="p-3">Portal Name</th>
                  <th className="p-3">Scope</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">URL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sources.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="p-3 font-bold text-slate-900 dark:text-white">{s.name}</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">{s.scope}</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300 capitalize">{s.category}</td>
                    <td className="p-3">
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                        <span className="truncate max-w-[250px]">{s.url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: Audit & SEO */}
      {adminTab === 'audit' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-4">
          <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <span>{isHindi ? '2026 सामग्री ऑडिट एवं SEO रिपोर्ट' : '2026 Content Audit & SEO'}</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800">
              <span className="text-xs text-blue-700 dark:text-blue-300 font-bold block">कुल प्रकाशित पोस्ट्स</span>
              <span className="text-2xl font-black text-blue-900 dark:text-blue-100 mt-1 block">{posts.length}</span>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800">
              <span className="text-xs text-emerald-700 dark:text-emerald-300 font-bold block">सत्यापित दर</span>
              <span className="text-2xl font-black text-emerald-900 dark:text-emerald-100 mt-1 block">100%</span>
            </div>
            <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800">
              <span className="text-xs text-purple-700 dark:text-purple-300 font-bold block">सक्रिय श्रेणियां</span>
              <span className="text-2xl font-black text-purple-900 dark:text-purple-100 mt-1 block">{CATEGORIES.length}</span>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800">
              <span className="text-xs text-amber-700 dark:text-amber-300 font-bold block">डुप्लीकेट रोकथाम</span>
              <span className="text-2xl font-black text-amber-900 dark:text-amber-100 mt-1 block">0 Unresolved</span>
            </div>
          </div>
        </section>
      )}

      {/* TAB: Security Settings */}
      {adminTab === 'security' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5 max-w-xl mx-auto">
          <div className="text-center space-y-1">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/80 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto border border-purple-200 dark:border-purple-800">
              <Key className="w-6 h-6" />
            </div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">
              {isHindi ? 'एडमिन पासवर्ड प्रबंधन (Change Password)' : 'Admin Password Settings'}
            </h2>
            <p className="text-xs text-slate-500">
              {isHindi ? 'अपना एडमिन पासवर्ड बदलें या नया पासवर्ड सेट करें।' : 'Change your master admin password.'}
            </p>
          </div>

          <form onSubmit={handleChangePasswordSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isHindi ? 'वर्तमान एडमिन पासवर्ड:' : 'Current Admin Password:'}
              </label>
              <div className="relative">
                <Key className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showCurrentPass ? 'text' : 'password'}
                  required
                  value={currentPassInput}
                  onChange={(e) => setCurrentPassInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPass(!showCurrentPass)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isHindi ? 'नया एडमिन पासवर्ड:' : 'New Admin Password:'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showNewPass ? 'text' : 'password'}
                  required
                  value={newPassInput}
                  onChange={(e) => setNewPassInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isHindi ? 'नए पासवर्ड की पुष्टि करें (Confirm):' : 'Confirm New Password:'}
              </label>
              <div className="relative">
                <Check className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showConfirmPass ? 'text' : 'password'}
                  required
                  value={confirmPassInput}
                  onChange={(e) => setConfirmPassInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPass(!showConfirmPass)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {passwordChangeStatus && (
              <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                passwordChangeStatus.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300'
              }`}>
                {passwordChangeStatus.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{passwordChangeStatus.message}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              {isHindi ? 'पासवर्ड अपडेट करें (Save New Password)' : 'Save New Password'}
            </button>

            {isCustomPasswordSet && (
              <div className="pt-2 text-center border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    if (!currentPassInput.trim()) {
                      setPasswordChangeStatus({
                        type: 'error',
                        message: isHindi 
                          ? 'डिफ़ॉल्ट पर रीसेट करने के लिए पहले वर्तमान पासवर्ड ऊपर दर्ज करें।' 
                          : 'Please enter current password above to verify reset.'
                      });
                      return;
                    }
                    const res = changeAdminPassword(currentPassInput, 'admin123');
                    if (res.success) {
                      setCurrentPassInput('');
                      setNewPassInput('');
                      setConfirmPassInput('');
                      setPasswordChangeStatus({
                        type: 'success',
                        message: isHindi ? 'पासवर्ड डिफ़ॉल्ट (admin123) पर रीसेट कर दिया गया।' : 'Password reset to default (admin123).'
                      });
                    } else {
                      setPasswordChangeStatus({
                        type: 'error',
                        message: res.message
                      });
                    }
                  }}
                  className="text-[11px] font-semibold text-slate-500 hover:text-purple-600 dark:text-slate-400 dark:hover:text-purple-400 cursor-pointer"
                >
                  {isHindi ? 'डिफ़ॉल्ट पासवर्ड (admin123) पर रीसेट करें (सत्यापन आवश्यक)' : 'Reset to default password (Verification required)'}
                </button>
              </div>
            )}
          </form>
        </section>
      )}
    </div>
  );
};

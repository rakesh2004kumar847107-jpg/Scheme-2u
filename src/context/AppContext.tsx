import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
} from 'firebase/auth';
import {
  PostItem,
  Language,
  ThemeMode,
  ActiveView,
  CategoryType,
  OfficialSourceRegistry,
  VerificationStatus
} from '../types';
import {
  CmsPost,
  SiteSettings,
  cmsPostToPostItem
} from '../types/cms';
import { OFFICIAL_SOURCES } from '../data/sources';
import { auth, googleProvider, testConnection } from '../firebase';
import {
  DEFAULT_SITE_SETTINGS,
  checkIsMasterAdmin,
  fetchPublishedPosts,
  fetchAllAdminPosts,
  fetchSiteSettings
} from '../services/firestoreService';

interface SystemHealthInfo {
  status: string;
  year: number;
  aiEngineAvailable: boolean;
  postsCount: number;
  sourcesCount: number;
  activeSources: number;
  schedulerStatus: string;
}

interface AppContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  navigateToHome: () => void;
  navigateToCategory: (category: CategoryType) => void;
  navigateToPost: (slug: string) => void;
  navigateToPolicy: (slug: string) => void;
  navigateToAdmin: () => void;
  navigateToAdminLogin: () => void;

  // Real Firebase Master Admin Auth
  authUser: User | null;
  isAuthLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  isAdminAuthenticated: boolean;
  adminUserId: string;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  sendAdminPasswordReset: (email: string) => Promise<{ success: boolean; message: string }>;
  logoutAdmin: () => Promise<void>;

  // Legacy modal hooks kept compatible (redirect to Firebase admin login view)
  loginAdmin: (passcodeOrUserId: string, optionalPasscode?: string) => boolean;
  changeAdminCredentials: (currentPass: string, newUserId: string, newPass: string) => { success: boolean; message: string };
  changeAdminPassword: (currentPass: string, newPass: string) => { success: boolean; message: string };
  resetAdminPassword: () => void;
  isCustomPasswordSet: boolean;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  promptAdminAuth: (onSuccess?: () => void) => void;
  handleAuthSuccess: () => void;

  // Firestore-backed Posts & Settings
  posts: PostItem[];
  publishedCmsPosts: CmsPost[];
  adminCmsPosts: CmsPost[];
  isLoadingPosts: boolean;
  postsLoadError: string | null;
  refreshPublicPosts: () => Promise<void>;
  refreshAdminPosts: () => Promise<void>;
  siteSettings: SiteSettings;
  refreshSiteSettings: () => Promise<void>;

  // Legacy post helper signatures kept for existing components
  addPost: (post: PostItem) => void;
  updatePost: (post: PostItem) => void;
  deletePost: (id: string) => void;
  resetPostsToDefault: () => void;
  verifyPost: (postId: string, status: VerificationStatus, modifiedPost?: Partial<PostItem>, notes?: string) => Promise<boolean>;

  sources: OfficialSourceRegistry[];
  addSource: (source: OfficialSourceRegistry) => void;

  yearFilter: number;
  setYearFilter: (year: number) => void;

  isScanningLive: boolean;
  scanLiveSources: (category?: string, query?: string) => Promise<{ success: boolean; discoveredCount: number; updatedCount: number; message: string; requiresKey?: boolean }>;

  bookmarks: string[];
  toggleBookmark: (id: string) => void;
  isBookmarked: (id: string) => boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  isSearchModalOpen: boolean;
  setIsSearchModalOpen: (open: boolean) => void;
  isAgeCalcOpen: boolean;
  setIsAgeCalcOpen: (open: boolean) => void;
  isSchemeFinderOpen: boolean;
  setIsSchemeFinderOpen: (open: boolean) => void;
  isSitemapOpen: boolean;
  setIsSitemapOpen: (open: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  systemHealth: SystemHealthInfo | null;
  refreshHealth: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY_SOURCES = 'scheme2u_sources_registry_v1';
const LOCAL_STORAGE_KEY_LANG = 'scheme2u_lang';
const LOCAL_STORAGE_KEY_THEME = 'scheme2u_theme';
const LOCAL_STORAGE_KEY_BOOKMARKS = 'scheme2u_bookmarks';

function mapFirebaseAuthError(err: unknown, isHindi: boolean): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return isHindi
      ? 'Firebase Console में Email/Password साइन-इन सक्षम नहीं है। कृपया Google साइन-इन उपयोग करें या Firebase Console → Authentication → Sign-in method में Email/Password सक्षम करें।'
      : 'Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In or enable Email/Password under Authentication → Sign-in method.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return isHindi ? 'गलत ईमेल या पासवर्ड। कृपया पुनः प्रयास करें।' : 'Invalid email or password. Please try again.';
  }
  if (code === 'auth/too-many-requests') {
    return isHindi ? 'बहुत अधिक असफल प्रयास। कृपया कुछ देर बाद प्रयास करें।' : 'Too many attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return isHindi ? 'साइन-इन विंडो बंद कर दी गई।' : 'Sign-in popup was closed before completing.';
  }
  if (code === 'auth/unauthorized-domain') {
    return isHindi
      ? 'यह डोमेन Firebase Auth में अधिकृत नहीं है।'
      : 'This domain is not authorized in Firebase Authentication settings.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [yearFilter, setYearFilter] = useState<number>(2026);
  const [systemHealth, setSystemHealth] = useState<SystemHealthInfo | null>(null);

  // Language State
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_LANG);
      return saved === 'en' || saved === 'hi' ? saved : 'hi';
    } catch {
      return 'hi';
    }
  });
  const isHindi = language === 'hi';

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_LANG, lang);
    } catch {}
    document.documentElement.lang = lang;
  };

  const toggleLanguage = () => setLanguage(language === 'hi' ? 'en' : 'hi');

  // Theme State
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_THEME);
      return saved === 'dark' || saved === 'light' ? saved : 'light';
    } catch {
      return 'light';
    }
  });

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setThemeState(next);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_THEME, next);
    } catch {}
  };

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.body.classList.toggle('dark', isDark);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, [theme]);

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  // Firebase Auth State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Firestore Posts & Settings
  const [publishedCmsPosts, setPublishedCmsPosts] = useState<CmsPost[]>([]);
  const [adminCmsPosts, setAdminCmsPosts] = useState<CmsPost[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [postsLoadError, setPostsLoadError] = useState<string | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const refreshPublicPosts = useCallback(async () => {
    setIsLoadingPosts(true);
    setPostsLoadError(null);
    try {
      const list = await fetchPublishedPosts(90);
      setPublishedCmsPosts(list);
      setPosts(list.map(cmsPostToPostItem));
    } catch (err) {
      console.warn('Could not load published Firestore posts:', err);
      setPostsLoadError(
        'Could not load live updates right now. Please refresh or check connection.'
      );
      setPublishedCmsPosts([]);
      setPosts([]);
    } finally {
      setIsLoadingPosts(false);
    }
  }, []);

  const refreshAdminPosts = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const list = await fetchAllAdminPosts(200);
      setAdminCmsPosts(list);
    } catch (err) {
      console.warn('Could not load admin posts:', err);
    }
  }, []);

  const refreshSiteSettings = useCallback(async () => {
    const s = await fetchSiteSettings();
    setSiteSettings(s);
  }, []);

  // Initial Firebase connectivity check + public data load
  useEffect(() => {
    let active = true;
    (async () => {
      await testConnection();
      if (!active) return;
      await Promise.all([refreshPublicPosts(), refreshSiteSettings()]);
    })();
    return () => {
      active = false;
    };
  }, [refreshPublicPosts, refreshSiteSettings]);

  // Listen to real Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthError(null);
      if (!user) {
        setIsAdminAuthenticated(false);
        setAdminCmsPosts([]);
        setIsAuthLoading(false);
        return;
      }

      const ok = await checkIsMasterAdmin(user.uid, user.email, user.emailVerified);
      setIsAdminAuthenticated(ok);
      setIsAuthLoading(false);
      if (ok) {
        refreshAdminPosts();
      } else {
        setAdminCmsPosts([]);
      }
    });
    return () => unsub();
  }, [refreshAdminPosts]);

  // System health fetch
  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        setSystemHealth(await res.json());
      }
    } catch {}
  }, []);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  // Auth Actions
  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const ok = await checkIsMasterAdmin(cred.user.uid, cred.user.email, cred.user.emailVerified);
      if (!ok) {
        await signOut(auth);
        const msg = isHindi
          ? 'यह खाता मास्टर एडमिन के रूप में अधिकृत नहीं है।'
          : 'This account is not authorized as Master Admin.';
        setAuthError(msg);
        return { success: false, error: msg };
      }
      setIsAdminAuthenticated(true);
      await refreshAdminPosts();
      showToast(isHindi ? 'मास्टर एडमिन लॉगिन सफल!' : 'Master Admin sign-in successful!');
      return { success: true };
    } catch (err) {
      const msg = mapFirebaseAuthError(err, isHindi);
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      const msg = isHindi ? 'ईमेल और पासवर्ड दोनों आवश्यक हैं।' : 'Email and password are required.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const ok = await checkIsMasterAdmin(cred.user.uid, cred.user.email, cred.user.emailVerified);
      if (!ok) {
        await signOut(auth);
        const msg = isHindi
          ? 'यह ईमेल खाता मास्टर एडमिन के रूप में अधिकृत नहीं है।'
          : 'This account is not authorized as Master Admin.';
        setAuthError(msg);
        return { success: false, error: msg };
      }
      setIsAdminAuthenticated(true);
      await refreshAdminPosts();
      showToast(isHindi ? 'मास्टर एडमिन लॉगिन सफल!' : 'Master Admin sign-in successful!');
      return { success: true };
    } catch (err) {
      const msg = mapFirebaseAuthError(err, isHindi);
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  const sendAdminPasswordReset = async (email: string) => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return {
        success: false,
        message: isHindi ? 'कृपया वैध एडमिन ईमेल दर्ज करें।' : 'Please enter a valid email address.'
      };
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return {
        success: true,
        message: isHindi
          ? 'पासवर्ड रीसेट लिंक आपके ईमेल पर भेज दिया गया है।'
          : 'Password reset link sent to your email address.'
      };
    } catch (err) {
      return {
        success: false,
        message: mapFirebaseAuthError(err, isHindi)
      };
    }
  };

  const logoutAdmin = async () => {
    try {
      await signOut(auth);
    } catch {}
    setIsAdminAuthenticated(false);
    setAdminCmsPosts([]);
    setActiveView({ type: 'home' });
    showToast(isHindi ? 'सुरक्षित रूप से लॉग आउट हो गया।' : 'Signed out safely.');
  };

  // Routing State
  const parseHash = (): ActiveView => {
    const hash = window.location.hash.replace('#', '');
    if (!hash) return { type: 'home' };
    if (hash.startsWith('post/')) return { type: 'detail', slug: hash.replace('post/', '') };
    if (hash.startsWith('category/')) return { type: 'category', category: hash.replace('category/', '') as CategoryType };
    if (hash.startsWith('page/')) return { type: 'policy', slug: hash.replace('page/', '') };
    if (hash === 'admin') return { type: 'admin' };
    if (hash === 'admin-login') return { type: 'admin-login' };
    if (hash === 'bookmarks') return { type: 'bookmarks' };
    if (hash.startsWith('search/')) return { type: 'search', query: decodeURIComponent(hash.replace('search/', '')) };
    return { type: 'home' };
  };

  const [activeView, setActiveViewState] = useState<ActiveView>(parseHash);

  const setActiveView = useCallback((view: ActiveView) => {
    setActiveViewState(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (view.type === 'home') window.location.hash = '';
    else if (view.type === 'detail' || view.type === 'post') window.location.hash = `post/${view.slug}`;
    else if (view.type === 'category') window.location.hash = `category/${view.category}`;
    else if (view.type === 'policy') window.location.hash = `page/${view.slug}`;
    else if (view.type === 'admin') window.location.hash = 'admin';
    else if (view.type === 'admin-login') window.location.hash = 'admin-login';
    else if (view.type === 'bookmarks') window.location.hash = 'bookmarks';
    else if (view.type === 'search') window.location.hash = `search/${encodeURIComponent(view.query)}`;
  }, []);

  useEffect(() => {
    const onHash = () => setActiveViewState(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigateToHome = () => setActiveView({ type: 'home' });
  const navigateToCategory = (category: CategoryType) => setActiveView({ type: 'category', category });
  const navigateToPost = (slug: string) => setActiveView({ type: 'detail', slug });
  const navigateToPolicy = (slug: string) => setActiveView({ type: 'policy', slug });
  const navigateToAdminLogin = () => setActiveView({ type: 'admin-login' });
  const navigateToAdmin = () => {
    if (isAdminAuthenticated) setActiveView({ type: 'admin' });
    else setActiveView({ type: 'admin-login' });
  };

  const promptAdminAuth = () => {
    setActiveView({ type: isAdminAuthenticated ? 'admin' : 'admin-login' });
  };

  const handleAuthSuccess = () => {
    setIsAuthModalOpen(false);
    setActiveView({ type: 'admin' });
  };

  // Legacy stubs kept safe (no hardcoded credentials!)
  const loginAdmin = () => false;
  const changeAdminPassword = () => ({
    success: false,
    message: 'Use Firebase Password Reset to update Master Admin password securely.'
  });
  const changeAdminCredentials = changeAdminPassword;
  const resetAdminPassword = () => {};

  // Sources State
  const [sources, setSources] = useState<OfficialSourceRegistry[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_SOURCES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return OFFICIAL_SOURCES;
  });

  const addSource = (source: OfficialSourceRegistry) => {
    const updated = [source, ...sources];
    setSources(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_SOURCES, JSON.stringify(updated));
    } catch {}
  };

  // Legacy PostItem mutators redirect cleanly to Admin CMS notification
  const addPost = () => showToast('Please add posts through the Admin Dashboard so they are saved to Firebase.');
  const updatePost = () => showToast('Please edit posts through the Admin Dashboard so changes sync to Firebase.');
  const deletePost = () => showToast('Please delete posts through the Admin Dashboard.');
  const resetPostsToDefault = () => {};
  const verifyPost = async () => false;

  // Live Source Scanner
  const [isScanningLive, setIsScanningLive] = useState(false);
  const scanLiveSources = async () => {
    setIsScanningLive(false);
    return {
      success: false,
      discoveredCount: 0,
      updatedCount: 0,
      message: 'Use Add New Post in the Admin Dashboard to verify and publish official updates.'
    };
  };

  // Bookmarks State
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_BOOKMARKS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY_BOOKMARKS, JSON.stringify(next));
      } catch {}
      showToast(
        exists
          ? isHindi ? 'बुकमार्क से हटाया गया' : 'Removed from bookmarks'
          : isHindi ? 'बुकमार्क में सहेजा गया' : 'Saved to bookmarks'
      );
      return next;
    });
  };

  const isBookmarked = (id: string) => bookmarks.includes(id);

  // Modals & Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isAgeCalcOpen, setIsAgeCalcOpen] = useState(false);
  const [isSchemeFinderOpen, setIsSchemeFinderOpen] = useState(false);
  const [isSitemapOpen, setIsSitemapOpen] = useState(false);

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        theme,
        toggleTheme,
        activeView,
        setActiveView,
        navigateToHome,
        navigateToCategory,
        navigateToPost,
        navigateToPolicy,
        navigateToAdmin,
        navigateToAdminLogin,
        authUser,
        isAuthLoading,
        authError,
        clearAuthError: () => setAuthError(null),
        isAdminAuthenticated,
        adminUserId: authUser?.email || '',
        signInWithGoogle,
        signInWithEmail,
        sendAdminPasswordReset,
        logoutAdmin,
        loginAdmin,
        changeAdminCredentials,
        changeAdminPassword,
        resetAdminPassword,
        isCustomPasswordSet: true,
        isAuthModalOpen,
        setIsAuthModalOpen,
        promptAdminAuth,
        handleAuthSuccess,
        posts,
        publishedCmsPosts,
        adminCmsPosts,
        isLoadingPosts,
        postsLoadError,
        refreshPublicPosts,
        refreshAdminPosts,
        siteSettings,
        refreshSiteSettings,
        addPost,
        updatePost,
        deletePost,
        resetPostsToDefault,
        verifyPost,
        sources,
        addSource,
        yearFilter,
        setYearFilter,
        isScanningLive,
        scanLiveSources,
        bookmarks,
        toggleBookmark,
        isBookmarked,
        searchQuery,
        setSearchQuery,
        isSearchModalOpen,
        setIsSearchModalOpen,
        isAgeCalcOpen,
        setIsAgeCalcOpen,
        isSchemeFinderOpen,
        setIsSchemeFinderOpen,
        isSitemapOpen,
        setIsSitemapOpen,
        toastMessage,
        showToast,
        systemHealth,
        refreshHealth
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = (): AppContextType => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};

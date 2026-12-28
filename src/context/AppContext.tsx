import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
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
import { auth, googleProvider, testConnection, BOOTSTRAP_ADMIN_EMAIL } from '../firebase';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  DEFAULT_SITE_SETTINGS,
  checkIsMasterAdmin,
  fetchPublishedPostsPage,
  fetchAllAdminPostsPage,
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
  isPasswordLoginDisabled: boolean;
  needsEmailVerification: boolean;
  isAdminAuthenticated: boolean;
  adminUserId: string;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  sendAdminPasswordReset: (email: string) => Promise<{ success: boolean; message: string }>;
  sendAdminVerificationEmail: () => Promise<{ success: boolean; message: string }>;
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
  isLoadingMorePublicPosts: boolean;
  hasMorePublicPosts: boolean;
  postsLoadError: string | null;
  refreshPublicPosts: () => Promise<void>;
  loadMorePublicPosts: () => Promise<void>;
  isLoadingMoreAdminPosts: boolean;
  hasMoreAdminPosts: boolean;
  refreshAdminPosts: () => Promise<void>;
  loadMoreAdminPosts: () => Promise<void>;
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
const LOCAL_STORAGE_KEY_LANG = 'scheme2u_lang_v2';

function isPasswordDisabledError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || '';
  const message = err instanceof Error ? err.message : String(err || '');
  return (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/password-login-disabled' ||
    message.includes('PASSWORD_LOGIN_DISABLED') ||
    message.includes('OPERATION_NOT_ALLOWED')
  );
}

function mapFirebaseAuthError(err: unknown, isHindi: boolean): string {
  const code = (err as { code?: string })?.code || '';
  if (isPasswordDisabledError(err)) {
    return isHindi
      ? 'Firebase में Email/Password लॉगिन अभी बंद है। कृपया ऊपर दिए गए "Google से लॉगिन करें" बटन का उपयोग करें — यह तुरंत काम करता है।'
      : 'Email/Password sign-in is currently disabled in Firebase Console. Please click "Continue with Google" above — it works instantly.';
  }
  if (code === 'auth/invalid-email') {
    return isHindi ? 'कृपया सही ईमेल आईडी दर्ज करें।' : 'Please enter a valid email address.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return isHindi
      ? 'गलत ईमेल या पासवर्ड, या इस ईमेल के लिए पासवर्ड अकाउंट नहीं बना है। कृपया "Google से लॉगिन करें" उपयोग करें।'
      : 'Invalid email or password, or no password account exists for this email. Try "Continue with Google" instead.';
  }
  if (code === 'auth/too-many-requests') {
    return isHindi ? 'बहुत अधिक असफल प्रयास। कृपया कुछ देर बाद प्रयास करें।' : 'Too many attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/popup-blocked') {
    return isHindi
      ? 'ब्राउज़र ने Google लॉगिन पॉपअप को ब्लॉक कर दिया है। कृपया पॉपअप की अनुमति दें या वेबसाइट को नए टैब में खोलकर पुनः प्रयास करें।'
      : 'Your browser blocked the Google sign-in popup. Please allow popups for this site or open the app in a new tab and try again.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return isHindi ? 'लॉगिन प्रक्रिया रद्द हो गई। कृपया पुनः प्रयास करें।' : 'Sign-in request was cancelled. Please try again.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return isHindi ? 'साइन-इन विंडो बंद कर दी गई। कृपया पुनः प्रयास करें।' : 'Sign-in popup was closed before completing. Please try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return isHindi
      ? 'यह डोमेन Firebase Auth में अधिकृत नहीं है। कृपया अधिकृत URL से खोलें।'
      : 'This domain is not authorized in Firebase Authentication settings.';
  }
  if (code === 'auth/network-request-failed') {
    return isHindi
      ? 'नेटवर्क समस्या के कारण लॉगिन नहीं हो सका। कृपया इंटरनेट कनेक्शन जांचकर पुनः प्रयास करें।'
      : 'Network error during sign-in. Please check your internet connection and try again.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return isHindi
      ? 'यह ईमेल Google साइन-इन से जुड़ा है। कृपया "Google से लॉगिन करें" बटन उपयोग करें।'
      : 'This email is linked to Google Sign-In. Please click "Continue with Google".';
  }
  if (code === 'auth/user-disabled') {
    return isHindi ? 'यह खाता निष्क्रिय कर दिया गया है।' : 'This account has been disabled.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [yearFilter, setYearFilter] = useState<number>(2026);
  const [systemHealth, setSystemHealth] = useState<SystemHealthInfo | null>(null);

  // Language State (Hindi default for Bihar-first audience; user can toggle anytime)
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

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const toggleLanguage = () => setLanguage(language === 'hi' ? 'en' : 'hi');

  // Theme Mode (light default, persistent dark mode toggle)
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('scheme2u_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const toggleTheme = () => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('scheme2u_theme', next);
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.body.classList.toggle('dark', isDark);
    document.documentElement.setAttribute('data-theme', theme);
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
  const [isPasswordLoginDisabled, setIsPasswordLoginDisabled] = useState(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const isManualAuthActionRef = useRef(false);

  // Firestore Posts & Settings
  const [publishedCmsPosts, setPublishedCmsPosts] = useState<CmsPost[]>([]);
  const [adminCmsPosts, setAdminCmsPosts] = useState<CmsPost[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [isLoadingMorePublicPosts, setIsLoadingMorePublicPosts] = useState(false);
  const [hasMorePublicPosts, setHasMorePublicPosts] = useState(false);
  const [isLoadingMoreAdminPosts, setIsLoadingMoreAdminPosts] = useState(false);
  const [hasMoreAdminPosts, setHasMoreAdminPosts] = useState(false);
  const [postsLoadError, setPostsLoadError] = useState<string | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const publicCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const adminCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);

  const mergeUniqueById = (existing: CmsPost[], incoming: CmsPost[]): CmsPost[] => {
    const map = new Map<string, CmsPost>();
    for (const p of existing) map.set(p.id, p);
    for (const p of incoming) map.set(p.id, p);
    return Array.from(map.values());
  };

  const refreshPublicPosts = useCallback(async () => {
    setIsLoadingPosts(true);
    setPostsLoadError(null);
    try {
      const page = await fetchPublishedPostsPage(36, null);
      publicCursorRef.current = page.lastDoc;
      setHasMorePublicPosts(page.hasMore);
      setPublishedCmsPosts(page.posts);
      setPosts(page.posts.map(cmsPostToPostItem));
    } catch (err) {
      console.warn('Could not load published Firestore posts:', err);
      setPostsLoadError(
        'Could not load live updates right now. Please refresh or check connection.'
      );
      publicCursorRef.current = null;
      setHasMorePublicPosts(false);
      setPublishedCmsPosts([]);
      setPosts([]);
    } finally {
      setIsLoadingPosts(false);
    }
  }, []);

  const loadMorePublicPosts = useCallback(async () => {
    if (isLoadingMorePublicPosts || !hasMorePublicPosts || !publicCursorRef.current) return;
    setIsLoadingMorePublicPosts(true);
    try {
      const page = await fetchPublishedPostsPage(36, publicCursorRef.current);
      publicCursorRef.current = page.lastDoc;
      setHasMorePublicPosts(page.hasMore);
      setPublishedCmsPosts((prev) => {
        const merged = mergeUniqueById(prev, page.posts);
        setPosts(merged.map(cmsPostToPostItem));
        return merged;
      });
    } catch (err) {
      console.warn('Could not load more published posts:', err);
    } finally {
      setIsLoadingMorePublicPosts(false);
    }
  }, [hasMorePublicPosts, isLoadingMorePublicPosts]);

  const refreshAdminPosts = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const page = await fetchAllAdminPostsPage(50, null);
      adminCursorRef.current = page.lastDoc;
      setHasMoreAdminPosts(page.hasMore);
      setAdminCmsPosts(page.posts);
    } catch (err) {
      console.warn('Could not load admin posts:', err);
    }
  }, []);

  const loadMoreAdminPosts = useCallback(async () => {
    if (!auth.currentUser || isLoadingMoreAdminPosts || !hasMoreAdminPosts || !adminCursorRef.current) return;
    setIsLoadingMoreAdminPosts(true);
    try {
      const page = await fetchAllAdminPostsPage(50, adminCursorRef.current);
      adminCursorRef.current = page.lastDoc;
      setHasMoreAdminPosts(page.hasMore);
      setAdminCmsPosts((prev) => mergeUniqueById(prev, page.posts));
    } catch (err) {
      console.warn('Could not load more admin posts:', err);
    } finally {
      setIsLoadingMoreAdminPosts(false);
    }
  }, [hasMoreAdminPosts, isLoadingMoreAdminPosts]);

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

  // Listen to real Firebase Auth state without erasing errors raised by explicit sign-in attempts
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setIsAdminAuthenticated(false);
        setNeedsEmailVerification(false);
        setAdminCmsPosts([]);
        setIsAuthLoading(false);
        return;
      }

      const ok = await checkIsMasterAdmin(user.uid, user.email, user.emailVerified);
      if (ok) {
        setIsAdminAuthenticated(true);
        setNeedsEmailVerification(false);
        setAuthError(null);
        setIsAuthLoading(false);
        refreshAdminPosts();
      } else {
        setIsAdminAuthenticated(false);
        setAdminCmsPosts([]);
        const isBootstrapMatch = Boolean(
          user.email && user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
        );
        setNeedsEmailVerification(isBootstrapMatch && !user.emailVerified);
        setIsAuthLoading(false);
        if (!isManualAuthActionRef.current && isBootstrapMatch && !user.emailVerified) {
          setAuthError(
            isHindi
              ? 'आपका ईमेल अभी सत्यापित नहीं है। कृपया "सत्यापन ईमेल भेजें" पर क्लिक करें, ईमेल लिंक खोलें, और फिर से लॉगिन करें।'
              : 'Your email address is not verified yet. Click "Send Verification Email", open the link in your inbox, and sign in again.'
          );
        }
      }
    });
    return () => unsub();
  }, [refreshAdminPosts, isHindi]);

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
    setNeedsEmailVerification(false);
    isManualAuthActionRef.current = true;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const ok = await checkIsMasterAdmin(cred.user.uid, cred.user.email, cred.user.emailVerified);
      if (!ok) {
        const attemptedEmail = cred.user.email || '';
        await signOut(auth);
        const msg = isHindi
          ? `यह Google खाता (${attemptedEmail || 'अज्ञात'}) मास्टर एडमिन के रूप में अधिकृत नहीं है। कृपया अपने अधिकृत एडमिन ईमेल से लॉगिन करें।`
          : `This Google account (${attemptedEmail || 'unknown'}) is not authorized as Master Admin. Please choose your authorized admin email.`;
        setAuthError(msg);
        return { success: false, error: msg };
      }
      setIsAdminAuthenticated(true);
      setAuthError(null);
      await refreshAdminPosts();
      showToast(isHindi ? 'मास्टर एडमिन लॉगिन सफल!' : 'Master Admin sign-in successful!');
      return { success: true };
    } catch (err) {
      const msg = mapFirebaseAuthError(err, isHindi);
      setAuthError(msg);
      return { success: false, error: msg };
    } finally {
      isManualAuthActionRef.current = false;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    setNeedsEmailVerification(false);
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      const msg = isHindi ? 'ईमेल और पासवर्ड दोनों आवश्यक हैं।' : 'Email and password are required.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
    isManualAuthActionRef.current = true;
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const ok = await checkIsMasterAdmin(cred.user.uid, cred.user.email, cred.user.emailVerified);
      if (!ok) {
        const isBootstrapMatch = Boolean(
          cred.user.email && cred.user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
        );
        if (isBootstrapMatch && !cred.user.emailVerified) {
          setNeedsEmailVerification(true);
          const msg = isHindi
            ? 'आपका ईमेल अभी सत्यापित नहीं है। कृपया नीचे "सत्यापन ईमेल भेजें" पर क्लिक करें, ईमेल का लिंक खोलें, या सीधे "Google से लॉगिन करें" का उपयोग करें।'
            : 'Your email address is not verified yet. Click "Send Verification Email" below, open the link in your inbox, or use "Continue with Google".';
          setAuthError(msg);
          return { success: false, error: msg };
        }
        const attemptedEmail = cred.user.email || cleanEmail;
        await signOut(auth);
        const msg = isHindi
          ? `यह ईमेल खाता (${attemptedEmail}) मास्टर एडमिन के रूप में अधिकृत नहीं है।`
          : `This account (${attemptedEmail}) is not authorized as Master Admin.`;
        setAuthError(msg);
        return { success: false, error: msg };
      }
      setIsAdminAuthenticated(true);
      setAuthError(null);
      await refreshAdminPosts();
      showToast(isHindi ? 'मास्टर एडमिन लॉगिन सफल!' : 'Master Admin sign-in successful!');
      return { success: true };
    } catch (err) {
      if (isPasswordDisabledError(err)) {
        setIsPasswordLoginDisabled(true);
      }
      const msg = mapFirebaseAuthError(err, isHindi);
      setAuthError(msg);
      return { success: false, error: msg };
    } finally {
      isManualAuthActionRef.current = false;
    }
  };

  const sendAdminVerificationEmail = async () => {
    const user = auth.currentUser;
    if (!user) {
      return {
        success: false,
        message: isHindi ? 'कृपया पहले अपने ईमेल से साइन-इन करें।' : 'Please sign in with your email first.'
      };
    }
    try {
      await sendEmailVerification(user);
      return {
        success: true,
        message: isHindi
          ? `सत्यापन ईमेल (${user.email}) पर भेज दिया गया है। लिंक खोलने के बाद पुनः लॉगिन करें।`
          : `Verification email sent to ${user.email}. Open the link in your inbox, then sign in again.`
      };
    } catch (err) {
      return {
        success: false,
        message: mapFirebaseAuthError(err, isHindi)
      };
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
          ? 'यदि इस ईमेल के लिए Email/Password अकाउंट सक्रिय है तो रीसेट लिंक भेज दिया गया है। अन्यथा सीधे "Google से लॉगिन करें" उपयोग करें।'
          : 'If an Email/Password account is enabled for this email, a reset link has been sent. Otherwise, please use "Continue with Google".'
      };
    } catch (err) {
      if (isPasswordDisabledError(err)) {
        setIsPasswordLoginDisabled(true);
      }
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
    setNeedsEmailVerification(false);
    setAuthError(null);
    setAdminCmsPosts([]);
    setActiveView({ type: 'home' });
    showToast(isHindi ? 'सुरक्षित रूप से लॉग आउट हो गया।' : 'Signed out safely.');
  };

  // Routing State (clean crawlable paths + full legacy hash URL compatibility)
  const parseRoute = (): ActiveView => {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash) {
      if (hash.startsWith('post/')) return { type: 'detail', slug: decodeURIComponent(hash.slice('post/'.length)) };
      if (hash.startsWith('category/')) return { type: 'category', category: hash.slice('category/'.length) as CategoryType };
      if (hash.startsWith('page/')) return { type: 'policy', slug: hash.slice('page/'.length) };
      if (hash === 'admin') return { type: 'admin' };
      if (hash === 'admin-login') return { type: 'admin-login' };
      if (hash.startsWith('search/')) return { type: 'search', query: decodeURIComponent(hash.slice('search/'.length)) };
    }

    const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
    if (pathname.startsWith('/post/')) {
      const slug = pathname.slice('/post/'.length);
      try {
        return { type: 'detail', slug: decodeURIComponent(slug) };
      } catch {
        return { type: 'detail', slug };
      }
    }
    if (pathname.startsWith('/category/')) {
      return { type: 'category', category: pathname.slice('/category/'.length) as CategoryType };
    }
    if (pathname.startsWith('/page/')) {
      return { type: 'policy', slug: pathname.slice('/page/'.length) };
    }
    if (pathname === '/admin') return { type: 'admin' };
    if (pathname === '/admin-login') return { type: 'admin-login' };
    if (pathname.startsWith('/search/')) {
      const q = pathname.slice('/search/'.length);
      try {
        return { type: 'search', query: decodeURIComponent(q) };
      } catch {
        return { type: 'search', query: q };
      }
    }
    return { type: 'home' };
  };

  const [activeView, setActiveViewState] = useState<ActiveView>(parseRoute);

  const setActiveView = useCallback((view: ActiveView) => {
    setActiveViewState(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    let nextPath = '/';
    if (view.type === 'home') nextPath = '/';
    else if (view.type === 'detail' || view.type === 'post') nextPath = `/post/${encodeURIComponent(view.slug)}`;
    else if (view.type === 'category') nextPath = `/category/${encodeURIComponent(view.category)}`;
    else if (view.type === 'policy') nextPath = `/page/${encodeURIComponent(view.slug)}`;
    else if (view.type === 'admin') nextPath = '/admin';
    else if (view.type === 'admin-login') nextPath = '/admin-login';
    else if (view.type === 'search') nextPath = `/search/${encodeURIComponent(view.query)}`;

    if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath);
    }
  }, []);

  useEffect(() => {
    const onRouteChange = () => setActiveViewState(parseRoute());
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
    };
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

  // Save / Bookmarks removed (empty stubs kept for type compatibility)
  const bookmarks: string[] = [];
  const toggleBookmark = () => {};
  const isBookmarked = () => false;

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
        isPasswordLoginDisabled,
        needsEmailVerification,
        isAdminAuthenticated,
        adminUserId: authUser?.email || '',
        signInWithGoogle,
        signInWithEmail,
        sendAdminPasswordReset,
        sendAdminVerificationEmail,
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
        isLoadingMorePublicPosts,
        hasMorePublicPosts,
        postsLoadError,
        refreshPublicPosts,
        loadMorePublicPosts,
        isLoadingMoreAdminPosts,
        hasMoreAdminPosts,
        refreshAdminPosts,
        loadMoreAdminPosts,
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

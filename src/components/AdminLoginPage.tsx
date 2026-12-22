import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  KeyRound
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const AdminLoginPage: React.FC = () => {
  const {
    language,
    isAdminAuthenticated,
    isAuthLoading,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    sendAdminPasswordReset,
    setActiveView,
    navigateToHome
  } = useApp();
  const isHindi = language === 'hi';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [resetMessage, setResetMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!isAuthLoading && isAdminAuthenticated) {
      setActiveView({ type: 'admin' });
    }
  }, [isAuthLoading, isAdminAuthenticated, setActiveView]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setResetMessage(null);
    setIsSubmitting(true);
    const res = await signInWithEmail(email, password);
    setIsSubmitting(false);
    if (res.success) {
      setActiveView({ type: 'admin' });
    }
  };

  const handleGoogleLogin = async () => {
    clearAuthError();
    setResetMessage(null);
    setIsGoogleLoading(true);
    const res = await signInWithGoogle();
    setIsGoogleLoading(false);
    if (res.success) {
      setActiveView({ type: 'admin' });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setIsSubmitting(true);
    const res = await sendAdminPasswordReset(email);
    setIsSubmitting(false);
    setResetMessage({ ok: res.success, text: res.message });
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 text-blue-700 animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            {isHindi ? 'प्रमाणीकरण की जांच हो रही है...' : 'Checking authentication status...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-10 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-5">
        <button
          type="button"
          onClick={navigateToHome}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-yellow-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isHindi ? 'मुख्य वेबसाइट पर लौटें' : 'Back to Scheme 2U'}</span>
        </button>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-lg overflow-hidden">
          <div className="bg-gradient-to-br from-[#061433] via-[#0B235B] to-[#1740A0] px-6 py-6 text-white text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-yellow-400/60 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6 text-yellow-300" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">
              {mode === 'login'
                ? isHindi ? 'मास्टर एडमिन लॉगिन' : 'Master Admin Login'
                : isHindi ? 'पासवर्ड रीसेट करें' : 'Reset Admin Password'}
            </h1>
            <p className="text-xs text-blue-100/90">
              {isHindi
                ? 'SCHEME 2U सुरक्षित CMS — केवल अधिकृत एडमिन के लिए'
                : 'SCHEME 2U Secure CMS — Authorized Master Admin Only'}
            </p>
          </div>

          <div className="p-6 space-y-5">
            {authError && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            {resetMessage && (
              <div
                className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs ${
                  resetMessage.ok
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                }`}
              >
                {resetMessage.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                <span>{resetMessage.text}</span>
              </div>
            )}

            {mode === 'login' ? (
              <>
                {/* Google Sign-In (Configured & Ready) */}
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isGoogleLoading || isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border-2 border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-800 dark:text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isGoogleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
                      <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/>
                      <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"/>
                      <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
                    </svg>
                  )}
                  <span>{isHindi ? 'Google से लॉगिन करें' : 'Continue with Google'}</span>
                </button>

                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-700" />
                  <span className="px-3 text-[11px] font-semibold text-slate-400 uppercase">
                    {isHindi ? 'या ईमेल से' : 'or email login'}
                  </span>
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-700" />
                </div>

                {/* Email & Password Login Form */}
                <form onSubmit={handleEmailLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="admin-email" className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      {isHindi ? 'एडमिन ईमेल आईडी' : 'Admin Email ID'}
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="admin-email"
                        type="email"
                        required
                        autoComplete="username"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@yourdomain.com"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-password" className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      {isHindi ? 'पासवर्ड' : 'Password'}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="admin-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        clearAuthError();
                        setResetMessage(null);
                        setMode('reset');
                      }}
                      className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {isHindi ? 'पासवर्ड भूल गए?' : 'Forgot Password?'}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || isGoogleLoading}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-extrabold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{isHindi ? 'लॉगिन करें' : 'Login to CMS'}</span>
                  </button>
                </form>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center leading-relaxed pt-1">
                  {isHindi
                    ? 'सार्वजनिक रजिस्ट्रेशन बंद है। ईमेल/पासवर्ड लॉगिन के लिए Firebase Console में Email/Password प्रदाता सक्षम करें।'
                    : 'Public signup is disabled. To use email/password login, enable the Email/Password provider in Firebase Console.'}
                </p>
              </>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {isHindi
                    ? 'अपना अधिकृत एडमिन ईमेल दर्ज करें। हम पासवर्ड रीसेट लिंक भेज देंगे।'
                    : 'Enter your authorized Master Admin email address to receive a password reset link.'}
                </p>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@yourdomain.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isHindi ? 'रीसेट लिंक भेजें' : 'Send Reset Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    setResetMessage(null);
                    setMode('login');
                  }}
                  className="w-full text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-blue-700 cursor-pointer"
                >
                  {isHindi ? 'लॉगिन पर वापस जाएं' : 'Back to Login'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

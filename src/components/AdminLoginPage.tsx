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
  KeyRound,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MailCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const FIREBASE_PROVIDERS_URL =
  'https://console.firebase.google.com/project/steel-datum-qf6vf/authentication/providers';

export const AdminLoginPage: React.FC = () => {
  const {
    language,
    isAdminAuthenticated,
    isAuthLoading,
    authError,
    clearAuthError,
    isPasswordLoginDisabled,
    needsEmailVerification,
    signInWithGoogle,
    signInWithEmail,
    sendAdminPasswordReset,
    sendAdminVerificationEmail,
    setActiveView,
    navigateToHome
  } = useApp();
  const isHindi = language === 'hi';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isSendingVerify, setIsSendingVerify] = useState(false);
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [statusMessage, setStatusMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!isAuthLoading && isAdminAuthenticated) {
      setActiveView({ type: 'admin' });
    }
  }, [isAuthLoading, isAdminAuthenticated, setActiveView]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setStatusMessage(null);
    setIsSubmitting(true);
    const res = await signInWithEmail(email, password);
    setIsSubmitting(false);
    if (res.success) {
      setActiveView({ type: 'admin' });
    }
  };

  const handleGoogleLogin = async () => {
    clearAuthError();
    setStatusMessage(null);
    setIsGoogleLoading(true);
    const res = await signInWithGoogle();
    setIsGoogleLoading(false);
    if (res.success) {
      setActiveView({ type: 'admin' });
    }
  };

  const handleSendVerification = async () => {
    setStatusMessage(null);
    setIsSendingVerify(true);
    const res = await sendAdminVerificationEmail();
    setIsSendingVerify(false);
    setStatusMessage({ ok: res.success, text: res.message });
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setStatusMessage(null);
    setIsSubmitting(true);
    const res = await sendAdminPasswordReset(email);
    setIsSubmitting(false);
    setStatusMessage({ ok: res.success, text: res.message });
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 bg-slate-50">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 text-blue-700 animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-600">
            {isHindi ? 'प्रमाणीकरण की जांच हो रही है...' : 'Checking authentication status...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-10 bg-slate-50">
      <div className="w-full max-w-md space-y-5">
        <button
          type="button"
          onClick={navigateToHome}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-blue-700 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isHindi ? 'मुख्य वेबसाइट पर लौटें' : 'Back to Scheme 2U'}</span>
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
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
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{authError}</span>
              </div>
            )}

            {needsEmailVerification && (
              <button
                type="button"
                onClick={handleSendVerification}
                disabled={isSendingVerify}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSendingVerify ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MailCheck className="w-4 h-4" />
                )}
                <span>{isHindi ? 'सत्यापन ईमेल भेजें' : 'Send Verification Email'}</span>
              </button>
            )}

            {statusMessage && (
              <div
                role="status"
                className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs leading-relaxed ${
                  statusMessage.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {statusMessage.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                )}
                <span>{statusMessage.text}</span>
              </div>
            )}

            {mode === 'login' ? (
              <>
                {/* Primary Active Method: Google Sign-In */}
                <div className="space-y-2.5">
                  <div className="rounded-xl bg-blue-50/80 border border-blue-200 px-3.5 py-2.5 text-[11px] text-blue-950 leading-relaxed">
                    <p className="font-bold text-blue-900">
                      {isHindi
                        ? 'सुझाया गया तरीका (तुरंत चालू): Google से लॉगिन करें'
                        : 'Recommended (Active Now): Sign in with Google'}
                    </p>
                    <p className="mt-0.5 text-blue-800/90">
                      {isHindi
                        ? 'किसी अलग पासवर्ड की जरूरत नहीं है। बस नीचे बटन पर क्लिक करके अपना अधिकृत Gmail चुनें।'
                        : 'No separate password is required. Click below and select your authorized Master Admin Gmail account.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={isGoogleLoading || isSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-extrabold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isGoogleLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <span className="bg-white rounded-full p-1 inline-flex items-center justify-center">
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
                          <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
                          <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/>
                          <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"/>
                          <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
                        </svg>
                      </span>
                    )}
                    <span>{isHindi ? 'Google से लॉगिन करें' : 'Continue with Google'}</span>
                  </button>
                </div>

                {/* Collapsible Optional Email/Password Section */}
                <div className="border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowEmailForm((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-bold text-slate-600 hover:text-blue-700 cursor-pointer py-1"
                  >
                    <span>
                      {isHindi
                        ? 'ईमेल और पासवर्ड से लॉगिन (वैकल्पिक)'
                        : 'Email & Password Login (Optional)'}
                    </span>
                    {showEmailForm ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  {showEmailForm && (
                    <div className="mt-3 space-y-4">
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-950 space-y-1.5 leading-relaxed">
                        <p className="font-bold">
                          {isHindi
                            ? 'ईमेल/पासवर्ड लॉगिन अभी Firebase में बंद है।'
                            : 'Email/Password sign-in is currently disabled in Firebase.'}
                        </p>
                        <p>
                          {isHindi
                            ? 'बिना पासवर्ड लॉगिन के लिए ऊपर "Google से लॉगिन करें" उपयोग करें। पासवर्ड चालू करने के लिए:'
                            : 'Use "Continue with Google" above for instant login. To enable password login:'}
                        </p>
                        <ol className="list-decimal list-inside space-y-0.5 text-amber-900">
                          <li>
                            {isHindi
                              ? 'Firebase Console → Authentication → Sign-in method में Email/Password चालू करें।'
                              : 'Open Firebase Console → Authentication → Sign-in method and enable Email/Password.'}
                          </li>
                          <li>
                            {isHindi
                              ? 'Users टैब में अपना एडमिन ईमेल और नया पासवर्ड जोड़ें।'
                              : 'Go to the Users tab and add your admin email with a password.'}
                          </li>
                        </ol>
                        <a
                          href={FIREBASE_PROVIDERS_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline pt-0.5"
                        >
                          <span>{isHindi ? 'Firebase Console खोलें' : 'Open Firebase Console'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      {!isPasswordLoginDisabled && (
                        <form onSubmit={handleEmailLogin} className="space-y-3.5">
                          <div className="space-y-1">
                            <label htmlFor="admin-email" className="block text-xs font-bold text-slate-700">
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
                                placeholder="you@gmail.com"
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label htmlFor="admin-password" className="block text-xs font-bold text-slate-700">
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
                                className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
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
                                setStatusMessage(null);
                                setMode('reset');
                              }}
                              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                            >
                              {isHindi ? 'पासवर्ड भूल गए?' : 'Forgot Password?'}
                            </button>
                          </div>

                          <button
                            type="submit"
                            disabled={isSubmitting || isGoogleLoading}
                            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                            <span>{isHindi ? 'ईमेल से लॉगिन करें' : 'Login with Email'}</span>
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                  {isHindi
                    ? 'सार्वजनिक रजिस्ट्रेशन बंद है। केवल अधिकृत मास्टर एडमिन ही प्रवेश कर सकते हैं।'
                    : 'Public signup is disabled. Only the authorized Master Admin account can access this dashboard.'}
                </p>
              </>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isHindi
                    ? 'अपना अधिकृत एडमिन ईमेल दर्ज करें। ध्यान दें: पासवर्ड रीसेट केवल तभी काम करता है जब Firebase Console में Email/Password सक्षम हो।'
                    : 'Enter your authorized Master Admin email address. Note: password reset only works if Email/Password is enabled in Firebase Console.'}
                </p>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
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
                    setStatusMessage(null);
                    setMode('login');
                  }}
                  className="w-full text-xs font-bold text-slate-600 hover:text-blue-700 cursor-pointer"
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

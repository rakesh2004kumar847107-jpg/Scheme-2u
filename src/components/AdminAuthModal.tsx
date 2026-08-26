import React, { useState, useEffect } from 'react';
import { 
  X, 
  Lock, 
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2, 
  Eye, 
  EyeOff, 
  KeyRound,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface AdminAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  title?: string;
  subtitle?: string;
}

export const AdminAuthModal: React.FC<AdminAuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  title,
  subtitle
}) => {
  const { 
    loginAdmin, 
    navigateToAdmin,
    language, 
    showToast,
    isCustomPasswordSet
  } = useApp();

  const isHindi = language === 'hi';

  // Single Password State
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAuthError(null);
      setPasswordInput('');
      setIsLoading(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const trimmedPass = passwordInput.trim();

    if (!trimmedPass) {
      setAuthError(isHindi ? 'कृपया एडमिन पासवर्ड दर्ज करें।' : 'Please enter Admin Password.');
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      const success = loginAdmin(trimmedPass);
      setIsLoading(false);

      if (success) {
        setAuthError(null);
        if (onSuccess) {
          onSuccess();
        } else {
          navigateToAdmin();
        }
        onClose();
      } else {
        setAuthError(
          isHindi 
            ? 'गलत पासवर्ड! कृपया सही एडमिन पासवर्ड दर्ज करें।' 
            : 'Incorrect Password! Please enter the valid admin password.'
        );
      }
    }, 150);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden p-6 sm:p-8 space-y-5">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title={isHindi ? 'बंद करें' : 'Close'}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Badge & Title */}
        <div className="text-center space-y-2 pt-1">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto border border-blue-200 dark:border-blue-800 shadow-xs">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white">
              {title || (isHindi ? 'Scheme 2 U एडमिन लॉगिन' : 'Admin Password Login')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {subtitle || (isHindi 
                ? 'एडमिन पैनल एक्सेस करने हेतु अपना मास्टर पासवर्ड दर्ज करें।' 
                : 'Enter your Master Admin Password to continue.')}
            </p>
          </div>
        </div>

        {/* Status Hint */}
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
              {isCustomPasswordSet 
                ? (isHindi ? 'कस्टम पासवर्ड सक्रिय है' : 'Custom password active')
                : (isHindi ? 'डिफ़ॉल्ट पासवर्ड: admin123' : 'Default password: admin123')}
            </span>
          </div>
          {!isCustomPasswordSet && (
            <button
              type="button"
              onClick={() => setPasswordInput('admin123')}
              className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/80 px-2 py-0.5 rounded-lg border border-blue-200 dark:border-blue-800 hover:bg-blue-100 cursor-pointer"
            >
              {isHindi ? 'ऑटो-फिल' : 'Auto Fill'}
            </button>
          )}
        </div>

        {/* LOGIN FORM: Only 1 Master Password Field */}
        <form onSubmit={handleAuthSubmit} className="space-y-4 text-left">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              {isHindi ? 'एडमिन पासवर्ड (Password):' : 'Admin Password:'}
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all shadow-xs"
                autoFocus
                autoComplete="current-password"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
                title={showPassword ? "Hide Password" : "Show Password"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isLoading ? (
              <span>{isHindi ? 'सत्यापन हो रहा है...' : 'Logging in...'}</span>
            ) : (
              <>
                <span>{isHindi ? 'लॉगिन करें (Login)' : 'Login as Admin'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

            <div className="pt-2 text-center">
              <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                <Lock className="w-3 h-3" />
                <span>{isHindi ? 'सुरक्षित एडमिन एक्सेस: पासवर्ड केवल अधिकृत एडमिन के पास है।' : 'Secure Access: Password restricted to authorized admin.'}</span>
              </p>
            </div>
          </form>

        {/* Footer Note */}
        <div className="text-center pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          🔒 {isHindi 
            ? 'सुरक्षा कवच: वेबसाइट छोड़ने, टैब बंद करने या 5 मिनट निष्क्रिय रहने पर स्वतः लॉग आउट हो जाता है।' 
            : 'Auto-Logout Active: Automatically logs out on page exit, tab close, or 5 min idle.'}
        </div>
      </div>
    </div>
  );
};

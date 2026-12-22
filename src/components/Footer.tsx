import React, { useState } from 'react';
import {
  Youtube,
  Send,
  Instagram,
  MessageCircle,
  Facebook,
  ArrowUp,
  Mail,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SOCIAL_LINKS } from '../data/social';
import { isSafeHttpUrl } from '../types/cms';
import { CategoryType, PolicyPageType } from '../types';

export const Footer: React.FC = () => {
  const {
    language,
    navigateToHome,
    navigateToCategory,
    navigateToPolicy,
    navigateToAdmin,
    showToast,
    siteSettings
  } = useApp();
  const isHindi = language === 'hi';
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [emailError, setEmailError] = useState('');

  const youtubeUrl = isSafeHttpUrl(siteSettings.youtubeUrl) ? siteSettings.youtubeUrl : SOCIAL_LINKS.youtube.url;
  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl) ? siteSettings.telegramUrl : SOCIAL_LINKS.telegram.url;
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl) ? siteSettings.whatsappUrl : SOCIAL_LINKS.whatsapp.url;
  const instagramUrl = isSafeHttpUrl(siteSettings.instagramUrl) ? siteSettings.instagramUrl : SOCIAL_LINKS.instagram.url;
  const facebookUrl = isSafeHttpUrl(siteSettings.facebookUrl) ? siteSettings.facebookUrl : SOCIAL_LINKS.facebook.url;
  const contactEmail = siteSettings.contactEmail?.trim() || 'schemeofficialinfo@gmail.com';
  const logoSrc = isSafeHttpUrl(siteSettings.logoUrl) ? siteSettings.logoUrl : '';

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newsletterEmail.trim();
    if (!cleaned || !cleaned.includes('@') || !cleaned.includes('.')) {
      setEmailError(isHindi ? 'कृपया सही ईमेल पता दर्ज करें।' : 'Please enter a valid email address.');
      return;
    }
    setEmailError('');
    showToast(isHindi ? 'अपडेट्स के लिए धन्यवाद! कृपया Telegram भी जॉइन करें।' : 'Thank you! Join our Telegram for instant updates.');
    setNewsletterEmail('');
  };

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const jobAndExamLinks: { id: CategoryType; label: string }[] = [
    { id: 'latest-jobs', label: 'Latest Jobs' },
    { id: 'bihar-jobs', label: 'Bihar Jobs' },
    { id: 'central-jobs', label: 'Central Jobs' },
    { id: 'admit-card', label: 'Admit Card' },
    { id: 'results', label: 'Results' },
    { id: 'answer-key', label: 'Answer Key' },
    { id: 'bihar-board', label: 'Bihar Board' },
    { id: 'lnmu', label: 'LNMU' },
    { id: 'deled', label: 'DElEd' }
  ];

  const schemeAndServiceLinks: { id: CategoryType; label: string }[] = [
    { id: 'schemes', label: 'Government Schemes' },
    { id: 'bihar-yojana', label: 'Bihar Yojana' },
    { id: 'pms-scholarship', label: 'PMS Scholarship' },
    { id: 'nsp-scholarship', label: 'NSP Scholarship' },
    { id: 'kanya-utthan', label: 'Kanya Utthan' },
    { id: 'farmer-schemes', label: 'Farmer Schemes' },
    { id: 'aadhaar', label: 'Aadhaar' },
    { id: 'pan-card', label: 'PAN Card' },
    { id: 'voter-id', label: 'Voter ID' },
    { id: 'ration-card', label: 'Ration Card' },
    { id: 'ayushman-bharat', label: 'Ayushman Bharat' },
    { id: 'rtps', label: 'RTPS' },
    { id: 'e-shram', label: 'E-Shram' }
  ];

  const policyLinks: { id: PolicyPageType; label: string }[] = [
    { id: 'about-us', label: 'About Us' },
    { id: 'contact-us', label: 'Contact Us' },
    { id: 'privacy-policy', label: 'Privacy Policy' },
    { id: 'disclaimer', label: 'Disclaimer' },
    { id: 'terms-and-conditions', label: 'Terms & Conditions' },
    { id: 'sitemap', label: 'Sitemap' },
    { id: 'faq', label: 'FAQ' }
  ];

  return (
    <footer className="bg-[#071535] text-slate-200 border-t border-blue-900/70 pt-12 pb-8 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
          {/* Brand */}
          <div className="space-y-4">
            <button type="button" onClick={navigateToHome} className="flex items-center gap-2.5 text-left cursor-pointer">
              {logoSrc ? (
                <img src={logoSrc} alt={siteSettings.websiteName} className="w-10 h-10 rounded-xl object-cover border border-yellow-400/70 bg-white" />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-800 border border-yellow-400/80 flex items-center justify-center shrink-0">
                  <span className="font-extrabold text-sm tracking-tighter text-yellow-300">S2U</span>
                </div>
              )}
              <div>
                <span className="text-xl font-extrabold tracking-tight text-white block leading-none">
                  {siteSettings.websiteName || 'SCHEME 2U'}
                </span>
                <span className="text-[11px] text-blue-200 font-medium block mt-1">
                  {siteSettings.tagline || 'Bihar First - All India Second'}
                </span>
              </div>
            </button>

            <p className="text-xs text-slate-300 leading-relaxed">
              {isHindi
                ? 'सरकारी योजना | नौकरी | शिक्षा | ऑनलाइन सेवा — बिहार और भारत के विद्यार्थियों व नागरिकों के लिए विश्वसनीय सूचना पोर्टल।'
                : 'Your trusted Indian information portal for Government Schemes, Jobs, Education, Scholarships, Admit Cards, Results & Online Services.'}
            </p>

            <a
              href={`mailto:${contactEmail}`}
              className="inline-flex items-center gap-1.5 text-xs text-yellow-300 hover:underline"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{contactEmail}</span>
            </a>

            <div className="flex items-center gap-2 pt-1">
              {[
                { href: youtubeUrl, icon: Youtube, label: 'YouTube' },
                { href: telegramUrl, icon: Send, label: 'Telegram' },
                { href: whatsappUrl, icon: MessageCircle, label: 'WhatsApp' },
                { href: instagramUrl, icon: Instagram, label: 'Instagram' },
                { href: facebookUrl, icon: Facebook, label: 'Facebook' }
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="w-9 h-9 rounded-lg bg-white/10 hover:bg-yellow-400 hover:text-[#071535] text-white flex items-center justify-center transition-colors"
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Jobs, Exams & Education */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-yellow-300 border-b border-blue-900 pb-2">
              {isHindi ? 'नौकरी, परीक्षा व शिक्षा' : 'Jobs, Exams & Education'}
            </h3>
            <ul className="grid grid-cols-1 gap-1.5 text-xs">
              {jobAndExamLinks.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => navigateToCategory(item.id)} className="text-slate-300 hover:text-yellow-300 transition-colors cursor-pointer">
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Schemes & Services */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-yellow-300 border-b border-blue-900 pb-2">
              {isHindi ? 'योजना व ऑनलाइन सेवाएं' : 'Schemes & Services'}
            </h3>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              {schemeAndServiceLinks.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => navigateToCategory(item.id)} className="text-slate-300 hover:text-yellow-300 transition-colors cursor-pointer text-left">
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal & Admin */}
          <div className="space-y-4">
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-yellow-300 border-b border-blue-900 pb-2">
                {isHindi ? 'महत्वपूर्ण पेज' : 'Information & Legal'}
              </h3>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                {policyLinks.map((link) => (
                  <li key={link.id}>
                    <button type="button" onClick={() => navigateToPolicy(link.id)} className="text-slate-300 hover:text-yellow-300 transition-colors cursor-pointer text-left">
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <form onSubmit={handleSubscribe} className="space-y-2 pt-2" noValidate>
              <label htmlFor="footer-email" className="block text-xs font-bold text-white">
                {isHindi ? 'निशुल्क ईमेल अपडेट्स' : 'Free Email Alerts'}
              </label>
              <div className="flex gap-2">
                <input
                  id="footer-email"
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    if (emailError) setEmailError('');
                  }}
                  placeholder="you@email.com"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white/10 border border-blue-800 text-xs text-white placeholder-slate-400 focus:outline-hidden focus:border-yellow-400"
                />
                <button type="submit" className="px-3.5 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-[#071535] text-xs font-extrabold cursor-pointer whitespace-nowrap">
                  {isHindi ? 'जुड़ें' : 'Join'}
                </button>
              </div>
              {emailError && <p className="text-[11px] text-red-300">{emailError}</p>}
            </form>

            <button
              type="button"
              onClick={navigateToAdmin}
              className="inline-flex items-center gap-1.5 text-xs text-blue-200 hover:text-yellow-300 font-semibold cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isHindi ? 'एडमिन लॉगिन (Admin)' : 'Master Admin Login'}</span>
            </button>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="p-4 rounded-xl bg-white/5 border border-blue-900/80 text-xs text-slate-300 leading-relaxed">
          <strong className="text-yellow-300">{isHindi ? 'अस्वीकरण (Disclaimer): ' : 'Disclaimer: '}</strong>
          {siteSettings.footerText ||
            (isHindi
              ? 'Scheme 2U एक स्वतंत्र सूचना एवं शैक्षणिक पोर्टल है। यह किसी सरकारी विभाग या आयोग से संबद्ध नहीं है। आवेदन करने से पूर्व संबंधित आधिकारिक वेबसाइट (.gov.in / .nic.in) पर मूल अधिसूचना अवश्य जांचें।'
              : 'Scheme 2U is an independent informational portal and is not affiliated with any government authority or ministry. Always verify details directly on the respective official .gov.in / .nic.in portal before applying.')}
        </div>

        <div className="border-t border-blue-900/80 pt-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p className="text-center sm:text-left">
            © {new Date().getFullYear()} <strong className="text-white">{siteSettings.websiteName || 'Scheme 2U'}</strong>. All Rights Reserved.
          </p>
          <button type="button" onClick={scrollToTop} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors cursor-pointer">
            <span>{isHindi ? 'ऊपर जाएं' : 'Back to Top'}</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};

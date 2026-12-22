import React, { useState } from 'react';
import {
  ChevronRight,
  ArrowLeft,
  ShieldCheck,
  Mail,
  MapPin,
  Send,
  CheckCircle2,
  ChevronDown
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getPolicyContent } from '../data/policies';
import { CategoryType, PolicyPageType } from '../types';
import { SOCIAL_LINKS } from '../data/social';
import { CATEGORIES } from '../data/categories';
import { TOPIC_PAGES } from '../data/topicPages';

interface PolicyPageViewProps {
  pageType: PolicyPageType;
}

export const PolicyPageView: React.FC<PolicyPageViewProps> = ({ pageType }) => {
  const { language, navigateToHome, navigateToPost, navigateToCategory, navigateToPolicy, posts, showToast } = useApp();
  const isHindi = language === 'hi';
  const policyData = getPolicyContent(pageType);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const [openFaqIndices, setOpenFaqIndices] = useState<number[]>([0, 1]);

  const toggleFaq = (idx: number) => {
    setOpenFaqIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@') || !message.trim()) return;
    setSubmitted(true);
    showToast(isHindi ? 'आपका संदेश प्राप्त हो गया है!' : 'Your message has been sent successfully!');
    setName('');
    setEmail('');
    setSubject('');
    setMessage('');
  };

  const isContactPage = pageType === 'contact' || pageType === 'contact-us';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <button
          type="button"
          onClick={navigateToHome}
          className="hover:text-blue-700 dark:hover:text-yellow-400 font-semibold cursor-pointer"
        >
          Home
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="font-semibold text-slate-900 dark:text-white">
          {isHindi ? policyData.titleHi : policyData.titleEn}
        </span>
      </nav>

      <div>
        <button
          type="button"
          onClick={navigateToHome}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isHindi ? 'होम पर वापस जाएं' : 'Back to Home'}</span>
        </button>
      </div>

      {/* Main Content Card */}
      <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-9 space-y-6">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-700 dark:text-yellow-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Scheme 2U · Official Information &amp; Policies</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {isHindi ? policyData.titleHi : policyData.titleEn}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Last Updated: {policyData.lastUpdated}
          </p>
        </div>

        {/* Dynamic Sections */}
        <div className="space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {policyData.sections.map((sec, idx) => (
            <section key={idx} className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 last:pb-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                {isHindi ? sec.headingHi : sec.headingEn}
              </h2>
              <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {isHindi ? sec.bodyHi : sec.bodyEn}
              </p>
            </section>
          ))}
        </div>

        {/* Contact Us Interactive Form */}
        {isContactPage && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                <Mail className="w-5 h-5 text-blue-700 dark:text-yellow-400 mb-1" />
                <strong className="block font-bold text-slate-900 dark:text-white">Email Address</strong>
                <a href={SOCIAL_LINKS.email.url} className="text-blue-700 dark:text-blue-300 hover:underline break-all">
                  {SOCIAL_LINKS.email.handle}
                </a>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                <Send className="w-5 h-5 text-sky-600 dark:text-sky-400 mb-1" />
                <strong className="block font-bold text-slate-900 dark:text-white">Telegram Helpdesk</strong>
                <a
                  href={SOCIAL_LINKS.telegram.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-700 dark:text-blue-300 hover:underline"
                >
                  {SOCIAL_LINKS.telegram.handle}
                </a>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                <MapPin className="w-5 h-5 text-red-600 dark:text-red-400 mb-1" />
                <strong className="block font-bold text-slate-900 dark:text-white">Coverage</strong>
                <span className="text-slate-600 dark:text-slate-300">Bihar &amp; All India</span>
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-4"
            >
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                {isHindi ? 'हमें सीधा संदेश भेजें' : 'Send Direct Message'}
              </h3>

              {submitted ? (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs sm:text-sm font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>
                    {isHindi
                      ? 'धन्यवाद! आपका संदेश प्राप्त हो गया है। हमारी टीम 24–48 घंटों में उत्तर देगी।'
                      : 'Thank you! Your message has been received. Our team will respond within 24–48 hours.'}
                  </span>
                </div>
              ) : (
                <div className="space-y-3 text-xs sm:text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1 text-slate-800 dark:text-slate-200">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={isHindi ? 'राहुल कुमार' : 'Your Name'}
                        className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1 text-slate-800 dark:text-slate-200">Email Address *</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-slate-800 dark:text-slate-200">Subject *</label>
                    <input
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Correction / Scheme Inquiry / Feedback"
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-slate-800 dark:text-slate-200">Message *</label>
                    <textarea
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Write your query in detail..."
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white font-bold text-sm transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isHindi ? 'संदेश भेजें' : 'Send Message'}</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        )}

        {/* FAQ Accordion */}
        {pageType === 'faq' && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            {[
              {
                qEn: 'Are the job and scheme updates on Scheme 2U official and authentic?',
                qHi: 'क्या Scheme 2U पर दी गई सभी नौकरियां और योजनाएं आधिकारिक हैं?',
                aEn: 'Yes. All listings on Scheme 2U are verified from Central and State Government notifications, official gazettes, and .gov.in / .nic.in portals.',
                aHi: 'हाँ, Scheme 2U पर प्रकाशित सभी जानकारियां आधिकारिक सरकारी गजट, .gov.in व .nic.in पोर्टलों से सत्यापित की जाती हैं।'
              },
              {
                qEn: 'Does Scheme 2U charge any fee?',
                qHi: 'क्या Scheme 2U किसी भी सेवा के लिए शुल्क लेता है?',
                aEn: 'No! Scheme 2U is 100% free for all students and citizens.',
                aHi: 'नहीं! Scheme 2U पूर्णतः निःशुल्क सूचना पोर्टल है।'
              },
              {
                qEn: 'How can I get instant updates?',
                qHi: 'दैनिक अपडेट तुरंत कैसे पाएं?',
                aEn: 'Join our Telegram channel (@scheme2u) or WhatsApp community using the official links in the footer.',
                aHi: 'हमारे आधिकारिक टेलीग्राम (@scheme2u) या व्हाट्सएप चैनल से जुड़कर तुरंत अपडेट प्राप्त करें।'
              }
            ].map((faq, idx) => {
              const isOpen = openFaqIndices.includes(idx);
              return (
                <div key={idx} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    className="w-full p-4 text-left flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {isHindi ? faq.qHi : faq.qEn}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-blue-700 dark:text-yellow-400' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="p-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700">
                      {isHindi ? faq.aHi : faq.aEn}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Complete Interactive HTML Sitemap */}
        {pageType === 'sitemap' && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-6">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white mb-3">
                Main Categories ({CATEGORIES.length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => navigateToCategory(c.id)}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-600 text-left cursor-pointer transition-colors"
                  >
                    <span className="font-bold text-blue-700 dark:text-yellow-400 block">{c.labelEn}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">/#category/{c.id}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white mb-3">
                Dedicated Sub-Pages &amp; Citizen Services ({Object.keys(TOPIC_PAGES).length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {Object.values(TOPIC_PAGES).map((tp) => (
                  <button
                    key={tp.id}
                    type="button"
                    onClick={() => navigateToCategory(tp.id as CategoryType)}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-600 text-left cursor-pointer transition-colors"
                  >
                    <span className="font-bold text-slate-900 dark:text-white block">{tp.shortEn}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">/#category/{tp.id}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white mb-3">
                Information &amp; Policy Pages
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {[
                  { id: 'about-us', label: 'About Us' },
                  { id: 'contact-us', label: 'Contact Us' },
                  { id: 'privacy-policy', label: 'Privacy Policy' },
                  { id: 'disclaimer', label: 'Disclaimer' },
                  { id: 'terms-and-conditions', label: 'Terms & Conditions' },
                  { id: 'faq', label: 'FAQ' }
                ].map((pg) => (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => navigateToPolicy(pg.id as PolicyPageType)}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-600 text-left font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {pg.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white mb-3">
                All Active Articles ({posts.length})
              </h3>
              <div className="space-y-1.5 text-xs max-h-96 overflow-y-auto pr-1">
                {posts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigateToPost(p.slug)}
                    className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer flex items-center justify-between gap-3 text-left"
                  >
                    <span className="truncate font-semibold">{p.titleEn}</span>
                    <span className="text-[10px] text-blue-700 dark:text-yellow-400 font-mono shrink-0 hidden sm:inline">
                      /#post/{p.slug}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </article>
    </div>
  );
};

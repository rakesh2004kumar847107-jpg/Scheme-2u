import React from 'react';
import { Bell, Send, MessageCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SOCIAL_LINKS } from '../data/social';

import { isSafeHttpUrl } from '../types/cms';

export const BreakingTicker: React.FC = () => {
  const { language, posts, navigateToPost, siteSettings } = useApp();
  const isHindi = language === 'hi';

  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl) ? siteSettings.telegramUrl : SOCIAL_LINKS.telegram.url;
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl) ? siteSettings.whatsappUrl : SOCIAL_LINKS.whatsapp.url;

  const breakingItems = posts.filter((p) => p.isHot || p.isNew || p.isTrending).slice(0, 8);
  const tickerList = [...breakingItems, ...breakingItems];

  return (
    <div className="w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 overflow-hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center h-10 gap-2.5 sm:gap-3 min-w-0">
        {/* Subtle red label for important notifications */}
        <div className="flex items-center gap-1.5 bg-red-600 text-white px-2.5 py-1 rounded-md text-[11px] font-bold shrink-0 whitespace-nowrap">
          <Bell className="w-3 h-3 shrink-0" />
          <span>{isHindi ? 'ताज़ा सूचना' : 'Important Updates'}</span>
        </div>

        {/* Scrolling items */}
        <div className="flex-1 min-w-0 overflow-hidden relative">
          <div className="animate-marquee flex items-center gap-8 text-xs whitespace-nowrap">
            {tickerList.map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => navigateToPost(item.slug)}
                className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100 hover:text-blue-700 dark:hover:text-yellow-300 transition-colors cursor-pointer"
              >
                <span className="font-bold text-blue-800 dark:text-blue-300">
                  {isHindi ? item.organizationHi : item.organizationEn}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="font-medium">{isHindi ? item.titleHi : item.titleEn}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Quick join links */}
        <div className="hidden md:flex items-center gap-3 shrink-0 pl-3 border-l border-slate-200 dark:border-slate-800 text-xs font-semibold">
          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-blue-700 dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Telegram</span>
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
};

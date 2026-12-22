import React, { useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { BreakingTicker } from './components/BreakingTicker';
import { HeroBanner } from './components/HeroBanner';
import { HomeSections } from './components/HomeSections';
import { PostDetailPage } from './components/PostDetailPage';
import { CategoryView } from './components/CategoryView';
import { PolicyPageView } from './components/PolicyPageView';
import { AdminLoginPage } from './components/AdminLoginPage';
import { AdminDashboard } from './components/AdminDashboard';
import { BookmarksView } from './components/BookmarksView';
import { SearchResultsView } from './components/SearchResultsView';
import { Footer } from './components/Footer';
import { SearchModal } from './components/SearchModal';
import { AgeCalculatorModal } from './components/AgeCalculatorModal';
import { SchemeFinderModal } from './components/SchemeFinderModal';
import { CheckCircle2 } from 'lucide-react';
import { getCategoryById } from './data/categories';
import { getTopicPage } from './data/topicPages';
import { getPolicyContent } from './data/policies';

const AppContent: React.FC = () => {
  const { activeView, posts, toastMessage, siteSettings } = useApp();

  useEffect(() => {
    const brandName = siteSettings.websiteName || 'Scheme 2U';
    const defaultTitle = `${brandName} - Latest Govt Jobs, Sarkari Schemes, Admit Card & Bihar Updates`;
    const defaultDesc =
      'Scheme 2 U is an independent portal providing verified Government Jobs, Sarkari Yojana, Admit Cards, Results, Scholarships, and Bihar & Central Govt Updates.';

    let title = defaultTitle;
    let desc = defaultDesc;

    if (activeView.type === 'detail' || activeView.type === 'post') {
      const post = posts.find((p) => p.slug === activeView.slug);
      if (post) {
        title = `${post.seo?.seoTitle || post.titleEn} | ${brandName}`;
        desc = (post.seo?.metaDescription || post.shortSummaryEn || defaultDesc).slice(0, 160);
      }
    } else if (activeView.type === 'category') {
      const topic = getTopicPage(activeView.category);
      const cat = getCategoryById(activeView.category);
      if (topic) {
        title = `${topic.titleEn} | ${brandName}`;
        desc = topic.descriptionEn.slice(0, 160);
      } else if (cat) {
        title = `${cat.labelEn} | ${brandName}`;
        desc = cat.descriptionEn.slice(0, 160);
      }
    } else if (activeView.type === 'policy') {
      const pol = getPolicyContent(activeView.slug);
      title = `${pol.titleEn} | ${brandName}`;
    } else if (activeView.type === 'admin' || activeView.type === 'admin-login') {
      title = `Master Admin CMS | ${brandName}`;
    } else if (activeView.type === 'search') {
      title = `Search: ${activeView.query} | ${brandName}`;
    } else if (activeView.type === 'bookmarks') {
      title = `Saved Bookmarks | ${brandName}`;
    }

    document.title = title;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', desc);
  }, [activeView, posts, siteSettings.websiteName]);

  const isAdminRoute = activeView.type === 'admin' || activeView.type === 'admin-login';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors overflow-x-clip">
      <Header />
      {!isAdminRoute && posts.length > 0 && <BreakingTicker />}

      <main className="flex-1">
        {activeView.type === 'home' && (
          <>
            <HeroBanner />
            <HomeSections />
          </>
        )}

        {(activeView.type === 'detail' || activeView.type === 'post') && (
          <PostDetailPage />
        )}

        {activeView.type === 'category' && (
          <CategoryView category={activeView.category} />
        )}

        {activeView.type === 'policy' && (
          <PolicyPageView pageType={activeView.slug as any} />
        )}

        {activeView.type === 'admin-login' && (
          <AdminLoginPage />
        )}

        {activeView.type === 'admin' && (
          <AdminDashboard />
        )}

        {activeView.type === 'bookmarks' && (
          <BookmarksView />
        )}

        {activeView.type === 'search' && (
          <SearchResultsView initialQuery={activeView.query} />
        )}
      </main>

      {!isAdminRoute && <Footer />}

      <SearchModal />
      <AgeCalculatorModal />
      <SchemeFinderModal />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#071535] text-white dark:bg-white dark:text-slate-950 shadow-2xl border border-blue-800 dark:border-slate-300 text-xs font-bold"
        >
          <CheckCircle2 className="w-4 h-4 text-yellow-400 dark:text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

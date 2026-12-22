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
import { SearchResultsView } from './components/SearchResultsView';
import { Footer } from './components/Footer';
import { SearchModal } from './components/SearchModal';
import { AgeCalculatorModal } from './components/AgeCalculatorModal';
import { SchemeFinderModal } from './components/SchemeFinderModal';
import { CheckCircle2 } from 'lucide-react';
import { getCategoryById } from './data/categories';
import { getTopicPage } from './data/topicPages';
import { getPolicyContent } from './data/policies';
import { formatFirestoreDate, isSafeHttpUrl } from './types/cms';

function setMetaTag(selector: string, attrs: Record<string, string>, content: string) {
  let el = document.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function setDynamicJsonLd(payload: Record<string, unknown> | null) {
  const id = 'scheme2u-dynamic-jsonld';
  const existing = document.getElementById(id);
  if (!payload) {
    if (existing) existing.remove();
    return;
  }
  const script = existing || document.createElement('script');
  script.id = id;
  script.setAttribute('type', 'application/ld+json');
  script.textContent = JSON.stringify(payload);
  if (!existing) document.head.appendChild(script);
}

const JOB_CATEGORIES = new Set(['jobs', 'latest-jobs', 'bihar-jobs', 'central-jobs']);

const AppContent: React.FC = () => {
  const { activeView, posts, publishedCmsPosts, toastMessage, siteSettings } = useApp();

  useEffect(() => {
    const brandName = siteSettings.websiteName || 'Scheme 2U';
    const origin = window.location.origin;
    const defaultTitle = `${brandName} - Latest Govt Jobs, Sarkari Schemes, Admit Card & Bihar Updates`;
    const defaultDesc =
      'Scheme 2 U is an independent portal providing verified Government Jobs, Sarkari Yojana, Admit Cards, Results, Scholarships, and Bihar & Central Govt Updates.';

    let title = defaultTitle;
    let desc = defaultDesc;
    let keywords = 'Scheme 2U, Sarkari Yojana, Government Jobs, Bihar Jobs, Admit Card, Results, Scholarship';
    let robots = 'index, follow';
    let canonical = `${origin}/`;
    let ogImage = `${origin}/images/scheme2u-founder.png`;
    let ogType = 'website';
    let jsonLd: Record<string, unknown> | null = null;

    if (activeView.type === 'detail' || activeView.type === 'post') {
      const cmsPost = publishedCmsPosts.find((p) => p.slug === activeView.slug);
      if (cmsPost) {
        const displayTitle = cmsPost.seoTitle || cmsPost.titleHi || cmsPost.titleEn;
        title = `${displayTitle} | ${brandName}`;
        desc = (cmsPost.seoDescription || cmsPost.shortSummaryHi || cmsPost.shortSummaryEn || defaultDesc).slice(0, 160);
        keywords = cmsPost.focusKeywords || keywords;
        canonical = `${origin}/#post/${encodeURIComponent(cmsPost.slug)}`;
        ogType = 'article';
        if (isSafeHttpUrl(cmsPost.featuredImageUrl)) {
          ogImage = cmsPost.featuredImageUrl!;
        }

        const datePosted = formatFirestoreDate(cmsPost.publishedAt) || formatFirestoreDate(cmsPost.updatedAt);
        const dateModified = formatFirestoreDate(cmsPost.updatedAt) || datePosted;
        const graph: Record<string, unknown>[] = [
          {
            '@type': 'Article',
            headline: (cmsPost.titleHi || cmsPost.titleEn).slice(0, 110),
            description: desc,
            image: ogImage,
            datePublished: datePosted || undefined,
            dateModified: dateModified || undefined,
            mainEntityOfPage: canonical,
            author: { '@type': 'Organization', name: brandName },
            publisher: { '@type': 'Organization', name: brandName }
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              {
                '@type': 'ListItem',
                position: 2,
                name: getCategoryById(cmsPost.category)?.labelEn || cmsPost.category,
                item: `${origin}/#category/${encodeURIComponent(cmsPost.category)}`
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: cmsPost.titleHi || cmsPost.titleEn,
                item: canonical
              }
            ]
          }
        ];

        // Emit JobPosting ONLY when the post genuinely represents a verified job opening with required fields
        const hasValidLastDate =
          Boolean(cmsPost.applicationLastDate) && !Number.isNaN(Date.parse(cmsPost.applicationLastDate || ''));
        if (
          JOB_CATEGORIES.has(cmsPost.category) &&
          cmsPost.organizationEn &&
          datePosted &&
          hasValidLastDate &&
          (cmsPost.shortSummaryEn || cmsPost.shortSummaryHi || cmsPost.eligibility)
        ) {
          graph.push({
            '@type': 'JobPosting',
            title: cmsPost.titleEn || cmsPost.titleHi,
            description: (cmsPost.shortSummaryEn || cmsPost.shortSummaryHi || cmsPost.eligibility || '').slice(0, 2000),
            datePosted,
            validThrough: new Date(cmsPost.applicationLastDate!).toISOString(),
            hiringOrganization: {
              '@type': 'Organization',
              name: cmsPost.organizationEn,
              sameAs: isSafeHttpUrl(cmsPost.officialWebsiteUrl) ? cmsPost.officialWebsiteUrl : undefined
            },
            jobLocation: {
              '@type': 'Place',
              address: {
                '@type': 'PostalAddress',
                addressRegion: cmsPost.stateScope === 'Bihar' ? 'Bihar' : 'India',
                addressCountry: 'IN'
              }
            }
          });
        }

        jsonLd = { '@context': 'https://schema.org', '@graph': graph };
      } else {
        // Unpublished / missing posts must not be indexed
        robots = 'noindex, nofollow';
        title = `Post Not Found | ${brandName}`;
      }
    } else if (activeView.type === 'category') {
      canonical = `${origin}/#category/${encodeURIComponent(activeView.category)}`;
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
      canonical = `${origin}/#page/${encodeURIComponent(activeView.slug)}`;
      const pol = getPolicyContent(activeView.slug);
      title = `${pol.titleEn} | ${brandName}`;
    } else if (activeView.type === 'admin' || activeView.type === 'admin-login') {
      robots = 'noindex, nofollow';
      title = `Master Admin CMS | ${brandName}`;
    } else if (activeView.type === 'search') {
      robots = 'noindex, follow';
      title = `Search: ${activeView.query} | ${brandName}`;
    }

    document.title = title;
    setMetaTag('meta[name="description"]', { name: 'description' }, desc);
    setMetaTag('meta[name="keywords"]', { name: 'keywords' }, keywords);
    setMetaTag('meta[name="robots"]', { name: 'robots' }, robots);
    setCanonical(canonical);
    setMetaTag('meta[property="og:title"]', { property: 'og:title' }, title);
    setMetaTag('meta[property="og:description"]', { property: 'og:description' }, desc);
    setMetaTag('meta[property="og:type"]', { property: 'og:type' }, ogType);
    setMetaTag('meta[property="og:url"]', { property: 'og:url' }, canonical);
    setMetaTag('meta[property="og:image"]', { property: 'og:image' }, ogImage);
    setMetaTag('meta[name="twitter:title"]', { name: 'twitter:title' }, title);
    setMetaTag('meta[name="twitter:description"]', { name: 'twitter:description' }, desc);
    setMetaTag('meta[name="twitter:image"]', { name: 'twitter:image' }, ogImage);
    setDynamicJsonLd(jsonLd);
  }, [activeView, publishedCmsPosts, siteSettings.websiteName]);

  const isAdminRoute = activeView.type === 'admin' || activeView.type === 'admin-login';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-clip">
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
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#071535] text-white shadow-2xl border border-blue-800 text-xs font-bold"
        >
          <CheckCircle2 className="w-4 h-4 text-yellow-400 shrink-0" />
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

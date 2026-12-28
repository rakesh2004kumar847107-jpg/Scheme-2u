import React, { useEffect, lazy, Suspense } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { BreakingTicker } from './components/BreakingTicker';
import { HeroBanner } from './components/HeroBanner';
import { HomeSections } from './components/HomeSections';
import { PostDetailPage } from './components/PostDetailPage';
import { CategoryView } from './components/CategoryView';
import { PolicyPageView } from './components/PolicyPageView';
import { SearchResultsView } from './components/SearchResultsView';
import { Footer } from './components/Footer';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { getCategoryById } from './data/categories';
import { getTopicPage } from './data/topicPages';
import { getPolicyContent } from './data/policies';
import { SOCIAL_LINKS } from './data/social';
import { formatFirestoreDate, isSafeHttpUrl } from './types/cms';
import { extractRealKeywords, formatSeoTitle, truncateMetaText } from './utils/seo';
import { parseValidDateMs } from './utils/postDisplay';

const AdminLoginPage = lazy(() =>
  import('./components/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const SearchModal = lazy(() =>
  import('./components/SearchModal').then((m) => ({ default: m.SearchModal }))
);
const AgeCalculatorModal = lazy(() =>
  import('./components/AgeCalculatorModal').then((m) => ({ default: m.AgeCalculatorModal }))
);
const SchemeFinderModal = lazy(() =>
  import('./components/SchemeFinderModal').then((m) => ({ default: m.SchemeFinderModal }))
);

function setMetaTag(selector: string, attrs: Record<string, string>, content: string | null) {
  let el = document.querySelector(selector);
  if (content === null || content === '') {
    if (el) el.remove();
    return;
  }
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
  const {
    activeView,
    posts,
    publishedCmsPosts,
    toastMessage,
    siteSettings,
    isSearchModalOpen,
    isAgeCalcOpen,
    isSchemeFinderOpen
  } = useApp();

  useEffect(() => {
    const brandName = siteSettings.websiteName || 'Scheme 2U';
    const origin = window.location.origin;
    const defaultTitle = `${brandName} – Govt Jobs, Sarkari Yojana & Bihar Updates`;
    const defaultDesc =
      'Verified Government Jobs, Sarkari Yojana, Admit Cards, Results, Scholarships & Bihar and Central education updates in Hindi and English on Scheme 2U.';
    const defaultOgImage = `${origin}/images/scheme2u-founder.png`;

    const baseGraph: Record<string, unknown>[] = [
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: brandName,
        alternateName: 'Scheme 2 U',
        url: `${origin}/`,
        logo: {
          '@type': 'ImageObject',
          url: defaultOgImage,
          width: 1200,
          height: 1440
        },
        email: siteSettings.contactEmail || 'schemeofficialinfo@gmail.com',
        sameAs: [
          isSafeHttpUrl(siteSettings.youtubeUrl) ? siteSettings.youtubeUrl : SOCIAL_LINKS.youtube.url,
          isSafeHttpUrl(siteSettings.telegramUrl) ? siteSettings.telegramUrl : SOCIAL_LINKS.telegram.url,
          isSafeHttpUrl(siteSettings.instagramUrl) ? siteSettings.instagramUrl : SOCIAL_LINKS.instagram.url,
          isSafeHttpUrl(siteSettings.facebookUrl) ? siteSettings.facebookUrl : SOCIAL_LINKS.facebook.url,
          isSafeHttpUrl(siteSettings.whatsappUrl) ? siteSettings.whatsappUrl : SOCIAL_LINKS.whatsapp.url
        ]
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: brandName,
        url: `${origin}/`,
        inLanguage: ['hi', 'en'],
        description: defaultDesc,
        publisher: { '@id': `${origin}/#organization` }
      }
    ];

    let title = defaultTitle;
    let desc = defaultDesc;
    let keywords: string | null = null;
    let robots = 'index, follow';
    let canonical = `${origin}/`;
    let ogImage = defaultOgImage;
    let ogImageAlt = 'Scheme 2U – Government Schemes, Jobs & Education Updates';
    let ogImageWidth: string | null = '1200';
    let ogImageHeight: string | null = '1440';
    let ogLocale = 'hi_IN';
    let ogType = 'website';
    let articlePublishedTime: string | null = null;
    let articleModifiedTime: string | null = null;
    let jsonLd: Record<string, unknown> | null = { '@context': 'https://schema.org', '@graph': baseGraph };

    if (activeView.type === 'detail' || activeView.type === 'post') {
      const cmsPost = publishedCmsPosts.find((p) => p.slug === activeView.slug);
      if (cmsPost) {
        const displayTitle = cmsPost.seoTitle || cmsPost.titleHi || cmsPost.titleEn;
        title = formatSeoTitle(displayTitle, brandName, 70);
        desc =
          truncateMetaText(cmsPost.seoDescription || cmsPost.shortSummaryHi || cmsPost.shortSummaryEn, 158) ||
          defaultDesc;
        const realKw = extractRealKeywords(cmsPost.focusKeywords, cmsPost.tags);
        keywords = realKw || null;
        canonical = `${origin}/post/${encodeURIComponent(cmsPost.slug)}`;
        ogType = 'article';
        ogLocale = cmsPost.titleHi ? 'hi_IN' : 'en_IN';
        ogImageAlt = cmsPost.imageAltText?.trim() || cmsPost.titleHi || cmsPost.titleEn || brandName;

        if (isSafeHttpUrl(cmsPost.featuredImageUrl)) {
          ogImage = cmsPost.featuredImageUrl!;
          ogImageWidth = null;
          ogImageHeight = null;
        }

        const datePosted = formatFirestoreDate(cmsPost.publishedAt) || formatFirestoreDate(cmsPost.updatedAt);
        const dateModified = formatFirestoreDate(cmsPost.updatedAt) || datePosted;
        articlePublishedTime = datePosted || null;
        articleModifiedTime = dateModified || null;

        const graph: Record<string, unknown>[] = [
          ...baseGraph,
          {
            '@type': 'Article',
            headline: (cmsPost.titleHi || cmsPost.titleEn).slice(0, 110),
            description: desc,
            image: ogImage,
            inLanguage: cmsPost.titleHi ? 'hi' : 'en',
            datePublished: datePosted || undefined,
            dateModified: dateModified || undefined,
            mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
            author: { '@id': `${origin}/#organization` },
            publisher: { '@id': `${origin}/#organization` }
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              {
                '@type': 'ListItem',
                position: 2,
                name: getCategoryById(cmsPost.category)?.labelEn || cmsPost.category,
                item: `${origin}/category/${encodeURIComponent(cmsPost.category)}`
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

        // Emit JobPosting ONLY when the post genuinely represents a verified job opening with required valid fields
        const validThroughMs = parseValidDateMs(cmsPost.applicationLastDate);
        if (
          JOB_CATEGORIES.has(cmsPost.category) &&
          cmsPost.organizationEn &&
          datePosted &&
          validThroughMs !== null &&
          (cmsPost.shortSummaryEn || cmsPost.shortSummaryHi || cmsPost.eligibility)
        ) {
          graph.push({
            '@type': 'JobPosting',
            title: cmsPost.titleEn || cmsPost.titleHi,
            description: (cmsPost.shortSummaryEn || cmsPost.shortSummaryHi || cmsPost.eligibility || '').slice(0, 2000),
            datePosted,
            validThrough: new Date(validThroughMs).toISOString(),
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

        // Emit FAQPage structured data ONLY when post genuinely contains valid FAQs
        const validFaqs = (cmsPost.faqs || []).filter((f) => f?.q?.trim() && f?.a?.trim());
        if (validFaqs.length > 0) {
          graph.push({
            '@type': 'FAQPage',
            mainEntity: validFaqs.map((f) => ({
              '@type': 'Question',
              name: f.q.trim(),
              acceptedAnswer: {
                '@type': 'Answer',
                text: f.a.trim()
              }
            }))
          });
        }

        jsonLd = { '@context': 'https://schema.org', '@graph': graph };
      } else {
        // Unpublished / missing posts must not be indexed
        robots = 'noindex, nofollow';
        title = `Post Not Found | ${brandName}`;
        canonical = `${origin}/post/${encodeURIComponent(activeView.slug)}`;
        jsonLd = null;
      }
    } else if (activeView.type === 'category') {
      canonical = `${origin}/category/${encodeURIComponent(activeView.category)}`;
      const topic = getTopicPage(activeView.category);
      const cat = getCategoryById(activeView.category);
      const label = topic?.titleEn || cat?.labelEn || activeView.category;
      title = formatSeoTitle(label, brandName, 65);
      desc =
        truncateMetaText(topic?.descriptionEn || cat?.descriptionEn, 158) ||
        `Latest verified ${label} updates on ${brandName}.`;
      jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
          ...baseGraph,
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: label, item: canonical }
            ]
          }
        ]
      };
    } else if (activeView.type === 'policy') {
      canonical = `${origin}/page/${encodeURIComponent(activeView.slug)}`;
      const pol = getPolicyContent(activeView.slug);
      title = formatSeoTitle(pol.titleEn, brandName, 65);
      desc =
        truncateMetaText(pol.sections?.[0]?.bodyEn, 158) ||
        `${pol.titleEn} – Official portal information for ${brandName}.`;
      jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
          ...baseGraph,
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: pol.titleEn, item: canonical }
            ]
          }
        ]
      };
    } else if (activeView.type === 'admin' || activeView.type === 'admin-login') {
      robots = 'noindex, nofollow';
      canonical = `${origin}/${activeView.type}`;
      title = `Master Admin CMS | ${brandName}`;
      jsonLd = null;
    } else if (activeView.type === 'search') {
      robots = 'noindex, follow';
      canonical = `${origin}/`;
      title = `Search: ${activeView.query} | ${brandName}`;
      jsonLd = null;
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
    setMetaTag('meta[property="og:site_name"]', { property: 'og:site_name' }, brandName);
    setMetaTag('meta[property="og:locale"]', { property: 'og:locale' }, ogLocale);
    setMetaTag('meta[property="og:image"]', { property: 'og:image' }, ogImage);
    setMetaTag('meta[property="og:image:alt"]', { property: 'og:image:alt' }, ogImageAlt);
    setMetaTag('meta[property="og:image:width"]', { property: 'og:image:width' }, ogImageWidth);
    setMetaTag('meta[property="og:image:height"]', { property: 'og:image:height' }, ogImageHeight);
    setMetaTag('meta[property="article:published_time"]', { property: 'article:published_time' }, articlePublishedTime);
    setMetaTag('meta[property="article:modified_time"]', { property: 'article:modified_time' }, articleModifiedTime);
    setMetaTag('meta[name="twitter:card"]', { name: 'twitter:card' }, 'summary_large_image');
    setMetaTag('meta[name="twitter:title"]', { name: 'twitter:title' }, title);
    setMetaTag('meta[name="twitter:description"]', { name: 'twitter:description' }, desc);
    setMetaTag('meta[name="twitter:image"]', { name: 'twitter:image' }, ogImage);
    setMetaTag('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt' }, ogImageAlt);
    setDynamicJsonLd(jsonLd);
  }, [activeView, publishedCmsPosts, siteSettings]);

  const isAdminRoute = activeView.type === 'admin' || activeView.type === 'admin-login';
  const adminFallback = (
    <div className="min-h-[50vh] flex items-center justify-center p-8 text-slate-600">
      <Loader2 className="w-6 h-6 animate-spin text-[#0B235B]" />
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-x-clip transition-colors duration-200">
      <Header />
      {!isAdminRoute && posts.length > 0 && <BreakingTicker />}

      <main className="flex-1 w-full min-w-0">
        {activeView.type === 'home' && (
          <>
            <HeroBanner />
            <HomeSections />
          </>
        )}

        {(activeView.type === 'detail' || activeView.type === 'post') && (
          <PostDetailPage slug={activeView.slug} />
        )}

        {activeView.type === 'category' && (
          <CategoryView category={activeView.category} />
        )}

        {activeView.type === 'policy' && (
          <PolicyPageView pageType={activeView.slug as any} />
        )}

        {activeView.type === 'admin-login' && (
          <Suspense fallback={adminFallback}>
            <AdminLoginPage />
          </Suspense>
        )}

        {activeView.type === 'admin' && (
          <Suspense fallback={adminFallback}>
            <AdminDashboard />
          </Suspense>
        )}

        {activeView.type === 'search' && (
          <SearchResultsView initialQuery={activeView.query} />
        )}
      </main>

      {!isAdminRoute && <Footer />}

      {isSearchModalOpen && (
        <Suspense fallback={null}>
          <SearchModal />
        </Suspense>
      )}
      {isAgeCalcOpen && (
        <Suspense fallback={null}>
          <AgeCalculatorModal />
        </Suspense>
      )}
      {isSchemeFinderOpen && (
        <Suspense fallback={null}>
          <SchemeFinderModal />
        </Suspense>
      )}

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

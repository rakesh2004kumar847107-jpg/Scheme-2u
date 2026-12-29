import firebaseConfig from '../firebase-applet-config.json';
import { getCategoryById } from '../src/data/categories';
import { getTopicPage } from '../src/data/topicPages';
import { getPolicyContent } from '../src/data/policies';
import { SOCIAL_LINKS } from '../src/data/social';
import { isSafeHttpUrl } from '../src/types/cms';
import { extractRealKeywords, formatSeoTitle, truncateMetaText } from '../src/utils/seo';

interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

export interface ServerSeoPayload {
  title: string;
  description: string;
  canonical: string;
  robots: string;
  keywords?: string;
  ogType: 'website' | 'article';
  ogImage: string;
  ogImageAlt: string;
  ogImageWidth?: string;
  ogImageHeight?: string;
  ogLocale: string;
  articlePublishedTime?: string;
  articleModifiedTime?: string;
  jsonLd: Record<string, unknown> | null;
  statusCode?: number;
}

export const DEFAULT_BRAND_NAME = 'Scheme 2U';
export const DEFAULT_HOME_TITLE = 'Scheme 2U – Govt Jobs, Sarkari Yojana & Bihar Updates';
export const DEFAULT_HOME_DESCRIPTION =
  'Verified Government Jobs, Sarkari Yojana, Admit Cards, Results, Scholarships & Bihar and Central education updates in Hindi and English on Scheme 2U.';
const DEFAULT_OG_IMAGE_PATH = '/images/scheme2u-founder.png';

const STATIC_CATEGORY_SLUGS = [
  'latest-jobs',
  'bihar-jobs',
  'central-jobs',
  'admit-card',
  'results',
  'answer-key',
  'schemes',
  'bihar-yojana',
  'scholarships',
  'pms-scholarship',
  'nsp-scholarship',
  'kanya-utthan',
  'education',
  'bihar-board',
  'university',
  'lnmu',
  'deled',
  'admission',
  'agriculture',
  'farmer-schemes',
  'bihar',
  'central',
  'services',
  'aadhaar',
  'pan-card',
  'voter-id',
  'ration-card',
  'ayushman-bharat',
  'rtps',
  'e-shram'
];

const STATIC_POLICY_SLUGS = [
  'about-us',
  'contact-us',
  'privacy-policy',
  'disclaimer',
  'terms-and-conditions',
  'editorial-policy',
  'correction-policy',
  'cookie-policy',
  'dmca-policy',
  'faq',
  'sitemap'
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function safeJsonLdForHtml(payload: Record<string, unknown>): string {
  // Prevent closing </script> breakout inside JSON-LD
  return JSON.stringify(payload).replace(/</g, '\\u003c');
}

export function getBaseUrl(requestHost?: string, protocol?: string): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  if (requestHost) {
    const safeProto = protocol === 'http' ? 'http' : 'https';
    return `${safeProto}://${requestHost}`.replace(/\/+$/, '');
  }
  return 'https://scheme-2u.webscheme.workers.dev';
}

interface FirestoreRunQueryRow {
  document?: {
    fields?: {
      slug?: { stringValue?: string };
      titleEn?: { stringValue?: string };
      titleHi?: { stringValue?: string };
      shortSummaryEn?: { stringValue?: string };
      shortSummaryHi?: { stringValue?: string };
      seoTitle?: { stringValue?: string };
      seoDescription?: { stringValue?: string };
      focusKeywords?: { stringValue?: string };
      category?: { stringValue?: string };
      stateScope?: { stringValue?: string };
      organizationEn?: { stringValue?: string };
      organizationHi?: { stringValue?: string };
      featuredImageUrl?: { stringValue?: string };
      imageAltText?: { stringValue?: string };
      bannerWidth?: { integerValue?: string };
      bannerHeight?: { integerValue?: string };
      applicationLastDate?: { stringValue?: string };
      officialWebsiteUrl?: { stringValue?: string };
      updatedAt?: { timestampValue?: string; stringValue?: string };
      publishedAt?: { stringValue?: string; timestampValue?: string };
      tags?: { arrayValue?: { values?: Array<{ stringValue?: string }> } };
      faqs?: {
        arrayValue?: {
          values?: Array<{
            mapValue?: {
              fields?: {
                q?: { stringValue?: string };
                a?: { stringValue?: string };
              };
            };
          }>;
        };
      };
    };
  };
}

function getFirestoreQueryEndpoint(): string | null {
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId;
  if (!projectId || !dbId) return null;
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;
}

async function fetchPublicPublishedSlugs(maxUrls = 10000): Promise<{ slug: string; lastmod?: string }[]> {
  const endpoint = getFirestoreQueryEndpoint();
  if (!endpoint) return [];

  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId;
  const pageSize = 300;
  const seen = new Set<string>();
  const items: { slug: string; lastmod?: string }[] = [];
  let lastDocName: string | null = null;
  const maxPages = Math.ceil(maxUrls / pageSize);

  for (let page = 0; page < maxPages; page++) {
    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId: 'posts' }],
      where: {
        compositeFilter: {
          op: 'AND',
          filters: [
            {
              fieldFilter: {
                field: { fieldPath: 'publicationStatus' },
                op: 'EQUAL',
                value: { stringValue: 'published' }
              }
            },
            {
              fieldFilter: {
                field: { fieldPath: 'verificationStatus' },
                op: 'EQUAL',
                value: { stringValue: 'verified' }
              }
            }
          ]
        }
      },
      orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
      select: {
        fields: [{ fieldPath: 'slug' }, { fieldPath: 'updatedAt' }, { fieldPath: 'publishedAt' }]
      },
      limit: pageSize
    };

    if (lastDocName) {
      structuredQuery.startAt = {
        values: [{ referenceValue: lastDocName }],
        before: false
      };
    }

    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ structuredQuery }),
        signal: AbortSignal.timeout(6000)
      });
      if (!resp.ok) {
        // Fallback once without orderBy(__name__) if index/ordering is rejected on page 0
        if (page === 0) {
          const fallbackResp = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              structuredQuery: {
                from: [{ collectionId: 'posts' }],
                where: structuredQuery.where,
                select: structuredQuery.select,
                limit: 500
              }
            }),
            signal: AbortSignal.timeout(6000)
          });
          if (!fallbackResp.ok) break;
          const fallbackRows = (await fallbackResp.json()) as FirestoreRunQueryRow[];
          for (const row of fallbackRows) {
            const fields = row.document?.fields;
            const slug = fields?.slug?.stringValue?.trim();
            if (!slug || seen.has(slug)) continue;
            seen.add(slug);
            const ts =
              fields?.updatedAt?.timestampValue ||
              fields?.updatedAt?.stringValue ||
              fields?.publishedAt?.stringValue ||
              fields?.publishedAt?.timestampValue;
            items.push({ slug, lastmod: ts ? ts.split('T')[0] : undefined });
          }
        }
        break;
      }

      const rows = (await resp.json()) as Array<FirestoreRunQueryRow & { document?: { name?: string } }>;
      const docs = rows.filter((r) => r.document?.name);
      if (docs.length === 0) break;

      for (const row of docs) {
        const fields = row.document?.fields;
        const slug = fields?.slug?.stringValue?.trim();
        if (!slug || seen.has(slug)) continue;
        seen.add(slug);
        const ts =
          fields?.updatedAt?.timestampValue ||
          fields?.updatedAt?.stringValue ||
          fields?.publishedAt?.stringValue ||
          fields?.publishedAt?.timestampValue;
        items.push({
          slug,
          lastmod: ts ? ts.split('T')[0] : undefined
        });
      }

      const lastRow = docs[docs.length - 1];
      lastDocName =
        lastRow.document?.name ||
        (projectId && dbId ? null : null);

      if (docs.length < pageSize || !lastDocName || items.length >= maxUrls) break;
    } catch {
      break;
    }
  }

  return items;
}

export interface PublicPostSeoRecord {
  slug: string;
  titleEn: string;
  titleHi: string;
  shortSummaryEn: string;
  shortSummaryHi: string;
  seoTitle: string;
  seoDescription: string;
  focusKeywords: string;
  tags: string[];
  category: string;
  stateScope: string;
  organizationEn: string;
  featuredImageUrl: string;
  imageAltText: string;
  bannerWidth?: number;
  bannerHeight?: number;
  applicationLastDate: string;
  officialWebsiteUrl: string;
  publishedAt: string;
  updatedAt: string;
  faqs: Array<{ q: string; a: string }>;
}

export async function fetchPublicPostSeoBySlug(slug: string): Promise<PublicPostSeoRecord | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug || cleanSlug.length > 200) return null;
  const endpoint = getFirestoreQueryEndpoint();
  if (!endpoint) return null;

  const body = {
    structuredQuery: {
      from: [{ collectionId: 'posts' }],
      where: {
        compositeFilter: {
          op: 'AND',
          filters: [
            {
              fieldFilter: {
                field: { fieldPath: 'slug' },
                op: 'EQUAL',
                value: { stringValue: cleanSlug }
              }
            },
            {
              fieldFilter: {
                field: { fieldPath: 'publicationStatus' },
                op: 'EQUAL',
                value: { stringValue: 'published' }
              }
            },
            {
              fieldFilter: {
                field: { fieldPath: 'verificationStatus' },
                op: 'EQUAL',
                value: { stringValue: 'verified' }
              }
            }
          ]
        }
      },
      select: {
        fields: [
          { fieldPath: 'slug' },
          { fieldPath: 'titleEn' },
          { fieldPath: 'titleHi' },
          { fieldPath: 'shortSummaryEn' },
          { fieldPath: 'shortSummaryHi' },
          { fieldPath: 'seoTitle' },
          { fieldPath: 'seoDescription' },
          { fieldPath: 'focusKeywords' },
          { fieldPath: 'tags' },
          { fieldPath: 'category' },
          { fieldPath: 'stateScope' },
          { fieldPath: 'organizationEn' },
          { fieldPath: 'featuredImageUrl' },
          { fieldPath: 'imageAltText' },
          { fieldPath: 'bannerWidth' },
          { fieldPath: 'bannerHeight' },
          { fieldPath: 'applicationLastDate' },
          { fieldPath: 'officialWebsiteUrl' },
          { fieldPath: 'publishedAt' },
          { fieldPath: 'updatedAt' },
          { fieldPath: 'faqs' }
        ]
      },
      limit: 1
    }
  };

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4500)
    });
    if (!resp.ok) return null;
    const rows = (await resp.json()) as FirestoreRunQueryRow[];
    const fields = rows[0]?.document?.fields;
    if (!fields?.slug?.stringValue) return null;

    const tagValues = fields.tags?.arrayValue?.values || [];
    const tags = tagValues.map((v) => v.stringValue || '').filter(Boolean);

    const rawFaqValues = fields.faqs?.arrayValue?.values || [];
    const faqs = rawFaqValues
      .map((entry) => ({
        q: String(entry.mapValue?.fields?.q?.stringValue || '').trim(),
        a: String(entry.mapValue?.fields?.a?.stringValue || '').trim()
      }))
      .filter((f) => f.q && f.a)
      .slice(0, 12);

    return {
      slug: fields.slug.stringValue,
      titleEn: fields.titleEn?.stringValue || '',
      titleHi: fields.titleHi?.stringValue || '',
      shortSummaryEn: fields.shortSummaryEn?.stringValue || '',
      shortSummaryHi: fields.shortSummaryHi?.stringValue || '',
      seoTitle: fields.seoTitle?.stringValue || '',
      seoDescription: fields.seoDescription?.stringValue || '',
      focusKeywords: fields.focusKeywords?.stringValue || '',
      tags,
      category: fields.category?.stringValue || '',
      stateScope: fields.stateScope?.stringValue || '',
      organizationEn: fields.organizationEn?.stringValue || '',
      featuredImageUrl: fields.featuredImageUrl?.stringValue || '',
      imageAltText: fields.imageAltText?.stringValue || '',
      bannerWidth: fields.bannerWidth?.integerValue ? Number(fields.bannerWidth.integerValue) : undefined,
      bannerHeight: fields.bannerHeight?.integerValue ? Number(fields.bannerHeight.integerValue) : undefined,
      applicationLastDate: fields.applicationLastDate?.stringValue || '',
      officialWebsiteUrl: fields.officialWebsiteUrl?.stringValue || '',
      publishedAt: fields.publishedAt?.stringValue || fields.publishedAt?.timestampValue || '',
      updatedAt: fields.updatedAt?.timestampValue || fields.updatedAt?.stringValue || '',
      faqs
    };
  } catch {
    return null;
  }
}

function buildOrgAndWebSiteGraph(baseUrl: string): Record<string, unknown>[] {
  return [
    {
      '@type': 'Organization',
      '@id': `${baseUrl}/#organization`,
      name: DEFAULT_BRAND_NAME,
      alternateName: 'Scheme 2 U',
      url: `${baseUrl}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${baseUrl}${DEFAULT_OG_IMAGE_PATH}`,
        width: 1200,
        height: 1440
      },
      email: 'schemeofficialinfo@gmail.com',
      sameAs: [
        SOCIAL_LINKS.youtube.url,
        SOCIAL_LINKS.telegram.url,
        SOCIAL_LINKS.instagram.url,
        SOCIAL_LINKS.facebook.url,
        SOCIAL_LINKS.whatsapp.url
      ]
    },
    {
      '@type': 'WebSite',
      '@id': `${baseUrl}/#website`,
      name: DEFAULT_BRAND_NAME,
      url: `${baseUrl}/`,
      inLanguage: ['hi', 'en'],
      description: DEFAULT_HOME_DESCRIPTION,
      publisher: { '@id': `${baseUrl}/#organization` }
    }
  ];
}

export async function resolveServerSeoForPath(
  pathname: string,
  requestHost?: string,
  protocol?: string
): Promise<ServerSeoPayload> {
  const baseUrl = getBaseUrl(requestHost, protocol);
  const cleanPath = (pathname || '/').split('?')[0];
  const defaultImage = `${baseUrl}${DEFAULT_OG_IMAGE_PATH}`;

  const basePayload: ServerSeoPayload = {
    title: DEFAULT_HOME_TITLE,
    description: DEFAULT_HOME_DESCRIPTION,
    canonical: `${baseUrl}/`,
    robots: 'index, follow',
    ogType: 'website',
    ogImage: defaultImage,
    ogImageAlt: 'Scheme 2U – Government Schemes, Jobs & Education Updates',
    ogImageWidth: '1200',
    ogImageHeight: '1440',
    ogLocale: 'hi_IN',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': buildOrgAndWebSiteGraph(baseUrl)
    }
  };

  if (cleanPath === '/' || cleanPath === '') {
    return basePayload;
  }

  // Private / Admin / Search routes must never be indexed
  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/') || cleanPath === '/admin-login') {
    return {
      ...basePayload,
      title: `Master Admin CMS | ${DEFAULT_BRAND_NAME}`,
      canonical: `${baseUrl}${cleanPath}`,
      robots: 'noindex, nofollow',
      jsonLd: null
    };
  }

  if (cleanPath === '/search' || cleanPath.startsWith('/search/')) {
    return {
      ...basePayload,
      title: `Search Updates | ${DEFAULT_BRAND_NAME}`,
      canonical: `${baseUrl}/`,
      robots: 'noindex, follow',
      jsonLd: null
    };
  }

  // Public post detail route (/post/:slug)
  if (cleanPath.startsWith('/post/')) {
    const rawSlug = cleanPath.slice('/post/'.length).replace(/\/+$/, '');
    let slug = rawSlug;
    try {
      slug = decodeURIComponent(rawSlug);
    } catch {
      slug = rawSlug;
    }
    const post = await fetchPublicPostSeoBySlug(slug);
    if (!post) {
      return {
        ...basePayload,
        title: `Post Not Found | ${DEFAULT_BRAND_NAME}`,
        description: 'This update is not available, unpublished, or pending official verification.',
        canonical: `${baseUrl}/post/${encodeURIComponent(slug)}`,
        robots: 'noindex, nofollow',
        jsonLd: null,
        statusCode: 404
      };
    }

    const displayTitle = post.seoTitle || post.titleHi || post.titleEn || DEFAULT_BRAND_NAME;
    const title = formatSeoTitle(displayTitle, DEFAULT_BRAND_NAME, 70);
    const description =
      truncateMetaText(post.seoDescription || post.shortSummaryHi || post.shortSummaryEn, 158) ||
      DEFAULT_HOME_DESCRIPTION;
    const canonical = `${baseUrl}/post/${encodeURIComponent(post.slug)}`;
    const hasCustomImg = isSafeHttpUrl(post.featuredImageUrl);
    const ogImage = hasCustomImg ? post.featuredImageUrl : defaultImage;
    const ogImageAlt = post.imageAltText?.trim() || post.titleHi || post.titleEn || DEFAULT_BRAND_NAME;
    const datePublished = (post.publishedAt || post.updatedAt || '').split('T')[0] || undefined;
    const dateModified = (post.updatedAt || post.publishedAt || '').split('T')[0] || datePublished;
    const keywords = extractRealKeywords(post.focusKeywords, post.tags);
    const catInfo = getCategoryById(post.category as Parameters<typeof getCategoryById>[0]);
    const catLabel = catInfo?.labelEn || post.category || 'Updates';

    const graph: Record<string, unknown>[] = [
      ...buildOrgAndWebSiteGraph(baseUrl),
      {
        '@type': 'Article',
        headline: (post.titleHi || post.titleEn).slice(0, 110),
        description,
        image: ogImage,
        inLanguage: post.titleHi ? 'hi' : 'en',
        datePublished,
        dateModified,
        mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
        author: { '@id': `${baseUrl}/#organization` },
        publisher: { '@id': `${baseUrl}/#organization` }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: catLabel,
            item: `${baseUrl}/category/${encodeURIComponent(post.category)}`
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: post.titleHi || post.titleEn,
            item: canonical
          }
        ]
      }
    ];

    if (post.faqs && post.faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: post.faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.a
          }
        }))
      });
    }

    return {
      title,
      description,
      canonical,
      robots: 'index, follow',
      keywords: keywords || undefined,
      ogType: 'article',
      ogImage,
      ogImageAlt,
      ogImageWidth: hasCustomImg
        ? post.bannerWidth
          ? String(post.bannerWidth)
          : undefined
        : '1200',
      ogImageHeight: hasCustomImg
        ? post.bannerHeight
          ? String(post.bannerHeight)
          : undefined
        : '1440',
      ogLocale: post.titleHi ? 'hi_IN' : 'en_IN',
      articlePublishedTime: datePublished,
      articleModifiedTime: dateModified,
      jsonLd: { '@context': 'https://schema.org', '@graph': graph }
    };
  }

  // Public category / topic route (/category/:slug)
  if (cleanPath.startsWith('/category/')) {
    const rawCat = cleanPath.slice('/category/'.length).replace(/\/+$/, '');
    const catSlug = rawCat.toLowerCase();
    const topic = getTopicPage(catSlug as Parameters<typeof getTopicPage>[0]);
    const cat = getCategoryById(catSlug as Parameters<typeof getCategoryById>[0]);
    const label = topic?.titleEn || cat?.labelEn || catSlug;
    const description =
      truncateMetaText(topic?.descriptionEn || cat?.descriptionEn, 158) ||
      `Latest verified ${label} updates on ${DEFAULT_BRAND_NAME}.`;
    const canonical = `${baseUrl}/category/${encodeURIComponent(catSlug)}`;

    return {
      ...basePayload,
      title: formatSeoTitle(label, DEFAULT_BRAND_NAME, 65),
      description,
      canonical,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ...buildOrgAndWebSiteGraph(baseUrl),
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
              { '@type': 'ListItem', position: 2, name: label, item: canonical }
            ]
          }
        ]
      }
    };
  }

  // Public policy / info page (/page/:slug)
  if (cleanPath.startsWith('/page/')) {
    const rawPage = cleanPath.slice('/page/'.length).replace(/\/+$/, '');
    const pageSlug = rawPage.toLowerCase();
    const pol = getPolicyContent(pageSlug);
    const firstBody = pol.sections?.[0]?.bodyEn || '';
    const description =
      truncateMetaText(firstBody, 158) ||
      `${pol.titleEn} – Official portal information for ${DEFAULT_BRAND_NAME}.`;
    const canonical = `${baseUrl}/page/${encodeURIComponent(pageSlug)}`;

    return {
      ...basePayload,
      title: formatSeoTitle(pol.titleEn, DEFAULT_BRAND_NAME, 65),
      description,
      canonical,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ...buildOrgAndWebSiteGraph(baseUrl),
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
              { '@type': 'ListItem', position: 2, name: pol.titleEn, item: canonical }
            ]
          }
        ]
      }
    };
  }

  return basePayload;
}

export function injectSeoIntoHtml(html: string, seo: ServerSeoPayload): string {
  // Replace title
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(seo.title)}</title>`);

  // Strip existing managed tags to prevent duplicates
  out = out
    .replace(/<meta\s+name="description"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="keywords"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="robots"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:[^"]*"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="article:[^"]*"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="twitter:[^"]*"[^>]*>\s*/gi, '')
    .replace(/<script\s+id="scheme2u-dynamic-jsonld"[^>]*>[\s\S]*?<\/script>\s*/gi, '')
    .replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>\s*/gi, '');

  const tags: string[] = [
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`,
    ...(seo.keywords ? [`<meta name="keywords" content="${escapeHtmlAttr(seo.keywords)}" />`] : []),
    `<meta name="robots" content="${escapeHtmlAttr(seo.robots)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(seo.canonical)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta property="og:type" content="${escapeHtmlAttr(seo.ogType)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(seo.canonical)}" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(DEFAULT_BRAND_NAME)}" />`,
    `<meta property="og:locale" content="${escapeHtmlAttr(seo.ogLocale)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(seo.ogImageAlt)}" />`,
    ...(seo.ogImageWidth ? [`<meta property="og:image:width" content="${escapeHtmlAttr(seo.ogImageWidth)}" />`] : []),
    ...(seo.ogImageHeight ? [`<meta property="og:image:height" content="${escapeHtmlAttr(seo.ogImageHeight)}" />`] : []),
    ...(seo.articlePublishedTime
      ? [`<meta property="article:published_time" content="${escapeHtmlAttr(seo.articlePublishedTime)}" />`]
      : []),
    ...(seo.articleModifiedTime
      ? [`<meta property="article:modified_time" content="${escapeHtmlAttr(seo.articleModifiedTime)}" />`]
      : []),
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtmlAttr(seo.ogImageAlt)}" />`,
    ...(seo.jsonLd
      ? [`<script id="scheme2u-dynamic-jsonld" type="application/ld+json">${safeJsonLdForHtml(seo.jsonLd)}</script>`]
      : [])
  ];

  const injection = `    ${tags.join('\n    ')}\n`;
  if (out.includes('</head>')) {
    out = out.replace('</head>', `${injection}  </head>`);
  }
  return out;
}

export async function buildDynamicSitemapXml(requestHost?: string, protocol?: string): Promise<string> {
  const baseUrl = getBaseUrl(requestHost, protocol);
  const today = new Date().toISOString().split('T')[0];

  const entries: SitemapEntry[] = [
    { loc: `${baseUrl}/`, lastmod: today, changefreq: 'daily', priority: '1.0' }
  ];

  for (const cat of STATIC_CATEGORY_SLUGS) {
    entries.push({
      loc: `${baseUrl}/category/${encodeURIComponent(cat)}`,
      lastmod: today,
      changefreq: 'daily',
      priority: '0.8'
    });
  }

  const published = await fetchPublicPublishedSlugs();
  for (const item of published) {
    entries.push({
      loc: `${baseUrl}/post/${encodeURIComponent(item.slug)}`,
      lastmod: item.lastmod || today,
      changefreq: 'weekly',
      priority: '0.9'
    });
  }

  for (const pol of STATIC_POLICY_SLUGS) {
    entries.push({
      loc: `${baseUrl}/page/${encodeURIComponent(pol)}`,
      changefreq: 'monthly',
      priority: '0.4'
    });
  }

  const urlsXml = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${escapeXml(e.loc)}</loc>${
          e.lastmod ? `\n    <lastmod>${escapeXml(e.lastmod)}</lastmod>` : ''
        }\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
}

export function buildRobotsTxt(requestHost?: string, protocol?: string): string {
  const baseUrl = getBaseUrl(requestHost, protocol);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /admin-login',
    'Disallow: /search',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    ''
  ].join('\n');
}

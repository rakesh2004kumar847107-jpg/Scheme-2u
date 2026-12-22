import firebaseConfig from '../firebase-applet-config.json';

interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

const STATIC_CATEGORY_SLUGS = [
  'latest-jobs',
  'bihar-jobs',
  'central-jobs',
  'schemes',
  'bihar-yojana',
  'scholarships',
  'admit-card',
  'results',
  'answer-key',
  'admission',
  'education',
  'services'
];

const STATIC_POLICY_SLUGS = [
  'about-us',
  'contact-us',
  'privacy-policy',
  'disclaimer',
  'terms-and-conditions'
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getBaseUrl(requestHost?: string, protocol?: string): string {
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
      updatedAt?: { timestampValue?: string };
      publishedAt?: { stringValue?: string };
    };
  };
}

async function fetchPublicPublishedSlugs(): Promise<{ slug: string; lastmod?: string }[]> {
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId;
  if (!projectId || !dbId) return [];

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;
  const body = {
    structuredQuery: {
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
      select: {
        fields: [{ fieldPath: 'slug' }, { fieldPath: 'updatedAt' }, { fieldPath: 'publishedAt' }]
      },
      limit: 500
    }
  };

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6000)
    });
    if (!resp.ok) return [];
    const rows = (await resp.json()) as FirestoreRunQueryRow[];
    const items: { slug: string; lastmod?: string }[] = [];
    for (const row of rows) {
      const fields = row.document?.fields;
      const slug = fields?.slug?.stringValue;
      if (!slug) continue;
      const ts = fields?.updatedAt?.timestampValue || fields?.publishedAt?.stringValue;
      items.push({
        slug,
        lastmod: ts ? ts.split('T')[0] : undefined
      });
    }
    return items;
  } catch {
    return [];
  }
}

export async function buildDynamicSitemapXml(requestHost?: string, protocol?: string): Promise<string> {
  const baseUrl = getBaseUrl(requestHost, protocol);
  const today = new Date().toISOString().split('T')[0];

  const entries: SitemapEntry[] = [
    { loc: `${baseUrl}/`, lastmod: today, changefreq: 'daily', priority: '1.0' }
  ];

  for (const cat of STATIC_CATEGORY_SLUGS) {
    entries.push({
      loc: `${baseUrl}/#category/${encodeURIComponent(cat)}`,
      lastmod: today,
      changefreq: 'daily',
      priority: '0.8'
    });
  }

  const published = await fetchPublicPublishedSlugs();
  for (const item of published) {
    entries.push({
      loc: `${baseUrl}/#post/${encodeURIComponent(item.slug)}`,
      lastmod: item.lastmod || today,
      changefreq: 'weekly',
      priority: '0.9'
    });
  }

  for (const pol of STATIC_POLICY_SLUGS) {
    entries.push({
      loc: `${baseUrl}/#page/${encodeURIComponent(pol)}`,
      changefreq: 'monthly',
      priority: '0.3'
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
    'Disallow: /#admin',
    'Disallow: /#admin-login',
    'Disallow: /#search/',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    ''
  ].join('\n');
}

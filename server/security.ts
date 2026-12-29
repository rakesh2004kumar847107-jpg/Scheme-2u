import dns from 'dns/promises';
import net from 'net';
import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../firebase-applet-config.json';

export const BOOTSTRAP_ADMIN_EMAIL = 'rahulkumarhanumanji@gmail.com';

export interface AuthenticatedRequest extends Request {
  adminUser?: {
    uid: string;
    email: string;
    decoded: DecodedIdToken;
  };
}

// Initialize Firebase Admin SDK with projectId only — verifyIdToken() requires NO IAM roles
// and works across both Starter Tier and user-owned Firebase projects.
function getAdminAuth() {
  const app =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          projectId: firebaseConfig.projectId
        });
  return getAuth(app);
}

async function isUidInAdminUsersCollection(uid: string, callerIdToken: string): Promise<boolean> {
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId;
  if (!projectId || !dbId) return false;

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/adminUsers/${encodeURIComponent(uid)}`;
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${callerIdToken}`
      },
      signal: AbortSignal.timeout(5000)
    });
    if (!resp.ok) return false;
    const data = (await resp.json()) as { fields?: { role?: { stringValue?: string } } };
    return data?.fields?.role?.stringValue === 'master_admin';
  } catch {
    return false;
  }
}

export async function requireMasterAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to the Admin Dashboard.'
    });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({
      success: false,
      error: 'Missing authentication token.'
    });
    return;
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken);
    const rawEmail = decoded.email || '';
    const email = rawEmail.trim().toLowerCase();
    const isBootstrap = Boolean(decoded.email_verified && email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase());

    if (!isBootstrap) {
      const hasAdminRecord = await isUidInAdminUsersCollection(decoded.uid, idToken);
      if (!hasAdminRecord) {
        res.status(403).json({
          success: false,
          error: 'Access denied. Only authorized Master Admin accounts can perform this action.'
        });
        return;
      }
    }

    req.adminUser = {
      uid: decoded.uid,
      email: decoded.email || decoded.uid,
      decoded
    };
    next();
  } catch {
    res.status(401).json({
      success: false,
      error: 'Invalid or expired sign-in session. Please sign in again.'
    });
  }
}

const RULE_ALLOWED_POST_KEYS = new Set([
  'id', 'slug', 'titleEn', 'titleHi', 'shortSummaryEn', 'shortSummaryHi',
  'fullContentEn', 'fullContentHi', 'category', 'subcategory', 'stateScope',
  'year', 'featuredImageUrl', 'imageAltText', 'organizationEn', 'organizationHi',
  'postNameEn', 'postNameHi', 'advertisementNumber', 'totalVacancies',
  'salaryPayScale', 'applicationStartDate', 'applicationLastDate', 'examDate',
  'admitCardDate', 'resultDate', 'eligibility', 'ageLimit', 'applicationFee',
  'requiredDocuments', 'selectionProcess', 'howToApply', 'officialApplicationUrl',
  'officialPdfUrl', 'officialWebsiteUrl', 'importantInstructions',
  'officialSourceName', 'officialSourceUrl', 'lastVerifiedDate', 'verifiedBy',
  'verifiedByEmail', 'verificationStatus', 'publicationStatus', 'seoTitle',
  'seoDescription', 'focusKeywords', 'tags', 'faqs', 'sourceEvidence',
  'aiWarnings', 'aiGenerated', 'lastSourceCheckAt', 'sourceChangedFlag',
  'sourceChangeSummary', 'contentHash', 'editHistory', 'legacySourceId',
  'reviewFlags', 'publishedAt', 'createdBy', 'createdAt', 'updatedAt', 'updatedBy',
  'bannerWidth', 'bannerHeight', 'bannerStoragePath', 'bannerContentType',
  'bannerHeadlineHi', 'sourceUrls', 'author', 'excerpt'
]);

const RULE_REQUIRED_POST_KEYS = [
  'slug', 'titleEn', 'category', 'publicationStatus', 'verificationStatus',
  'createdBy', 'createdAt', 'updatedAt'
];

const RULE_STRING_MAX_LENGTHS: Record<string, number> = {
  id: 128, titleHi: 300, shortSummaryEn: 1000, shortSummaryHi: 1200,
  fullContentEn: 60000, fullContentHi: 60000, subcategory: 80, stateScope: 40,
  imageAltText: 240, organizationEn: 240, organizationHi: 300,
  postNameEn: 240, postNameHi: 300, advertisementNumber: 120,
  totalVacancies: 120, salaryPayScale: 200, applicationStartDate: 120,
  applicationLastDate: 120, examDate: 120, admitCardDate: 120, resultDate: 120,
  eligibility: 8000, ageLimit: 1000, applicationFee: 2000,
  requiredDocuments: 6000, selectionProcess: 4000, howToApply: 8000,
  importantInstructions: 6000, officialSourceName: 240, lastVerifiedDate: 60,
  verifiedBy: 128, verifiedByEmail: 254, seoTitle: 200, seoDescription: 400,
  focusKeywords: 500, lastSourceCheckAt: 60, sourceChangeSummary: 4000,
  contentHash: 128, legacySourceId: 160, publishedAt: 60, updatedBy: 128,
  bannerStoragePath: 300, bannerContentType: 60, bannerHeadlineHi: 200,
  author: 160, excerpt: 800
};

const RULE_URL_KEYS = new Set([
  'featuredImageUrl', 'officialApplicationUrl', 'officialPdfUrl',
  'officialWebsiteUrl', 'officialSourceUrl'
]);

const RULE_BOOL_KEYS = new Set(['aiGenerated', 'sourceChangedFlag']);

const RULE_LIST_MAX: Record<string, number> = {
  tags: 20, reviewFlags: 12, faqs: 12, sourceEvidence: 30, aiWarnings: 20, editHistory: 20, sourceUrls: 20
};

function checkDraftShapeLocally(raw: Record<string, unknown> | null): string[] {
  if (!raw || typeof raw !== 'object') return [];
  const issues: string[] = [];
  for (const key of Object.keys(raw)) {
    if (!RULE_ALLOWED_POST_KEYS.has(key)) issues.push(`extraKey:${key}`);
  }
  for (const key of RULE_REQUIRED_POST_KEYS) {
    if (key === 'createdAt' || key === 'updatedAt' || key === 'createdBy') continue;
    if (!(key in raw)) issues.push(`missingKey:${key}`);
  }
  if (typeof raw.slug !== 'string' || !/^[a-z0-9-]+$/.test(raw.slug) || raw.slug.length === 0 || raw.slug.length > 160) {
    issues.push('invalid:slug');
  }
  if (typeof raw.titleEn !== 'string' || raw.titleEn.length === 0 || raw.titleEn.length > 240) {
    issues.push('invalid:titleEn');
  }
  if (typeof raw.category !== 'string' || raw.category.length === 0 || raw.category.length > 60) {
    issues.push('invalid:category');
  }
  if (raw.year !== undefined && raw.year !== null) {
    if (typeof raw.year !== 'number' || !Number.isInteger(raw.year) || raw.year < 2000 || raw.year > 2100) {
      issues.push('invalid:year');
    }
  }
  for (const [k, max] of Object.entries(RULE_STRING_MAX_LENGTHS)) {
    const v = raw[k];
    if (v === undefined || v === null) continue;
    if (typeof v !== 'string') issues.push(`type:${k}`);
    else if (v.length > max) issues.push(`maxLen:${k}`);
  }
  for (const k of RULE_URL_KEYS) {
    const v = raw[k];
    if (v === undefined || v === null || v === '') continue;
    if (typeof v !== 'string' || v.length > 1000 || !/^https?:\/\/[^\s]+$/.test(v)) {
      issues.push(`url:${k}`);
    }
  }
  for (const k of RULE_BOOL_KEYS) {
    const v = raw[k];
    if (v !== undefined && v !== null && typeof v !== 'boolean') issues.push(`bool:${k}`);
  }
  for (const [k, max] of Object.entries(RULE_LIST_MAX)) {
    const v = raw[k];
    if (v === undefined) continue;
    if (!Array.isArray(v)) issues.push(`listType:${k}`);
    else if (v.length > max) issues.push(`listMax:${k}`);
  }
  return issues.slice(0, 12);
}

function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function extractSafeRestError(data: unknown): { status: string; message: string } {
  const errObj = (data as { error?: { status?: string; message?: string } })?.error;
  return {
    status: typeof errObj?.status === 'string' ? errObj.status : 'UNKNOWN',
    message: typeof errObj?.message === 'string' ? errObj.message.slice(0, 180) : ''
  };
}

export async function diagnoseDraftPermission(req: Request, res: Response): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, code: 'TOKEN_MISSING' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ success: false, code: 'TOKEN_MISSING' });
    return;
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await getAdminAuth().verifyIdToken(idToken);
  } catch {
    res.status(401).json({ success: false, code: 'TOKEN_INVALID' });
    return;
  }

  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId;
  const baseDocs = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents`;

  const rawEmail = typeof decoded.email === 'string' ? decoded.email : '';
  const normalizedEmail = rawEmail.trim().toLowerCase();
  const signInProvider = String(decoded.firebase?.sign_in_provider || 'unknown');
  const emailPresent = Boolean(rawEmail);
  const emailVerified = Boolean(decoded.email_verified);
  const emailMatchesBootstrap = normalizedEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const emailHadWhitespaceOrCaseDiff = rawEmail !== normalizedEmail;

  // 1. Check /adminUsers/{uid} using caller's own token
  let adminUserDocStatus = 0;
  let adminUserDocExists = false;
  let adminUserRole: 'master_admin' | 'other' | 'missing' | 'unreadable' = 'unreadable';
  try {
    const resp = await fetch(`${baseDocs}/adminUsers/${encodeURIComponent(decoded.uid)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(5000)
    });
    adminUserDocStatus = resp.status;
    if (resp.status === 200) {
      adminUserDocExists = true;
      const body = (await resp.json()) as { fields?: { role?: { stringValue?: string } } };
      const role = body?.fields?.role?.stringValue || '';
      adminUserRole = role === 'master_admin' ? 'master_admin' : role ? 'other' : 'missing';
    } else if (resp.status === 404) {
      adminUserRole = 'missing';
    }
  } catch {
    adminUserDocStatus = -1;
  }

  // 2. Check unfiltered admin list on /posts using caller's own token
  let postsAdminListStatus = 0;
  let postsAdminListAllowed = false;
  let postsAdminListErrorStatus = '';
  try {
    const resp = await fetch(`${baseDocs}:runQuery`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'posts' }],
          limit: 1
        }
      }),
      signal: AbortSignal.timeout(5000)
    });
    postsAdminListStatus = resp.status;
    postsAdminListAllowed = resp.status === 200;
    if (!resp.ok) {
      const errData = await resp.json().catch(() => null);
      postsAdminListErrorStatus = extractSafeRestError(errData).status;
    }
  } catch {
    postsAdminListStatus = -1;
  }

  // 3. Test minimal draft create via :commit (immediately deleted if allowed)
  const probeId = `diag-min-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  let minimalCreateStatus = 0;
  let minimalCreateAllowed = false;
  let minimalCreateError = '';
  try {
    const resp = await fetch(`${baseDocs}:commit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: `projects/${projectId}/databases/${dbId}/documents/posts/${probeId}`,
              fields: {
                slug: { stringValue: probeId },
                titleEn: { stringValue: 'Permission Diagnostic Probe' },
                category: { stringValue: 'jobs' },
                publicationStatus: { stringValue: 'draft' },
                verificationStatus: { stringValue: 'unverified' },
                createdBy: { stringValue: decoded.uid }
              }
            },
            updateTransforms: [
              { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
            ],
            currentDocument: { exists: false }
          }
        ]
      }),
      signal: AbortSignal.timeout(5000)
    });
    minimalCreateStatus = resp.status;
    minimalCreateAllowed = resp.status === 200;
    if (minimalCreateAllowed) {
      await fetch(`${baseDocs}/posts/${encodeURIComponent(probeId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
        signal: AbortSignal.timeout(5000)
      }).catch(() => {});
    } else {
      const errData = await resp.json().catch(() => null);
      const parsed = extractSafeRestError(errData);
      minimalCreateError = `${parsed.status}${parsed.message ? `: ${parsed.message}` : ''}`;
    }
  } catch {
    minimalCreateStatus = -1;
  }

  // 4. Local rule-shape check on the draft payload (without logging content or PII)
  const rawPayload =
    req.body && typeof req.body === 'object' && req.body.draftPayload && typeof req.body.draftPayload === 'object'
      ? (req.body.draftPayload as Record<string, unknown>)
      : null;
  const localRuleIssues = checkDraftShapeLocally(rawPayload);

  // 5. If minimal create succeeded and a full payload was supplied, test full payload create directly (and delete immediately)
  let fullCreateStatus = 0;
  let fullCreateAllowed: boolean | null = null;
  let fullCreateError = '';
  if (minimalCreateAllowed && rawPayload) {
    const fullProbeId = `diag-full-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawPayload)) {
      if (k === 'createdAt' || k === 'updatedAt' || v === undefined) continue;
      if (k === 'id') {
        fields[k] = { stringValue: fullProbeId };
      } else if (k === 'createdBy' || k === 'updatedBy') {
        fields[k] = { stringValue: decoded.uid };
      } else {
        fields[k] = toFirestoreValue(v);
      }
    }
    fields.createdBy = { stringValue: decoded.uid };
    fields.updatedBy = { stringValue: decoded.uid };
    fields.publicationStatus = { stringValue: 'draft' };
    fields.verificationStatus = { stringValue: 'unverified' };

    try {
      const resp = await fetch(`${baseDocs}:commit`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          writes: [
            {
              update: {
                name: `projects/${projectId}/databases/${dbId}/documents/posts/${fullProbeId}`,
                fields
              },
              updateTransforms: [
                { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
              ],
              currentDocument: { exists: false }
            }
          ]
        }),
        signal: AbortSignal.timeout(7000)
      });
      fullCreateStatus = resp.status;
      fullCreateAllowed = resp.status === 200;
      if (fullCreateAllowed) {
        await fetch(`${baseDocs}/posts/${encodeURIComponent(fullProbeId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${idToken}` },
          signal: AbortSignal.timeout(5000)
        }).catch(() => {});
      } else {
        const errData = await resp.json().catch(() => null);
        const parsed = extractSafeRestError(errData);
        fullCreateError = `${parsed.status}${parsed.message ? `: ${parsed.message}` : ''}`;
      }
    } catch {
      fullCreateStatus = -1;
    }
  }

  // Classify exact diagnostic code (no PII ever exposed)
  let code = 'UNKNOWN';
  if (!emailPresent || !emailVerified) {
    code = 'EMAIL_NOT_VERIFIED';
  } else if (!emailMatchesBootstrap && !adminUserDocExists) {
    code = 'NOT_ADMIN_ACCOUNT';
  } else if (!emailMatchesBootstrap && adminUserRole !== 'master_admin') {
    code = 'ADMIN_ROLE_MISMATCH';
  } else if (!postsAdminListAllowed) {
    code = 'ADMIN_LIST_DENIED';
  } else if (!minimalCreateAllowed) {
    code = 'MINIMAL_CREATE_DENIED';
  } else if (fullCreateAllowed === false) {
    code = 'FULL_PAYLOAD_REJECTED';
  } else if (minimalCreateAllowed && (fullCreateAllowed === true || fullCreateAllowed === null)) {
    code = 'PERMISSIONS_OK';
  }

  const safeSummary = {
    code,
    signInProvider,
    emailPresent,
    emailVerified,
    emailMatchesBootstrap,
    emailHadWhitespaceOrCaseDiff,
    adminUserDocStatus,
    adminUserDocExists,
    adminUserRole,
    postsAdminListStatus,
    postsAdminListAllowed,
    postsAdminListErrorStatus,
    minimalCreateStatus,
    minimalCreateAllowed,
    minimalCreateError,
    fullCreateStatus,
    fullCreateAllowed,
    fullCreateError,
    localRuleIssues
  };

  // Safe server-side diagnostic log (NO UID, NO email, NO token, NO article content)
  console.info('[Draft Permission Diagnosis]', safeSummary);

  res.json({
    success: true,
    diagnosis: safeSummary
  });
}

// --- SSRF & Private Network Protection ---

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isBlockedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::' || lower === '::1') return true;
  // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1
  if (lower.startsWith('::ffff:')) {
    const v4 = lower.slice('::ffff:'.length);
    if (net.isIPv4(v4)) return isBlockedIpv4(v4);
    return true;
  }
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // Unique local fc00::/7
  if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
    return true; // Link-local fe80::/10
  }
  if (lower.startsWith('ff')) return true; // Multicast
  return false;
}

export function isBlockedIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isBlockedIpv4(ip);
  if (family === 6) return isBlockedIpv6(ip);
  return true;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '0.0.0.0'
]);

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new Error('URL is required.');
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length > 1000) {
    throw new Error('URL is too long.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid URL format. Please enter a full URL starting with https:// or http://.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// URLs are allowed.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname) {
    throw new Error('URL hostname is missing.');
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Access to local or internal network addresses is blocked.');
  }

  // Direct IP literal check
  if (net.isIP(hostname) !== 0) {
    if (isBlockedIp(hostname)) {
      throw new Error('Access to private, loopback, or reserved IP addresses is blocked.');
    }
    return parsed;
  }

  // Resolve DNS records and verify every resolved IP is public
  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`Could not resolve domain "${hostname}". Please check the official URL and try again.`);
  }

  if (!records || records.length === 0) {
    throw new Error(`Domain "${hostname}" did not resolve to any reachable address.`);
  }

  for (const rec of records) {
    if (isBlockedIp(rec.address)) {
      throw new Error('Target domain resolves to a restricted private or internal network address.');
    }
  }

  return parsed;
}

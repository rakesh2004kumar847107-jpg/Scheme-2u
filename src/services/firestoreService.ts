import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  documentId,
  writeBatch,
  serverTimestamp,
  type QueryDocumentSnapshot,
  type DocumentData
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_UID } from '../firebase';
import {
  CmsPost,
  CmsImportantLinkEntry,
  PublicationStatus,
  SiteSettings,
  ActivityLog,
  SourceEvidenceItem,
  PostFaqItem,
  PostEditHistoryItem,
  isSafeHttpUrl,
  isPdfLinkEntry,
  generateSafeLinkId,
  slugify,
  formatFirestoreDate,
  isPostDateExpired
} from '../types/cms';
import {
  SmartReviewClassification,
  SourceChecklistMap,
  buildClassificationPatch,
  classifyCmsPost,
  extractChecklistFromPost,
  getMissingVerificationChecks,
  auditPostsForRetryVerification
} from './smartVerifyService';
import { SOCIAL_LINKS } from '../data/social';
import { extractLifecycleStage } from '../utils/postStructure';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  websiteName: 'SCHEME 2U',
  tagline: 'Bihar First - All India Second',
  logoUrl: '',
  homepageAnnouncement: '',
  youtubeUrl: SOCIAL_LINKS.youtube.url,
  telegramUrl: SOCIAL_LINKS.telegram.url,
  whatsappUrl: SOCIAL_LINKS.whatsapp.url,
  instagramUrl: SOCIAL_LINKS.instagram.url,
  facebookUrl: SOCIAL_LINKS.facebook.url,
  contactEmail: 'schemeofficialinfo@gmail.com',
  footerText:
    'Scheme 2U is an independent informational portal and is not affiliated with any government authority or ministry. Always verify details directly on the respective official .gov.in / .nic.in portal before applying.'
};

function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeOptionalUrl(val?: string | null): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return '';
  if (!isSafeHttpUrl(trimmed)) return '';
  try {
    const normalized = new URL(trimmed).href;
    if (normalized.length > 1000 || /\s/.test(normalized)) return '';
    return normalized;
  } catch {
    return '';
  }
}

export function getSafeFirestoreErrorMessage(
  err: unknown,
  context: 'save-draft' | 'general' = 'general'
): string {
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  let innerError = rawMessage;
  try {
    const parsed = JSON.parse(rawMessage) as { error?: unknown };
    if (parsed && typeof parsed.error === 'string') {
      innerError = parsed.error;
    }
  } catch {
    // plain error string
  }

  const lower = innerError.toLowerCase();

  if (
    lower.includes('sign-in required') ||
    lower.includes('unauthenticated') ||
    lower.includes('auth/user-token-expired') ||
    lower.includes('not signed in')
  ) {
    return 'ड्राफ्ट सेव करने के लिए कृपया अपने अधिकृत एडमिन खाते से फिर से लॉगिन करें।';
  }

  if (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied') ||
    lower.includes('permission_denied') ||
    lower.includes('insufficient permissions')
  ) {
    return 'आपके खाते के लिए ड्राफ्ट सेव करने की Admin permission उपलब्ध नहीं है, या Firestore सुरक्षा नियम इस अनुरोध को रोक रहे हैं। कृपया अधिकृत Master Admin खाते से लॉगिन करके फिर प्रयास करें।';
  }

  if (lower.includes('quota exceeded') || lower.includes('resource-exhausted')) {
    return 'Firestore की दैनिक उपयोग सीमा समाप्त हो गई है। कृपया कल (Midnight Pacific के बाद) पुनः प्रयास करें।';
  }

  if (lower.includes('post title is required')) {
    return 'ड्राफ्ट सेव करने के लिए पोस्ट का शीर्षक (Title) आवश्यक है।';
  }

  if (lower.includes('must be manually verified')) {
    return 'पब्लिश करने से पहले पोस्ट को एडमिन द्वारा मैन्युअली Verify करना अनिवार्य है।';
  }

  if (lower.includes('valid official source url')) {
    return 'पब्लिश करने से पहले मान्य आधिकारिक स्रोत URL (https://...) आवश्यक है।';
  }

  if (
    lower.includes('offline') ||
    lower.includes('unavailable') ||
    lower.includes('network') ||
    lower.includes('failed to fetch')
  ) {
    return 'Firestore सर्वर से कनेक्शन नहीं हो पाया। कृपया इंटरनेट कनेक्शन जाँचकर पुनः प्रयास करें।';
  }

  return context === 'save-draft'
    ? 'ड्राफ्ट Firestore में सेव नहीं हो सका। कृपया एडमिन लॉगिन और नेटवर्क जाँचकर पुनः प्रयास करें।'
    : 'यह कार्य पूरा नहीं हो सका। कृपया थोड़ी देर बाद पुनः प्रयास करें।';
}

export async function runDraftPermissionDiagnosis(
  draftInput?: Partial<CmsPost>
): Promise<{ code: string; messageHi: string }> {
  const user = auth.currentUser;
  if (!user) {
    return {
      code: 'NO_AUTH_USER',
      messageHi: 'ड्राफ्ट सेव करने के लिए आपका लॉगिन सत्र सक्रिय नहीं है। कृपया फिर से एडमिन लॉगिन करें। (कोड: NO_AUTH_USER)'
    };
  }
  try {
    const idToken = await user.getIdToken();
    const validatedPayload = draftInput ? buildValidatedPostPayload(draftInput) : null;
    const safeCopy: Record<string, unknown> | null = validatedPayload
      ? { ...validatedPayload }
      : null;
    if (safeCopy) {
      delete safeCopy.createdAt;
      delete safeCopy.updatedAt;
    }

    const resp = await fetch('/api/admin/diagnose-draft-permission', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ draftPayload: safeCopy })
    });

    if (!resp.ok) {
      return {
        code: `DIAG_HTTP_${resp.status}`,
        messageHi:
          resp.status === 401
            ? 'आपका लॉगिन सत्र समाप्त या अमान्य हो गया है। कृपया फिर से एडमिन लॉगिन करें। (कोड: TOKEN_INVALID)'
            : 'आपके खाते के लिए ड्राफ्ट सेव करने की Admin permission उपलब्ध नहीं है। (कोड: DIAG_FAILED)'
      };
    }

    const data = (await resp.json()) as {
      diagnosis?: {
        code?: string;
        emailVerified?: boolean;
        emailMatchesBootstrap?: boolean;
        adminUserDocExists?: boolean;
        adminUserRole?: string;
        postsAdminListStatus?: number;
        postsAdminListAllowed?: boolean;
        minimalCreateStatus?: number;
        minimalCreateAllowed?: boolean;
        minimalCreateError?: string;
        fullCreateStatus?: number;
        fullCreateAllowed?: boolean | null;
        fullCreateError?: string;
        localRuleIssues?: string[];
      };
    };

    const diag = data?.diagnosis;
    const code = diag?.code || 'UNKNOWN';
    const issues = Array.isArray(diag?.localRuleIssues) ? diag.localRuleIssues : [];

    switch (code) {
      case 'EMAIL_NOT_VERIFIED':
        return {
          code,
          messageHi: 'आपके Google खाते का ईमेल सत्यापित (email_verified) नहीं है। कृपया सत्यापित Google खाते से लॉगिन करें। (कोड: EMAIL_NOT_VERIFIED)'
        };
      case 'NOT_ADMIN_ACCOUNT':
        return {
          code,
          messageHi: 'आपके खाते के लिए adminUsers अनुमति रिकॉर्ड मौजूद नहीं है, इसलिए Admin permission उपलब्ध नहीं है। (कोड: NOT_ADMIN_ACCOUNT)'
        };
      case 'ADMIN_ROLE_MISMATCH':
        return {
          code,
          messageHi: "आपके adminUsers रिकॉर्ड में role 'master_admin' नहीं है। (कोड: ADMIN_ROLE_MISMATCH)"
        };
      case 'ADMIN_LIST_DENIED':
        return {
          code,
          messageHi: `Admin पहचान मिली (${diag?.emailMatchesBootstrap ? 'Bootstrap' : 'adminUsers'}), लेकिन Firestore Rules ने posts की Admin जाँच रोकी है। (कोड: ADMIN_LIST_DENIED | HTTP ${diag?.postsAdminListStatus || '?'})`
        };
      case 'MINIMAL_CREATE_DENIED': {
        const detail = diag?.minimalCreateError ? ` | ${diag.minimalCreateError}` : '';
        return {
          code,
          messageHi: `Admin पहचान और posts read सही हैं, लेकिन न्यूनतम ड्राफ्ट लेखन भी Firestore Rules द्वारा रोका गया। (कोड: MINIMAL_CREATE_DENIED | HTTP ${diag?.minimalCreateStatus || '?'}${detail})`
        };
      }
      case 'FULL_PAYLOAD_REJECTED': {
        const hint = issues.length > 0 ? ` [${issues.join(', ')}]` : '';
        const detail = diag?.fullCreateError ? ` | ${diag.fullCreateError}` : '';
        return {
          code,
          messageHi: `आपकी Master Admin permission बिल्कुल सही काम कर रही है! केवल पूरे AI ड्राफ्ट के किसी फ़ील्ड या नियम जाँच के कारण सेव रुका है${hint}। (कोड: FULL_PAYLOAD_REJECTED | HTTP ${diag?.fullCreateStatus || '?'}${detail})`
        };
      }
      case 'PERMISSIONS_OK':
        return {
          code,
          messageHi: 'लाइव Firestore Permission जाँच सफल रही — न्यूनतम और पूर्ण ड्राफ्ट दोनों की अनुमति है। कृपया Save Draft दोबारा प्रयास करें। (कोड: PERMISSIONS_OK)'
        };
      default:
        return {
          code,
          messageHi: `आपके खाते के लिए ड्राफ्ट सेव की अनुमति नहीं मिल सकी। (कोड: ${code})`
        };
    }
  } catch {
    return {
      code: 'DIAG_UNAVAILABLE',
      messageHi: 'आपके खाते के लिए ड्राफ्ट सेव करने की Admin permission उपलब्ध नहीं है, या Firestore सुरक्षा नियम इसे रोक रहे हैं।'
    };
  }
}

function makeDocIdFromSlug(slug: string): string {
  const safe = slugify(slug).slice(0, 96);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${safe}-${rand}`.replace(/[^a-zA-Z0-9._-]/g, '-');
}

export async function checkIsMasterAdmin(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  const normalizedEmail = (email || '').trim().toLowerCase();
  const isBootstrapUid = uid === BOOTSTRAP_ADMIN_UID;
  const isBootstrapVerifiedEmail =
    Boolean(emailVerified) && normalizedEmail === BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
  if (isBootstrapUid || isBootstrapVerifiedEmail) {
    try {
      const adminRef = doc(db, 'adminUsers', uid);
      const existing = await getDoc(adminRef);
      if (!existing.exists()) {
        await setDoc(adminRef, {
          uid,
          email: normalizedEmail,
          displayName: sanitizeString(auth.currentUser?.displayName || 'Master Admin', 120) || 'Master Admin',
          role: 'master_admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
    } catch {
      // Rules still allow bootstrap verified email even if sync fails
    }
    return true;
  }

  try {
    const snap = await getDoc(doc(db, 'adminUsers', uid));
    return snap.exists() && snap.data()?.role === 'master_admin';
  } catch {
    return false;
  }
}

export interface PaginatedPostsResult {
  posts: CmsPost[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export interface ExistingPostIndex {
  ids: Set<string>;
  publishedIds: Set<string>;
  slugs: Set<string>;
  legacySourceIds: Set<string>;
  contentHashes: Set<string>;
  /** Normalized officialSourceUrl|titleEn pairs for safe duplicate matching */
  sourceTitleKeys: Set<string>;
  /** Normalized advertisementNumber|category|lifecycleStage keys so genuine follow-up updates stay allowed */
  noticeStageKeys?: Set<string>;
  totalScanned: number;
}

export function normalizeDuplicateTitleKey(sourceUrl: string | undefined, title: string | undefined): string {
  const cleanUrl = (sourceUrl || '').trim().toLowerCase().replace(/\/+$/, '');
  const cleanTitle = (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .trim();
  if (!cleanUrl || !cleanTitle) return '';
  return `${cleanUrl}|${cleanTitle}`;
}

/**
 * Produces a duplicate key combining notice/advertisement number, category family,
 * and lifecycle stage. Two posts with the SAME notice number & SAME stage are duplicates;
 * two posts with the SAME notice number but DIFFERENT stages (e.g., Notification vs Admit Card
 * vs Result vs DV vs Payment vs Corrigendum) are allowed as genuine follow-up updates.
 */
export function normalizeNoticeStageKey(
  advertisementNumber: string | undefined,
  category: string | undefined,
  titleOrStage: string | undefined
): string {
  const cleanNotice = (advertisementNumber || '')
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, '')
    .trim();
  if (!cleanNotice || cleanNotice.length < 4) return '';
  // Skip generic session-only strings like "2026", "2026-27", "session2026"
  if (/^(?:session|year)?20\d{2}(?:20?\d{2})?$/.test(cleanNotice)) return '';
  const cleanCat = (category || '').toLowerCase().trim() || 'general';
  const stage = extractLifecycleStage(titleOrStage);
  return `${cleanNotice}|${cleanCat}|${stage}`;
}

export async function fetchPublishedPostsPage(
  pageSize = 36,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedPostsResult> {
  const safeSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  try {
    const constraints = [
      where('publicationStatus', '==', 'published'),
      where('verificationStatus', '==', 'verified'),
      orderBy('updatedAt', 'desc'),
      orderBy(documentId(), 'desc'),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(safeSize + 1)
    ];
    const q = query(collection(db, 'posts'), ...constraints);
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > safeSize;
    const pageDocs = hasMore ? snap.docs.slice(0, safeSize) : snap.docs;
    const posts = pageDocs
      .map((d) => ({ ...(d.data() as Omit<CmsPost, 'id'>), id: d.id }))
      .filter((p) => !isPostDateExpired(p.applicationLastDate));
    return {
      posts,
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore
    };
  } catch {
    // Fallback if updatedAt + __name__ composite index is not deployed yet
    try {
      const constraints = [
        where('publicationStatus', '==', 'published'),
        where('verificationStatus', '==', 'verified'),
        orderBy('updatedAt', 'desc'),
        ...(cursor ? [startAfter(cursor)] : []),
        limit(safeSize + 1)
      ];
      const qFallback = query(collection(db, 'posts'), ...constraints);
      const snap = await getDocs(qFallback);
      const hasMore = snap.docs.length > safeSize;
      const pageDocs = hasMore ? snap.docs.slice(0, safeSize) : snap.docs;
      const posts = pageDocs
        .map((d) => ({ ...(d.data() as Omit<CmsPost, 'id'>), id: d.id }))
        .filter((p) => !isPostDateExpired(p.applicationLastDate));
      return {
        posts,
        lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
        hasMore
      };
    } catch {
      try {
        const qSimple = query(
          collection(db, 'posts'),
          where('publicationStatus', '==', 'published'),
          where('verificationStatus', '==', 'verified'),
          limit(safeSize)
        );
        const snap = await getDocs(qSimple);
        const posts = snap.docs
          .map((d) => ({ ...(d.data() as Omit<CmsPost, 'id'>), id: d.id }))
          .filter((p) => !isPostDateExpired(p.applicationLastDate))
          .sort((a, b) => formatFirestoreDate(b.updatedAt).localeCompare(formatFirestoreDate(a.updatedAt)));
        return { posts, lastDoc: null, hasMore: false };
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, 'posts');
      }
    }
  }
}

export async function fetchPublishedPosts(maxLimit = 36): Promise<CmsPost[]> {
  const result = await fetchPublishedPostsPage(maxLimit, null);
  return result.posts;
}

export async function fetchPublishedPostBySlug(slug: string): Promise<CmsPost | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug || cleanSlug.length > 160) return null;
  try {
    const q = query(
      collection(db, 'posts'),
      where('slug', '==', cleanSlug),
      where('publicationStatus', '==', 'published'),
      where('verificationStatus', '==', 'verified'),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { ...(d.data() as Omit<CmsPost, 'id'>), id: d.id };
  } catch (err) {
    console.warn('Direct post lookup by slug failed:', err);
    return null;
  }
}

export async function fetchAllAdminPostsPage(
  pageSize = 50,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedPostsResult> {
  const safeSize = Math.max(1, Math.min(200, Math.floor(pageSize)));
  try {
    const constraints = [
      orderBy('updatedAt', 'desc'),
      orderBy(documentId(), 'desc'),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(safeSize + 1)
    ];
    const q = query(collection(db, 'posts'), ...constraints);
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > safeSize;
    const pageDocs = hasMore ? snap.docs.slice(0, safeSize) : snap.docs;
    const posts = pageDocs.map((d) => ({ ...(d.data() as Omit<CmsPost, 'id'>), id: d.id }));
    return {
      posts,
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore
    };
  } catch {
    try {
      const constraints = [
        orderBy('updatedAt', 'desc'),
        ...(cursor ? [startAfter(cursor)] : []),
        limit(safeSize + 1)
      ];
      const qFallback = query(collection(db, 'posts'), ...constraints);
      const snap = await getDocs(qFallback);
      const hasMore = snap.docs.length > safeSize;
      const pageDocs = hasMore ? snap.docs.slice(0, safeSize) : snap.docs;
      const posts = pageDocs.map((d) => ({ ...(d.data() as Omit<CmsPost, 'id'>), id: d.id }));
      return {
        posts,
        lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
        hasMore
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'posts');
    }
  }
}

export async function fetchAllAdminPosts(maxLimit = 100): Promise<CmsPost[]> {
  const result = await fetchAllAdminPostsPage(maxLimit, null);
  return result.posts;
}

export async function fetchExistingPostIndex(maxScan = 5000): Promise<ExistingPostIndex> {
  if (!auth.currentUser) {
    throw new Error('Master Admin sign-in required.');
  }
  const index: ExistingPostIndex = {
    ids: new Set(),
    publishedIds: new Set(),
    slugs: new Set(),
    legacySourceIds: new Set(),
    contentHashes: new Set(),
    sourceTitleKeys: new Set(),
    noticeStageKeys: new Set(),
    totalScanned: 0
  };
  const pageSize = 200;
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  const maxPages = Math.ceil(maxScan / pageSize);

  for (let page = 0; page < maxPages; page++) {
    const constraints = [
      orderBy(documentId(), 'asc'),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageSize)
    ];
    let snap;
    try {
      snap = await getDocs(query(collection(db, 'posts'), ...constraints));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'posts');
    }
    if (snap.empty) break;

    for (const d of snap.docs) {
      const data = d.data() as Partial<CmsPost>;
      index.ids.add(d.id);
      if (data.publicationStatus === 'published') index.publishedIds.add(d.id);
      if (typeof data.slug === 'string' && data.slug.trim()) index.slugs.add(data.slug.trim().toLowerCase());
      if (typeof data.legacySourceId === 'string' && data.legacySourceId.trim()) {
        index.legacySourceIds.add(data.legacySourceId.trim());
      }
      if (typeof data.contentHash === 'string' && data.contentHash.trim()) {
        index.contentHashes.add(data.contentHash.trim().toLowerCase());
      }
      const key = normalizeDuplicateTitleKey(data.officialSourceUrl, data.titleEn || data.titleHi);
      if (key) index.sourceTitleKeys.add(key);
      const noticeKey = normalizeNoticeStageKey(
        data.advertisementNumber,
        data.category,
        `${data.subcategory || ''} ${data.titleEn || ''} ${data.titleHi || ''}`
      );
      if (noticeKey) index.noticeStageKeys?.add(noticeKey);
      index.totalScanned += 1;
    }

    cursor = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < pageSize || index.totalScanned >= maxScan) break;
  }

  return index;
}

export async function writeBulkDraftBatch(
  items: { id: string; input: Partial<CmsPost> }[],
  batchLabel: string
): Promise<string[]> {
  if (!auth.currentUser) {
    throw new Error('Master Admin sign-in required.');
  }
  if (items.length === 0) return [];
  if (items.length > 25) {
    throw new Error('Bulk batch size cannot exceed 25 documents per commit.');
  }

  const batch = writeBatch(db);
  const writtenIds: string[] = [];

  for (const item of items) {
    // STRICT DRAFT-ONLY SECURITY LOCK: always override status & verification
    const lockedInput: Partial<CmsPost> = {
      ...item.input,
      id: item.id,
      publicationStatus: 'draft',
      verificationStatus: 'unverified',
      verifiedBy: '',
      verifiedByEmail: '',
      lastVerifiedDate: '',
      publishedAt: '',
      sourceEvidence: Array.isArray(item.input.sourceEvidence)
        ? item.input.sourceEvidence.map((ev) => ({
            ...ev,
            status: ev.status === 'verified' ? 'unverified' : ev.status
          }))
        : []
    };
    const payload = buildValidatedPostPayload(lockedInput);
    payload.publicationStatus = 'draft';
    payload.verificationStatus = 'unverified';
    payload.verifiedBy = '';
    payload.verifiedByEmail = '';
    payload.lastVerifiedDate = '';
    payload.publishedAt = '';

    const docRef = doc(db, 'posts', item.id);
    batch.set(docRef, { ...payload, id: item.id });
    writtenIds.push(item.id);
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `posts/bulk-batch-${batchLabel}`);
  }

  // Strictly 1 summary activity log entry per batch (prevents quota waste & duplicate logs)
  await logAdminActivity(
    'BULK_IMPORT_BATCH',
    'post',
    `Bulk imported ${writtenIds.length} draft post(s) [${batchLabel}]`
  );

  return writtenIds;
}

export async function updatePostSmartReview(
  post: CmsPost,
  target: SmartReviewClassification,
  options: {
    note?: string;
    checklist?: SourceChecklistMap;
    officialSourceUrl?: string;
    officialPdfUrl?: string;
  } = {}
): Promise<CmsPost> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Master Admin sign-in required.');
  }
  const patch = buildClassificationPatch(post, target, {
    actorUid: user.uid,
    actorEmail: user.email || '',
    note: options.note,
    checklist: options.checklist,
    officialSourceUrl: options.officialSourceUrl,
    officialPdfUrl: options.officialPdfUrl
  });
  const payload = buildValidatedPostPayload(patch, post);
  try {
    await updateDoc(doc(db, 'posts', post.id), payload);
    await logAdminActivity(
      `SMART_REVIEW_${target.toUpperCase()}`,
      'post',
      `Marked "${String(payload.titleHi || payload.titleEn)}" as ${target.toUpperCase()}${options.note ? ` — ${options.note}` : ''}`,
      post.id
    );
    return {
      ...post,
      ...patch,
      updatedBy: user.uid
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `posts/${post.id}`);
  }
}

export async function movePostsToDraftBatch(
  posts: CmsPost[],
  targetClassification: 'hold' | 'incorrect' | 'unreviewed',
  note?: string
): Promise<{ updatedIds: string[]; skippedPublishedIds: string[] }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Master Admin sign-in required.');
  }

  const eligible = posts.filter((p) => p.publicationStatus !== 'published');
  const skippedPublishedIds = posts
    .filter((p) => p.publicationStatus === 'published')
    .map((p) => p.id);

  if (eligible.length === 0) {
    return { updatedIds: [], skippedPublishedIds };
  }

  const updatedIds: string[] = [];
  const CHUNK_SIZE = 25;

  for (let i = 0; i < eligible.length; i += CHUNK_SIZE) {
    const chunk = eligible.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const post of chunk) {
      const patch = buildClassificationPatch(post, targetClassification, {
        actorUid: user.uid,
        actorEmail: user.email || '',
        note
      });
      // Safety lock: never publish via move-to-draft batch
      patch.publicationStatus = 'draft';
      const payload = buildValidatedPostPayload(patch, post);
      payload.publicationStatus = 'draft';
      batch.update(doc(db, 'posts', post.id), payload);
      updatedIds.push(post.id);
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'posts/smart-verify-draft-batch');
    }
  }

  await logAdminActivity(
    `SMART_BATCH_${targetClassification.toUpperCase()}`,
    'post',
    `Kept ${updatedIds.length} post(s) in Draft (${targetClassification.toUpperCase()})${skippedPublishedIds.length > 0 ? `; protected ${skippedPublishedIds.length} already-published` : ''}`
  );

  return { updatedIds, skippedPublishedIds };
}

export async function publishVerifiedPostsChunk(
  chunk: CmsPost[],
  chunkIndex: number,
  totalChunks: number
): Promise<string[]> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Master Admin sign-in required.');
  }
  if (chunk.length === 0) return [];
  if (chunk.length > 25) {
    throw new Error('Publish batch chunk cannot exceed 25 documents per commit.');
  }

  const batch = writeBatch(db);
  const publishedIds: string[] = [];

  for (const post of chunk) {
    // Defense-in-depth strict gate before every single Firestore write
    if (post.publicationStatus === 'published') continue;
    if (classifyCmsPost(post) !== 'verified') {
      throw new Error(`Post "${post.titleEn || post.id}" is not classified as VERIFIED.`);
    }
    if (post.verificationStatus !== 'verified') {
      throw new Error(`Post "${post.titleEn || post.id}" verificationStatus must be "verified".`);
    }
    if (!isSafeHttpUrl(post.officialSourceUrl)) {
      throw new Error(`Post "${post.titleEn || post.id}" is missing a valid official source URL.`);
    }
    if (post.sourceChangedFlag) {
      throw new Error(`Post "${post.titleEn || post.id}" has an unresolved sourceChangedFlag.`);
    }
    const missingChecks = getMissingVerificationChecks(extractChecklistFromPost(post));
    if (missingChecks.length > 0) {
      throw new Error(
        `Post "${post.titleEn || post.id}" has incomplete source verification checklist (${missingChecks.join(', ')}).`
      );
    }

    const payload = buildValidatedPostPayload(
      {
        ...post,
        publicationStatus: 'published',
        verificationStatus: 'verified'
      },
      post
    );
    payload.publicationStatus = 'published';
    payload.verificationStatus = 'verified';
    batch.update(doc(db, 'posts', post.id), payload);
    publishedIds.push(post.id);
  }

  if (publishedIds.length === 0) return [];

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `posts/bulk-publish-${chunkIndex + 1}`);
  }

  await logAdminActivity(
    'BULK_PUBLISH_VERIFIED',
    'post',
    `Bulk published ${publishedIds.length} verified post(s) [chunk ${chunkIndex + 1}/${totalChunks}]`
  );

  return publishedIds;
}

export async function syncRetryVerificationFlagsBatch(
  posts: CmsPost[]
): Promise<{ auditedCount: number; flaggedCount: number }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Master Admin sign-in required.');
  }
  const draftsOnly = posts.filter((p) => p.publicationStatus !== 'published');
  const results = auditPostsForRetryVerification(draftsOnly);
  const changed: { post: CmsPost; suggestedFlags: string[] }[] = [];

  for (let i = 0; i < draftsOnly.length; i++) {
    const post = draftsOnly[i];
    const audit = results[i];
    const prevFlags = Array.isArray(post.reviewFlags) ? post.reviewFlags : [];
    const same =
      prevFlags.length === audit.suggestedFlags.length &&
      prevFlags.every((f, idx) => f === audit.suggestedFlags[idx]);
    if (!same) {
      changed.push({ post, suggestedFlags: audit.suggestedFlags });
    }
  }

  const CHUNK_SIZE = 25;
  for (let i = 0; i < changed.length; i += CHUNK_SIZE) {
    const chunk = changed.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      // STRICT SAFETY: never change publicationStatus or verificationStatus during retry audit
      const payload = buildValidatedPostPayload(
        {
          ...item.post,
          reviewFlags: item.suggestedFlags,
          lastSourceCheckAt: new Date().toISOString()
        },
        item.post
      );
      batch.update(doc(db, 'posts', item.post.id), payload);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'posts/smart-verify-retry-audit');
    }
  }

  if (changed.length > 0) {
    await logAdminActivity(
      'SMART_RETRY_VERIFICATION',
      'post',
      `Re-audited ${draftsOnly.length} draft post(s); updated flags on ${changed.length} post(s)`
    );
  }

  return { auditedCount: draftsOnly.length, flaggedCount: changed.length };
}

export async function persistAutoReviewPostOutcome(
  patched: CmsPost,
  original: CmsPost,
  willPublish: boolean
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Master Admin sign-in required.');
  }
  // Never overwrite an already-published post via AI Auto Review
  if (original.publicationStatus === 'published') {
    throw new Error('Protected: already-published post cannot be modified by AI Auto Review.');
  }

  if (willPublish) {
    if (classifyCmsPost(patched) !== 'verified') {
      throw new Error('Safety lock: only VERIFIED posts can be auto-published.');
    }
    if (patched.verificationStatus !== 'verified') {
      throw new Error('Safety lock: verificationStatus must be "verified" before publishing.');
    }
    if (!isSafeHttpUrl(patched.officialSourceUrl)) {
      throw new Error('Safety lock: valid officialSourceUrl required before publishing.');
    }
    const missingChecks = getMissingVerificationChecks(extractChecklistFromPost(patched));
    if (missingChecks.length > 0) {
      throw new Error(`Safety lock: incomplete checklist (${missingChecks.join(', ')}).`);
    }
  } else {
    // Defense-in-depth lock: never publish unless explicitly approved by readiness gate
    patched = { ...patched, publicationStatus: 'draft' };
  }

  const payload = buildValidatedPostPayload(patched, original);
  if (!willPublish) {
    payload.publicationStatus = 'draft';
  }
  try {
    await updateDoc(doc(db, 'posts', original.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `posts/${original.id}`);
  }
}

export async function logAdminActivity(
  action: string,
  entityType: string,
  summary: string,
  entityId?: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await addDoc(collection(db, 'activityLogs'), {
      action: sanitizeString(action, 60) || 'UPDATE',
      entityType: sanitizeString(entityType, 60) || 'post',
      ...(entityId ? { entityId: sanitizeString(entityId, 128) } : {}),
      summary: sanitizeString(summary, 500) || action,
      actorUid: user.uid,
      actorEmail: user.email || '',
      createdAt: serverTimestamp()
    });
  } catch {
    console.warn('Could not write activity log entry.');
  }
}

export async function fetchActivityLogs(maxLimit = 50): Promise<ActivityLog[]> {
  try {
    const q = query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(maxLimit));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Omit<ActivityLog, 'id'>;
      return {
        ...data,
        id: d.id,
        createdAtIso: formatFirestoreDate(data.createdAt)
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'activityLogs');
  }
}

function sanitizeSourceEvidence(list?: SourceEvidenceItem[]): SourceEvidenceItem[] {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 30).map((item) => ({
    field: sanitizeString(item.field, 100) || 'Field',
    value: sanitizeString(item.value, 300),
    sourceUrl: sanitizeOptionalUrl(item.sourceUrl),
    supportingText: sanitizeString(item.supportingText, 500),
    pageReference: sanitizeString(item.pageReference, 40),
    extractedAt: sanitizeString(item.extractedAt, 40) || new Date().toISOString(),
    status:
      item.status === 'verified' ||
      item.status === 'missing' ||
      item.status === 'conflict' ||
      item.status === 'needs_review'
        ? item.status
        : 'unverified'
  }));
}

function sanitizeFaqs(list?: PostFaqItem[]): PostFaqItem[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((f) => f && f.q && f.a)
    .slice(0, 12)
    .map((f) => ({
      q: sanitizeString(f.q, 240),
      a: sanitizeString(f.a, 600)
    }));
}

function sanitizeEditHistory(
  existingHistory: PostEditHistoryItem[] | undefined,
  action: string,
  summary: string,
  actorEmail: string
): PostEditHistoryItem[] {
  const prev = Array.isArray(existingHistory) ? existingHistory : [];
  const next: PostEditHistoryItem = {
    timestamp: new Date().toISOString(),
    actorEmail: sanitizeString(actorEmail, 120) || 'admin',
    action: sanitizeString(action, 40) || 'UPDATE',
    summary: sanitizeString(summary, 240) || action
  };
  return [next, ...prev].slice(0, 20);
}

function buildValidatedPostPayload(input: Partial<CmsPost>, existing?: CmsPost) {
  const titleEn = sanitizeString(input.titleEn || input.titleHi, 240);
  if (!titleEn) {
    throw new Error('Post Title is required.');
  }

  const slug = slugify(input.slug || titleEn);
  const category = sanitizeString(input.category, 60) || 'jobs';
  const publicationStatus: PublicationStatus =
    input.publicationStatus || existing?.publicationStatus || 'draft';
  const verificationStatus =
    input.verificationStatus || existing?.verificationStatus || 'unverified';

  const officialSourceUrl = sanitizeOptionalUrl(input.officialSourceUrl);
  const officialWebsiteUrl = sanitizeOptionalUrl(input.officialWebsiteUrl);
  const officialApplicationUrl = sanitizeOptionalUrl(input.officialApplicationUrl);
  const officialPdfUrl = sanitizeOptionalUrl(input.officialPdfUrl);
  const rawFeatured = (input.featuredImageUrl || '').trim();
  const featuredImageUrl = rawFeatured.startsWith('/images/') || rawFeatured.startsWith('/assets/')
    ? sanitizeOptionalUrl(
        `${
          typeof window !== 'undefined' && window.location?.origin
            ? window.location.origin
            : 'https://ais-pre-zyxf33rmo45mhftcds7bqw-290277645816.asia-southeast1.run.app'
        }${rawFeatured}`
      )
    : sanitizeOptionalUrl(rawFeatured);

  // Enforce strict manual verification & official source before public publishing
  if (publicationStatus === 'published') {
    if (verificationStatus !== 'verified') {
      throw new Error('Post must be manually verified by an admin before publishing.');
    }
    if (!officialSourceUrl) {
      throw new Error('A valid Official Source URL (https://...) is required before publishing.');
    }
  }

  const user = auth.currentUser;
  if (!user) throw new Error('Master Admin sign-in required.');

  const tags = Array.isArray(input.tags)
    ? input.tags.map((t) => sanitizeString(t, 40)).filter(Boolean).slice(0, 20)
    : [];

  const reviewFlags = Array.isArray(input.reviewFlags)
    ? input.reviewFlags.map((f) => sanitizeString(f, 80)).filter(Boolean).slice(0, 12)
    : [];

  const aiWarnings = Array.isArray(input.aiWarnings)
    ? input.aiWarnings.map((w) => sanitizeString(w, 240)).filter(Boolean).slice(0, 20)
    : [];

  const actionLabel =
    publicationStatus === 'published'
      ? existing?.publicationStatus === 'published'
        ? 'UPDATE_LIVE'
        : 'PUBLISH'
      : publicationStatus === 'unpublished'
      ? 'UNPUBLISH'
      : existing
      ? 'EDIT'
      : input.aiGenerated
      ? 'AI_DRAFT'
      : 'CREATE';

  const editHistory = sanitizeEditHistory(
    existing?.editHistory || input.editHistory,
    actionLabel,
    `Status: ${publicationStatus} · Verification: ${verificationStatus}`,
    user.email || user.uid
  );

  const payload: Record<string, unknown> = {
    slug,
    titleEn,
    titleHi: sanitizeString(input.titleHi, 300),
    shortSummaryEn: sanitizeString(input.shortSummaryEn, 1000),
    shortSummaryHi: sanitizeString(input.shortSummaryHi, 1200),
    fullContentEn: sanitizeString(input.fullContentEn, 60000),
    fullContentHi: sanitizeString(input.fullContentHi, 60000),
    category,
    subcategory: sanitizeString(input.subcategory, 80),
    stateScope: sanitizeString(input.stateScope, 40) || 'Bihar',
    year:
      typeof input.year === 'number' && input.year >= 2000 && input.year <= 2100
        ? Math.floor(input.year)
        : new Date().getFullYear(),
    featuredImageUrl,
    imageAltText: sanitizeString(input.imageAltText, 240),
    ...(input.bannerWidth === null
      ? { bannerWidth: null }
      : typeof input.bannerWidth === 'number' && input.bannerWidth > 0 && input.bannerWidth <= 4096
      ? { bannerWidth: Math.floor(input.bannerWidth) }
      : typeof existing?.bannerWidth === 'number'
      ? { bannerWidth: existing.bannerWidth }
      : {}),
    ...(input.bannerHeight === null
      ? { bannerHeight: null }
      : typeof input.bannerHeight === 'number' && input.bannerHeight > 0 && input.bannerHeight <= 4096
      ? { bannerHeight: Math.floor(input.bannerHeight) }
      : typeof existing?.bannerHeight === 'number'
      ? { bannerHeight: existing.bannerHeight }
      : {}),
    ...(input.bannerStoragePath !== undefined || existing?.bannerStoragePath !== undefined
      ? { bannerStoragePath: sanitizeString(input.bannerStoragePath ?? existing?.bannerStoragePath, 300) }
      : {}),
    ...(input.bannerContentType !== undefined || existing?.bannerContentType !== undefined
      ? { bannerContentType: sanitizeString(input.bannerContentType ?? existing?.bannerContentType, 60) }
      : {}),
    ...(input.bannerHeadlineHi !== undefined || existing?.bannerHeadlineHi !== undefined
      ? { bannerHeadlineHi: sanitizeString(input.bannerHeadlineHi ?? existing?.bannerHeadlineHi, 200) }
      : {}),
    ...(() => {
      const nextYt = input.youtubeVideoUrl !== undefined ? sanitizeOptionalUrl(input.youtubeVideoUrl) : undefined;
      if (nextYt) return { youtubeVideoUrl: nextYt };
      if (nextYt === '' && existing?.youtubeVideoUrl !== undefined) return { youtubeVideoUrl: '' };
      if (nextYt === undefined && existing?.youtubeVideoUrl) return { youtubeVideoUrl: sanitizeOptionalUrl(existing.youtubeVideoUrl) };
      return {};
    })(),
    ...(input.excerpt !== undefined || existing?.excerpt !== undefined
      ? { excerpt: sanitizeString(input.excerpt ?? existing?.excerpt, 800) }
      : {}),
    ...(input.author !== undefined || existing?.author !== undefined
      ? { author: sanitizeString(input.author ?? existing?.author, 160) }
      : {}),
    ...(Array.isArray(input.sourceUrls)
      ? {
          sourceUrls: input.sourceUrls
            .map((u) => sanitizeOptionalUrl(u))
            .filter(Boolean)
            .slice(0, 20)
        }
      : Array.isArray(existing?.sourceUrls)
      ? { sourceUrls: existing.sourceUrls.slice(0, 20) }
      : {}),
    organizationEn: sanitizeString(input.organizationEn, 240),
    organizationHi: sanitizeString(input.organizationHi, 300),
    postNameEn: sanitizeString(input.postNameEn, 240),
    postNameHi: sanitizeString(input.postNameHi, 300),
    advertisementNumber: sanitizeString(input.advertisementNumber, 120),
    totalVacancies: sanitizeString(input.totalVacancies, 120),
    salaryPayScale: sanitizeString(input.salaryPayScale, 200),
    applicationStartDate: sanitizeString(input.applicationStartDate, 120),
    applicationLastDate: sanitizeString(input.applicationLastDate, 120),
    examDate: sanitizeString(input.examDate, 120),
    admitCardDate: sanitizeString(input.admitCardDate, 120),
    resultDate: sanitizeString(input.resultDate, 120),
    eligibility: sanitizeString(input.eligibility, 8000),
    ageLimit: sanitizeString(input.ageLimit, 1000),
    applicationFee: sanitizeString(input.applicationFee, 2000),
    requiredDocuments: sanitizeString(input.requiredDocuments, 6000),
    selectionProcess: sanitizeString(input.selectionProcess, 4000),
    howToApply: sanitizeString(input.howToApply, 8000),
    officialApplicationUrl,
    officialPdfUrl,
    officialWebsiteUrl,
    importantInstructions: sanitizeString(input.importantInstructions, 6000),
    officialSourceName: sanitizeString(input.officialSourceName, 240),
    officialSourceUrl,
    lastVerifiedDate:
      verificationStatus === 'verified'
        ? sanitizeString(input.lastVerifiedDate, 60) || new Date().toISOString().split('T')[0]
        : sanitizeString(input.lastVerifiedDate, 60),
    verifiedBy: verificationStatus === 'verified' ? user.uid : sanitizeString(existing?.verifiedBy, 128),
    verifiedByEmail:
      verificationStatus === 'verified'
        ? sanitizeString(user.email, 254)
        : sanitizeString(existing?.verifiedByEmail, 254),
    verificationStatus,
    publicationStatus,
    seoTitle: sanitizeString(input.seoTitle, 200),
    seoDescription: sanitizeString(input.seoDescription, 400),
    focusKeywords: sanitizeString(input.focusKeywords, 500),
    tags,
    faqs: sanitizeFaqs(input.faqs),
    sourceEvidence: sanitizeSourceEvidence(input.sourceEvidence),
    aiWarnings,
    aiGenerated: Boolean(input.aiGenerated ?? existing?.aiGenerated),
    lastSourceCheckAt: sanitizeString(input.lastSourceCheckAt ?? existing?.lastSourceCheckAt, 60),
    sourceChangedFlag: Boolean(input.sourceChangedFlag),
    sourceChangeSummary: sanitizeString(input.sourceChangeSummary, 4000),
    contentHash: sanitizeString(input.contentHash, 128),
    editHistory,
    reviewFlags,
    legacySourceId: sanitizeString(input.legacySourceId, 160),
    publishedAt:
      publicationStatus === 'published'
        ? existing?.publishedAt || new Date().toISOString()
        : existing?.publishedAt || '',
    updatedBy: user.uid,
    updatedAt: serverTimestamp()
  };

  if (!existing) {
    payload.createdBy = user.uid;
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

export async function createCmsPost(input: Partial<CmsPost>): Promise<string> {
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  const id =
    input.id && /^[a-zA-Z0-9._-]+$/.test(input.id)
      ? input.id
      : makeDocIdFromSlug(input.slug || input.titleEn || input.titleHi || 'post');
  const ref = doc(db, 'posts', id);
  let existingData: CmsPost | null = null;
  if (input.id && /^[a-zA-Z0-9._-]+$/.test(input.id)) {
    try {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        existingData = existingSnap.data() as CmsPost;
      }
    } catch (readErr) {
      // Surface real GET permission issue separately instead of mislabeling as CREATE
      const msg = readErr instanceof Error ? readErr.message : String(readErr || '');
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        handleFirestoreError(readErr, OperationType.GET, `posts/${id}`);
      }
      throw readErr;
    }
  }

  if (existingData) {
    if (existingData.publicationStatus === 'published' && input.publicationStatus !== 'published') {
      throw new Error('यह लेख पहले से प्रकाशित है; इसे ड्राफ्ट से ओवरराइट नहीं किया जा सकता।');
    }
    try {
      const updatePayload = buildValidatedPostPayload(input, existingData);
      await updateDoc(ref, updatePayload);
      await logAdminActivity(
        updatePayload.publicationStatus === 'published' ? 'PUBLISH_POST' : 'UPDATE_POST',
        'post',
        `Updated "${String(updatePayload.titleHi || updatePayload.titleEn)}" (${String(updatePayload.publicationStatus)})`,
        id
      );
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `posts/${id}`);
    }
  }

  try {
    const payload = buildValidatedPostPayload(input);
    await setDoc(ref, { ...payload, id });
    await logAdminActivity(
      payload.publicationStatus === 'published' ? 'PUBLISH_POST' : input.aiGenerated ? 'AI_DRAFT_CREATED' : 'CREATE_POST',
      'post',
      `Created "${String(payload.titleHi || payload.titleEn)}" (${String(payload.publicationStatus)})`,
      id
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `posts/${id}`);
  }
}

export async function updateCmsPost(id: string, input: Partial<CmsPost>, existing: CmsPost): Promise<void> {
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  const payload = buildValidatedPostPayload(input, existing);
  try {
    // Omit createdBy/createdAt on update so Firestore preserves original immutable values
    // even when editing a newly created draft before a server refresh completes.
    await updateDoc(doc(db, 'posts', id), payload);
    await logAdminActivity(
      payload.publicationStatus === 'published' ? 'PUBLISH_POST' : payload.publicationStatus === 'unpublished' ? 'UNPUBLISH_POST' : 'UPDATE_POST',
      'post',
      `Updated "${String(payload.titleHi || payload.titleEn)}" (${String(payload.publicationStatus)})`,
      id
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `posts/${id}`);
  }
}

export async function deleteCmsPost(id: string, title: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'posts', id));
    await logAdminActivity('DELETE_POST', 'post', `Deleted "${title}"`, id);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posts/${id}`);
  }
}

/**
 * Fetches all unlimited link entries stored under /posts/{postId}/links/{linkId},
 * ordered by `order` ascending. Safely returns [] when a legacy post has no subcollection docs.
 */
export async function fetchPostLinks(postId: string): Promise<CmsImportantLinkEntry[]> {
  const cleanPostId = (postId || '').trim();
  if (!cleanPostId || !/^[a-zA-Z0-9._-]+$/.test(cleanPostId)) return [];
  try {
    const linksCol = collection(db, 'posts', cleanPostId, 'links');
    let snap;
    try {
      snap = await getDocs(query(linksCol, orderBy('order', 'asc')));
    } catch {
      snap = await getDocs(linksCol);
    }
    const items: CmsImportantLinkEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const url = typeof d.url === 'string' ? d.url.trim() : '';
      if (!isSafeHttpUrl(url)) return;
      const origin = d.origin === 'manual' ? 'manual' : 'ai';
      const label = typeof d.label === 'string' && d.label.trim() ? d.label.trim() : 'Important Link';
      const type = typeof d.type === 'string' && d.type.trim() ? d.type.trim() : 'Important Link';
      const orderNum = typeof d.order === 'number' && Number.isFinite(d.order) ? Math.max(0, Math.floor(d.order)) : items.length;
      items.push({
        id: docSnap.id,
        label,
        type,
        url,
        origin,
        isDirectPdf: Boolean(d.isDirectPdf ?? isPdfLinkEntry({ type, url })),
        order: orderNum
      });
    });
    return items.sort((a, b) => a.order - b.order);
  } catch (err) {
    // Public viewers on legacy or restricted posts should degrade gracefully to scalar fields
    console.warn(`[fetchPostLinks] skipped for posts/${cleanPostId}:`, err instanceof Error ? err.message : err);
    return [];
  }
}

/**
 * Synchronizes /posts/{postId}/links/{linkId} for any number of links (1, 15, 50, 500+).
 * - Chunks Firestore writeBatch operations (max 400 per batch).
 * - Creates only new docs, updates only changed docs (preserving immutable createdBy & createdAt).
 * - Deletes only removed link IDs; untouched entries are never overwritten.
 */
export async function syncPostLinksSubcollection(
  postId: string,
  entries: CmsImportantLinkEntry[]
): Promise<void> {
  const cleanPostId = (postId || '').trim();
  if (!cleanPostId || !/^[a-zA-Z0-9._-]+$/.test(cleanPostId)) {
    throw new Error('अमान्य पोस्ट ID — लिंक सेव नहीं किए जा सके।');
  }
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  const user = auth.currentUser;
  if (!user) {
    throw new Error('लिंक सेव करने के लिए Master Admin लॉगिन आवश्यक है।');
  }

  const linksCol = collection(db, 'posts', cleanPostId, 'links');
  let existingMap = new Map<string, Record<string, unknown>>();
  try {
    const existingSnap = await getDocs(linksCol);
    existingSnap.forEach((docSnap) => {
      existingMap.set(docSnap.id, docSnap.data() as Record<string, unknown>);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `posts/${cleanPostId}/links`);
  }

  // Normalize entries & ensure unique valid Firestore doc IDs
  const seenIds = new Set<string>();
  const normalized: CmsImportantLinkEntry[] = [];
  for (let i = 0; i < entries.length; i++) {
    const item = entries[i];
    const cleanUrl = (item?.url || '').trim().slice(0, 1000);
    if (!isSafeHttpUrl(cleanUrl) || /\s/.test(cleanUrl)) continue;
    let docId = (item?.id || '').trim().replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    if (!docId || seenIds.has(docId)) {
      docId = generateSafeLinkId(item?.origin === 'manual' ? 'man' : 'ai');
    }
    seenIds.add(docId);
    const cleanType = (item?.type || '').trim().slice(0, 120) || 'Important Link';
    const cleanLabel = (item?.label || '').trim().slice(0, 240) || cleanType;
    normalized.push({
      id: docId,
      label: cleanLabel,
      type: cleanType,
      url: cleanUrl,
      origin: item?.origin === 'manual' ? 'manual' : 'ai',
      isDirectPdf: Boolean(item?.isDirectPdf ?? isPdfLinkEntry({ type: cleanType, url: cleanUrl })),
      order: normalized.length
    });
  }

  type PendingOp =
    | { kind: 'set'; id: string; data: Record<string, unknown> }
    | { kind: 'update'; id: string; data: Record<string, unknown> }
    | { kind: 'delete'; id: string };

  const ops: PendingOp[] = [];
  const nextIds = new Set<string>();

  for (const item of normalized) {
    nextIds.add(item.id);
    const existing = existingMap.get(item.id);
    if (!existing) {
      ops.push({
        kind: 'set',
        id: item.id,
        data: {
          id: item.id,
          label: item.label,
          type: item.type,
          url: item.url,
          origin: item.origin,
          isDirectPdf: Boolean(item.isDirectPdf),
          order: item.order,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      });
    } else {
      const changed =
        existing.label !== item.label ||
        existing.type !== item.type ||
        existing.url !== item.url ||
        existing.origin !== item.origin ||
        Boolean(existing.isDirectPdf) !== Boolean(item.isDirectPdf) ||
        existing.order !== item.order;
      if (changed) {
        ops.push({
          kind: 'update',
          id: item.id,
          data: {
            id: item.id,
            label: item.label,
            type: item.type,
            url: item.url,
            origin: item.origin,
            isDirectPdf: Boolean(item.isDirectPdf),
            order: item.order,
            updatedAt: serverTimestamp()
          }
        });
      }
    }
  }

  for (const oldId of existingMap.keys()) {
    if (!nextIds.has(oldId)) {
      ops.push({ kind: 'delete', id: oldId });
    }
  }

  if (ops.length === 0) return;

  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const slice = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of slice) {
        const ref = doc(db, 'posts', cleanPostId, 'links', op.id);
        if (op.kind === 'set') batch.set(ref, op.data);
        else if (op.kind === 'update') batch.update(ref, op.data);
        else batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `posts/${cleanPostId}/links`);
  }
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'siteSettings', 'main'));
    if (!snap.exists()) return DEFAULT_SITE_SETTINGS;
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...(snap.data() as Partial<SiteSettings>)
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function saveSiteSettings(settings: Partial<SiteSettings>): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Master Admin sign-in required.');

  const payload = {
    websiteName: sanitizeString(settings.websiteName, 120) || 'SCHEME 2U',
    tagline: sanitizeString(settings.tagline, 200),
    logoUrl: sanitizeOptionalUrl(settings.logoUrl),
    homepageAnnouncement: sanitizeString(settings.homepageAnnouncement, 500),
    youtubeUrl: sanitizeOptionalUrl(settings.youtubeUrl),
    telegramUrl: sanitizeOptionalUrl(settings.telegramUrl),
    whatsappUrl: sanitizeOptionalUrl(settings.whatsappUrl),
    instagramUrl: sanitizeOptionalUrl(settings.instagramUrl),
    facebookUrl: sanitizeOptionalUrl(settings.facebookUrl),
    contactEmail: sanitizeString(settings.contactEmail, 254),
    footerText: sanitizeString(settings.footerText, 1000),
    updatedBy: user.uid,
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, 'siteSettings', 'main'), payload, { merge: true });
    await logAdminActivity('UPDATE_SETTINGS', 'siteSettings', 'Updated website settings', 'main');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteSettings/main');
  }
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const IMAGE_EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp'
};
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

export interface SafeStorageError {
  code: string;
  messageHi: string;
}

export function resolveValidatedImageMime(file: {
  name: string;
  type: string;
  size: number;
}): string {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    throw new Error('चयनित छवि फ़ाइल खाली है। कृपया वैध JPG, PNG या WebP फ़ाइल चुनें।');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('छवि फ़ाइल का आकार 5 MB या उससे कम होना चाहिए।');
  }

  const rawMime = (file.type || '').trim().toLowerCase();
  const extMatch = (file.name || '').trim().toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';

  if (rawMime) {
    if (!ALLOWED_IMAGE_TYPES.includes(rawMime)) {
      throw new Error('केवल JPG, JPEG, PNG या WebP छवि फ़ाइलें ही अपलोड की जा सकती हैं।');
    }
    return rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  }

  const fallbackMime = IMAGE_EXT_TO_MIME[ext];
  if (!fallbackMime) {
    throw new Error('केवल JPG, JPEG, PNG या WebP छवि फ़ाइलें ही अपलोड की जा सकती हैं।');
  }
  return fallbackMime;
}

export function getSafeStorageErrorMessage(err: unknown): SafeStorageError {
  const obj = err as {
    code?: unknown;
    message?: unknown;
    status?: unknown;
    status_?: unknown;
    serverResponse?: unknown;
    customData?: { serverResponse?: unknown };
  };

  const rawCode = typeof obj?.code === 'string' ? obj.code.trim().toLowerCase() : '';
  const rawMessage = err instanceof Error ? err.message : typeof obj?.message === 'string' ? obj.message : '';
  const rawServer =
    typeof obj?.customData?.serverResponse === 'string'
      ? obj.customData.serverResponse
      : typeof obj?.serverResponse === 'string'
      ? obj.serverResponse
      : '';
  const httpStatus =
    typeof obj?.status === 'number'
      ? obj.status
      : typeof obj?.status_ === 'number'
      ? obj.status_
      : undefined;

  const lower = `${rawMessage} ${rawServer}`.toLowerCase();

  // Preserve safe pre-upload validation messages
  if (!rawCode && rawMessage) {
    if (
      rawMessage.includes('5 MB') ||
      rawMessage.includes('JPG') ||
      rawMessage.includes('खाली है') ||
      rawMessage.includes('Master Admin') ||
      rawMessage.includes('HTTPS URL') ||
      rawMessage.includes('लॉगिन')
    ) {
      return { code: 'validation', messageHi: rawMessage };
    }
  }

  if (rawCode === 'storage/unauthenticated') {
    return {
      code: 'storage/unauthenticated',
      messageHi: 'छवि अपलोड करने के लिए कृपया अपने अधिकृत Master Admin खाते से फिर से लॉगिन करें।'
    };
  }

  if (rawCode === 'storage/unauthorized' || httpStatus === 403) {
    return {
      code: 'storage/unauthorized',
      messageHi:
        'Firebase Storage पर अपलोड की अनुमति नहीं है (storage/unauthorized)। कृपया जाँचें कि आप Master Admin खाते से लॉगिन हैं और Firebase Storage Security Rules प्रकाशित हैं।'
    };
  }

  if (
    rawCode === 'storage/bucket-not-found' ||
    (rawCode === 'storage/unknown' &&
      (httpStatus === 404 ||
        lower.includes('bucket does not exist') ||
        lower.includes('"code": 404') ||
        lower.includes('"code":404') ||
        lower.includes('not found')))
  ) {
    return {
      code: 'storage/bucket-not-found',
      messageHi:
        'Firebase Storage Bucket उपलब्ध नहीं है या अभी Enable नहीं है। कृपया Firebase Console → Storage में जाकर Storage Enable करें (तब तक आप नीचे सीधा HTTPS Image URL पेस्ट कर सकते हैं)।'
    };
  }

  if (rawCode === 'storage/quota-exceeded' || httpStatus === 402) {
    return {
      code: 'storage/quota-exceeded',
      messageHi: 'Firebase Storage की सीमा (quota) समाप्त हो गई है। कृपया Firebase Console में Usage जाँचें।'
    };
  }

  if (rawCode === 'storage/retry-limit-exceeded') {
    return {
      code: 'storage/retry-limit-exceeded',
      messageHi:
        'बार-बार प्रयास करने पर भी Firebase Storage पर अपलोड पूरा नहीं हो सका (storage/retry-limit-exceeded)। कृपया इंटरनेट जाँचकर दोबारा प्रयास करें।'
    };
  }

  if (rawCode === 'storage/canceled') {
    return {
      code: 'storage/canceled',
      messageHi: 'छवि अपलोड रद्द कर दिया गया।'
    };
  }

  if (
    lower.includes('network') ||
    lower.includes('fetch failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('offline') ||
    lower.includes('timeout') ||
    lower.includes('econnreset')
  ) {
    return {
      code: 'network-error',
      messageHi: 'इंटरनेट या नेटवर्क समस्या के कारण छवि अपलोड नहीं हो सकी। कृपया कनेक्शन जाँचकर दोबारा प्रयास करें।'
    };
  }

  if (rawCode === 'storage/unknown') {
    return {
      code: 'storage/unknown',
      messageHi:
        'Firebase Storage से अज्ञात त्रुटि आई (storage/unknown)। कृपया जाँचें कि Firebase Console में Storage Enabled है, Storage Rules सही हैं और इंटरनेट सक्रिय है।'
    };
  }

  return {
    code: rawCode || 'storage/unknown',
    messageHi: 'छवि अपलोड नहीं हो सकी। कृपया कुछ देर बाद पुनः प्रयास करें या सीधा HTTPS Image URL पेस्ट करें।'
  };
}

export async function uploadPostAsset(_file: File, kind: 'image' | 'pdf'): Promise<string> {
  // Firebase Starter Tier does not include Firebase Storage.
  // Never fake an upload; direct admins to the free URL / local asset system.
  const message =
    kind === 'pdf'
      ? 'Firebase Starter Tier में Storage उपलब्ध नहीं है। कृपया आधिकारिक PDF का सीधा HTTPS URL पेस्ट करें।'
      : 'Firebase Starter Tier में Storage उपलब्ध नहीं है। कृपया HTTPS Image URL पेस्ट करें या Local Assets (/public/images/) से छवि चुनें।';
  throw Object.assign(new Error(message), { code: 'storage/unavailable-starter-tier' });
}

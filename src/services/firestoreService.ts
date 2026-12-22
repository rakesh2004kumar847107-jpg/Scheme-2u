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
  serverTimestamp
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, auth, handleFirestoreError, OperationType, BOOTSTRAP_ADMIN_EMAIL } from '../firebase';
import {
  CmsPost,
  PublicationStatus,
  SiteSettings,
  ActivityLog,
  SourceEvidenceItem,
  PostFaqItem,
  PostEditHistoryItem,
  isSafeHttpUrl,
  slugify,
  formatFirestoreDate,
  isPostDateExpired
} from '../types/cms';
import { SOCIAL_LINKS } from '../data/social';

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
  return isSafeHttpUrl(trimmed) ? trimmed.slice(0, 1000) : '';
}

function makeDocIdFromSlug(slug: string): string {
  const safe = slugify(slug).slice(0, 96);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${safe}-${rand}`.replace(/[^a-zA-Z0-9._-]/g, '-');
}

export async function checkIsMasterAdmin(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (emailVerified && email && email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    try {
      const adminRef = doc(db, 'adminUsers', uid);
      const existing = await getDoc(adminRef);
      if (!existing.exists()) {
        await setDoc(adminRef, {
          uid,
          email: email.toLowerCase(),
          displayName: auth.currentUser?.displayName || 'Master Admin',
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

export async function fetchPublishedPosts(maxLimit = 90): Promise<CmsPost[]> {
  try {
    const q = query(
      collection(db, 'posts'),
      where('publicationStatus', '==', 'published'),
      where('verificationStatus', '==', 'verified'),
      orderBy('updatedAt', 'desc'),
      limit(maxLimit)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<CmsPost, 'id'>), id: d.id }))
      .filter((p) => !isPostDateExpired(p.applicationLastDate));
  } catch {
    try {
      const qFallback = query(
        collection(db, 'posts'),
        where('publicationStatus', '==', 'published'),
        where('verificationStatus', '==', 'verified'),
        limit(maxLimit)
      );
      const snap = await getDocs(qFallback);
      return snap.docs
        .map((d) => ({ ...(d.data() as Omit<CmsPost, 'id'>), id: d.id }))
        .filter((p) => !isPostDateExpired(p.applicationLastDate))
        .sort((a, b) => formatFirestoreDate(b.updatedAt).localeCompare(formatFirestoreDate(a.updatedAt)));
    } catch (fallbackErr) {
      handleFirestoreError(fallbackErr, OperationType.LIST, 'posts');
    }
  }
}

export async function fetchAllAdminPosts(maxLimit = 200): Promise<CmsPost[]> {
  try {
    const q = query(collection(db, 'posts'), orderBy('updatedAt', 'desc'), limit(maxLimit));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<CmsPost, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'posts');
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
      entityId: entityId ? sanitizeString(entityId, 128) : undefined,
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
  const featuredImageUrl = sanitizeOptionalUrl(input.featuredImageUrl);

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
  const id =
    input.id && /^[a-zA-Z0-9._-]+$/.test(input.id)
      ? input.id
      : makeDocIdFromSlug(input.slug || input.titleEn || input.titleHi || 'post');
  const payload = buildValidatedPostPayload(input);
  try {
    await setDoc(doc(db, 'posts', id), { ...payload, id });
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
  const payload = buildValidatedPostPayload(input, existing);
  try {
    await updateDoc(doc(db, 'posts', id), {
      ...payload,
      createdBy: existing.createdBy,
      createdAt: existing.createdAt
    });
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
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

export async function uploadPostAsset(file: File, kind: 'image' | 'pdf'): Promise<string> {
  if (!auth.currentUser) {
    throw new Error('Please sign in as Master Admin before uploading files.');
  }

  if (kind === 'image') {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      throw new Error('Only JPG, PNG, or WebP images are allowed.');
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error('Image size must be 5 MB or smaller.');
    }
  } else {
    if (file.type !== 'application/pdf') {
      throw new Error('Only official PDF files (application/pdf) are allowed.');
    }
    if (file.size > MAX_PDF_BYTES) {
      throw new Error('PDF file size must be 10 MB or smaller.');
    }
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);
  const folder = kind === 'image' ? 'posts/images' : 'posts/pdfs';
  const objectRef = ref(storage, `${folder}/${Date.now()}-${safeName}`);
  const snapshot = await uploadBytes(objectRef, file, { contentType: file.type });
  return getDownloadURL(snapshot.ref);
}

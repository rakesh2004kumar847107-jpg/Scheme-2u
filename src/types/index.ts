export type CategoryType = 
  | 'all'
  | 'jobs'
  | 'latest-jobs'
  | 'bihar-jobs'
  | 'central-jobs'
  | 'admit-card'
  | 'results'
  | 'answer-key'
  | 'scholarships'
  | 'pms-scholarship'
  | 'nsp-scholarship'
  | 'kanya-utthan'
  | 'schemes'
  | 'bihar-yojana'
  | 'education'
  | 'bihar-board'
  | 'university'
  | 'lnmu'
  | 'deled'
  | 'agriculture'
  | 'farmer-schemes'
  | 'bihar'
  | 'central'
  | 'services'
  | 'aadhaar'
  | 'pan-card'
  | 'voter-id'
  | 'ration-card'
  | 'ayushman-bharat'
  | 'rtps'
  | 'e-shram'
  | 'admission';

export type Language = 'en' | 'hi';

export type ThemeMode = 'light' | 'dark';

export type VerificationStatus = 
  | 'OFFICIAL_VERIFIED'
  | 'PARTIALLY_VERIFIED'
  | 'PENDING_VERIFICATION'
  | 'UNVERIFIED'
  | 'REJECTED';

export type ComputedStatus = 
  | 'UPCOMING'
  | 'LIVE'
  | 'LAST_DATE_NEAR'
  | 'ADMIT_CARD'
  | 'EXAM'
  | 'ANSWER_KEY'
  | 'RESULT'
  | 'COUNSELLING'
  | 'CLOSED'
  | 'UPDATE_PENDING';

export interface CategoryInfo {
  id: CategoryType;
  labelEn: string;
  labelHi: string;
  icon: string;
  color: string;
  badgeBg: string;
  badgeText: string;
  descriptionEn: string;
  descriptionHi: string;
}

export interface OfficialSourceRegistry {
  id: string;
  name: string;
  url: string;
  type: 'Govt Department' | 'Recruitment Board' | 'Education Board' | 'University' | 'Scholarship Portal' | 'Gazette';
  organization: string;
  state: 'Bihar' | 'Central' | 'All India' | 'State Specific';
  scope?: string;
  category: CategoryType;
  active: boolean;
  lastChecked: string;
  status: 'ACTIVE' | 'DOWN' | 'PENDING';
  officialDomainVerified: boolean;
}

export interface FieldSourceRef {
  sourceUrl: string;
  sourceName: string;
  verifiedAt: string;
  sourceSnippet?: string;
  isOfficial: boolean;
}

export interface ImportantDates {
  notificationDate?: string;
  applicationStart?: string;
  applicationLastDate?: string;
  feePaymentLastDate?: string;
  correctionWindow?: string;
  correctionStart?: string;
  correctionLastDate?: string;
  admitCardDate?: string;
  examDate?: string;
  interviewDate?: string;
  eventDate?: string;
  answerKeyDate?: string;
  objectionStartDate?: string;
  objectionLastDate?: string;
  resultDate?: string;
  counsellingDate?: string;
  documentVerificationDate?: string;
  scholarshipDisbursal?: string;
}

export interface ApplicationFee {
  generalObcEws?: string;
  generalFee?: string;
  obcFee?: string;
  ewsFee?: string;
  scFee?: string;
  stFee?: string;
  scStPwd?: string;
  pwbdFee?: string;
  pwdFee?: string;
  female?: string;
  paymentMode?: string;
  feeExemptionNote?: string;
}

export interface AgeLimit {
  minAge?: string;
  maxAge?: string;
  asOnDate?: string;
  ageRelaxationRule?: string;
  categoryRelaxation?: {
    obc?: string;
    scSt?: string;
    pwd?: string;
    female?: string;
  };
}

export interface EligibilityItem {
  postName: string;
  totalPosts?: string;
  qualification: string;
  stream?: string;
  genderEligibility?: string;
  domicileRequirement?: string;
  eligibilityEn: string;
  eligibilityHi: string;
}

export interface VacancyBreakdown {
  ur?: string;
  obc?: string;
  ebc?: string;
  ews?: string;
  sc?: string;
  st?: string;
  female?: string;
  pwd?: string;
  total: string;
}

export interface OfficialLinks {
  applyOnlineUrl?: string;
  officialNotificationPdfUrl?: string;
  officialWebsiteUrl: string;
  admitCardUrl?: string;
  resultUrl?: string;
  answerKeyUrl?: string;
  correctionUrl?: string;
  statusCheckUrl?: string;
  syllabusPdfUrl?: string;
  scoreCardUrl?: string;
}

export interface FaqItem {
  questionEn: string;
  questionHi: string;
  answerEn: string;
  answerHi: string;
}

export interface UpdateHistoryItem {
  id: string;
  timestamp: string;
  field: string;
  oldValue: string;
  newValue: string;
  source: string;
  sourceUrl?: string;
  verifiedBy: string;
  notes?: string;
}

export interface ConflictLogItem {
  id: string;
  field: string;
  sourceA: {
    name: string;
    value: string;
    url: string;
  };
  sourceB: {
    name: string;
    value: string;
    url: string;
  };
  detectedAt: string;
  resolutionStatus: 'PENDING' | 'RESOLVED';
  resolvedValue?: string;
  resolutionNotes?: string;
}

export type PostType = 
  | 'job'
  | 'interview_recruitment'
  | 'written_exam_recruitment'
  | 'admission'
  | 'merit_list'
  | 'result'
  | 'admit-card'
  | 'answer-key'
  | 'scholarship'
  | 'scheme'
  | 'job_fair'
  | 'counselling'
  | 'certificate'
  | 'notification'
  | 'other';

export type PostStatus = 'draft' | 'published' | 'scheduled';

export interface CustomImportantDate {
  id: string;
  label?: string;
  titleEn?: string;
  titleHi?: string;
  labelHi?: string;
  value?: string;
  dateValue?: string;
  isHighlight?: boolean;
  isHighlighted?: boolean;
  category?: 'application' | 'exam' | 'admitCard' | 'result' | 'correction' | 'interview' | 'other';
}

export interface DynamicLink {
  id: string;
  title?: string;
  titleEn?: string;
  titleHi?: string;
  buttonText?: string;
  buttonTextHi?: string;
  buttonLabelEn?: string;
  buttonLabelHi?: string;
  url: string;
  linkType: 'apply' | 'notification' | 'admitCard' | 'result' | 'answerKey' | 'website' | 'login' | 'correction' | 'syllabus' | 'telegram' | 'whatsapp' | 'other' | 'pdf' | 'admit-card' | 'social';
  openInNewTab?: boolean;
  buttonStyle?: 'primary' | 'success' | 'danger' | 'amber' | 'purple' | 'outline';
  isHighlighted?: boolean;
  statusBadge?: string;
}

export interface SeoMetadata {
  seoTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  secondaryKeywords?: string[];
  slug?: string;
  canonicalUrl?: string;
  metaRobots?: 'index, follow' | 'noindex, follow' | 'index, nofollow' | 'noindex, nofollow';
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  schemaType?: 'JobPosting' | 'Article' | 'NewsArticle' | 'Event' | 'EducationEvent' | 'FAQPage';
}

export interface ArticleHeading {
  id: string;
  level: 'h2' | 'h3';
  titleEn: string;
  titleHi?: string;
  contentEn?: string;
  contentHi?: string;
  bulletPointsEn?: string[];
  bulletPointsHi?: string[];
}

export interface NoticeAlertBox {
  type?: 'info' | 'warning' | 'important' | 'success';
  boxType?: 'info' | 'warning' | 'important' | 'success';
  titleEn?: string;
  titleHi?: string;
  textEn?: string;
  textHi?: string;
  contentEn?: string;
  contentHi?: string;
}

export interface CustomTableBlock {
  titleEn: string;
  titleHi?: string;
  headers: string[];
  rows: string[][];
}

export interface RichArticleContent {
  headings?: ArticleHeading[];
  noticeBox?: NoticeAlertBox;
  customTable?: CustomTableBlock;
  quoteHighlight?: { en?: string; hi?: string; contentEn?: string; contentHi?: string };
  youtubeVideoUrl?: string;
  pdfViewerUrl?: string;
  customDisclaimer?: { en?: string; hi?: string; titleEn?: string; titleHi?: string; contentEn?: string; contentHi?: string };
}

export interface PostItem {
  id: string;
  slug: string;
  year: number; // e.g., 2026
  category: CategoryType;
  subcategory?: string;
  postType?: PostType;
  postStatus?: PostStatus;
  scheduledPublishDate?: string;
  stateScope: 'Bihar' | 'Central' | 'All India' | 'State Specific';
  department?: string;
  examName?: string;
  examNameHi?: string;
  organizationEn: string;
  organizationHi: string;
  postNameEn: string;
  postNameHi: string;
  titleEn: string;
  titleHi: string;
  shortSummaryEn: string;
  shortSummaryHi: string;
  longDescriptionEn?: string;
  longDescriptionHi?: string;

  advertisementNumber?: string;
  notificationNumber?: string;
  notificationDate?: string;

  totalVacanciesOrAmount?: string;
  vacancyBreakdown?: VacancyBreakdown;
  salaryPayScale?: string;
  jobLocation?: string;
  experience?: string;
  authorName?: string;

  computedStatus: ComputedStatus;
  verificationStatus: VerificationStatus;
  isDemoData: boolean; // Explicit transparency rule

  isNew?: boolean;
  isHot?: boolean;
  isTrending?: boolean;
  isEndingSoon?: boolean;

  lastUpdated: string;
  postedDate: string;
  lastVerifiedDate: string;

  importantDates: ImportantDates;
  customImportantDates?: CustomImportantDate[];
  applicationFee?: ApplicationFee;
  ageLimit?: AgeLimit;
  eligibility?: EligibilityItem[];

  requiredDocuments?: {
    en: string[];
    hi: string[];
  };
  selectionProcess?: {
    en: string[];
    hi: string[];
  };
  examPattern?: {
    en: string[];
    hi: string[];
  };
  howToApply: {
    en: string[];
    hi: string[];
  };
  howToDownload?: {
    en: string[];
    hi: string[];
  };
  importantInstructions?: {
    en: string[];
    hi: string[];
  };

  officialLinks: OfficialLinks;
  dynamicLinks?: DynamicLink[];
  primarySourceName: string;
  primarySourceUrl: string;
  fieldSources?: Record<string, FieldSourceRef>;

  updateHistory?: UpdateHistoryItem[];
  conflictLogs?: ConflictLogItem[];

  faqs?: FaqItem[];
  tags?: string[];
  seoKeywords?: string[];
  seo?: SeoMetadata;
  richContent?: RichArticleContent;
  customBannerImage?: string;
  bannerType?: 'dynamic' | 'custom';
  customBannerTitle?: string;

  // Master Prompt v2.0 enhancements
  session?: string;
  qualityScores?: QualityScores;
  factSheet?: FactSheet;
  primaryArticleId?: string;
  duplicateScore?: number;
  officialSources?: Array<{ name: string; url: string; type?: string; verifiedAt?: string; isOfficial?: boolean }>;
  verificationScore?: number;
  sourceQualityScore?: number;
  canonicalUrl?: string;
  publishedAt?: string;
}

export type ContentDecision = 'UPDATE_EXISTING' | 'CREATE_NEW' | 'MANUAL_REVIEW';

export type ResearchResultStatus = 
  | 'VERIFIED'
  | 'PARTIALLY_VERIFIED'
  | 'NEEDS_REVIEW'
  | 'RESEARCH_FAILED'
  | 'CONFLICT';

export type OfficialSourceType = 
  | 'OFFICIAL_PDF'
  | 'OFFICIAL_GOVT_PORTAL'
  | 'OFFICIAL_DEPT_PORTAL'
  | 'OFFICIAL_ADMISSION_PORTAL'
  | 'PRESS_RELEASE'
  | 'VERIFIED_SOCIAL'
  | 'SECONDARY_SOURCE'
  | 'OTHER';

export interface QualityScores {
  accuracy: number; // 0-100
  sourceQuality: number; // 0-100
  completeness: number; // 0-100
  seo: number; // 0-100
  readability: number; // 0-100
  duplicateSafety: number; // 0-100
}

export interface FactSheetSource {
  name: string;
  url: string;
  verified: boolean;
  type: OfficialSourceType | string;
  domainVerified?: boolean;
  isOfficial?: boolean;
  evidenceSnippet?: string;
  verificationStatus?: 'VERIFIED' | 'PARTIALLY_VERIFIED' | 'UNVERIFIED' | 'CONFLICT';
}

export interface FactEvidenceItem {
  id: string;
  fact: string;
  fieldKey: string;
  value: string | null;
  sourceName: string;
  sourceUrl: string;
  sourceType: OfficialSourceType | string;
  evidence: string; // Exact text snippet/quote from official source
  status: 'VERIFIED' | 'PARTIALLY_VERIFIED' | 'NOT_FOUND' | 'CONFLICT' | 'NOT_APPLICABLE' | 'NEEDS_REVIEW';
  isApplicable: boolean;
  notes?: string;
  category?: 'NUMERIC' | 'DATE' | 'QUALIFICATION' | 'PROCESS' | 'LINK' | 'GENERAL';
}

export interface NumericFactItem {
  fact: string;
  fieldKey: string;
  value: string;
  source: string;
  sourceUrl: string;
  sourceType?: OfficialSourceType | string;
  evidence?: string;
  status: 'VERIFIED' | 'UNVERIFIED' | 'CONFLICT' | 'NOT_APPLICABLE' | 'UNKNOWN';
  isApplicable: boolean;
  notes?: string;
}

export interface MissingFactItem {
  field: string;
  labelEn: string;
  labelHi: string;
  reason: string;
  isCriticalForPostType: boolean;
}

export interface FactSheetConflict {
  field: string;
  fieldLabel?: string;
  sourceA: {
    name: string;
    url: string;
    value: string;
  } | string;
  sourceB: {
    name: string;
    url: string;
    value: string;
  } | string;
  note: string;
  resolved?: boolean;
}

export interface ResearchDebugInfo {
  session: string;
  topic: string;
  startTime: number;
  endTime: number;
  durationMs: number;
  geminiStatus: string;
  searchExecuted: boolean;
  citationsCount: number;
  extractedFactsCount: number;
  verificationResult: string;
  errorCode?: string;
}

export type ResearchDiagnosticStage = 
  | 'FRONTEND_REQUEST'
  | 'BACKEND_ROUTE'
  | 'FETCH_GEMINI'
  | 'GOOGLE_SEARCH_GROUNDING'
  | 'EXTRACT_CITATIONS'
  | 'VALIDATE_EVIDENCE'
  | 'FACT_SHEET_BUILD';

export interface FactSheet {
  researchSessionId?: string;
  researchTimestamp?: string;
  stage?: ResearchDiagnosticStage;
  retryable?: boolean;
  debugInfo?: ResearchDebugInfo;
  topic: string;
  authority: string;
  department: string;
  category: string;
  postType: string;
  year: number;
  session?: string;
  cycle?: string;
  researchStatus?: ResearchResultStatus;
  currentStatus: string;
  applicableFields: string[];
  maskedFields: string[];
  evidenceFacts?: FactEvidenceItem[];
  numericVerifications: NumericFactItem[];
  missingFacts?: MissingFactItem[];
  conflicts?: FactSheetConflict[];
  importantDates: Record<string, string | null>;
  eligibility: string[];
  educationalQualification: string;
  ageLimit: {
    minAge?: string;
    maxAge?: string;
    asOnDate?: string;
    relaxationRule?: string;
  };
  applicationFee: Record<string, string>;
  vacancyDetails?: string | null;
  salaryBenefits?: string | null;
  scholarshipDetails?: {
    scholarshipAmount?: string;
    incomeLimit?: string;
    courseCriteria?: string;
    categoryCriteria?: string;
    renewalProcess?: string;
  };
  interviewDetails?: {
    interviewDate?: string;
    interviewVenue?: string;
    reportingTime?: string;
  };
  jobFairDetails?: {
    organizer?: string;
    venue?: string;
    date?: string;
    time?: string;
    participatingEmployers?: string[];
    helpline?: string;
  };
  schemeDetails?: {
    objective?: string;
    benefitAmount?: string;
    targetBeneficiaries?: string;
  };
  requiredDocuments: string[];
  selectionProcess: string[];
  examDetails?: string;
  resultMeritListDetails?: string;
  admissionDetails?: string;
  howToCheck: string[];
  howToApply: string[];
  importantInstructions: string[];
  officialWebsite: string;
  officialLinks: Record<string, string>;
  sourcesList: FactSheetSource[];
  verificationStatus: VerificationStatus;
  isSourceBacked?: boolean;
  publishEligibility?: {
    canPublish: boolean;
    canGenerateArticle: boolean;
    blockers: string[];
    warnings: string[];
  };
}

export interface DuplicateMatch {
  post: PostItem;
  score: number; // 0-100%
  reasons: string[];
  isSameEvent: boolean;
  isSameCycle: boolean;
  yearMatch: boolean;
  sessionMatch: boolean;
  suggestedAction: ContentDecision;
}

export interface ArticleComparisonChange {
  field: string;
  fieldLabel: string;
  oldVal: string;
  newVal: string;
}

export interface ArticleComparison {
  existingPost: PostItem;
  newPostCandidate: PostItem;
  changes: {
    added: string[];
    updated: ArticleComparisonChange[];
    expired: string[];
    removedOrCorrected: string[];
  };
}

export interface AuditLogEntry {
  id: string;
  action: 'CREATE' | 'UPDATE' | 'PUBLISH' | 'DRAFT' | 'ARCHIVE' | 'RESEARCH' | 'CONFLICT_DETECTED';
  postId: string;
  postTitle?: string;
  previousStatus?: string;
  newStatus?: string;
  timestamp: string;
  researchStatus?: string;
  verificationStatus?: string;
  duplicateStatus?: string;
  changesSummary?: string;
  details?: Record<string, any>;
}

export type PolicyPageType = 
  | 'about'
  | 'about-us'
  | 'contact'
  | 'contact-us'
  | 'privacy-policy'
  | 'terms'
  | 'terms-and-conditions'
  | 'disclaimer'
  | 'cookie-policy'
  | 'editorial-policy'
  | 'correction-policy'
  | 'dmca'
  | 'sitemap'
  | 'faq';

export type ActiveView = 
  | { type: 'home' }
  | { type: 'category'; category: CategoryType }
  | { type: 'detail'; slug: string }
  | { type: 'post'; slug: string }
  | { type: 'policy'; slug: string; page?: string }
  | { type: 'admin' }
  | { type: 'admin-login' }
  | { type: 'search'; query: string }
  | { type: 'bookmarks' };

export interface PolicyPage {
  slug: string;
  titleEn: string;
  titleHi: string;
  lastUpdated: string;
  sections: {
    headingEn: string;
    headingHi: string;
    bodyEn: string;
    bodyHi: string;
  }[];
}

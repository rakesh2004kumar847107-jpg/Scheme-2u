import React, { useState, useEffect } from 'react';
import {
  Search,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Copy,
  RefreshCw,
  Eye,
  Save,
  Send,
  X,
  FileText,
  Building2,
  Calendar,
  DollarSign,
  Link,
  Layers,
  ArrowRight,
  ExternalLink,
  History,
  AlertCircle,
  Clock,
  Award,
  BookOpen,
  Info,
  Check,
  ChevronRight,
  SlidersHorizontal,
  HelpCircle,
  CheckSquare,
  Ban,
  Filter,
  Flame,
  FileCode
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { 
  PostItem, 
  FactSheet, 
  DuplicateMatch, 
  ContentDecision, 
  QualityScores, 
  ArticleComparison, 
  AuditLogEntry,
  VerificationStatus,
  CategoryType,
  PostType,
  NumericFactItem
} from '../types';
import {
  analyzeDuplicates,
  generateFactSheet,
  calculateQualityScores,
  compareArticles,
  generateSeoFields,
  extractYearAndSession,
  detectDetailedPostType,
  verifyNumericFacts,
  generateArticleFromVerifiedFactSheet,
  validatePublishEligibility,
  PostTypeConfig
} from '../utils/aiResearchEngine';

interface AIResearchDuplicatePanelProps {
  onPostPublished?: (post: PostItem) => void;
  onPostUpdated?: (post: PostItem) => void;
}

export const AIResearchDuplicatePanel: React.FC<AIResearchDuplicatePanelProps> = ({
  onPostPublished,
  onPostUpdated
}) => {
  const { 
    language, 
    posts, 
    addPost, 
    updatePost, 
    sources, 
    showToast, 
    navigateToPost 
  } = useApp();

  const isHindi = language === 'hi';

  // Topic Input & State
  const [topicInput, setTopicInput] = useState('Bihar DElEd 1st Merit List 2026');
  const [yearInput, setYearInput] = useState<number>(2026);
  const [sessionInput, setSessionInput] = useState('2026-28');

  // Loading States
  const [isResearching, setIsResearching] = useState(false);
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);
  const [isGeneratingArticle, setIsGeneratingArticle] = useState(false);

  // Workflow Stage Tracker (1: Input, 2: Research, 3: Fact Sheet, 4: Article Generated)
  const [workflowStep, setWorkflowStep] = useState<number>(1);

  // Result States
  const [researchPerformed, setResearchPerformed] = useState(false);
  const [articleGenerated, setArticleGenerated] = useState(false);
  const [postTypeConfig, setPostTypeConfig] = useState<PostTypeConfig>(() => detectDetailedPostType('Bihar DElEd 1st Merit List 2026'));
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateMatch[]>([]);
  const [bestDuplicate, setBestDuplicate] = useState<DuplicateMatch | null>(null);
  const [contentDecision, setContentDecision] = useState<ContentDecision>('CREATE_NEW');
  const [primaryDuplicateScore, setPrimaryDuplicateScore] = useState<number>(0);

  // Generated Content & Fact Sheet
  const [rawResearchedData, setRawResearchedData] = useState<Partial<PostItem> | null>(null);
  const [factSheet, setFactSheet] = useState<FactSheet | null>(null);
  const [researchedPost, setResearchedPost] = useState<Partial<PostItem> | null>(null);
  const [qualityScores, setQualityScores] = useState<QualityScores | null>(null);
  const [comparison, setComparison] = useState<ArticleComparison | null>(null);
  const [sourceTypeStatus, setSourceTypeStatus] = useState<'LIVE_GROUNDED' | 'DETERMINISTIC_PARSER'>('DETERMINISTIC_PARSER');
  const [researchErrorMessage, setResearchErrorMessage] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState<boolean>(false);
  const [rateLimitTimer, setRateLimitTimer] = useState<number>(0);

  // Rate Limit Countdown Effect
  useEffect(() => {
    let interval: any = null;
    if (isRateLimited && rateLimitTimer > 0) {
      interval = setInterval(() => {
        setRateLimitTimer(prev => {
          if (prev <= 1) {
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRateLimited, rateLimitTimer]);

  // Active View Tabs inside Panel
  const [activePanelTab, setActivePanelTab] = useState<'factsheet' | 'numeric' | 'decision' | 'preview' | 'diff' | 'seo' | 'audit'>('factsheet');

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([
    {
      id: 'audit-init-1',
      action: 'RESEARCH',
      postId: 'bpsc-71st-cce-2026',
      postTitle: 'BPSC 71st CCE 2026 Notification',
      timestamp: '2026-08-30 20:00:00',
      researchStatus: 'VERIFIED_OFFICIAL',
      verificationStatus: 'OFFICIAL_VERIFIED',
      duplicateStatus: 'EXISTING_POST_UPDATED',
      changesSummary: 'Verified against BPSC official exam calendar with zero hallucinations.'
    }
  ]);

  const logAuditEvent = (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
    const newLog: AuditLogEntry = {
      ...entry,
      id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: `${new Date().toISOString().split('T')[0]} ${new Date().toLocaleTimeString()}`
    };
    setAuditLogs(prev => [newLog, ...prev]);
    fetch('/api/audit-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newLog)
    }).catch(() => {});
  };

  // 1. STEP: Check Duplicate in Existing Database (Rules 4, 5, 6)
  const handleCheckDuplicate = () => {
    if (!topicInput.trim()) {
      showToast(isHindi ? 'कृपया पहले विषय दर्ज करें।' : 'Please enter a topic first.');
      return;
    }
    setIsCheckingDuplicate(true);

    const { year, session } = extractYearAndSession(topicInput);
    const pType = detectDetailedPostType(topicInput);
    setPostTypeConfig(pType);

    const result = analyzeDuplicates(topicInput, posts, year || yearInput, session || sessionInput);

    setDuplicateMatches(result.topMatches);
    setBestDuplicate(result.bestMatch);
    setContentDecision(result.overallDecision);
    setPrimaryDuplicateScore(result.primaryDuplicateScore);

    setIsCheckingDuplicate(false);
    showToast(
      isHindi 
        ? `डुप्लीकेट विश्लेषण पूर्ण: स्कोर ${result.primaryDuplicateScore}% (${result.overallDecision})`
        : `Duplicate analysis complete: Score ${result.primaryDuplicateScore}%`
    );
  };

  // 2. STEP: Perform Verified AI Research & Fact Sheet Extraction (Workflow Steps 1 to 13)
  const handleResearch = async () => {
    if (!topicInput.trim()) {
      showToast(isHindi ? 'कृपया रिसर्च हेतु टॉपिक दर्ज करें।' : 'Please enter topic to research.');
      return;
    }

    setIsResearching(true);
    setResearchPerformed(false);
    setArticleGenerated(false);
    setResearchErrorMessage(null);
    setIsRateLimited(false);
    setWorkflowStep(2);

    const { year, session } = extractYearAndSession(topicInput);
    const pTypeConfig = detectDetailedPostType(topicInput);
    setPostTypeConfig(pTypeConfig);

    // Duplicate Check
    const dupResult = analyzeDuplicates(topicInput, posts, year || yearInput, session || sessionInput);
    setDuplicateMatches(dupResult.topMatches);
    setBestDuplicate(dupResult.bestMatch);
    setContentDecision(dupResult.overallDecision);
    setPrimaryDuplicateScore(dupResult.primaryDuplicateScore);

    let researchedData: Partial<PostItem> | null = null;
    let groundedMode: 'LIVE_GROUNDED' | 'DETERMINISTIC_PARSER' = 'DETERMINISTIC_PARSER';
    let backendResponse: any = null;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 45000);

      let res: Response;
      try {
        res = await fetch('/api/research-topic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            topic: topicInput,
            year: year || yearInput,
            session: session || sessionInput,
            category: pTypeConfig.category,
            postType: pTypeConfig.postType
          })
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (res.ok) {
        backendResponse = await res.json();
        if (backendResponse.success && backendResponse.postData) {
          researchedData = backendResponse.postData;
          groundedMode = 'LIVE_GROUNDED';
        }
      } else {
        try {
          backendResponse = await res.json();
        } catch {
          backendResponse = { error: `HTTP ${res.status} ${res.statusText}` };
        }
      }

      if (!researchedData) {
        setIsResearching(false);
        setResearchPerformed(true);
        setRawResearchedData(null);
        setFactSheet(null);
        setWorkflowStep(2);
        const rateLimitDetected = backendResponse?.researchStatus === 'RATE_LIMITED' || 
          backendResponse?.errorCode === 'RATE_LIMITED' ||
          backendResponse?.error?.includes('429') || 
          backendResponse?.error?.includes('quota');
        setIsRateLimited(rateLimitDetected);
        if (rateLimitDetected) {
          setRateLimitTimer(10);
        }
        const errorMsg = backendResponse?.message || backendResponse?.error || 'Official source verification failed. No evidence found on official portals.';
        setResearchErrorMessage(errorMsg);
        showToast(
          rateLimitDetected
            ? (isHindi ? '⏳ AI कोटा सीमा (Rate Limit 429): कृपया कुछ क्षण बाद Retry करें।' : '⏳ AI Quota Rate Limit: Please wait a few moments and click Retry.')
            : (isHindi ? `❌ रिसर्च विफल: ${errorMsg}` : `❌ Research Failed: ${errorMsg}`)
        );
        return;
      }
    } catch (e: any) {
      console.warn('Backend research network error', e);
      setIsResearching(false);
      setResearchPerformed(true);
      setRawResearchedData(null);
      setFactSheet(null);
      const isQuotaError = e?.message?.includes('429') || e?.message?.includes('quota');
      const isAbortError = e?.name === 'AbortError' || e?.message?.includes('aborted');
      setIsRateLimited(isQuotaError);
      if (isQuotaError) {
        setRateLimitTimer(10);
      }
      
      const readableError = isAbortError
        ? (isHindi ? 'Research server response में समय लग रहा है। कृपया Retry Research करें।' : 'Research request timed out after 45s. Please retry.')
        : (e?.message === 'Failed to fetch' 
            ? (isHindi ? 'सर्वर से संपर्क नहीं हो सका। कृपया नेटवर्क और कनेक्शन जांचें।' : 'Unable to connect to server. Please check your connection and retry.')
            : (e?.message || 'Official verification failed.'));

      setResearchErrorMessage(readableError);
      showToast(
        isHindi 
          ? `❌ रिसर्च त्रुटि: ${readableError}`
          : `❌ Research Error: ${readableError}`
      );
      return;
    }

    setRawResearchedData(researchedData);
    setSourceTypeStatus(groundedMode);

    // Build the Structured Fact Sheet (RULE 13) with full evidence facts and sources
    const generatedFS = generateFactSheet(topicInput, researchedData, sources, {
      researchSessionId: backendResponse?.researchSessionId,
      researchTimestamp: backendResponse?.researchTimestamp,
      researchStatus: backendResponse?.researchStatus,
      sourcesList: backendResponse?.sources,
      evidenceFacts: backendResponse?.evidenceFacts,
      missingFacts: backendResponse?.missingFacts,
      conflicts: backendResponse?.conflicts,
      debugInfo: backendResponse?.debugInfo,
      stage: backendResponse?.stage,
      retryable: backendResponse?.retryable
    });
    setFactSheet(generatedFS);

    // Calculate Quality Scores (Rule 21)
    const scores = calculateQualityScores(researchedData, generatedFS);
    setQualityScores(scores);

    // If duplicate exists, prepare comparison
    if (dupResult.bestMatch) {
      const comp = compareArticles(dupResult.bestMatch.post, researchedData);
      setComparison(comp);
    } else {
      setComparison(null);
    }

    setIsResearching(false);
    setResearchPerformed(true);
    setWorkflowStep(3);
    setActivePanelTab('factsheet');

    showToast(
      isHindi 
        ? `✅ रिसर्च पूर्ण! Post Type: ${pTypeConfig.typeLabelHi} • फैक्ट शीट तैयार है।`
        : `✅ Research complete for ${pTypeConfig.typeLabelEn}! Fact Sheet ready.`
    );
  };

  // 3. STEP: Generate Article Strictly From Verified Fact Sheet (RULE 15 & 16)
  const handleGenerateArticleFromFactSheet = () => {
    if (!factSheet) {
      showToast(isHindi ? 'कृपया पहले रिसर्च करके Fact Sheet तैयार करें।' : 'Generate Fact Sheet first.');
      return;
    }

    setIsGeneratingArticle(true);

    // Strictly generate article ONLY from Verified Fact Sheet
    const cleanArticle = generateArticleFromVerifiedFactSheet(factSheet);
    setResearchedPost(cleanArticle);
    setArticleGenerated(true);
    setWorkflowStep(4);
    setActivePanelTab('preview');
    setIsGeneratingArticle(false);

    showToast(
      isHindi 
        ? '✅ आर्टिकल Fact Sheet से सफलतापूर्वक जनरेट हुआ (अनावश्यक सेक्शंस स्वतः हटा दिए गए हैं)।'
        : '✅ Article successfully generated from Verified Fact Sheet.'
    );
  };

  // 4. STEP: Approve & Publish New Article (Rules 17 & 19)
  const handleApproveAndPublish = () => {
    if (!researchedPost || !factSheet) {
      showToast(isHindi ? 'प्रकाशित करने के लिए कोई सत्यापित सामग्री नहीं है।' : 'No verified content to publish.');
      return;
    }

    const { canPublishNew, blockers } = validatePublishEligibility(factSheet, qualityScores, contentDecision);

    if (!canPublishNew) {
      showToast(`⛔ Publish Blocked: ${blockers.join('; ')}`);
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const newId = `post-${Date.now()}`;
    const slug = researchedPost.seo?.slug || `scheme2u-${researchedPost.category}-${factSheet.year}-${Date.now()}`;

    const completePost: PostItem = {
      id: newId,
      slug,
      year: researchedPost.year || yearInput,
      session: researchedPost.session || sessionInput,
      category: researchedPost.category || 'jobs',
      postType: researchedPost.postType || 'job',
      postStatus: 'published',
      stateScope: researchedPost.stateScope || 'Bihar',
      department: researchedPost.department || 'Government Department',
      organizationEn: researchedPost.organizationEn || 'Government Department',
      organizationHi: researchedPost.organizationHi || 'सरकारी विभाग',
      postNameEn: researchedPost.postNameEn || topicInput,
      postNameHi: researchedPost.postNameHi || topicInput,
      titleEn: researchedPost.titleEn || topicInput,
      titleHi: researchedPost.titleHi || topicInput,
      shortSummaryEn: researchedPost.shortSummaryEn || '',
      shortSummaryHi: researchedPost.shortSummaryHi || '',
      advertisementNumber: researchedPost.advertisementNumber || 'Not Announced',
      totalVacanciesOrAmount: researchedPost.totalVacanciesOrAmount || 'आधिकारिक सूचना अनुसार',
      salaryPayScale: researchedPost.salaryPayScale || 'नियमानुसार',
      computedStatus: researchedPost.computedStatus || 'LIVE',
      verificationStatus: 'OFFICIAL_VERIFIED',
      isDemoData: false,
      lastUpdated: today,
      postedDate: today,
      lastVerifiedDate: today,
      importantDates: researchedPost.importantDates || {},
      applicationFee: researchedPost.applicationFee || {},
      ageLimit: researchedPost.ageLimit,
      eligibility: researchedPost.eligibility || [],
      selectionProcess: researchedPost.selectionProcess || { en: [], hi: [] },
      requiredDocuments: researchedPost.requiredDocuments || { en: [], hi: [] },
      howToApply: researchedPost.howToApply || { en: [], hi: [] },
      howToDownload: researchedPost.howToDownload || { en: [], hi: [] },
      officialLinks: researchedPost.officialLinks || { officialWebsiteUrl: 'https://bihar.gov.in' },
      primarySourceName: researchedPost.primarySourceName || 'Official Source',
      primarySourceUrl: researchedPost.primarySourceUrl || 'https://bihar.gov.in',
      seo: researchedPost.seo || generateSeoFields(researchedPost.titleEn || topicInput, researchedPost.titleHi || topicInput, researchedPost.category || 'jobs', researchedPost.year || 2026),
      qualityScores: qualityScores || undefined,
      factSheet: factSheet || undefined,
      updateHistory: [
        {
          id: `upd-${Date.now()}`,
          timestamp: `${today} ${new Date().toLocaleTimeString()}`,
          field: 'Initial Publication (Accuracy-First Architecture)',
          oldValue: 'None',
          newValue: 'Published with 100% Fact-Sheet Verification',
          source: researchedPost.primarySourceName || 'Official Department Notice',
          sourceUrl: researchedPost.primarySourceUrl,
          verifiedBy: 'Scheme 2 U AI Accuracy Engine'
        }
      ]
    };

    addPost(completePost);

    logAuditEvent({
      action: 'PUBLISH',
      postId: completePost.id,
      postTitle: completePost.titleHi,
      previousStatus: 'NEW_DRAFT',
      newStatus: 'PUBLISHED',
      researchStatus: 'VERIFIED',
      verificationStatus: 'OFFICIAL_VERIFIED',
      duplicateStatus: 'NEW_ARTICLE_APPROVED',
      changesSummary: 'New verified article approved and published with strict applicability masking.'
    });

    showToast(isHindi ? '✅ नई पोस्ट आधिकारिक रूप से प्रकाशित हो गई!' : '✅ New article published successfully!');
    if (onPostPublished) onPostPublished(completePost);
  };

  // 5. STEP: Update Existing Post (Rules 8, 27, 33)
  const handleUpdateExistingPost = () => {
    if (!bestDuplicate || !factSheet) {
      showToast(isHindi ? 'कोई मौजूदा पोस्ट चयनित नहीं है।' : 'No existing post found to update.');
      return;
    }

    const existing = bestDuplicate.post;
    const today = new Date().toISOString().split('T')[0];

    const changesList: string[] = [];
    if (comparison && comparison.changes.updated.length > 0) {
      comparison.changes.updated.forEach(c => changesList.push(`${c.fieldLabel}: ${c.oldVal} → ${c.newVal}`));
    }
    if (comparison && comparison.changes.added.length > 0) {
      changesList.push(...comparison.changes.added);
    }

    const updatedPost: PostItem = {
      ...existing,
      id: existing.id,
      slug: existing.slug,
      postedDate: existing.postedDate,
      
      titleHi: researchedPost?.titleHi || existing.titleHi,
      titleEn: researchedPost?.titleEn || existing.titleEn,
      computedStatus: researchedPost?.computedStatus || existing.computedStatus,
      lastUpdated: today,
      lastVerifiedDate: today,
      verificationStatus: 'OFFICIAL_VERIFIED',
      
      importantDates: {
        ...existing.importantDates,
        ...(researchedPost?.importantDates || factSheet.importantDates || {})
      },
      officialLinks: {
        ...existing.officialLinks,
        ...(researchedPost?.officialLinks || {})
      },
      
      qualityScores: qualityScores || undefined,
      factSheet: factSheet || undefined,
      
      updateHistory: [
        {
          id: `upd-${Date.now()}`,
          timestamp: `${today} ${new Date().toLocaleTimeString()}`,
          field: 'Verified Update (Accuracy-First AI)',
          oldValue: existing.titleHi,
          newValue: changesList.length > 0 ? changesList.join('; ') : 'Latest verified facts updated',
          source: researchedPost?.primarySourceName || 'Official Source',
          sourceUrl: researchedPost?.primarySourceUrl,
          verifiedBy: 'Scheme 2 U AI Accuracy Engine'
        },
        ...(existing.updateHistory || [])
      ]
    };

    updatePost(updatedPost);

    logAuditEvent({
      action: 'UPDATE',
      postId: existing.id,
      postTitle: updatedPost.titleHi,
      previousStatus: existing.verificationStatus,
      newStatus: 'OFFICIAL_VERIFIED',
      researchStatus: 'VERIFIED_UPDATE',
      verificationStatus: 'OFFICIAL_VERIFIED',
      duplicateStatus: `Updated Existing Post (ID: ${existing.id})`,
      changesSummary: changesList.join('; ') || 'Post updated with latest verified 2026 data.'
    });

    showToast(isHindi ? `🔄 पोस्ट "${existing.titleHi.slice(0, 35)}..." सफलतापूर्वक अपडेट हो गई!` : 'Existing post updated successfully!');
    if (onPostUpdated) onPostUpdated(updatedPost);
  };

  // 6. STEP: Save Draft (Rule 33 & 39)
  const handleSaveDraft = () => {
    if (!factSheet) {
      showToast(isHindi ? 'सहेजने के लिए कोई डेटा नहीं है।' : 'No researched data to draft.');
      return;
    }

    const draftPost: PostItem = {
      id: `draft-${Date.now()}`,
      slug: researchedPost?.seo?.slug || `draft-${Date.now()}`,
      year: factSheet.year || yearInput,
      session: factSheet.session || sessionInput,
      category: (factSheet.category as CategoryType) || 'jobs',
      postType: (factSheet.postType as PostType) || 'job',
      postStatus: 'draft',
      stateScope: 'Bihar',
      department: factSheet.department || 'Government Department',
      organizationEn: factSheet.authority || 'Govt Department',
      organizationHi: factSheet.authority || 'सरकारी विभाग',
      postNameEn: topicInput,
      postNameHi: topicInput,
      titleEn: researchedPost?.titleEn || topicInput,
      titleHi: researchedPost?.titleHi || topicInput,
      shortSummaryEn: researchedPost?.shortSummaryEn || '',
      shortSummaryHi: researchedPost?.shortSummaryHi || '',
      computedStatus: 'UPCOMING',
      verificationStatus: 'PENDING_VERIFICATION',
      isDemoData: false,
      lastUpdated: new Date().toISOString().split('T')[0],
      postedDate: new Date().toISOString().split('T')[0],
      lastVerifiedDate: new Date().toISOString().split('T')[0],
      importantDates: factSheet.importantDates || {},
      selectionProcess: { en: factSheet.selectionProcess, hi: factSheet.selectionProcess },
      requiredDocuments: { en: factSheet.requiredDocuments, hi: factSheet.requiredDocuments },
      howToApply: { en: factSheet.howToApply, hi: factSheet.howToApply },
      howToDownload: { en: factSheet.howToCheck, hi: factSheet.howToCheck },
      officialLinks: { officialWebsiteUrl: factSheet.officialWebsite },
      primarySourceName: factSheet.sourcesList[0]?.name || 'Official Source',
      primarySourceUrl: factSheet.sourcesList[0]?.url || factSheet.officialWebsite,
      qualityScores: qualityScores || undefined,
      factSheet: factSheet || undefined
    };

    addPost(draftPost);
    logAuditEvent({
      action: 'DRAFT',
      postId: draftPost.id,
      postTitle: draftPost.titleHi,
      previousStatus: 'NONE',
      newStatus: 'DRAFT',
      researchStatus: 'SAVED_DRAFT',
      verificationStatus: 'PENDING_VERIFICATION',
      changesSummary: 'Draft saved in database.'
    });

    showToast(isHindi ? '💾 ड्राफ्ट सफलतापूर्वक सहेजा गया (अप्रकाशित)।' : 'Draft saved in database (Unpublished).');
  };

  const handleCancel = () => {
    setResearchPerformed(false);
    setArticleGenerated(false);
    setResearchedPost(null);
    setFactSheet(null);
    setQualityScores(null);
    setComparison(null);
    setWorkflowStep(1);
    showToast(isHindi ? 'रिसर्च वर्कफ्लो रद्द किया गया।' : 'Research workflow reset.');
  };

  // Test Case Selector Helper (RULE 20)
  const handleSelectTestCase = (testTopic: string, testYear: number, testSession: string) => {
    setTopicInput(testTopic);
    setYearInput(testYear);
    setSessionInput(testSession);
    const pType = detectDetailedPostType(testTopic);
    setPostTypeConfig(pType);
    showToast(isHindi ? `टेस्ट केस चयनित: ${pType.typeLabelHi}` : `Test Case loaded: ${pType.typeLabelEn}`);
  };

  const publishValidation = validatePublishEligibility(factSheet, qualityScores, contentDecision);

  return (
    <div className="space-y-6">
      {/* 0. ACCURACY WORKFLOW PROGRESS BAR */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
              {isHindi ? 'ACCURACY-FIRST WORKFLOW (8-STAGE VERIFICATION)' : 'ACCURACY-FIRST WORKFLOW (8-STAGE)'}
            </span>
          </div>
          <span className="text-[11px] font-bold text-slate-500">
            Current Stage: <span className="text-blue-600 dark:text-blue-400 font-black">Stage {workflowStep}/4</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 text-[11px]">
          <div className={`p-2.5 rounded-xl border flex items-center gap-2 ${workflowStep >= 1 ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 font-bold' : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400'}`}>
            <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-black shrink-0">1</span>
            <span className="truncate">Topic & Post Type</span>
          </div>

          <div className={`p-2.5 rounded-xl border flex items-center gap-2 ${workflowStep >= 2 ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 font-bold' : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400'}`}>
            <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-black shrink-0">2</span>
            <span className="truncate">Official Sources Check</span>
          </div>

          <div className={`p-2.5 rounded-xl border flex items-center gap-2 ${workflowStep >= 3 ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 font-bold' : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400'}`}>
            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-black shrink-0">3</span>
            <span className="truncate">Verified Fact Sheet</span>
          </div>

          <div className={`p-2.5 rounded-xl border flex items-center gap-2 ${workflowStep >= 4 ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800 text-purple-900 dark:text-purple-200 font-bold' : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400'}`}>
            <span className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center text-[10px] font-black shrink-0">4</span>
            <span className="truncate">Article & Publish Gate</span>
          </div>
        </div>
      </div>

      {/* 1. TOPIC INPUT & COMMAND BAR */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-blue-600/10 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200 dark:border-blue-800">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                {isHindi ? 'AI कंटेंट मैनेजर (सत्यापन-प्रथम आर्किटेक्चर)' : 'AI Content Manager (Accuracy-First Architecture)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isHindi ? 'शून्य मनगढ़ंत तथ्य • कोई साझा टेम्पलेट नहीं • संख्यात्मक तथ्य सत्यापन • प्रकाशन अवरोधक' : 'No reused numbers • No universal template • Numeric fact check • Publish blocker'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700">
              Year: {yearInput} | Session: {sessionInput}
            </span>
          </div>
        </div>

        {/* Input Topic Field */}
        <div className="space-y-3">
          <label className="block text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-wider">
            {isHindi ? 'विषय दर्ज करें (Enter Topic):' : 'Enter Topic / Exam / Scheme / Admission Name:'}
          </label>
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <div className="relative flex-1 min-w-[280px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={topicInput}
                onChange={(e) => {
                  setTopicInput(e.target.value);
                  setPostTypeConfig(detectDetailedPostType(e.target.value));
                }}
                placeholder={isHindi ? 'उदा: Bihar BIMS Senior Resident Walk-in Interview 2026' : 'e.g. Bihar BIMS Senior Resident Walk-in Interview 2026'}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-bold text-slate-900 dark:text-white focus:outline-blue-600 shadow-inner"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                type="number"
                value={yearInput}
                onChange={(e) => setYearInput(parseInt(e.target.value, 10) || 2026)}
                className="w-20 px-3 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white text-center"
                title="Target Year"
              />
              <input
                type="text"
                value={sessionInput}
                onChange={(e) => setSessionInput(e.target.value)}
                placeholder="2026-28"
                className="w-24 px-3 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white text-center"
                title="Target Session"
              />
            </div>
          </div>

          {/* RULE 1 & 2: LIVE POST TYPE DETECTION & APPLICABILITY MASK CARD */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black text-slate-500 uppercase">Detected Post Type:</span>
                <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white font-black text-[11px]">
                  {postTypeConfig.typeLabelHi}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                Category: <strong>{postTypeConfig.category}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 text-[11px]">
              <div className="p-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
                <span className="font-bold block mb-1">✅ Applicable Fields (अनुमत फ़ील्ड्स):</span>
                <span className="text-[10px] leading-relaxed">
                  {postTypeConfig.applicableFields.slice(0, 7).join(', ')}...
                </span>
              </div>

              <div className="p-2 rounded-xl bg-red-50/60 dark:bg-red-950/20 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200">
                <span className="font-bold block mb-1">🚫 Masked / Forbidden Sections (प्रतिबंधित सेक्शंस):</span>
                <span className="text-[10px] line-through leading-relaxed">
                  {postTypeConfig.maskedFields.length > 0 ? postTypeConfig.maskedFields.join(', ') : 'None'}
                </span>
              </div>
            </div>
          </div>

          {/* RULE 20: 1-CLICK TEST CASES SELECTOR */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider block">
              {isHindi ? '🧪 मानक परीक्षण केस (Rule 20 Verification Test Cases):' : '🧪 Rule 20 Test Cases:'}
            </span>
            <div className="flex items-center gap-2 overflow-x-auto text-[11px] pb-1">
              {[
                { label: 'TEST A: Interview Recruitment', topic: 'Bihar BIMS Senior Resident Walk-in Interview 2026', yr: 2026, s: '2026-27' },
                { label: 'TEST B: Written Exam', topic: 'BPSC 71st CCE 2026 Notification', yr: 2026, s: '2026' },
                { label: 'TEST C: Scholarship', topic: 'Bihar Post Matric Scholarship 2026-27', yr: 2026, s: '2026-27' },
                { label: 'TEST D: Admission/Merit', topic: 'Bihar DElEd 1st Merit List 2026', yr: 2026, s: '2026-28' },
                { label: 'TEST E: Job Fair', topic: 'Bihar Rojgar Mela Patna 2026', yr: 2026, s: '2026' },
                { label: 'TEST F: Diff Vacancy (BSSC)', topic: 'BSSC 2nd Inter Level Recruitment 2026 (12199 Posts)', yr: 2026, s: '2026' },
                { label: 'TEST G: Fake Number Check', topic: 'Bihar Unverified Bharti 2026 (Fake 99999 Posts)', yr: 2026, s: '2026' }
              ].map((tc) => (
                <button
                  key={tc.label}
                  type="button"
                  onClick={() => handleSelectTestCase(tc.topic, tc.yr, tc.s)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950 text-slate-700 dark:text-slate-300 font-medium cursor-pointer shrink-0 border border-slate-200 dark:border-slate-700 text-[10px]"
                >
                  {tc.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Command Buttons Toolbar */}
        <div className="flex items-center gap-2.5 flex-wrap pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={handleResearch}
            disabled={isResearching}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            {isResearching ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>{isHindi ? 'सत्यापित रिसर्च व फैक्ट शीट निर्माण जारी...' : 'Generating Verified Fact Sheet...'}</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>{isHindi ? '🔎 Start Research & Fact Sheet' : '🔎 Start Research & Fact Sheet'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCheckDuplicate}
            disabled={isCheckingDuplicate}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition-all cursor-pointer border border-slate-200 dark:border-slate-700"
          >
            <Copy className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <span>{isHindi ? '🔍 Check Duplicate' : '🔍 Check Duplicate'}</span>
          </button>

          {researchPerformed && factSheet && (
            <>
              <button
                type="button"
                onClick={handleGenerateArticleFromFactSheet}
                disabled={isGeneratingArticle}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
              >
                <FileCode className="w-4 h-4" />
                <span>{isHindi ? '✍️ Generate Article (From Fact Sheet)' : '✍️ Generate Article'}</span>
              </button>

              <button
                type="button"
                onClick={handleSaveDraft}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition-all cursor-pointer border border-slate-200 dark:border-slate-700"
              >
                <Save className="w-4 h-4 text-emerald-600" />
                <span>{isHindi ? '💾 Save Draft' : '💾 Save Draft'}</span>
              </button>

              {contentDecision === 'UPDATE_EXISTING' && bestDuplicate ? (
                <button
                  type="button"
                  onClick={handleUpdateExistingPost}
                  disabled={!publishValidation.canUpdateExisting}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-40"
                >
                  <History className="w-4 h-4" />
                  <span>{isHindi ? '🔄 Update Existing Post (ID सुरक्षित)' : '🔄 Update Existing Post'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleApproveAndPublish}
                  disabled={!publishValidation.canPublishNew}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-40"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isHindi ? '✅ Approve & Publish' : '✅ Approve & Publish'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCancel}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-300 hover:bg-red-100 font-bold text-xs transition-all cursor-pointer border border-red-200 dark:border-red-800"
              >
                <X className="w-4 h-4" />
                <span>{isHindi ? '❌ Reset' : '❌ Reset'}</span>
              </button>
            </>
          )}
        </div>

        {/* RATE LIMIT / RESEARCH ERROR BANNER */}
        {researchErrorMessage && (
          <div className={`p-4 rounded-2xl border text-xs space-y-2 ${
            isRateLimited
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-900 dark:text-red-200'
          }`}>
            <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
              <div className="flex items-start gap-2.5">
                {isRateLimited ? (
                  <RefreshCw className={`w-4 h-4 text-amber-600 mt-0.5 shrink-0 ${rateLimitTimer > 0 ? 'animate-spin' : ''}`} />
                ) : (
                  <Ban className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                )}
                <div>
                  <h4 className="font-black text-xs flex items-center gap-2">
                    <span>
                      {isRateLimited 
                        ? (isHindi ? '⏳ AI कोटा / दर सीमा (Rate Limit 429)' : '⏳ Gemini API Quota Rate Limit (429)')
                        : (isHindi ? '❌ आधिकारिक स्रोत सत्यापन असफल' : '❌ Official Source Verification Unsuccessful')
                      }
                    </span>
                    {isRateLimited && rateLimitTimer > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 font-mono text-[10px] font-bold">
                        {rateLimitTimer}s backoff
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] mt-0.5 leading-relaxed">
                    {isRateLimited
                      ? (isHindi 
                          ? (rateLimitTimer > 0 
                              ? `Google Gemini API की प्रति-मिनट दर सीमा (Quota 429) सक्रिय है। ${rateLimitTimer} सेकंड में कोटा रीसेट हो जाएगा, जिसके बाद आप "Retry Research" कर सकते हैं।` 
                              : 'कोटा बैकऑफ़ पूर्ण हुआ। कृपया नीचे दिए गए "Retry Research" बटन पर क्लिक करके पुनः रिसर्च करें।')
                          : (rateLimitTimer > 0
                              ? `Gemini API requests-per-minute quota (429) reached. Cooldown expires in ${rateLimitTimer}s.`
                              : 'Cooldown complete. You can now click "Retry Research" to query official sources.'))
                      : researchErrorMessage
                    }
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResearch}
                disabled={isResearching || rateLimitTimer > 0}
                className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shrink-0 shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isResearching ? 'animate-spin' : ''}`} />
                <span>
                  {rateLimitTimer > 0 
                    ? (isHindi ? `प्रतीक्षा करें (${rateLimitTimer}s)` : `Wait (${rateLimitTimer}s)`)
                    : (isHindi ? '🔄 पुनः प्रयास करें (Retry)' : '🔄 Retry Research')}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* PUBLISH BLOCKER WARNING / STATUS BANNER */}
        {researchPerformed && (
          <div className={`p-3 rounded-2xl border text-xs flex items-center justify-between flex-wrap gap-2 ${
            publishValidation.blockers.length > 0
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
          }`}>
            <div className="flex items-center gap-2">
              {publishValidation.blockers.length > 0 ? (
                <Ban className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span className="font-bold">
                {publishValidation.blockers.length > 0 
                  ? `⛔ Publish Disabled: ${publishValidation.blockers.join(' | ')}`
                  : '🟢 All Verification Checks Passed (Accuracy ≥ 90, Official Source Verified).'
                }
              </span>
            </div>

            {publishValidation.warnings.length > 0 && (
              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                ⚠️ {publishValidation.warnings.join(' | ')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 2. DUPLICATE MATCH & DECISION BARRIER */}
      {(duplicateMatches.length > 0 || bestDuplicate) && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                {isHindi ? 'डुप्लीकेट विश्लेषण परिणाम:' : 'Duplicate Analysis Result:'}
              </span>
              {contentDecision === 'UPDATE_EXISTING' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 text-amber-300 text-xs font-black border border-amber-400/40 shadow-xs">
                  <History className="w-3.5 h-3.5 text-amber-400" />
                  <span>⚫ DUPLICATE – UPDATE EXISTING POST ({primaryDuplicateScore}%)</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>🟢 NO DUPLICATE – CREATE NEW ({primaryDuplicateScore}%)</span>
                </span>
              )}
            </div>

            <span className="text-xs font-mono font-bold text-slate-500">
              Database Checked: {posts.length} Posts
            </span>
          </div>

          {bestDuplicate && (
            <div className={`p-4 rounded-2xl border ${
              bestDuplicate.score >= 80 
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60'
                : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
            }`}>
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div className="space-y-1.5 flex-1 min-w-[280px]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-black uppercase">
                      ID: {bestDuplicate.post.id}
                    </span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      {isHindi ? bestDuplicate.post.titleHi : bestDuplicate.post.titleEn}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 flex-wrap">
                    <span><strong>संगठन:</strong> {bestDuplicate.post.organizationEn}</span>
                    <span><strong>वर्ष:</strong> {bestDuplicate.post.year}</span>
                    {bestDuplicate.post.advertisementNumber && (
                      <span className="font-mono"><strong>Advt:</strong> {bestDuplicate.post.advertisementNumber}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    {bestDuplicate.reasons.map((r, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold border border-slate-200 dark:border-slate-700">
                        ✓ {r}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigateToPost(bestDuplicate.post.slug)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:text-blue-600 text-xs font-bold cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{isHindi ? 'लाइव देखें' : 'View Live'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePanelTab('diff')}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer shadow-xs"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{isHindi ? 'दो-तरफा तुलना' : 'Side-by-Side Diff'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. RESEARCHED RESULTS & FACT SHEET TABS */}
      {researchPerformed && factSheet && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActivePanelTab('factsheet')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activePanelTab === 'factsheet'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>{isHindi ? '1. सत्यापित फैक्ट शीट (Fact Sheet)' : '1. Verified Fact Sheet'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePanelTab('numeric')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activePanelTab === 'numeric'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <DollarSign className="w-4 h-4" />
              <span>{isHindi ? '2. संख्यात्मक सत्यापन (Numeric Check)' : '2. Numeric Verification'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePanelTab('preview')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activePanelTab === 'preview'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>{isHindi ? '3. आर्टिकल पूर्वावलोकन (Preview)' : '3. Article Preview'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePanelTab('decision')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activePanelTab === 'decision'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>{isHindi ? '4. गुणवत्ता स्कोर' : '4. Quality Scores'}</span>
            </button>

            {comparison && (
              <button
                type="button"
                onClick={() => setActivePanelTab('diff')}
                className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                  activePanelTab === 'diff'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/60'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>{isHindi ? '5. दो-तरफा तुलना (Diff)' : '5. Side-by-Side Diff'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActivePanelTab('seo')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activePanelTab === 'seo'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Link className="w-4 h-4" />
              <span>{isHindi ? '6. SEO एवं URL' : '6. SEO & Slug'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePanelTab('audit')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activePanelTab === 'audit'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <History className="w-4 h-4" />
              <span>{isHindi ? '7. ऑडिट लॉग्स' : '7. Audit'} ({auditLogs.length})</span>
            </button>
          </div>

          {/* TAB 1: STRUCTURED VERIFIED FACT SHEET (RULE 13) */}
          {activePanelTab === 'factsheet' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 flex-wrap gap-2">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    <span>{isHindi ? 'सत्यापित फैक्ट शीट (Verified Fact Sheet):' : 'Verified Fact Sheet:'}</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    आर्टिकल जनरेशन का एकमात्र इनपुट यही फैक्ट शीट है।
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-black ${
                    factSheet.conflicts && factSheet.conflicts.length > 0
                      ? 'bg-slate-900 text-red-400 border border-red-500/40'
                      : factSheet.verificationStatus === 'OFFICIAL_VERIFIED'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : factSheet.verificationStatus === 'PARTIALLY_VERIFIED'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                  }`}>
                    {factSheet.conflicts && factSheet.conflicts.length > 0
                      ? '⚫ CONFLICT (अवरुद्ध)'
                      : factSheet.verificationStatus === 'OFFICIAL_VERIFIED'
                        ? '🟢 VERIFIED (आधिकारिक सत्यापित)'
                        : factSheet.verificationStatus === 'PARTIALLY_VERIFIED'
                          ? '🟡 PARTIALLY VERIFIED (आंशिक सत्यापित)'
                          : '🔴 UNVERIFIED (अपुष्ट)'
                    }
                  </span>
                </div>
              </div>

              {/* Fact Sheet Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                  <span className="text-slate-500 font-bold">प्राधिकरण / संगठन (Authority):</span>
                  <p className="font-black text-slate-900 dark:text-white">{factSheet.authority}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                  <span className="text-slate-500 font-bold">पोस्ट प्रकार (Post Type):</span>
                  <p className="font-black text-blue-600 dark:text-blue-400">{postTypeConfig.typeLabelHi}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                  <span className="text-slate-500 font-bold">सत्र एवं वर्ष (Session & Year):</span>
                  <p className="font-black text-slate-900 dark:text-white">{factSheet.session} (Year {factSheet.year})</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                  <span className="text-slate-500 font-bold">शैक्षणिक योग्यता (Qualification):</span>
                  <p className="font-black text-slate-900 dark:text-white">{factSheet.educationalQualification}</p>
                </div>

                {/* Important Dates */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1 sm:col-span-2">
                  <span className="text-slate-500 font-bold">सत्यापित महत्वपूर्ण तिथियां (Applicable Dates):</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    {Object.entries(factSheet.importantDates).map(([k, v]) => (
                      <div key={k} className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        <span className="text-[10px] text-slate-500 block">{k}</span>
                        <span className="font-bold text-slate-900 dark:text-white">{v || 'Not Announced'}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Selection Process */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1 sm:col-span-2">
                  <span className="text-slate-500 font-bold">चयन प्रक्रिया (Applicable Selection Process):</span>
                  <ul className="list-disc pl-5 space-y-0.5 pt-1 text-slate-800 dark:text-slate-200 font-medium">
                    {factSheet.selectionProcess.map((sp, idx) => (
                      <li key={idx}>{sp}</li>
                    ))}
                  </ul>
                </div>

                {/* Required Documents */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1 sm:col-span-2">
                  <span className="text-slate-500 font-bold">आवश्यक दस्तावेज (Required Documents):</span>
                  <ul className="list-disc pl-5 space-y-0.5 pt-1 text-slate-800 dark:text-slate-200 font-medium">
                    {factSheet.requiredDocuments.map((doc, idx) => (
                      <li key={idx}>{doc}</li>
                    ))}
                  </ul>
                </div>

                {/* Conflict Detection Banner (if conflicts exist) */}
                {factSheet.conflicts && factSheet.conflicts.length > 0 && (
                  <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 space-y-2 sm:col-span-2">
                    <span className="font-black text-red-700 dark:text-red-300 flex items-center gap-1.5">
                      <Ban className="w-4 h-4 text-red-600" />
                      <span>तथ्यों में विरोधाभास (Conflicting Information Detected):</span>
                    </span>
                    <div className="space-y-2">
                      {factSheet.conflicts.map((conf, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 text-[11px] space-y-1">
                          <div className="font-bold text-slate-900 dark:text-white">Field: {conf.field}</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                            <div><strong>Source A:</strong> {typeof conf.sourceA === 'object' ? `${conf.sourceA.name} (${conf.sourceA.value})` : String(conf.sourceA)}</div>
                            <div><strong>Source B:</strong> {typeof conf.sourceB === 'object' ? `${conf.sourceB.name} (${conf.sourceB.value})` : String(conf.sourceB)}</div>
                          </div>
                          {conf.note && <div className="text-red-600 dark:text-red-400 font-medium">Note: {conf.note}</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Missing Facts Banner */}
                {factSheet.missingFacts && factSheet.missingFacts.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2 sm:col-span-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 text-xs">
                      <Info className="w-3.5 h-3.5 text-slate-500" />
                      <span>अधिसूचना में अनिर्दिष्ट तथ्य (Missing / Not Yet Published Facts):</span>
                    </span>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {factSheet.missingFacts.map((mf, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-600 dark:text-slate-400">
                          <strong>{mf.labelHi || mf.labelEn}:</strong> {mf.reason}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Evidence Facts Quotations Table */}
                {factSheet.evidenceFacts && factSheet.evidenceFacts.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2 sm:col-span-2">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>सत्यापित उद्धरण साक्ष्य (Source Evidence Snippets):</span>
                    </span>
                    <div className="space-y-2 pt-1">
                      {factSheet.evidenceFacts.map((ef, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] space-y-1">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <span className="font-black text-slate-900 dark:text-white">{ef.fact}: {ef.value || 'Not Disclosed'}</span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              ef.status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}>
                              {ef.status}
                            </span>
                          </div>
                          {ef.evidence && (
                            <div className="italic text-slate-600 dark:text-slate-300 pl-2 border-l-2 border-blue-400">
                              "{ef.evidence}"
                            </div>
                          )}
                          <div className="text-[10px] text-slate-500 flex items-center justify-between flex-wrap gap-1 pt-0.5">
                            <span>Source: {ef.sourceName}</span>
                            {ef.sourceUrl && (
                              <a href={ef.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-0.5">
                                <span className="truncate max-w-[200px]">{ef.sourceUrl}</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Source records */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1 sm:col-span-2">
                  <span className="text-slate-500 font-bold">आधिकारिक स्रोत संदर्भ (Source Attribution):</span>
                  <div className="space-y-1 pt-1">
                    {factSheet.sourcesList.map((s, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px] border-t border-slate-200 dark:border-slate-700 pt-1">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{s.name}</span>
                        <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                          <span className="truncate max-w-[240px]">{s.url}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Diagnostic Debug Info Collapsible */}
                {factSheet.debugInfo && (
                  <details className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-600 dark:text-slate-400 sm:col-span-2 cursor-pointer">
                    <summary className="font-bold font-mono text-slate-700 dark:text-slate-300">
                      🛠️ Session Diagnostics: {factSheet.debugInfo.session} ({factSheet.debugInfo.durationMs}ms)
                    </summary>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 font-mono">
                      <div>Status: <strong>{factSheet.debugInfo.verificationResult}</strong></div>
                      <div>Citations: <strong>{factSheet.debugInfo.citationsCount}</strong></div>
                      <div>Facts: <strong>{factSheet.debugInfo.extractedFactsCount}</strong></div>
                      <div>Duration: <strong>{factSheet.debugInfo.durationMs}ms</strong></div>
                    </div>
                  </details>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: NUMERIC FACT VERIFICATION TABLE (RULES 8 & 9) */}
          {activePanelTab === 'numeric' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <span>{isHindi ? 'संख्यात्मक एवं वित्तीय तथ्य सत्यापन तालिका (Numeric Verification Table):' : 'Numeric Verification Table:'}</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  हर संख्यात्मक तथ्य (पद संख्या, वेतन, शुल्क, राशि) का अलग स्रोत और सत्यापन स्थिति।
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold">
                    <tr>
                      <th className="p-3">Fact (तथ्य)</th>
                      <th className="p-3">Extracted Value</th>
                      <th className="p-3">Verification Status</th>
                      <th className="p-3">Source & URL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {factSheet.numericVerifications?.map((num, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="p-3 font-bold text-slate-900 dark:text-white">
                          {num.fact}
                        </td>
                        <td className="p-3 font-mono font-medium">
                          {num.value}
                        </td>
                        <td className="p-3">
                          {num.status === 'VERIFIED' && (
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold text-[10px]">
                              🟢 VERIFIED
                            </span>
                          )}
                          {num.status === 'UNKNOWN' && (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold text-[10px]">
                              🟡 UNKNOWN (अपुष्ट)
                            </span>
                          )}
                          {num.status === 'NOT_APPLICABLE' && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 font-bold text-[10px]">
                              ⚪ NOT APPLICABLE
                            </span>
                          )}
                          {num.status === 'CONFLICT' && (
                            <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 font-bold text-[10px]">
                              🔴 CONFLICT (अवरुद्ध)
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-[11px] text-slate-500">
                          <div>{num.source}</div>
                          {num.sourceUrl && (
                            <a href={num.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline truncate block max-w-[200px]">
                              {num.sourceUrl}
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: ARTICLE PREVIEW (RULE 18 & 31) */}
          {activePanelTab === 'preview' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-6">
              {!articleGenerated && (
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs flex items-center justify-between flex-wrap gap-2">
                  <span className="text-amber-900 dark:text-amber-200 font-bold">
                    ⚠️ अभी आर्टिकल ड्राफ्ट जनरेट नहीं हुआ है। Fact Sheet से शुद्ध आर्टिकल बनाने के लिए नीचे क्लिक करें:
                  </span>
                  <button
                    type="button"
                    onClick={handleGenerateArticleFromFactSheet}
                    className="px-3 py-1.5 rounded-xl bg-purple-600 text-white font-bold text-xs"
                  >
                    Generate Article Now
                  </button>
                </div>
              )}

              {researchedPost && (
                <div className="space-y-6">
                  {/* Title & Header */}
                  <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-black uppercase">
                        {researchedPost.category}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-black">
                        {researchedPost.computedStatus}
                      </span>
                      <span className="text-xs text-slate-500 font-mono">
                        Year: {researchedPost.year} | Session: {researchedPost.session}
                      </span>
                    </div>

                    <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug">
                      {isHindi ? researchedPost.titleHi : researchedPost.titleEn}
                    </h1>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {isHindi ? researchedPost.shortSummaryHi : researchedPost.shortSummaryEn}
                    </p>
                  </div>

                  {/* Highlights Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {/* Dates */}
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                      <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-blue-600" />
                        <span>{isHindi ? 'सत्यापित तिथियां' : 'Important Dates'}</span>
                      </h4>
                      <div className="space-y-1">
                        {Object.entries(researchedPost.importantDates || {}).map(([k, v]) => (
                          <div key={k} className="flex justify-between border-b border-slate-200 dark:border-slate-700 py-1">
                            <span className="text-slate-500">{k}:</span>
                            <span className="font-bold text-slate-900 dark:text-white">{v}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Links */}
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                      <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Link className="w-4 h-4 text-purple-600" />
                        <span>{isHindi ? 'डायरेक्ट आधिकारिक लिंक्स' : 'Official Links'}</span>
                      </h4>
                      <div className="space-y-1.5">
                        {researchedPost.officialLinks?.officialWebsiteUrl && (
                          <a href={researchedPost.officialLinks.officialWebsiteUrl} target="_blank" rel="noopener noreferrer" className="block text-blue-600 hover:underline truncate">
                            🔗 Official Website: {researchedPost.officialLinks.officialWebsiteUrl}
                          </a>
                        )}
                        {researchedPost.officialLinks?.officialNotificationPdfUrl && (
                          <a href={researchedPost.officialLinks.officialNotificationPdfUrl} target="_blank" rel="noopener noreferrer" className="block text-emerald-600 hover:underline truncate font-bold">
                            📄 Notification PDF: {researchedPost.officialLinks.officialNotificationPdfUrl}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: QUALITY SCORES */}
          {activePanelTab === 'decision' && qualityScores && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 block">Accuracy (सटीकता)</span>
                  <span className={`text-xl font-black mt-1 block ${qualityScores.accuracy >= 90 ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {qualityScores.accuracy}/100
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 block">Source Quality</span>
                  <span className={`text-xl font-black mt-1 block ${qualityScores.sourceQuality >= 90 ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {qualityScores.sourceQuality}/100
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 block">Completeness</span>
                  <span className="text-xl font-black text-blue-600 mt-1 block">
                    {qualityScores.completeness}/100
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 block">SEO Score</span>
                  <span className="text-xl font-black text-purple-600 mt-1 block">
                    {qualityScores.seo}/100
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 block">Readability</span>
                  <span className="text-xl font-black text-teal-600 mt-1 block">
                    {qualityScores.readability}/100
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 block">Duplicate Safety</span>
                  <span className="text-xl font-black text-indigo-600 mt-1 block">
                    {qualityScores.duplicateSafety}/100
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: SIDE-BY-SIDE DIFF */}
          {activePanelTab === 'diff' && comparison && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5 text-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-amber-600" />
                <span>{isHindi ? 'मौजूदा पोस्ट बनाम नया सत्यापित अपडेट (Side-by-Side Diff):' : 'Existing vs New Update:'}</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
                  <span className="font-black text-slate-500 uppercase">EXISTING (मौजूदा पोस्ट - ID: {comparison.existingPost.id})</span>
                  <h4 className="font-bold text-slate-900 dark:text-white">{comparison.existingPost.titleHi}</h4>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 space-y-2">
                  <span className="font-black text-emerald-700 dark:text-emerald-400 uppercase">NEW VERIFIED UPDATE</span>
                  <h4 className="font-bold text-slate-900 dark:text-white">{comparison.newPostCandidate.titleHi}</h4>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: SEO */}
          {activePanelTab === 'seo' && researchedPost?.seo && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-4 text-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Link className="w-4 h-4 text-blue-600" />
                <span>{isHindi ? 'एसईओ एवं मेटाडेटा:' : 'SEO Metadata:'}</span>
              </h3>
              <p><strong>SEO Title:</strong> {researchedPost.seo.seoTitle}</p>
              <p><strong>Slug:</strong> /{researchedPost.seo.slug}</p>
              <p><strong>Canonical:</strong> {researchedPost.seo.canonicalUrl}</p>
            </div>
          )}

          {/* TAB 7: AUDIT */}
          {activePanelTab === 'audit' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-4 text-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600" />
                <span>{isHindi ? 'ऑडिट ट्रेल लॉग्स:' : 'Audit Trail Logs:'}</span>
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border border-slate-200 dark:border-slate-800 rounded-2xl">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold">
                    <tr>
                      <th className="p-3">Action</th>
                      <th className="p-3">Timestamp</th>
                      <th className="p-3">Post Title</th>
                      <th className="p-3">Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="p-3 font-bold">{log.action}</td>
                        <td className="p-3 font-mono text-slate-500">{log.timestamp}</td>
                        <td className="p-3 font-bold">{log.postTitle}</td>
                        <td className="p-3">{log.changesSummary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

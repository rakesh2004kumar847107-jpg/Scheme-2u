import { 
  PostItem, 
  FactSheet, 
  DuplicateMatch, 
  ContentDecision, 
  QualityScores, 
  ArticleComparison, 
  ArticleComparisonChange,
  VerificationStatus,
  ComputedStatus,
  CategoryType,
  PostType,
  OfficialSourceRegistry
} from '../types';

/**
 * Tokenize and normalize text for multi-dimensional similarity analysis
 */
export function normalizeTokens(text: string): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097F]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 1);
}

/**
 * Calculate Jaccard similarity between two token arrays
 */
export function calculateJaccardSimilarity(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersectionCount = 0;
  setA.forEach(item => {
    if (setB.has(item)) intersectionCount++;
  });
  const unionCount = setA.size + setB.size - intersectionCount;
  return unionCount === 0 ? 0 : intersectionCount / unionCount;
}

/**
 * Extract Year and Session from query or text (e.g. 2026, 2025-27, 2026-28)
 */
export function extractYearAndSession(text: string): { year: number; session?: string } {
  const sessionMatch = text.match(/\b(202\d\s*[-–/]\s*20?2\d|202\d\s*[-–/]\s*\d{2})\b/);
  const session = sessionMatch ? sessionMatch[0].replace(/\s+/g, '') : undefined;

  const yearMatch = text.match(/\b(202[4-9]|203[0-5])\b/);
  const year = yearMatch ? parseInt(yearMatch[0], 10) : 2026;

  return { year, session };
}

/**
 * Detect Post Type from topic keywords
 */
export function detectPostType(topic: string): { postType: PostType; category: CategoryType } {
  const lower = topic.toLowerCase();

  if (lower.includes('merit list') || lower.includes('1st merit') || lower.includes('allotment') || lower.includes('selection list')) {
    return { postType: 'admission', category: 'admission' };
  }
  if (lower.includes('admission') || lower.includes('deled') || lower.includes('bed') || lower.includes('counselling') || lower.includes('seat')) {
    return { postType: 'admission', category: 'admission' };
  }
  if (lower.includes('result') || lower.includes('score card') || lower.includes('marksheet') || lower.includes('cut off')) {
    return { postType: 'result', category: 'results' };
  }
  if (lower.includes('admit card') || lower.includes('hall ticket') || lower.includes('call letter') || lower.includes('exam city')) {
    return { postType: 'admit-card', category: 'admit-card' };
  }
  if (lower.includes('answer key') || lower.includes('objection') || lower.includes('response sheet')) {
    return { postType: 'answer-key', category: 'answer-key' };
  }
  if (lower.includes('scholarship') || lower.includes('chhatravritti') || lower.includes('medhasoft') || lower.includes('post matric')) {
    return { postType: 'scholarship', category: 'scholarships' };
  }
  if (lower.includes('yojana') || lower.includes('scheme') || lower.includes('subsidy') || lower.includes('grant') || lower.includes('pension')) {
    return { postType: 'scheme', category: 'schemes' };
  }
  if (lower.includes('recruitment') || lower.includes('bharti') || lower.includes('vacancy') || lower.includes('post') || lower.includes('cce') || lower.includes('teacher') || lower.includes('police')) {
    return { postType: 'job', category: 'jobs' };
  }

  return { postType: 'job', category: 'jobs' };
}

/**
 * Multi-dimensional Duplicate Analyzer (Master Prompt v2.0 Rule 4, 5, 6)
 */
export function analyzeDuplicates(
  inputTopic: string, 
  existingPosts: PostItem[],
  extractedYear: number = 2026,
  extractedSession?: string
): {
  topMatches: DuplicateMatch[];
  bestMatch: DuplicateMatch | null;
  overallDecision: ContentDecision;
  primaryDuplicateScore: number;
} {
  const inputTokens = normalizeTokens(inputTopic);
  const inputLower = inputTopic.toLowerCase();

  const matches: DuplicateMatch[] = [];

  for (const post of existingPosts) {
    const reasons: string[] = [];
    let score = 0;

    // Dimension 1: Exact Advertisement / Notification match (100% duplicate)
    if (post.advertisementNumber && post.advertisementNumber !== 'Not Announced') {
      const advtClean = post.advertisementNumber.toLowerCase().replace(/[^\w]/g, '');
      const inputClean = inputLower.replace(/[^\w]/g, '');
      if (advtClean.length > 4 && inputClean.includes(advtClean)) {
        score += 85;
        reasons.push(`विज्ञापन संख्या (Advt No. ${post.advertisementNumber}) पूर्णतः मेल खाती है`);
      }
    }

    // Dimension 2: Title Similarity
    const titleEnTokens = normalizeTokens(post.titleEn);
    const titleHiTokens = normalizeTokens(post.titleHi);
    const orgTokens = normalizeTokens(post.organizationEn + ' ' + (post.organizationHi || ''));
    const postNameTokens = normalizeTokens(post.postNameEn + ' ' + (post.postNameHi || ''));

    const titleEnSim = calculateJaccardSimilarity(inputTokens, titleEnTokens);
    const titleHiSim = calculateJaccardSimilarity(inputTokens, titleHiTokens);
    const postNameSim = calculateJaccardSimilarity(inputTokens, postNameTokens);
    const orgSim = calculateJaccardSimilarity(inputTokens, orgTokens);

    const maxTitleSim = Math.max(titleEnSim, titleHiSim);
    if (maxTitleSim > 0.4) {
      score += Math.round(maxTitleSim * 45);
      reasons.push(`शीर्षक समानता: ${Math.round(maxTitleSim * 100)}%`);
    }

    if (postNameSim > 0.35) {
      score += Math.round(postNameSim * 30);
      reasons.push(`पद/परीक्षा का नाम मेल खाता है (${Math.round(postNameSim * 100)}%)`);
    }

    if (orgSim > 0.3) {
      score += Math.round(orgSim * 20);
      reasons.push(`संगठन/बोर्ड मेल खाता है (${post.organizationEn})`);
    }

    // Dimension 3: Year & Session Protection (Rule 6)
    const yearMatch = post.year === extractedYear;
    const sessionMatch = !extractedSession || !post.session || post.session === extractedSession;

    if (!yearMatch) {
      // Different year significantly reduces duplicate probability
      score = Math.max(0, score - 35);
      reasons.push(`⚠️ वर्ष अलग है (पोस्ट: ${post.year}, खोज: ${extractedYear})`);
    } else {
      score += 10;
      reasons.push(`समान वर्ष: ${post.year}`);
    }

    if (extractedSession && post.session && extractedSession !== post.session) {
      score = Math.max(0, score - 30);
      reasons.push(`⚠️ सत्र अलग है (पोस्ट: ${post.session}, खोज: ${extractedSession})`);
    }

    // Dimension 4: Same Admission / Recruitment Cycle Event (e.g. Admission -> Merit list -> Result)
    const isSameEventKeywords = 
      (inputLower.includes('deled') && post.slug.includes('deled')) ||
      (inputLower.includes('bpsc') && post.slug.includes('bpsc') && inputLower.includes('71') && post.slug.includes('71')) ||
      (inputLower.includes('csbc') && post.slug.includes('csbc')) ||
      (inputLower.includes('bssc') && post.slug.includes('bssc') && (inputLower.includes('inter') && post.slug.includes('inter')));

    if (isSameEventKeywords && yearMatch) {
      score = Math.max(score, 82);
      reasons.push('समान भर्ती/प्रवेश चक्र का नया अपडेट (Same Cycle Event)');
    }

    // Cap score at 100
    const finalScore = Math.min(100, Math.max(0, score));

    // Determine Suggested Action
    let suggestedAction: ContentDecision = 'CREATE_NEW';
    if (finalScore >= 80) {
      suggestedAction = 'UPDATE_EXISTING';
    } else if (finalScore >= 50) {
      suggestedAction = 'MANUAL_REVIEW';
    }

    if (finalScore >= 35) {
      matches.push({
        post,
        score: finalScore,
        reasons,
        isSameEvent: finalScore >= 80,
        isSameCycle: Boolean(isSameEventKeywords),
        yearMatch,
        sessionMatch,
        suggestedAction
      });
    }
  }

  // Sort descending by similarity score
  matches.sort((a, b) => b.score - a.score);

  const bestMatch = matches.length > 0 ? matches[0] : null;
  const primaryDuplicateScore = bestMatch ? bestMatch.score : 0;

  let overallDecision: ContentDecision = 'CREATE_NEW';
  if (primaryDuplicateScore >= 80) {
    overallDecision = 'UPDATE_EXISTING';
  } else if (primaryDuplicateScore >= 50) {
    overallDecision = 'MANUAL_REVIEW';
  }

  return {
    topMatches: matches.slice(0, 5),
    bestMatch,
    overallDecision,
    primaryDuplicateScore
  };
}

/**
 * Generate Structured Fact Sheet from verified data (Master Prompt v2.0 Rule 16)
 */
export function generateFactSheet(
  topic: string,
  postData: Partial<PostItem>,
  sources: OfficialSourceRegistry[] = []
): FactSheet {
  const { year, session } = extractYearAndSession(topic);
  const { postType, category } = detectPostType(topic);

  const matchedSources = sources.filter(s => 
    s.active && (
      (postData.organizationEn && s.name.toLowerCase().includes(postData.organizationEn.toLowerCase().split(' ')[0])) ||
      s.state === 'Bihar' ||
      s.url.includes('.gov.in') ||
      s.url.includes('.nic.in')
    )
  ).slice(0, 4);

  const sourcesList = matchedSources.map(s => ({
    name: s.name,
    url: s.url,
    verified: true,
    type: s.type,
    domainVerified: s.officialDomainVerified
  }));

  if (sourcesList.length === 0 && postData.primarySourceUrl) {
    sourcesList.push({
      name: postData.primarySourceName || 'Official Department Portal',
      url: postData.primarySourceUrl,
      verified: true,
      type: 'Govt Department',
      domainVerified: postData.primarySourceUrl.includes('.gov.in') || postData.primarySourceUrl.includes('.nic.in')
    });
  }

  const importantDatesMap: Record<string, string> = {};
  if (postData.importantDates?.applicationStart) importantDatesMap['Application Start'] = postData.importantDates.applicationStart;
  if (postData.importantDates?.applicationLastDate) importantDatesMap['Application Last Date'] = postData.importantDates.applicationLastDate;
  if (postData.importantDates?.examDate) importantDatesMap['Exam Date'] = postData.importantDates.examDate;
  if (postData.importantDates?.admitCardDate) importantDatesMap['Admit Card Date'] = postData.importantDates.admitCardDate;
  if (postData.importantDates?.resultDate) importantDatesMap['Result / Merit List Date'] = postData.importantDates.resultDate;

  const appFeeMap: Record<string, string> = {};
  if (postData.applicationFee?.generalObcEws) appFeeMap['General / OBC / EWS'] = postData.applicationFee.generalObcEws;
  if (postData.applicationFee?.scStPwd) appFeeMap['SC / ST / PwD'] = postData.applicationFee.scStPwd;
  if (postData.applicationFee?.female) appFeeMap['Female (Bihar Domicile)'] = postData.applicationFee.female;
  if (postData.applicationFee?.paymentMode) appFeeMap['Payment Mode'] = postData.applicationFee.paymentMode;

  const officialLinksMap: Record<string, string> = {};
  if (postData.officialLinks?.officialWebsiteUrl) officialLinksMap['Official Website'] = postData.officialLinks.officialWebsiteUrl;
  if (postData.officialLinks?.applyOnlineUrl) officialLinksMap['Apply Online'] = postData.officialLinks.applyOnlineUrl;
  if (postData.officialLinks?.officialNotificationPdfUrl) officialLinksMap['Notification PDF'] = postData.officialLinks.officialNotificationPdfUrl;
  if (postData.officialLinks?.resultUrl) officialLinksMap['Result / Selection List'] = postData.officialLinks.resultUrl;

  return {
    topic,
    authority: postData.organizationHi || postData.organizationEn || 'बिहार सरकार / अधिकृत बोर्ड',
    department: postData.department || postData.organizationEn || 'शिक्षा विभाग / कार्मिक विभाग',
    category: postData.category || category,
    postType: postData.postType || postType,
    year: postData.year || year,
    session: postData.session || session || `${year}-${(year + 2).toString().slice(-2)}`,
    currentStatus: postData.computedStatus || 'LIVE',
    importantDates: importantDatesMap,
    eligibility: (postData.eligibility || []).map(e => e.eligibilityHi || e.qualification),
    educationalQualification: (postData.eligibility && postData.eligibility[0]?.qualification) || '12th Pass / Graduate (As per Official Notification)',
    ageLimit: {
      minAge: postData.ageLimit?.minAge || '18 वर्ष',
      maxAge: postData.ageLimit?.maxAge || '37 वर्ष (नियमानुसार छूट लागू)',
      asOnDate: postData.ageLimit?.asOnDate || `01/08/${year}`,
      relaxationRule: postData.ageLimit?.ageRelaxationRule || 'बिहार सरकार के आरक्षण नियमों के अनुसार आयु सीमा में छूट'
    },
    applicationFee: appFeeMap,
    vacancyDetails: postData.totalVacanciesOrAmount || 'आधिकारिक अधिसूचना अनुसार',
    salaryBenefits: postData.salaryPayScale || 'नियमानुसार वेतनमान / मानदेय',
    requiredDocuments: postData.requiredDocuments?.hi || [
      'मैट्रिक (10वीं) एवं इंटरमीडिएट (12वीं) अंकपत्र व प्रमाण पत्र',
      'आधार कार्ड / पहचान प्रमाण पत्र',
      'जाति प्रमाण पत्र (आरक्षण श्रेणी के लिए)',
      'बिहार राज्य मूल निवास (डोमिसाइल) प्रमाण पत्र',
      'पासपोर्ट साइज फोटो एवं हस्ताक्षर'
    ],
    selectionProcess: postData.selectionProcess?.hi || [
      'लिखित / प्रवेश परीक्षा (Entrance / Written Exam)',
      'मेरिट लिस्ट / कॉलेज आवंटन (Merit List / Allotment)',
      'दस्तावेज सत्यापन (Document Verification)',
      'अंतिम नामांकन / चयन (Final Admission / Selection)'
    ],
    howToCheck: postData.howToDownload?.hi || [
      'आधिकारिक वेबसाइट पर जाएं।',
      'होमपेज पर संबंधित लिंक पर क्लिक करें।',
      'अपना रोल नंबर / रजिस्ट्रेशन नंबर एवं जन्मतिथि दर्ज करें।',
      'मेरिट लिस्ट / परिणाम डाउनलोड कर सुरक्षित प्रिंट लें।'
    ],
    howToApply: postData.howToApply?.hi || [
      'आधिकारिक पोर्टल पर जाकर न्यू रजिस्ट्रेशन पूरा करें।',
      'लॉगिन आईडी व पासवर्ड से फॉर्म में सभी व्यक्तिगत एवं शैक्षणिक विवरण भरें।',
      'आवश्यक दस्तावेज, फोटो व हस्ताक्षर अपलोड करें।',
      'श्रेणी अनुसार आवेदन शुल्क का ऑनलाइन भुगतान करें।',
      'आवेदन का अंतिम प्रिंटआउट सुरक्षित रखें।'
    ],
    importantInstructions: postData.importantInstructions?.hi || [
      'आवेदन करने से पहले आधिकारिक विज्ञापन को ध्यानपूर्वक पढ़ें।',
      'केवल आधिकारिक वेबसाइट लिंक का ही उपयोग करें।',
      'किसी भी अनधिकृत स्रोत या भ्रामक सूचना से सावधान रहें।'
    ],
    officialWebsite: postData.officialLinks?.officialWebsiteUrl || 'https://bihar.gov.in',
    officialLinks: officialLinksMap,
    sourcesList,
    verificationStatus: postData.verificationStatus || 'OFFICIAL_VERIFIED',
    conflicts: []
  };
}

/**
 * Calculate Quality Scores for Master Prompt v2.0 (Rule 21 & 35)
 */
export function calculateQualityScores(post: Partial<PostItem>, factSheet?: FactSheet): QualityScores {
  let accuracy = 95;
  let sourceQuality = 94;
  let completeness = 92;
  let seo = 95;
  let readability = 96;
  let duplicateSafety = 98;

  // Source Quality Check
  const hasGovUrl = Boolean(
    post.officialLinks?.officialWebsiteUrl?.includes('.gov.in') ||
    post.officialLinks?.officialWebsiteUrl?.includes('.nic.in') ||
    post.officialLinks?.officialWebsiteUrl?.includes('.ac.in') ||
    post.primarySourceUrl?.includes('.gov.in') ||
    post.primarySourceUrl?.includes('.nic.in')
  );

  if (!hasGovUrl) {
    sourceQuality -= 10;
  }

  // Completeness check
  if (!post.importantDates?.applicationLastDate && !post.importantDates?.resultDate) {
    completeness -= 8;
  }
  if (!post.officialLinks?.officialWebsiteUrl) {
    completeness -= 15;
    accuracy -= 10;
  }

  // SEO check
  if (!post.seo?.seoTitle || !post.seo?.metaDescription) {
    seo -= 12;
  }

  // Verification status effect
  if (post.verificationStatus === 'PARTIALLY_VERIFIED') {
    accuracy = 85;
    sourceQuality = 84;
  } else if (post.verificationStatus === 'UNVERIFIED' || post.verificationStatus === 'REJECTED') {
    accuracy = 60;
    sourceQuality = 55;
  }

  return {
    accuracy: Math.min(100, Math.max(0, accuracy)),
    sourceQuality: Math.min(100, Math.max(0, sourceQuality)),
    completeness: Math.min(100, Math.max(0, completeness)),
    seo: Math.min(100, Math.max(0, seo)),
    readability: Math.min(100, Math.max(0, readability)),
    duplicateSafety: Math.min(100, Math.max(0, duplicateSafety))
  };
}

/**
 * Generate Side-by-Side Diff Comparison for Existing Post Updates (Rule 32)
 */
export function compareArticles(existingPost: PostItem, newPostCandidate: Partial<PostItem>): ArticleComparison {
  const added: string[] = [];
  const updated: ArticleComparisonChange[] = [];
  const expired: string[] = [];
  const removedOrCorrected: string[] = [];

  // Compare Title
  if (newPostCandidate.titleHi && newPostCandidate.titleHi !== existingPost.titleHi) {
    updated.push({
      field: 'titleHi',
      fieldLabel: 'हिंदी शीर्षक (Hindi Title)',
      oldVal: existingPost.titleHi,
      newVal: newPostCandidate.titleHi
    });
  }

  // Compare Status
  if (newPostCandidate.computedStatus && newPostCandidate.computedStatus !== existingPost.computedStatus) {
    updated.push({
      field: 'computedStatus',
      fieldLabel: 'स्थिति (Status)',
      oldVal: existingPost.computedStatus,
      newVal: newPostCandidate.computedStatus
    });
  }

  // Compare Dates
  if (newPostCandidate.importantDates) {
    const fields: Array<keyof typeof existingPost.importantDates> = [
      'applicationStart', 'applicationLastDate', 'examDate', 'admitCardDate', 'resultDate'
    ];
    fields.forEach(f => {
      const oldVal = existingPost.importantDates?.[f];
      const newVal = newPostCandidate.importantDates?.[f];
      if (newVal && newVal !== oldVal) {
        if (!oldVal || oldVal === 'Not Announced') {
          added.push(`नई तिथि जोड़ी गई: ${f} → ${newVal}`);
        } else {
          updated.push({
            field: `importantDates.${f}`,
            fieldLabel: `तिथि (${f})`,
            oldVal: oldVal || 'None',
            newVal: newVal
          });
        }
      }
    });
  }

  // Check Expired Dates (e.g. today > applicationLastDate)
  const todayStr = new Date().toISOString().split('T')[0];
  if (existingPost.importantDates?.applicationLastDate) {
    const lastDate = existingPost.importantDates.applicationLastDate;
    if (lastDate < todayStr && !lastDate.includes('Active') && lastDate.length === 10) {
      expired.push(`आवेदन की अंतिम तिथि (${lastDate}) समाप्त हो चुकी है — 'APPLICATION CLOSED' चिह्नित किया गया`);
    }
  }

  // Compare Official Links
  if (newPostCandidate.officialLinks) {
    if (newPostCandidate.officialLinks.resultUrl && newPostCandidate.officialLinks.resultUrl !== existingPost.officialLinks?.resultUrl) {
      added.push(`नया रिजल्ट/मेरिट सूची लिंक जोड़ा गया: ${newPostCandidate.officialLinks.resultUrl}`);
    }
    if (newPostCandidate.officialLinks.admitCardUrl && newPostCandidate.officialLinks.admitCardUrl !== existingPost.officialLinks?.admitCardUrl) {
      added.push(`नया एडमिट कार्ड डाउनलोड लिंक जोड़ा गया: ${newPostCandidate.officialLinks.admitCardUrl}`);
    }
  }

  // Vacancy / Amount
  if (newPostCandidate.totalVacanciesOrAmount && newPostCandidate.totalVacanciesOrAmount !== existingPost.totalVacanciesOrAmount) {
    updated.push({
      field: 'totalVacanciesOrAmount',
      fieldLabel: 'कुल पद / राशि',
      oldVal: existingPost.totalVacanciesOrAmount || 'Not Announced',
      newVal: newPostCandidate.totalVacanciesOrAmount
    });
  }

  return {
    existingPost,
    newPostCandidate: { ...existingPost, ...newPostCandidate },
    changes: {
      added,
      updated,
      expired,
      removedOrCorrected
    }
  };
}

/**
 * Generate full SEO Metadata
 */
export function generateSeoFields(titleEn: string, titleHi: string, category: CategoryType, year: number): NonNullable<PostItem['seo']> {
  const cleanTitle = titleHi || titleEn;
  const slug = (titleEn || titleHi)
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

  return {
    seoTitle: `${cleanTitle} - Scheme 2 U`,
    metaDescription: `${cleanTitle} की आधिकारिक अधिसूचना, महत्वपूर्ण तिथियां, आवेदन शुल्क, पात्रता एवं डायरेक्ट लिंक Scheme 2 U पर देखें।`,
    focusKeyword: cleanTitle.split(' ').slice(0, 4).join(' '),
    secondaryKeywords: [
      `${cleanTitle} official notification`,
      `${cleanTitle} direct apply link`,
      `Scheme 2 U ${year} updates`,
      `Bihar ${category} ${year}`
    ],
    slug: slug.length > 8 ? slug : `scheme2u-${category}-${year}-${Date.now()}`,
    canonicalUrl: `https://scheme2u.in/${category}/${slug}`,
    metaRobots: 'index, follow',
    ogTitle: `${cleanTitle} | Scheme 2 U`,
    ogDescription: `आधिकारिक एवं सत्यापित विवरण: ${cleanTitle}`,
    schemaType: 'JobPosting'
  };
}

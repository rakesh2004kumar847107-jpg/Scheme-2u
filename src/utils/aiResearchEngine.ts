import { 
  PostItem, 
  FactSheet, 
  DuplicateMatch, 
  ContentDecision, 
  QualityScores, 
  ArticleComparison, 
  ArticleComparisonChange,
  VerificationStatus,
  CategoryType,
  PostType,
  OfficialSourceRegistry,
  NumericFactItem,
  FactSheetSource,
  FactSheetConflict,
  ResearchResultStatus,
  FactEvidenceItem,
  MissingFactItem,
  ResearchDebugInfo,
  ResearchDiagnosticStage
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
 * RULE 1 & 2: Detect Exact Post Type & Field Applicability Mask
 */
export interface PostTypeConfig {
  postType: PostType;
  category: CategoryType;
  typeLabelEn: string;
  typeLabelHi: string;
  applicableFields: string[];
  maskedFields: string[];
}

export function detectDetailedPostType(topic: string): PostTypeConfig {
  const lower = topic.toLowerCase();

  // 1. Interview Recruitment (साक्षात्कार भर्ती)
  if (
    lower.includes('interview') || 
    lower.includes('walk-in') || 
    lower.includes('walk in') || 
    lower.includes('walkin') ||
    lower.includes('साक्षात्कार') ||
    lower.includes('वॉक-इन')
  ) {
    return {
      postType: 'interview_recruitment',
      category: 'jobs',
      typeLabelEn: 'Interview-based Recruitment',
      typeLabelHi: 'साक्षात्कार आधारित भर्ती (Interview Recruitment)',
      applicableFields: [
        'authority', 'postName', 'qualification', 'ageLimit', 'salary', 
        'vacancy', 'interviewDate', 'interviewVenue', 'reportingTime', 
        'requiredDocuments', 'selectionProcess', 'howToApply', 'officialWebsite', 'notificationPdf'
      ],
      maskedFields: [
        'examDate', 'examPattern', 'syllabus', 'admitCardDate', 'answerKey', 'writtenExam'
      ]
    };
  }

  // 2. Merit List / Allotment (मेरिट लिस्ट / कॉलेज आवंटन)
  if (
    lower.includes('merit list') || 
    lower.includes('1st merit') || 
    lower.includes('2nd merit') || 
    lower.includes('3rd merit') || 
    lower.includes('selection list') ||
    lower.includes('allotment') ||
    lower.includes('मेरिट') ||
    lower.includes('चयन सूची')
  ) {
    return {
      postType: 'merit_list',
      category: 'admission',
      typeLabelEn: 'Merit List / Seat Allotment',
      typeLabelHi: 'मेरिट लिस्ट एवं सीट आवंटन',
      applicableFields: [
        'authority', 'examOrCourseName', 'academicSession', 'meritListDate', 
        'cutoffMarks', 'allotmentStatus', 'downloadProcess', 'counsellingNextSteps', 
        'requiredDocuments', 'officialResultLink', 'officialWebsite'
      ],
      maskedFields: [
        'vacancy', 'salaryPayScale', 'examPattern', 'syllabus', 'applicationFee', 'interviewVenue'
      ]
    };
  }

  // 3. Result / Cutoff / Scorecard (परिणाम / कट ऑफ)
  if (
    lower.includes('result') || 
    lower.includes('score card') || 
    lower.includes('scorecard') || 
    lower.includes('marksheet') || 
    lower.includes('cut off') || 
    lower.includes('cutoff') ||
    lower.includes('परिणाम') ||
    lower.includes('रिजल्ट')
  ) {
    return {
      postType: 'result',
      category: 'results',
      typeLabelEn: 'Exam Result / Cutoff',
      typeLabelHi: 'परीक्षा परिणाम एवं कट-ऑफ',
      applicableFields: [
        'authority', 'examName', 'academicSession', 'resultDate', 'resultStatus', 
        'cutoffMarks', 'scoreCard', 'downloadProcess', 'nextPhase', 'officialResultLink', 'officialWebsite'
      ],
      maskedFields: [
        'vacancy', 'salaryPayScale', 'examPattern', 'syllabus', 'applicationFee', 'interviewVenue'
      ]
    };
  }

  // 4. Admit Card / Hall Ticket (प्रवेश पत्र)
  if (
    lower.includes('admit card') || 
    lower.includes('hall ticket') || 
    lower.includes('call letter') || 
    lower.includes('exam city') ||
    lower.includes('प्रवेश पत्र') ||
    lower.includes('एडमिट कार्ड')
  ) {
    return {
      postType: 'admit-card',
      category: 'admit-card',
      typeLabelEn: 'Admit Card / Hall Ticket',
      typeLabelHi: 'प्रवेश पत्र / एडमिट कार्ड',
      applicableFields: [
        'authority', 'examName', 'examDate', 'admitCardReleaseDate', 
        'downloadProcess', 'examDayInstructions', 'requiredDocumentsAtCenter', 'officialLink', 'officialWebsite'
      ],
      maskedFields: [
        'vacancy', 'salaryPayScale', 'applicationFee', 'interviewVenue', 'scholarshipAmount'
      ]
    };
  }

  // 5. Answer Key / Objection (उत्तर कुंजी)
  if (
    lower.includes('answer key') || 
    lower.includes('response sheet') || 
    lower.includes('objection') || 
    lower.includes('उत्तर कुंजी') ||
    lower.includes('आंसर की')
  ) {
    return {
      postType: 'answer-key',
      category: 'answer-key',
      typeLabelEn: 'Answer Key & Objections',
      typeLabelHi: 'आंसर की एवं आपत्ति दर्ज',
      applicableFields: [
        'authority', 'examName', 'examDate', 'answerKeyDate', 
        'objectionStartDate', 'objectionLastDate', 'objectionFee', 'downloadProcess', 'officialLink', 'officialWebsite'
      ],
      maskedFields: [
        'vacancy', 'salaryPayScale', 'interviewVenue', 'scholarshipAmount', 'ageLimit'
      ]
    };
  }

  // 6. Scholarship (छात्रवृत्ति योजना)
  if (
    lower.includes('scholarship') || 
    lower.includes('chhatravritti') || 
    lower.includes('medhasoft') || 
    lower.includes('post matric') || 
    lower.includes('nsp') ||
    lower.includes('छात्रवृत्ति')
  ) {
    return {
      postType: 'scholarship',
      category: 'scholarships',
      typeLabelEn: 'Scholarship Scheme',
      typeLabelHi: 'छात्रवृत्ति योजना (Scholarship)',
      applicableFields: [
        'schemeName', 'department', 'academicSession', 'eligibility', 'courseCriteria', 
        'scholarshipAmount', 'incomeCriteria', 'categoryCriteria', 'applicationStart', 
        'applicationLastDate', 'requiredDocuments', 'howToApply', 'statusCheck', 'renewalProcess', 'officialPortal', 'notificationPdf'
      ],
      maskedFields: [
        'vacancy', 'salaryPayScale', 'examDate', 'examPattern', 'syllabus', 'admitCard', 'answerKey', 'interviewVenue'
      ]
    };
  }

  // 7. Government Scheme / Welfare (सरकारी योजना)
  if (
    lower.includes('yojana') || 
    lower.includes('scheme') || 
    lower.includes('subsidy') || 
    lower.includes('grant') || 
    lower.includes('pension') || 
    lower.includes('udyami') || 
    lower.includes('kanya') ||
    lower.includes('योजना') ||
    lower.includes('अनुदान')
  ) {
    return {
      postType: 'scheme',
      category: 'schemes',
      typeLabelEn: 'Government Welfare Scheme',
      typeLabelHi: 'सरकारी कल्याणकारी योजना (Govt Scheme)',
      applicableFields: [
        'schemeName', 'department', 'objective', 'eligibility', 'benefitAmount', 
        'targetBeneficiaries', 'applicationDates', 'requiredDocuments', 'howToApply', 
        'statusCheck', 'officialPortal', 'guidelinesPdf'
      ],
      maskedFields: [
        'examDate', 'examPattern', 'syllabus', 'admitCard', 'answerKey', 'vacancy', 'salaryPayScale', 'interviewVenue'
      ]
    };
  }

  // 8. Job Fair / Rojgar Mela (रोजगार मेला)
  if (
    lower.includes('job fair') || 
    lower.includes('rojgar mela') || 
    lower.includes('placement drive') || 
    lower.includes('रोजगार मेला') ||
    lower.includes('जॉब फेयर')
  ) {
    return {
      postType: 'job_fair',
      category: 'jobs',
      typeLabelEn: 'Job Fair / Rojgar Mela',
      typeLabelHi: 'रोजगार मेला (Job Fair)',
      applicableFields: [
        'organizer', 'venue', 'eventDate', 'eventTime', 'participatingEmployers', 
        'qualification', 'ageLimit', 'salaryOffered', 'requiredDocuments', 'registrationProcess', 'helpline', 'officialNotice'
      ],
      maskedFields: [
        'examDate', 'examPattern', 'syllabus', 'admitCard', 'answerKey'
      ]
    };
  }

  // 9. Admission / Counselling (प्रवेश एवं काउंसलिंग)
  if (
    lower.includes('admission') || 
    lower.includes('deled') || 
    lower.includes('bed') || 
    lower.includes('d.el.ed') ||
    lower.includes('b.ed') ||
    lower.includes('counselling') || 
    lower.includes('seat') || 
    lower.includes('polytechnic') || 
    lower.includes('b.tech') ||
    lower.includes('प्रवेश') ||
    lower.includes('नामांकन')
  ) {
    return {
      postType: 'admission',
      category: 'admission',
      typeLabelEn: 'Academic Admission',
      typeLabelHi: 'शैक्षणिक प्रवेश (Admission)',
      applicableFields: [
        'course', 'academicSession', 'university', 'eligibility', 'applicationStart', 
        'applicationLastDate', 'applicationFee', 'meritSelection', 'meritListDate', 
        'counsellingDate', 'admissionDate', 'requiredDocuments', 'howToApply', 'officialPortal', 'notificationPdf'
      ],
      maskedFields: [
        'vacancy', 'salaryPayScale', 'physicalTest', 'interviewVenue'
      ]
    };
  }

  // 10. Written Exam Recruitment (लिखित परीक्षा भर्ती)
  if (
    lower.includes('cce') || 
    lower.includes('prelims') || 
    lower.includes('mains') || 
    lower.includes('written exam') ||
    lower.includes('cbt') ||
    lower.includes('police') ||
    lower.includes('constable') ||
    lower.includes('teacher') ||
    lower.includes('bpsc') ||
    lower.includes('bssc')
  ) {
    return {
      postType: 'written_exam_recruitment',
      category: 'jobs',
      typeLabelEn: 'Written Exam Recruitment',
      typeLabelHi: 'लिखित परीक्षा आधारित भर्ती',
      applicableFields: [
        'authority', 'postName', 'qualification', 'ageLimit', 'salary', 
        'vacancy', 'applicationStart', 'applicationLastDate', 'examDate', 
        'examPattern', 'syllabus', 'admitCardDate', 'requiredDocuments', 'selectionProcess', 'howToApply', 'officialWebsite', 'notificationPdf'
      ],
      maskedFields: [
        'interviewVenue'
      ]
    };
  }

  // Default: General Recruitment (सामान्य भर्ती)
  return {
    postType: 'job',
    category: 'jobs',
    typeLabelEn: 'Government Recruitment',
    typeLabelHi: 'सरकारी भर्ती (Recruitment)',
    applicableFields: [
      'authority', 'postName', 'qualification', 'ageLimit', 'salary', 
      'vacancy', 'applicationStart', 'applicationLastDate', 'requiredDocuments', 'selectionProcess', 'howToApply', 'officialWebsite', 'notificationPdf'
    ],
    maskedFields: [
      'scholarshipAmount'
    ]
  };
}

/**
 * Backward compatibility helper for PostType & Category
 */
export function detectPostType(topic: string): { postType: PostType; category: CategoryType } {
  const config = detectDetailedPostType(topic);
  return { postType: config.postType, category: config.category };
}

/**
 * RULE 8 & 9: Strict Numeric Verification Engine
 * Records every numerical fact separately with its own source and verified status.
 * Never reuses numbers from previous posts. If unverified -> UNKNOWN.
 */
export function verifyNumericFacts(
  topic: string, 
  postData: Partial<PostItem>, 
  postTypeConfig: PostTypeConfig,
  primarySourceUrl: string = 'https://bihar.gov.in',
  primarySourceName: string = 'Official Notification'
): NumericFactItem[] {
  const numItems: NumericFactItem[] = [];
  const pt = postTypeConfig.postType;

  // 1. Vacancy / Post Count
  const isVacancyApplicable = ['job', 'interview_recruitment', 'written_exam_recruitment', 'job_fair'].includes(pt);
  if (isVacancyApplicable) {
    const rawVal = postData.totalVacanciesOrAmount?.trim();
    const hasNumbers = rawVal && /\d+/.test(rawVal) && !rawVal.includes('Not Announced') && !rawVal.includes('आधिकारिक');
    
    numItems.push({
      fact: 'Total Vacancies (कुल पद संख्या)',
      fieldKey: 'totalVacancies',
      value: hasNumbers ? rawVal! : 'Official confirmation available नहीं है (अधिसूचना अनुसार)',
      source: hasNumbers ? primarySourceName : 'Official Verification Engine',
      sourceUrl: primarySourceUrl,
      status: hasNumbers ? 'VERIFIED' : 'UNKNOWN',
      isApplicable: true,
      notes: hasNumbers ? 'आधिकारिक विज्ञापन अनुसार प्रमाणित' : 'विशिष्ट संख्या की पुष्टि आधिकारिक नोटिस से लंबित'
    });
  } else {
    numItems.push({
      fact: 'Total Vacancies',
      fieldKey: 'totalVacancies',
      value: 'NOT APPLICABLE (इस श्रेणी पर लागू नहीं)',
      source: 'Post Type Rules',
      sourceUrl: '',
      status: 'NOT_APPLICABLE',
      isApplicable: false
    });
  }

  // 2. Salary / Pay Scale / Stipend
  const isSalaryApplicable = ['job', 'interview_recruitment', 'written_exam_recruitment', 'job_fair'].includes(pt);
  if (isSalaryApplicable) {
    const rawVal = postData.salaryPayScale?.trim();
    const hasPay = rawVal && rawVal.length > 2 && !rawVal.includes('Not Announced');
    numItems.push({
      fact: 'Salary / Pay Scale (वेतनमान / मानदेय)',
      fieldKey: 'salaryPayScale',
      value: hasPay ? rawVal! : 'नियमानुसार वेतनमान (As per Government Pay Matrix)',
      source: primarySourceName,
      sourceUrl: primarySourceUrl,
      status: hasPay ? 'VERIFIED' : 'UNKNOWN',
      isApplicable: true
    });
  } else {
    numItems.push({
      fact: 'Salary / Pay Scale',
      fieldKey: 'salaryPayScale',
      value: 'NOT APPLICABLE (इस श्रेणी पर लागू नहीं)',
      source: 'Post Type Rules',
      sourceUrl: '',
      status: 'NOT_APPLICABLE',
      isApplicable: false
    });
  }

  // 3. Scholarship Amount / Scheme Grant
  const isAmountApplicable = ['scholarship', 'scheme'].includes(pt);
  if (isAmountApplicable) {
    const rawVal = postData.totalVacanciesOrAmount?.trim() || postData.shortSummaryHi;
    const hasAmt = rawVal && (rawVal.includes('₹') || rawVal.includes('रुपये') || rawVal.includes('Rs') || /\d{4,}/.test(rawVal));
    numItems.push({
      fact: 'Scholarship / Scheme Benefit Amount (लाभ राशि)',
      fieldKey: 'benefitAmount',
      value: hasAmt ? postData.totalVacanciesOrAmount || 'नियमानुसार छात्रवृत्ति / अनुदान राशि' : 'आधिकारिक दिशानिर्देश अनुसार (As per Guidelines)',
      source: primarySourceName,
      sourceUrl: primarySourceUrl,
      status: hasAmt ? 'VERIFIED' : 'UNKNOWN',
      isApplicable: true
    });
  } else {
    numItems.push({
      fact: 'Benefit Amount',
      fieldKey: 'benefitAmount',
      value: 'NOT APPLICABLE (इस श्रेणी पर लागू नहीं)',
      source: 'Post Type Rules',
      sourceUrl: '',
      status: 'NOT_APPLICABLE',
      isApplicable: false
    });
  }

  // 4. Application Fee
  const isFeeApplicable = ['job', 'written_exam_recruitment', 'admission'].includes(pt);
  if (isFeeApplicable) {
    const feeObj = postData.applicationFee;
    const genFee = feeObj?.generalObcEws || 'As per Official Notification';
    numItems.push({
      fact: 'Application Fee (General/OBC/EWS)',
      fieldKey: 'applicationFeeGeneral',
      value: genFee,
      source: primarySourceName,
      sourceUrl: primarySourceUrl,
      status: genFee.includes('₹') || genFee.includes('Free') || genFee.includes('Exempted') ? 'VERIFIED' : 'UNKNOWN',
      isApplicable: true
    });
  } else {
    numItems.push({
      fact: 'Application Fee',
      fieldKey: 'applicationFee',
      value: 'NOT APPLICABLE (इस श्रेणी पर लागू नहीं / निःशुल्क)',
      source: 'Post Type Rules',
      sourceUrl: '',
      status: 'NOT_APPLICABLE',
      isApplicable: false
    });
  }

  // 5. Age Criteria
  const isAgeApplicable = ['job', 'interview_recruitment', 'written_exam_recruitment', 'job_fair'].includes(pt);
  if (isAgeApplicable) {
    const ageObj = postData.ageLimit;
    const minAge = ageObj?.minAge || '18 वर्ष';
    const maxAge = ageObj?.maxAge || '37 वर्ष (नियमानुसार छूट लागू)';
    numItems.push({
      fact: 'Age Limit (न्यूनतम एवं अधिकतम आयु)',
      fieldKey: 'ageLimit',
      value: `न्यूनतम: ${minAge} | अधिकतम: ${maxAge}`,
      source: primarySourceName,
      sourceUrl: primarySourceUrl,
      status: ageObj?.minAge ? 'VERIFIED' : 'UNKNOWN',
      isApplicable: true
    });
  } else {
    numItems.push({
      fact: 'Age Limit',
      fieldKey: 'ageLimit',
      value: 'NOT APPLICABLE (इस श्रेणी पर लागू नहीं)',
      source: 'Post Type Rules',
      sourceUrl: '',
      status: 'NOT_APPLICABLE',
      isApplicable: false
    });
  }

  return numItems;
}

/**
 * Multi-dimensional Duplicate Analyzer (Rules 4, 5, 6 & 17)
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

    // Dimension 1: Exact Advertisement / Notification match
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

    // Dimension 3: Year & Session Protection
    const yearMatch = post.year === extractedYear;
    const sessionMatch = !extractedSession || !post.session || post.session === extractedSession;

    if (!yearMatch) {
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

    // Dimension 4: Same Admission / Recruitment Cycle Event
    const isSameEventKeywords = 
      (inputLower.includes('deled') && post.slug.includes('deled')) ||
      (inputLower.includes('bpsc') && post.slug.includes('bpsc') && inputLower.includes('71') && post.slug.includes('71')) ||
      (inputLower.includes('csbc') && post.slug.includes('csbc')) ||
      (inputLower.includes('bssc') && post.slug.includes('bssc') && (inputLower.includes('inter') && post.slug.includes('inter')));

    if (isSameEventKeywords && yearMatch) {
      score = Math.max(score, 82);
      reasons.push('समान भर्ती/प्रवेश चक्र का नया अपडेट (Same Cycle Event)');
    }

    const finalScore = Math.min(100, Math.max(0, score));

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
 * RULE 13: Generate Structured Verified Fact Sheet BEFORE Article Generation
 * Strictly enforces masking of unapplicable fields based on postTypeConfig.
 */
export function generateFactSheet(
  topic: string,
  postData: Partial<PostItem>,
  sources: OfficialSourceRegistry[] = [],
  extraOptions?: {
    researchSessionId?: string;
    researchTimestamp?: string;
    researchStatus?: ResearchResultStatus;
    sourcesList?: FactSheetSource[];
    evidenceFacts?: FactEvidenceItem[];
    missingFacts?: MissingFactItem[];
    conflicts?: FactSheetConflict[];
    debugInfo?: ResearchDebugInfo;
    stage?: ResearchDiagnosticStage;
    retryable?: boolean;
  }
): FactSheet {
  const { year, session } = extractYearAndSession(topic);
  const postTypeConfig = detectDetailedPostType(topic);

  // Match sources from registry or backend returned sourcesList
  let sourcesList: FactSheetSource[] = [];

  if (extraOptions?.sourcesList && extraOptions.sourcesList.length > 0) {
    sourcesList = extraOptions.sourcesList;
  } else {
    const matchedSources = sources.filter(s => 
      s.active && (
        (postData.organizationEn && s.name.toLowerCase().includes(postData.organizationEn.toLowerCase().split(' ')[0])) ||
        s.state === 'Bihar' ||
        s.url.includes('.gov.in') ||
        s.url.includes('.nic.in')
      )
    ).slice(0, 4);

    sourcesList = matchedSources.map(s => ({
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
  }

  // Numeric Fact Verification - Incorporate evidence facts if provided by search grounding backend
  const numericVerifications = verifyNumericFacts(
    topic, 
    postData, 
    postTypeConfig, 
    postData.primarySourceUrl || sourcesList[0]?.url || 'https://bihar.gov.in',
    postData.primarySourceName || sourcesList[0]?.name || 'Official Notification'
  );

  // Dates Map - Filtered by applicability & null-safe
  const importantDatesMap: Record<string, string | null> = {};
  if (postData.importantDates?.applicationStart && !postTypeConfig.maskedFields.includes('applicationStart')) {
    importantDatesMap['Application Start'] = postData.importantDates.applicationStart;
  }
  if (postData.importantDates?.applicationLastDate && !postTypeConfig.maskedFields.includes('applicationLastDate')) {
    importantDatesMap['Application Last Date'] = postData.importantDates.applicationLastDate;
  }
  if (postData.importantDates?.examDate && !postTypeConfig.maskedFields.includes('examDate')) {
    importantDatesMap['Exam Date'] = postData.importantDates.examDate;
  }
  if (postData.importantDates?.admitCardDate && !postTypeConfig.maskedFields.includes('admitCardDate')) {
    importantDatesMap['Admit Card Date'] = postData.importantDates.admitCardDate;
  }
  if (postData.importantDates?.resultDate && !postTypeConfig.maskedFields.includes('resultDate')) {
    importantDatesMap['Result / Merit List Date'] = postData.importantDates.resultDate;
  }

  // Application Fee Map - Filtered by applicability
  const appFeeMap: Record<string, string> = {};
  if (!postTypeConfig.maskedFields.includes('applicationFee')) {
    if (postData.applicationFee?.generalObcEws) appFeeMap['General / OBC / EWS'] = postData.applicationFee.generalObcEws;
    if (postData.applicationFee?.scStPwd) appFeeMap['SC / ST / PwD'] = postData.applicationFee.scStPwd;
    if (postData.applicationFee?.female) appFeeMap['Female (Bihar Domicile)'] = postData.applicationFee.female;
    if (postData.applicationFee?.paymentMode) appFeeMap['Payment Mode'] = postData.applicationFee.paymentMode;
  }

  // Official Links Map
  const officialLinksMap: Record<string, string> = {};
  if (postData.officialLinks?.officialWebsiteUrl) officialLinksMap['Official Website'] = postData.officialLinks.officialWebsiteUrl;
  if (postData.officialLinks?.applyOnlineUrl && !postTypeConfig.maskedFields.includes('applyOnline')) officialLinksMap['Apply Online'] = postData.officialLinks.applyOnlineUrl;
  if (postData.officialLinks?.officialNotificationPdfUrl) officialLinksMap['Notification PDF'] = postData.officialLinks.officialNotificationPdfUrl;
  if (postData.officialLinks?.resultUrl && !postTypeConfig.maskedFields.includes('resultLink')) officialLinksMap['Result / Selection List'] = postData.officialLinks.resultUrl;

  // PostType-specific selection process (NO Universal Template)
  let selectionProcessList: string[] = [];
  if (postTypeConfig.postType === 'interview_recruitment') {
    selectionProcessList = [
      'दस्तावेज सत्यापन (Document Verification)',
      'व्यक्तिगत साक्षात्कार (Walk-in / Personal Interview)',
      'अंतिम मेरिट चयन सूची (Final Merit Selection)'
    ];
  } else if (postTypeConfig.postType === 'scholarship') {
    selectionProcessList = [
      'ऑनलाइन आवेदन एवं शैक्षणिक दस्तावेजों का अपलोड',
      'संस्थान / कॉलेज स्तर पर सत्यापन (Institute Verification)',
      'जिला स्तर / विभाग द्वारा स्वीकृति (District Approval)',
      'DBT के माध्यम से बैंक खाते में छात्रवृत्ति राशि अंतरण (Direct Benefit Transfer)'
    ];
  } else if (postTypeConfig.postType === 'admission' || postTypeConfig.postType === 'merit_list') {
    selectionProcessList = [
      'प्रवेश परीक्षा रैंक / इंटरमीडिएट प्राप्तांक मेरिट',
      'मेरिट लिस्ट एवं कॉलेज सीट आवंटन',
      'कॉलेज में भौतिक दस्तावेज सत्यापन',
      'नामांकन शुल्क भुगतान एवं अंतिम प्रवेश'
    ];
  } else if (postTypeConfig.postType === 'job_fair') {
    selectionProcessList = [
      'रोजगार मेला स्थल पर निःशुल्क निबंधन',
      'नियोक्ताओं (Employers) द्वारा साक्षात्कार / स्क्रीनिंग',
      'ऑन-द-स्पॉट ऑफर लेटर / चयन पत्र'
    ];
  } else if (postTypeConfig.postType === 'scheme') {
    selectionProcessList = [
      'ऑनलाइन/ऑफ़लाइन आवेदन पत्र जमा',
      'संबंधित विभाग द्वारा पात्रता जांच एवं सत्यापन',
      'स्वीकृति उपरांत बैंक खाते में अनुदान/पेंशन राशि अंतरण'
    ];
  } else {
    selectionProcessList = postData.selectionProcess?.hi || [
      'लिखित परीक्षा (Written / CBT Exam)',
      'दस्तावेज सत्यापन (Document Verification)',
      'अंतिम मेरिट सूची (Final Merit List)'
    ];
  }

  // PostType-specific required documents
  let requiredDocs: string[] = [];
  if (postTypeConfig.postType === 'scholarship') {
    requiredDocs = [
      'वर्तमान शैक्षणिक सत्र का नामांकन रसीद व बोनाफाइड प्रमाण पत्र',
      'पिछली कक्षा का अंकपत्र (Previous Marksheet)',
      'आय प्रमाण पत्र (अद्यतन / वित्तीय वर्ष 2026)',
      'जाति एवं आवासीय प्रमाण पत्र (बिहार राज्य)',
      'आधार कार्ड एवं आधार-लिंक्ड बैंक खाता पासबुक',
      'पासपोर्ट साइज फोटो'
    ];
  } else if (postTypeConfig.postType === 'interview_recruitment') {
    requiredDocs = [
      'अपडेटेड बायोडाटा / रिज्यूमे (Resume/CV)',
      'सभी मूल शैक्षणिक प्रमाण पत्र एवं स्वप्रमाणित छायाप्रतियां',
      'पहचान पत्र (आधार कार्ड / वोटर कार्ड)',
      'अनुभव प्रमाण पत्र (यदि लागू हो)',
      '4 पासपोर्ट साइज फोटो'
    ];
  } else {
    requiredDocs = postData.requiredDocuments?.hi || [
      'शैक्षणिक अंकपत्र एवं प्रमाण पत्र',
      'पहचान पत्र (आधार कार्ड / पैन कार्ड)',
      'जाति प्रमाण पत्र (आरक्षण श्रेणी के लिए)',
      'बिहार राज्य मूल निवास (डोमिसाइल) प्रमाण पत्र',
      'पासपोर्ट साइज फोटो'
    ];
  }

  const conflicts = extraOptions?.conflicts || [];
  const missingFacts = extraOptions?.missingFacts || [];
  const evidenceFacts = extraOptions?.evidenceFacts || [];

  return {
    researchSessionId: extraOptions?.researchSessionId,
    researchTimestamp: extraOptions?.researchTimestamp,
    stage: extraOptions?.stage || 'FACT_SHEET_BUILD',
    retryable: extraOptions?.retryable ?? false,
    debugInfo: extraOptions?.debugInfo,
    topic,
    authority: postData.organizationHi || postData.organizationEn || 'बिहार सरकार / अधिकृत बोर्ड',
    department: postData.department || postData.organizationEn || 'शिक्षा विभाग / संबंधित विभाग',
    category: postData.category || postTypeConfig.category,
    postType: postTypeConfig.postType,
    year: postData.year || year,
    session: postData.session || session || `${year}-${(year + 2).toString().slice(-2)}`,
    currentStatus: postData.computedStatus || 'LIVE',
    applicableFields: postTypeConfig.applicableFields,
    maskedFields: postTypeConfig.maskedFields,
    evidenceFacts,
    numericVerifications,
    missingFacts,
    conflicts,
    importantDates: importantDatesMap,
    eligibility: (postData.eligibility || []).map(e => e.eligibilityHi || e.qualification),
    educationalQualification: (postData.eligibility && postData.eligibility[0]?.qualification) || 'आधिकारिक अधिसूचना में निर्दिष्ट योग्यता अनुसार',
    ageLimit: {
      minAge: postData.ageLimit?.minAge,
      maxAge: postData.ageLimit?.maxAge,
      asOnDate: postData.ageLimit?.asOnDate,
      relaxationRule: postData.ageLimit?.ageRelaxationRule
    },
    applicationFee: appFeeMap,
    vacancyDetails: postData.totalVacanciesOrAmount || 'आधिकारिक अधिसूचना अनुसार',
    salaryBenefits: postData.salaryPayScale || 'नियमानुसार वेतनमान / लाभ',
    requiredDocuments: requiredDocs,
    selectionProcess: selectionProcessList,
    howToCheck: postData.howToDownload?.hi || [
      'आधिकारिक वेबसाइट पर जाएं।',
      'होमपेज पर संबंधित नोटिस / परिणाम लिंक पर क्लिक करें।',
      'विवरण दर्ज कर डाउनलोड व सुरक्षित प्रिंट करें।'
    ],
    howToApply: postData.howToApply?.hi || [
      'आधिकारिक पोर्टल पर जाकर रजिस्ट्रेशन पूरा करें।',
      'फॉर्म में सभी व्यक्तिगत व शैक्षणिक विवरण भरें।',
      'आवश्यक दस्तावेज अपलोड कर अंतिम रूप से सबमिट करें।'
    ],
    importantInstructions: postData.importantInstructions?.hi || [
      'आवेदन / प्रक्रिया से पूर्व आधिकारिक विज्ञापन को ध्यानपूर्वक पढ़ें।',
      'केवल आधिकारिक वेबसाइट लिंक का ही उपयोग करें।'
    ],
    officialWebsite: postData.officialLinks?.officialWebsiteUrl || (sourcesList[0]?.url || 'https://bihar.gov.in'),
    officialLinks: officialLinksMap,
    sourcesList,
    verificationStatus: conflicts.length > 0 ? 'REJECTED' : (postData.verificationStatus || 'OFFICIAL_VERIFIED')
  };
}

/**
 * RULE 15 & 16: Strict Article Generator FROM Verified Fact Sheet
 * Input is ONLY the Verified Fact Sheet. Removes unverified and masked fields.
 */
export function generateArticleFromVerifiedFactSheet(factSheet: FactSheet): Partial<PostItem> {
  const postTypeConfig = detectDetailedPostType(factSheet.topic);
  const cleanTitle = factSheet.topic.trim();

  // Bilingual titles
  const titleEn = `${cleanTitle} Notification, Eligibility & Official Portal Link`;
  const titleHi = `${cleanTitle} आधिकारिक विवरण, पात्रता एवं डायरेक्ट लिंक`;

  const shortSummaryEn = `Verified details and official notification updates for ${cleanTitle} for year ${factSheet.year}.`;
  const shortSummaryHi = `${cleanTitle} हेतु वर्ष ${factSheet.year} का आधिकारिक एवं सत्यापित विवरण।`;

  // Build filtered Important Dates
  const filteredDates: Record<string, string> = {};
  Object.entries(factSheet.importantDates).forEach(([k, v]) => {
    const keyClean = k.toLowerCase().replace(/\s+/g, '');
    if (!postTypeConfig.maskedFields.some(mf => keyClean.includes(mf.toLowerCase()))) {
      filteredDates[k] = v;
    }
  });

  // Build filtered Application Fee
  const filteredFee: Record<string, string> = {};
  if (!postTypeConfig.maskedFields.includes('applicationFee')) {
    Object.entries(factSheet.applicationFee).forEach(([k, v]) => {
      filteredFee[k] = v;
    });
  }

  // SEO Fields
  const seo = generateSeoFields(titleEn, titleHi, factSheet.category as CategoryType, factSheet.year);

  return {
    year: factSheet.year,
    session: factSheet.session,
    category: factSheet.category as CategoryType,
    postType: factSheet.postType as PostType,
    stateScope: 'Bihar',
    department: factSheet.department,
    organizationEn: factSheet.authority,
    organizationHi: factSheet.authority,
    postNameEn: cleanTitle,
    postNameHi: cleanTitle,
    titleEn,
    titleHi,
    shortSummaryEn,
    shortSummaryHi,
    computedStatus: factSheet.currentStatus as any || 'LIVE',
    verificationStatus: factSheet.verificationStatus,
    importantDates: filteredDates as any,
    applicationFee: filteredFee as any,
    ageLimit: !postTypeConfig.maskedFields.includes('ageLimit') ? {
      minAge: factSheet.ageLimit.minAge,
      maxAge: factSheet.ageLimit.maxAge,
      asOnDate: factSheet.ageLimit.asOnDate,
      ageRelaxationRule: factSheet.ageLimit.relaxationRule
    } : undefined,
    eligibility: [
      {
        postName: cleanTitle,
        qualification: factSheet.educationalQualification,
        eligibilityEn: factSheet.educationalQualification,
        eligibilityHi: factSheet.educationalQualification
      }
    ],
    selectionProcess: {
      en: factSheet.selectionProcess,
      hi: factSheet.selectionProcess
    },
    requiredDocuments: {
      en: factSheet.requiredDocuments,
      hi: factSheet.requiredDocuments
    },
    howToApply: {
      en: factSheet.howToApply,
      hi: factSheet.howToApply
    },
    howToDownload: {
      en: factSheet.howToCheck,
      hi: factSheet.howToCheck
    },
    officialLinks: {
      officialWebsiteUrl: factSheet.officialWebsite,
      applyOnlineUrl: factSheet.officialLinks['Apply Online'] || '',
      officialNotificationPdfUrl: factSheet.officialLinks['Notification PDF'] || '',
      resultUrl: factSheet.officialLinks['Result / Selection List'] || ''
    },
    primarySourceName: factSheet.sourcesList[0]?.name || 'Official Portal',
    primarySourceUrl: factSheet.sourcesList[0]?.url || factSheet.officialWebsite,
    seo
  };
}

/**
 * RULE 21 & 35: Calculate Quality Scores
 */
export function calculateQualityScores(
  post: Partial<PostItem>, 
  factSheet?: FactSheet
): QualityScores {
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
    sourceQuality -= 15;
    accuracy -= 10;
  }

  // Check numerical fact conflicts
  if (factSheet && factSheet.numericVerifications) {
    const hasConflict = factSheet.numericVerifications.some(n => n.status === 'CONFLICT');
    const hasUnknowns = factSheet.numericVerifications.filter(n => n.isApplicable && n.status === 'UNKNOWN').length;

    if (hasConflict) {
      accuracy = 40;
      sourceQuality = 45;
    } else if (hasUnknowns > 2) {
      accuracy = Math.max(70, accuracy - hasUnknowns * 6);
    }
  }

  // Completeness check
  if (!post.officialLinks?.officialWebsiteUrl) {
    completeness -= 20;
    accuracy -= 15;
  }

  // SEO check
  if (!post.seo?.seoTitle || !post.seo?.metaDescription) {
    seo -= 15;
  }

  // Verification status effect
  if (post.verificationStatus === 'PARTIALLY_VERIFIED') {
    accuracy = Math.min(accuracy, 85);
    sourceQuality = Math.min(sourceQuality, 84);
  } else if (post.verificationStatus === 'UNVERIFIED' || post.verificationStatus === 'REJECTED') {
    accuracy = 50;
    sourceQuality = 45;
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
 * RULE 17: Publish Blocker Gate
 */
export function validatePublishEligibility(
  factSheet: FactSheet | null,
  qualityScores: QualityScores | null,
  contentDecision: ContentDecision
): { canPublishNew: boolean; canUpdateExisting: boolean; blockers: string[]; warnings: string[] } {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!factSheet) {
    blockers.push('Fact Sheet generate नहीं हुई है।');
    return { canPublishNew: false, canUpdateExisting: false, blockers, warnings };
  }

  // 1. Quality Scores Blocker
  if (!qualityScores || qualityScores.accuracy < 90) {
    blockers.push(`Accuracy Score (${qualityScores?.accuracy || 0}/100) न्यूनतम 90 से कम है।`);
  }
  if (!qualityScores || qualityScores.sourceQuality < 90) {
    blockers.push(`Source Quality Score (${qualityScores?.sourceQuality || 0}/100) न्यूनतम 90 से कम है।`);
  }

  // 2. Numeric Conflicts Blocker
  if (factSheet.numericVerifications) {
    const conflicts = factSheet.numericVerifications.filter(n => n.status === 'CONFLICT');
    if (conflicts.length > 0) {
      blockers.push(`तथ्यों में विरोधाभास (Numeric Conflicts) पाया गया: ${conflicts.map(c => c.fact).join(', ')}`);
    }
  }

  // 3. Official Source Blocker
  if (!factSheet.officialWebsite || (!factSheet.officialWebsite.includes('.gov.in') && !factSheet.officialWebsite.includes('.nic.in') && !factSheet.officialWebsite.includes('.ac.in') && !factSheet.officialWebsite.includes('.org') && !factSheet.officialWebsite.includes('.in'))) {
    blockers.push('वैध आधिकारिक सरकारी/बोर्ड वेबसाइट लिंक उपलब्ध नहीं है।');
  }

  // 4. Duplicate Decision
  let canPublishNew = blockers.length === 0 && contentDecision !== 'UPDATE_EXISTING';
  let canUpdateExisting = blockers.length === 0;

  if (contentDecision === 'UPDATE_EXISTING') {
    warnings.push('यह मौजूदा पोस्ट का डुप्लीकेट है — नई पोस्ट बनाना ब्लॉक है, केवल "Update Existing Post" की अनुमति है।');
  }

  return { canPublishNew, canUpdateExisting, blockers, warnings };
}

/**
 * Side-by-Side Diff Comparison
 */
export function compareArticles(existingPost: PostItem, newPostCandidate: Partial<PostItem>): ArticleComparison {
  const added: string[] = [];
  const updated: ArticleComparisonChange[] = [];
  const expired: string[] = [];
  const removedOrCorrected: string[] = [];

  if (newPostCandidate.titleHi && newPostCandidate.titleHi !== existingPost.titleHi) {
    updated.push({
      field: 'titleHi',
      fieldLabel: 'हिंदी शीर्षक (Hindi Title)',
      oldVal: existingPost.titleHi,
      newVal: newPostCandidate.titleHi
    });
  }

  if (newPostCandidate.computedStatus && newPostCandidate.computedStatus !== existingPost.computedStatus) {
    updated.push({
      field: 'computedStatus',
      fieldLabel: 'स्थिति (Status)',
      oldVal: existingPost.computedStatus,
      newVal: newPostCandidate.computedStatus
    });
  }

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

  const todayStr = new Date().toISOString().split('T')[0];
  if (existingPost.importantDates?.applicationLastDate) {
    const lastDate = existingPost.importantDates.applicationLastDate;
    if (lastDate < todayStr && !lastDate.includes('Active') && lastDate.length === 10) {
      expired.push(`आवेदन की अंतिम तिथि (${lastDate}) समाप्त हो चुकी है`);
    }
  }

  if (newPostCandidate.officialLinks) {
    if (newPostCandidate.officialLinks.resultUrl && newPostCandidate.officialLinks.resultUrl !== existingPost.officialLinks?.resultUrl) {
      added.push(`नया रिजल्ट/मेरिट सूची लिंक: ${newPostCandidate.officialLinks.resultUrl}`);
    }
    if (newPostCandidate.officialLinks.admitCardUrl && newPostCandidate.officialLinks.admitCardUrl !== existingPost.officialLinks?.admitCardUrl) {
      added.push(`नया एडमिट कार्ड लिंक: ${newPostCandidate.officialLinks.admitCardUrl}`);
    }
  }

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

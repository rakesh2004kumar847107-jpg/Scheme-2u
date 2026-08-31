import { PostItem, CategoryType, PostType, DynamicLink } from '../types';

/**
 * Intelligent parser to extract structured Government Job / Scheme / Result / Admit Card data
 * from raw unstructured text, WhatsApp messages, official notices, or bullet points.
 */
export function parseRawPostText(rawText: string): Partial<PostItem> {
  if (!rawText || !rawText.trim()) return {};

  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  const textLower = rawText.toLowerCase();

  const extracted: Partial<PostItem> = {
    importantDates: {},
    applicationFee: {},
    ageLimit: {},
    officialLinks: {
      officialWebsiteUrl: 'https://bihar.gov.in'
    },
    dynamicLinks: [],
    selectionProcess: { en: [], hi: [] },
    requiredDocuments: { en: [], hi: [] },
    howToApply: { en: [], hi: [] },
    eligibility: [],
    faqs: []
  };

  // 1. Title / Post Name Detection
  // Usually the first line or lines with "Recruitment", "Bharti", "Vacancy", "Yojana", "Admit Card", "Result"
  const titleLine = lines.find(l => 
    !l.startsWith('http') && 
    !l.includes('www.') && 
    (l.toLowerCase().includes('recruitment') || 
     l.toLowerCase().includes('bharti') || 
     l.toLowerCase().includes('vacancy') || 
     l.toLowerCase().includes('admit card') || 
     l.toLowerCase().includes('result') || 
     l.toLowerCase().includes('yojana') || 
     l.toLowerCase().includes('admission') ||
     l.toLowerCase().includes('scholarship') ||
     l.toLowerCase().includes('online form') ||
     l.toLowerCase().includes('2026') ||
     l.length > 15)
  ) || lines[0] || 'Government Notification 2026';

  extracted.titleEn = titleLine.replace(/^[*#•\-–—]\s*/, '').trim();
  extracted.titleHi = extracted.titleEn; // fallback, can be translated

  // 2. Category & Post Type Detection
  let detectedCategory: CategoryType = 'jobs';
  let detectedPostType: PostType = 'job';

  if (textLower.includes('admit card') || textLower.includes('hall ticket') || textLower.includes('call letter') || textLower.includes('प्रवेश पत्र')) {
    detectedCategory = 'admit-card';
    detectedPostType = 'admit-card';
  } else if (textLower.includes('result') || textLower.includes('score card') || textLower.includes('merit list') || textLower.includes('परिणाम') || textLower.includes('रिजल्ट')) {
    detectedCategory = 'results';
    detectedPostType = 'result';
  } else if (textLower.includes('answer key') || textLower.includes('उत्तर कुंजी') || textLower.includes('response sheet')) {
    detectedCategory = 'answer-key';
    detectedPostType = 'answer-key';
  } else if (textLower.includes('yojana') || textLower.includes('योजना') || textLower.includes('subsidy') || textLower.includes('grant') || textLower.includes('अनुदान')) {
    detectedCategory = 'schemes';
    detectedPostType = 'scheme';
  } else if (textLower.includes('scholarship') || textLower.includes('छात्रवृत्ति') || textLower.includes('pms') || textLower.includes('nsp')) {
    detectedCategory = 'scholarships';
    detectedPostType = 'scholarship';
  } else if (textLower.includes('admission') || textLower.includes('नामांकन') || textLower.includes('entrance') || textLower.includes('counseling')) {
    detectedCategory = 'admission';
    detectedPostType = 'admission';
  }

  extracted.category = detectedCategory;
  extracted.postType = detectedPostType;

  // 3. Organization & Department Detection
  const orgPatterns = [
    { match: /BPSC|Bihar Public Service/i, en: 'Bihar Public Service Commission (BPSC)', hi: 'बिहार लोक सेवा आयोग (BPSC)' },
    { match: /BSSC|Bihar Staff Selection/i, en: 'Bihar Staff Selection Commission (BSSC)', hi: 'बिहार कर्मचारी चयन आयोग (BSSC)' },
    { match: /CSBC|Central Selection Board of Constable/i, en: 'Central Selection Board of Constable (CSBC)', hi: 'केंद्रीय चयन पर्षद (सिपाही भर्ती)' },
    { match: /BPSSC|Bihar Police Sub-ordinate/i, en: 'Bihar Police Subordinate Services Commission (BPSSC)', hi: 'बिहार पुलिस अवर सेवा आयोग' },
    { match: /BSEB|Bihar School Examination Board/i, en: 'Bihar School Examination Board (BSEB)', hi: 'बिहार विद्यालय परीक्षा समिति' },
    { match: /SSC|Staff Selection Commission/i, en: 'Staff Selection Commission (SSC)', hi: 'कर्मचारी चयन आयोग (SSC)' },
    { match: /UPSC|Union Public Service/i, en: 'Union Public Service Commission (UPSC)', hi: 'संघ लोक सेवा आयोग (UPSC)' },
    { match: /RRB|Railway Recruitment/i, en: 'Railway Recruitment Board (RRB)', hi: 'रेलवे भर्ती बोर्ड (RRB)' },
    { match: /NTA|National Testing Agency/i, en: 'National Testing Agency (NTA)', hi: 'राष्ट्रीय परीक्षा एजेंसी (NTA)' },
    { match: /Department of Industries|उद्योग विभाग/i, en: 'Department of Industries, Govt of Bihar', hi: 'उद्योग विभाग, बिहार सरकार' },
    { match: /Education Department|शिक्षा विभाग/i, en: 'Education Department, Govt of Bihar', hi: 'शिक्षा विभाग, बिहार सरकार' }
  ];

  for (const org of orgPatterns) {
    if (org.match.test(rawText)) {
      extracted.organizationEn = org.en;
      extracted.organizationHi = org.hi;
      break;
    }
  }

  if (!extracted.organizationEn) {
    const orgMatch = rawText.match(/(?:Organization|Department|Conducting Body|Board|विभाग|आयोग|संस्था)\s*[:\-–]\s*([^\n\r,]+)/i);
    if (orgMatch && orgMatch[1]) {
      extracted.organizationEn = orgMatch[1].trim();
      extracted.organizationHi = orgMatch[1].trim();
    } else {
      extracted.organizationEn = 'Government Department';
      extracted.organizationHi = 'सरकारी विभाग';
    }
  }

  // 4. Advertisement Number
  const advtMatch = rawText.match(/(?:Advt(?:\.|\s*No\.?)?|Advertisement\s*(?:No\.?)?|विज्ञापन\s*(?:संख्या)?)\s*[:\-–]?\s*([A-Za-z0-9\/\-_]+)/i);
  if (advtMatch && advtMatch[1]) {
    extracted.advertisementNumber = advtMatch[1].trim();
  } else {
    extracted.advertisementNumber = 'Advt No. 01/2026';
  }

  // 5. Total Vacancies / Amount
  const vacancyMatch = rawText.match(/(?:Total\s*(?:Vacanc(?:y|ies)|Posts?|Seats?)|कुल\s*(?:पद|रिक्तियां|सीटें))\s*[:\-–]?\s*([0-9,]+(?:\s*(?:Posts|Vacancies|पद))?)/i) ||
                       rawText.match(/([0-9,]+)\s*(?:Posts|Vacancies|पद|रिक्तियां)/i);
  if (vacancyMatch && vacancyMatch[1]) {
    const val = vacancyMatch[1].trim();
    extracted.totalVacanciesOrAmount = val.toLowerCase().includes('post') || val.includes('पद') ? val : `${val} Posts`;
  }

  // If scheme amount
  const schemeAmountMatch = rawText.match(/(?:₹\s*[0-9,]+(?:\s*(?:Lakh|Crore|हजार|लाख))?|[0-9,]+\s*(?:लाख|करोड़)\s*रुपये)/i);
  if (detectedCategory === 'schemes' && schemeAmountMatch) {
    extracted.totalVacanciesOrAmount = schemeAmountMatch[0].trim();
  }

  // 6. Salary / Pay Scale
  const salaryMatch = rawText.match(/(?:Salary|Pay\s*Scale|Stipend|वेतन|वेतनमान)\s*[:\-–]?\s*([^\n\r]+)/i);
  if (salaryMatch && salaryMatch[1]) {
    extracted.salaryPayScale = salaryMatch[1].replace(/[*#]/g, '').trim();
  }

  // 7. Important Dates Extraction
  const dates: Record<string, string> = {};

  // Application Start
  const startMatch = rawText.match(/(?:Application\s*Start|Online\s*Apply\s*Start|Starting\s*Date|आवेदन\s*शुरू|प्रारंभ\s*तिथि)\s*[:\-–]?\s*([0-9]{1,2}[./\-\s][0-9]{1,2}[./\-\s][0-9]{2,4}|[A-Za-z]+\s+[0-9]{1,2},?\s+[0-9]{4}|Active Now|सक्रिय)/i);
  if (startMatch && startMatch[1]) {
    dates.applicationStart = startMatch[1].trim();
  } else {
    dates.applicationStart = 'Active Now';
  }

  // Application Last Date
  const lastDateMatch = rawText.match(/(?:Last\s*Date(?:\s*to\s*Apply)?|Closing\s*Date|अंतिम\s*तिथि|लास्ट\s*डेट)\s*[:\-–]?\s*([0-9]{1,2}[./\-\s][0-9]{1,2}[./\-\s][0-9]{2,4}|[A-Za-z]+\s+[0-9]{1,2},?\s+[0-9]{4})/i);
  if (lastDateMatch && lastDateMatch[1]) {
    dates.applicationLastDate = lastDateMatch[1].trim();
  }

  // Fee Payment Last Date
  const feeLastDateMatch = rawText.match(/(?:Fee\s*Payment\s*Last\s*Date|शुल्क\s*भुगतान\s*अंतिम\s*तिथि)\s*[:\-–]?\s*([0-9]{1,2}[./\-\s][0-9]{1,2}[./\-\s][0-9]{2,4}|[A-Za-z]+\s+[0-9]{1,2},?\s+[0-9]{4})/i);
  if (feeLastDateMatch && feeLastDateMatch[1]) {
    dates.feePaymentLastDate = feeLastDateMatch[1].trim();
  }

  // Exam Date
  const examDateMatch = rawText.match(/(?:Exam\s*Date|Examination\s*Date|परीक्षा\s*तिथि)\s*[:\-–]?\s*([^\n\r,;]+)/i);
  if (examDateMatch && examDateMatch[1]) {
    dates.examDate = examDateMatch[1].replace(/[*#]/g, '').trim();
  }

  // Admit Card Date
  const admitCardDateMatch = rawText.match(/(?:Admit\s*Card(?:\s*Date)?|Hall\s*Ticket(?:\s*Date)?|एडमिट\s*कार्ड\s*जारी)\s*[:\-–]?\s*([^\n\r,;]+)/i);
  if (admitCardDateMatch && admitCardDateMatch[1]) {
    dates.admitCardDate = admitCardDateMatch[1].replace(/[*#]/g, '').trim();
  }

  // Result Date
  const resultDateMatch = rawText.match(/(?:Result(?:\s*Date)?|Scorecard\s*Date|परिणाम\s*घोषित)\s*[:\-–]?\s*([^\n\r,;]+)/i);
  if (resultDateMatch && resultDateMatch[1]) {
    dates.resultDate = resultDateMatch[1].replace(/[*#]/g, '').trim();
  }

  extracted.importantDates = dates;

  // 8. Application Fees Extraction
  const fees: Record<string, string> = {
    generalObcEws: '₹600/-',
    scStPwd: '₹150/-',
    female: '₹150/-',
    paymentMode: 'Online (Debit/Credit Card, Net Banking, UPI)'
  };

  const genFeeMatch = rawText.match(/(?:General|Gen|OBC|EWS|सामान्य|ओबीसी)\s*[:\-–]?\s*(?:₹|Rs\.?)?\s*([0-9]+(?:\/-)?|Free|Nil|0)/i);
  if (genFeeMatch && genFeeMatch[1]) {
    const val = genFeeMatch[1].trim();
    fees.generalObcEws = val.toLowerCase() === 'free' || val === '0' ? '₹0/- (Free)' : (val.startsWith('₹') ? val : `₹${val}/-`);
  }

  const scFeeMatch = rawText.match(/(?:SC|ST|PwD|PH|दिव्यांग)\s*[:\-–]?\s*(?:₹|Rs\.?)?\s*([0-9]+(?:\/-)?|Free|Nil|0)/i);
  if (scFeeMatch && scFeeMatch[1]) {
    const val = scFeeMatch[1].trim();
    fees.scStPwd = val.toLowerCase() === 'free' || val === '0' ? '₹0/- (Free)' : (val.startsWith('₹') ? val : `₹${val}/-`);
  }

  const femaleFeeMatch = rawText.match(/(?:Female|महिला)\s*[:\-–]?\s*(?:₹|Rs\.?)?\s*([0-9]+(?:\/-)?|Free|Nil|0)/i);
  if (femaleFeeMatch && femaleFeeMatch[1]) {
    const val = femaleFeeMatch[1].trim();
    fees.female = val.toLowerCase() === 'free' || val === '0' ? '₹0/- (Free)' : (val.startsWith('₹') ? val : `₹${val}/-`);
  }

  const paymentModeMatch = rawText.match(/(?:Payment\s*Mode|भुगतान\s*का\s*प्रकार)\s*[:\-–]?\s*([^\n\r]+)/i);
  if (paymentModeMatch && paymentModeMatch[1]) {
    fees.paymentMode = paymentModeMatch[1].replace(/[*#]/g, '').trim();
  }

  extracted.applicationFee = fees;

  // 9. Age Limit Extraction
  const age: Record<string, string> = {
    minAge: '18 Years',
    maxAge: '37 Years',
    asOnDate: '01/08/2026',
    ageRelaxationRule: 'As per Govt reservation rules (OBC: 3 Years, SC/ST: 5 Years)'
  };

  const minAgeMatch = rawText.match(/(?:Minimum\s*Age|Min\s*Age|न्यूनतम\s*आयु)\s*[:\-–]?\s*([0-9]{1,2}(?:\s*Years|\s*वर्ष)?)/i);
  if (minAgeMatch && minAgeMatch[1]) {
    const val = minAgeMatch[1].trim();
    age.minAge = val.toLowerCase().includes('year') || val.includes('वर्ष') ? val : `${val} Years`;
  }

  const maxAgeMatch = rawText.match(/(?:Maximum\s*Age|Max\s*Age|अधिकतम\s*आयु)\s*[:\-–]?\s*([0-9]{1,2}(?:\s*Years|\s*वर्ष)?(?:\s*\([^\)]+\))?)/i);
  if (maxAgeMatch && maxAgeMatch[1]) {
    const val = maxAgeMatch[1].trim();
    age.maxAge = val.toLowerCase().includes('year') || val.includes('वर्ष') ? val : `${val} Years`;
  }

  const asOnMatch = rawText.match(/(?:As\s*on|Calculation\s*Date|आयु\s*गणना\s*तिथि)\s*[:\-–]?\s*([0-9]{1,2}[./\-\s][0-9]{1,2}[./\-\s][0-9]{2,4}|[A-Za-z]+\s+[0-9]{1,2},?\s+[0-9]{4})/i);
  if (asOnMatch && asOnMatch[1]) {
    age.asOnDate = asOnMatch[1].trim();
  }

  extracted.ageLimit = age;

  // 10. Eligibility & Qualifications Extraction
  const eligMatch = rawText.match(/(?:Eligibility|Qualification|शैक्षणिक\s*योग्यता|पात्रता)\s*[:\-–]?\s*([^\n\r]+(?:\n[^\n\r]+){0,4})/i);
  if (eligMatch && eligMatch[1]) {
    const qualText = eligMatch[1].replace(/[*#•\-–—]/g, '').trim();
    extracted.eligibility = [
      {
        postName: extracted.titleEn?.split(' ')[0] || 'General Post',
        qualification: qualText,
        eligibilityEn: qualText,
        eligibilityHi: 'मान्यता प्राप्त बोर्ड या विश्वविद्यालय से निर्धारित शैक्षणिक योग्यता।'
      }
    ];
  } else {
    extracted.eligibility = [
      {
        postName: 'All Posts',
        qualification: '10th / 12th / Graduation or Diploma in relevant stream from recognized Board / University.',
        eligibilityEn: 'Candidates must fulfill all eligibility criteria before the last date.',
        eligibilityHi: 'उम्मीदवारों के पास अंतिम तिथि से पूर्व आवश्यक शैक्षणिक प्रमाण पत्र होना अनिवार्य है।'
      }
    ];
  }

  // 11. Selection Process Extraction
  const selectionSection = rawText.match(/(?:Selection\s*Process|चयन\s*प्रक्रिया)\s*[:\-–]?\s*([\s\S]*?)(?=(?:Important\s*Links|How\s*to\s*Apply|Application\s*Fee|Age\s*Limit|Eligibilit|\n\n[A-Z]|$))/i);
  if (selectionSection && selectionSection[1]) {
    const stageLines = selectionSection[1]
      .split('\n')
      .map(s => s.replace(/^[0-9.*#•\-–—)\s]+/, '').trim())
      .filter(s => s.length > 3 && !s.toLowerCase().includes('process'));

    if (stageLines.length > 0) {
      extracted.selectionProcess = {
        en: stageLines,
        hi: stageLines.map(s => s) // fallback
      };
    }
  }

  if (!extracted.selectionProcess?.en?.length) {
    extracted.selectionProcess = {
      en: ['Written Examination (CBT / OMR)', 'Document Verification', 'Medical Examination'],
      hi: ['लिखित परीक्षा (CBT / OMR)', 'दस्तावेज सत्यापन (DV)', 'चिकित्सा परीक्षण']
    };
  }

  // 12. Required Documents Extraction
  extracted.requiredDocuments = {
    en: ['Aadhaar Card / Photo ID', 'Educational Certificates & Marksheets', 'Category / Caste Certificate', 'Recent Passport Photo & Signature'],
    hi: ['आधार कार्ड / फोटो पहचान पत्र', 'शैक्षणिक प्रमाण पत्र एवं अंक पत्र', 'जाति / निवास प्रमाण पत्र', 'हाल की पासपोर्ट साइज फोटो एवं हस्ताक्षर']
  };

  // 13. How to Apply Points Extraction
  extracted.howToApply = {
    en: [
      'Visit the official website portal.',
      'Click on New Registration / Online Application link.',
      'Fill personal, educational, and communication details accurately.',
      'Upload scanned copy of photograph, signature, and relevant documents.',
      'Pay application fee through online mode and print final submitted application form.'
    ],
    hi: [
      'आधिकारिक वेबसाइट पर जाएं।',
      'ऑनलाइन आवेदन / नया पंजीकरण लिंक पर क्लिक करें।',
      'व्यक्तिगत, शैक्षणिक एवं संपर्क विवरण ध्यानपूर्वक भरें।',
      'फोटो, हस्ताक्षर एवं आवश्यक दस्तावेज अपलोड करें।',
      'ऑनलाइन माध्यम से शुल्क भुगतान कर फाइनल रसीद सुरक्षित रखें।'
    ]
  };

  // 14. URLs and Action Links
  const urls = rawText.match(/https?:\/\/[^\s\)\],>]+/g) || [];
  const dynamicLinks: DynamicLink[] = [];

  let applyUrl = '';
  let notifUrl = '';
  let webUrl = '';

  for (const u of urls) {
    const uLow = u.toLowerCase();
    if (uLow.includes('apply') || uLow.includes('online') || uLow.includes('reg') || uLow.includes('form')) {
      if (!applyUrl) applyUrl = u;
    } else if (uLow.includes('.pdf') || uLow.includes('notif') || uLow.includes('advt')) {
      if (!notifUrl) notifUrl = u;
    } else {
      if (!webUrl) webUrl = u;
    }
  }

  if (urls.length > 0 && !webUrl) webUrl = urls[0];
  if (urls.length > 0 && !applyUrl) applyUrl = urls[0];

  dynamicLinks.push({
    id: `link-apply-${Date.now()}`,
    title: 'Apply Online (Direct Link)',
    buttonText: 'Click Here',
    url: applyUrl || '',
    linkType: 'apply',
    openInNewTab: true,
    buttonStyle: 'primary'
  });

  dynamicLinks.push({
    id: `link-notif-${Date.now()}`,
    title: 'Download Official Notification PDF',
    buttonText: 'Download PDF',
    url: notifUrl || '',
    linkType: 'notification',
    openInNewTab: true,
    buttonStyle: 'danger'
  });

  dynamicLinks.push({
    id: `link-web-${Date.now()}`,
    title: 'Official Website Portal',
    buttonText: 'Official Website',
    url: webUrl || 'https://bihar.gov.in',
    linkType: 'website',
    openInNewTab: true,
    buttonStyle: 'outline'
  });

  extracted.dynamicLinks = dynamicLinks;
  extracted.officialLinks = {
    applyOnlineUrl: applyUrl,
    officialNotificationPdfUrl: notifUrl,
    officialWebsiteUrl: webUrl || 'https://bihar.gov.in'
  };
  extracted.primarySourceUrl = webUrl || 'https://bihar.gov.in';

  // 15. Short Overview / Summaries
  extracted.shortSummaryEn = `${extracted.organizationEn} has officially announced the ${extracted.titleEn}. Eligible and interested candidates can read full details regarding total vacancies (${extracted.totalVacanciesOrAmount || 'Various Posts'}), application dates, qualification, and apply online before the closing date.`;
  extracted.shortSummaryHi = `${extracted.organizationHi || extracted.organizationEn} द्वारा ${extracted.titleHi} की आधिकारिक अधिसूचना जारी कर दी गई है। योग्य एवं इच्छुक उम्मीदवार कुल पदों (${extracted.totalVacanciesOrAmount || 'विभिन्न पद'}), आवेदन तिथियों एवं शैक्षणिक योग्यता की जांच कर अंतिम तिथि से पूर्व ऑनलाइन आवेदन कर सकते हैं।`;

  // 16. FAQs Auto Population
  extracted.faqs = [
    {
      questionEn: `What is the last date to apply for ${extracted.titleEn}?`,
      questionHi: `${extracted.titleHi} के लिए आवेदन करने की अंतिम तिथि क्या है?`,
      answerEn: `The last date to submit online application form is ${extracted.importantDates?.applicationLastDate || 'as per the schedule table above'}.`,
      answerHi: `ऑनलाइन आवेदन पत्र जमा करने की अंतिम तिथि ${extracted.importantDates?.applicationLastDate || 'ऊपर महत्वपूर्ण तिथियां तालिका में दी गई है'}।`
    },
    {
      questionEn: `How many vacancies are released for this post?`,
      questionHi: `इस भर्ती में कुल कितने पदों पर अधिसूचना जारी की गई है?`,
      answerEn: `A total of ${extracted.totalVacanciesOrAmount || 'multiple'} vacancies are announced by ${extracted.organizationEn}.`,
      answerHi: `${extracted.organizationHi} द्वारा कुल ${extracted.totalVacanciesOrAmount || 'विभिन्न'} पदों पर भर्ती निकाली गई है।`
    }
  ];

  // 17. SEO Metadata Generation
  const slugGen = (extracted.titleEn || 'post-2026')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');

  extracted.slug = slugGen;
  extracted.seo = {
    seoTitle: `${extracted.titleEn} 2026 Apply Online Form | Scheme 2U`.slice(0, 60),
    metaDescription: (extracted.shortSummaryEn || '').slice(0, 160),
    focusKeyword: extracted.postNameEn || extracted.titleEn?.split(' ')[0] || 'Govt Job',
    secondaryKeywords: [extracted.organizationEn || 'Sarkari', 'Scheme 2 U', 'Recruitment 2026', 'Bihar'],
    slug: slugGen,
    metaRobots: 'index, follow',
    schemaType: detectedPostType === 'job' ? 'JobPosting' : 'Article'
  };

  return extracted;
}

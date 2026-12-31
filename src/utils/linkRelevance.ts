export type LinkTopicKind =
  | 'model_paper'
  | 'admit_card'
  | 'result'
  | 'answer_key'
  | 'scholarship'
  | 'recruitment'
  | 'admission'
  | 'scheme'
  | 'service'
  | 'education';

export type ClassifiedLinkType =
  | 'pdf'
  | 'apply'
  | 'admit_card'
  | 'result'
  | 'model_paper'
  | 'answer_key'
  | 'admission'
  | 'scholarship'
  | 'recruitment'
  | 'scheme'
  | 'portal'
  | 'guideline'
  | 'official'
  | 'other';

export interface LinkTopicDetectionInput {
  title?: string | null;
  slug?: string | null;
  category?: string | null;
  subcategory?: string | null;
  url?: string | null;
  tags?: string[] | null;
  sourceText?: string | null;
}

export interface LinkPostIdentityContext {
  title?: string | null;
  slug?: string | null;
  category?: string | null;
  subcategory?: string | null;
  tags?: string[] | null;
  advertisementNumber?: string | null;
  organization?: string | null;
}

export interface LinkCandidateMeta {
  url: string;
  label?: string | null;
  type?: ClassifiedLinkType | string | null;
  isDirectPdf?: boolean;
  isOfficial?: boolean;
  postContext?: LinkPostIdentityContext;
}

export interface LinkPostValidationDetail {
  ok: boolean;
  code:
    | 'OK'
    | 'EMPTY_URL'
    | 'INVALID_URL'
    | 'THIRD_PARTY_NEWS'
    | 'TOPIC_MISMATCH'
    | 'RECRUITMENT_MISMATCH'
    | 'ADVT_NUMBER_MISMATCH';
  reason: string;
}

export interface TopicLinkLabels {
  primaryEn: string;
  primaryHi: string;
  pdfEn: string;
  pdfHi: string;
  websiteEn: string;
  websiteHi: string;
  guidelineEn: string;
  guidelineHi: string;
  downloadActionEn: string;
  downloadActionHi: string;
}

const MODEL_PAPER_RE =
  /\b(model[\s_-]*paper|model[\s_-]*set|question[\s_-]*paper|sample[\s_-]*paper|previous[\s_-]*year[\s_-]*paper)\b|मॉडल[\s-]*पेपर|मॉडल[\s-]*सेट|प्रश्न[\s-]*पत्र/i;

const ADMIT_CARD_RE =
  /\b(admit[\s_-]*card|hall[\s_-]*ticket|call[\s_-]*letter|city[\s_-]*intimation|exam[\s_-]*city)\b|प्रवेश[\s-]*पत्र|एडमिट[\s-]*कार्ड|हॉल[\s-]*टिकट/i;

const ANSWER_KEY_RE =
  /\b(answer[\s_-]*key|provisional[\s_-]*key|final[\s_-]*key|response[\s_-]*sheet|objection[\s_-]*link)\b|उत्तर[\s-]*कुंजी|आंसर[\s-]*की/i;

const RESULT_RE =
  /\b(results?|score[\s_-]*card|rank[\s_-]*card|mark[\s_-]*sheet|cut[\s_-]*off|merit[\s_-]*list|selection[\s_-]*list)\b|रिजल्ट|परिणाम|स्कोर[\s-]*कार्ड|मेरिट[\s-]*लिस्ट/i;

const SCHOLARSHIP_RE =
  /\b(scholarship|scholarships|nsp|pmsonline|pms|medhasoft|pre[\s_-]*matric|post[\s_-]*matric|kanya[\s_-]*utthan|fellowship|stipend|buddy4study)\b|छात्रवृत्ति|स्कॉलरशिप|मेधावृत्ति|कन्या[\s-]*उत्थान/i;

const RECRUITMENT_RE =
  /\b(recruitment|vacancy|vacancies|bharti|advt|advertisement|aedo|constable|daroga|bpsconline|csbc|bssc|btsc|ssc|rrb|upsc|teacher[\s_-]*bharti|tre[\s_-]*\d|job[\s_-]*apply)\b|भर्ती|रिक्ति|रिक्तियाँ|नौकरी|विज्ञापन[\s-]*संख्या/i;

const ADMISSION_RE =
  /\b(admission|admissions|ofss|ofssbihar|counsel(?:l)?ing|seat[\s_-]*allotment|choice[\s_-]*filling|spot[\s_-]*admission|inter[\s_-]*admission|ug[\s_-]*admission|pg[\s_-]*admission|ba[\s_-]*admission|bsc[\s_-]*admission|prospectus)\b|एडमिशन|नामांकन|काउंसलिंग|सीट[\s-]*अलॉटमेंट|प्रवेश[\s-]*आवेदन/i;

const SCHEME_RE =
  /\b(yojana|scheme|schemes|myscheme|pm[\s_-]*kisan|awas[\s_-]*yojana|ayushman|udyami|ration[\s_-]*card|subsidy|pension|dbt|pmjay|samman[\s_-]*nidhi)\b|योजना|अनुदान|पेंशन|सम्मान[\s-]*निधि/i;

const SERVICE_RE =
  /\b(rtps|serviceonline|aadhaar|uidai|pan[\s_-]*card|voter[\s_-]*id|e[\s_-]*epic|passport|driving[\s_-]*licen|caste[\s_-]*certificate|income[\s_-]*certificate|domicile|biharbhumi|epds|digilocker)\b|प्रमाण[\s-]*पत्र|ऑनलाइन[\s-]*सेवा|जाति[\s-]*प्रमाण|आय[\s-]*प्रमाण|निवास[\s-]*प्रमाण/i;

const GENERIC_APPLY_RE =
  /\b(apply[\s_-]*online|online[\s_-]*form|registration[\s_-]*form|new[\s_-]*registration|student[\s_-]*login|candidate[\s_-]*login)\b|ऑनलाइन[\s-]*आवेदन|आवेदन[\s-]*करें|रजिस्ट्रेशन/i;

const GUIDELINE_OR_NOTICE_RE =
  /\b(guideline|guidelines|notification|notice|circular|instruction|instructions|corrigendum|schedule|timetable|date[\s_-]*sheet|exam[\s_-]*calendar|syllabus)\b|गाइडलाइन|दिशा[\s-]*निर्देश|अधिसूचना|नोटिफिकेशन|सूचना|कार्यक्रम|सिलेबस/i;

const OFFICIAL_DOMAIN_SUFFIX_RE = /\.(gov\.in|nic\.in|ac\.in|edu\.in|res\.in|gov)$/i;

/**
 * Known third-party news / job aggregator / blog hosts that must NEVER be displayed
 * as Official Links for any Scheme 2U post.
 */
const THIRD_PARTY_NEWS_HOST_RE =
  /(?:^|\.)(sarkariresult(?:s)?\.com|sarkariresult\.(?:net|info|app|org|tools|cm)|freejobalert\.com|fastjobsearchers\.com|biharhelp\.in|biharjobportal\.com|resultbharat\.com|sarkariexam\.com|rojgarresult\.com|adda247\.com|testbook\.com|jagranjosh\.com|livehindustan\.com|aajtak\.in|indiatoday\.in|ndtv\.com|news18\.com|abplive\.com|amarujala\.com|bhaskar\.com|timesofindia\.indiatimes\.com|hindustantimes\.com|indianexpress\.com|careerpower\.in|shiksha\.com|collegedunia\.com|careers360\.com|prepp\.in|freshersnow\.com|indgovtjobs\.in|mysarkarinaukri\.com|sarkarinaukri\.com|dailybiharnews\.com|biharonlineportal\.com|sarkariyojana\.com|yojanabihar\.com|blogspot\.com|wordpress\.com|medium\.com|telegram\.me|t\.me|whatsapp\.com|youtube\.com|youtu\.be|facebook\.com|instagram\.com)$/i;

/**
 * Distinct recruitment post-role groups used to prevent cross-mixing DIFFERENT
 * recruitments from the SAME department (e.g. BPSSC Sub-Inspector vs BPSSC Forest Range Officer).
 */
const RECRUITMENT_ROLE_GROUPS: { id: string; label: string; re: RegExp }[] = [
  {
    id: 'forest_range_officer',
    label: 'Forest Range Officer',
    re: /\b(forest[\s_-]*range[\s_-]*officers?|range[\s_-]*officers?|fro[\s_-]*20\d{2}|van[\s_-]*pal|forester|forest[\s_-]*guards?|van[\s_-]*rakshak|environment[,\s_-]*forest|forest[\s_-]*department|van[\s_-]*vibhag|van[\s_-]*kshetra)\b|वन[\s-]*क्षेत्र[\s-]*पदाधिकारी|रेंज[\s-]*ऑफिसर|वनपाल|वनरक्षी|वन[\s-]*विभाग/i
  },
  {
    id: 'sub_inspector',
    label: 'Police Sub-Inspector (SI / Daroga)',
    re: /\b(?:sub[\s_-]*inspectors?|police[\s_-]*si|bihar[\s_-]*si|si[\s_-]*recruitment|si[\s_-]*bharti|si[\s_-]*vacancy|daroga|bpssc[\s_-]*si|si[\s_-]*20\d{2}|si[\s_-]*exam|si[\s_-]*pre(?:lims)?|si[\s_-]*mains|si[\s_-]*advt)\b|(?:^|[\/_\-\s])si(?:$|[\/_\-\s.])|दारोगा|दरोगा|पुलिस[\s-]*अवर[\s-]*निरीक्षक|सब[\s-]*इंस्पेक्टर/i
  },
  {
    id: 'enforcement_si',
    label: 'Enforcement Sub-Inspector',
    re: /\b(enforcement[\s_-]*sub[\s_-]*inspectors?|enforcement[\s_-]*si|parivahan[\s_-]*si)\b|प्रवर्तन[\s-]*अवर[\s-]*निरीक्षक/i
  },
  {
    id: 'asi_steno',
    label: 'ASI Steno / Operation',
    re: /\b(assistant[\s_-]*sub[\s_-]*inspectors?|asi[\s_-]*steno|asi[\s_-]*operation|asi[\s_-]*clerk|steno[\s_-]*asi|steno[\s_-]*assistant)\b|सहायक[\s-]*अवर[\s-]*निरीक्षक|स्टेनो[\s-]*एएसआई/i
  },
  {
    id: 'prohibition_si',
    label: 'Prohibition Sub-Inspector / Excise',
    re: /\b(prohibition[\s_-]*sub[\s_-]*inspectors?|prohibition[\s_-]*si|excise[\s_-]*si|madh[\s_-]*nishedh)\b|मद्य[\s-]*निषेध/i
  },
  {
    id: 'constable',
    label: 'Constable / Sipahi',
    re: /\b(constables?|sipahi|csbc[\s_-]*constable|home[\s_-]*guard)\b|सिपाही|कांस्टेबल|होम[\s-]*गार्ड/i
  },
  {
    id: 'driver',
    label: 'Driver / Chalak',
    re: /\b(police[\s_-]*driver|driver[\s_-]*constable|chalak)\b|चालक[\s-]*सिपाही|ड्राइवर[\s-]*भर्ती/i
  },
  {
    id: 'teacher_tre',
    label: 'Teacher (TRE / Shikshak)',
    re: /\b(tre[\s_-]*\d|teacher[\s_-]*recruitment|shikshak[\s_-]*bharti|primary[\s_-]*teacher|head[\s_-]*master|head[\s_-]*teacher|pradhan[\s_-]*shikshak)\b|शिक्षक[\s-]*भर्ती|प्रधानाध्यापक|प्रधान[\s-]*शिक्षक/i
  },
  {
    id: 'aedo',
    label: 'AEDO (Asst Education Dev Officer)',
    re: /\baedo\b|assistant[\s_-]*education[\s_-]*development[\s_-]*officer/i
  },
  {
    id: 'bpsc_cce',
    label: 'BPSC Combined Competitive Exam (CCE)',
    re: /\b(\d+(?:st|nd|rd|th)[\s_-]*cce|combined[\s_-]*competitive[\s_-]*exam)\b|संयुक्त[\s-]*प्रतियोगिता[\s-]*परीक्षा/i
  },
  {
    id: 'ssc_cgl',
    label: 'SSC CGL',
    re: /\bssc[\s_-]*cgl\b|\bcgl[\s_-]*20\d{2}\b/i
  },
  {
    id: 'ssc_chsl',
    label: 'SSC CHSL',
    re: /\bssc[\s_-]*chsl\b|\bchsl[\s_-]*20\d{2}\b/i
  },
  {
    id: 'ssc_mts',
    label: 'SSC MTS',
    re: /\bssc[\s_-]*mts\b|\bmts[\s_-]*20\d{2}\b/i
  },
  {
    id: 'ssc_gd',
    label: 'SSC GD',
    re: /\bssc[\s_-]*gd\b|\bgd[\s_-]*constable\b/i
  },
  {
    id: 'ssc_cpo',
    label: 'SSC CPO',
    re: /\bssc[\s_-]*cpo\b/i
  },
  {
    id: 'rrb_group_d',
    label: 'RRB Group D',
    re: /\b(rrb[\s_-]*group[\s_-]*d|group[\s_-]*d[\s_-]*vacancy|level[\s_-]*1[\s_-]*posts?)\b|ग्रुप[\s-]*डी/i
  },
  {
    id: 'rrb_ntpc',
    label: 'RRB NTPC',
    re: /\brrb[\s_-]*ntpc\b|\bntpc[\s_-]*20\d{2}\b/i
  },
  {
    id: 'rrb_alp',
    label: 'RRB ALP',
    re: /\b(rrb[\s_-]*alp|assistant[\s_-]*loco[\s_-]*pilot)\b|लोको[\s-]*पायलट/i
  },
  {
    id: 'rrb_technician',
    label: 'RRB Technician',
    re: /\brrb[\s_-]*technician\b/i
  },
  {
    id: 'computer_operator',
    label: 'Computer Operator / DEO',
    re: /\b(computer[\s_-]*operator|data[\s_-]*entry[\s_-]*operator)\b|कंप्यूटर[\s-]*ऑपरेटर|डाटा[\s-]*एंट्री[\s-]*ऑपरेटर/i
  },
  {
    id: 'nurse_anm_gnm',
    label: 'ANM / GNM / Staff Nurse',
    re: /\b(anm|gnm|staff[\s_-]*nurse|nursing[\s_-]*officer)\b|नर्सिंग|एएनएम|जीएनएम/i
  },
  {
    id: 'engineer_je_ae',
    label: 'Junior / Assistant Engineer (JE/AE)',
    re: /\b(junior[\s_-]*engineer|assistant[\s_-]*engineer|ssc[\s_-]*je|rrb[\s_-]*je)\b|कनीय[\s-]*अभियंता|सहायक[\s-]*अभियंता/i
  }
];

export function isThirdPartyNewsOrBlogUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const host = new URL(rawUrl.trim()).hostname.toLowerCase().replace(/^www\./, '');
    return THIRD_PARTY_NEWS_HOST_RE.test(host);
  } catch {
    return false;
  }
}

export function extractAdvertisementNumbers(text?: string | null): string[] {
  if (!text) return [];
  const matches = new Set<string>();
  const normalized = text.replace(/\s+/g, ' ');
  // Matches formats like: "Advt. No. 05/2025", "Advt 02-2026", "05/2025", "CEN 01/2027", "Advt-01-2025"
  const advtRe = /(?:advt\.?|advertisement|विज्ञापन|cen|notice|notf)[.\s_-]*(?:no\.?|संख्या)?[.\s_-]*([0-9]{1,3})\s*[/\-]\s*(20[1-3][0-9])/gi;
  let m: RegExpExecArray | null;
  while ((m = advtRe.exec(normalized)) !== null) {
    const num = m[1].replace(/^0+/, '') || '0';
    matches.add(`${num}/${m[2]}`);
  }
  // Also catch explicit URL path advt tokens like /02-2025/ or _01_2025.pdf
  const pathRe = /(?:^|[\/_\-\s])(0?[1-9]|1[0-9]|2[0-9]|3[0-9])\s*[/\-_]\s*(20[2-3][0-9])(?=$|[\/_\-\s.?])/g;
  while ((m = pathRe.exec(normalized)) !== null) {
    const num = m[1].replace(/^0+/, '') || '0';
    matches.add(`${num}/${m[2]}`);
  }
  return Array.from(matches);
}

function detectRecruitmentRoleIds(text: string): { id: string; label: string }[] {
  const found: { id: string; label: string }[] = [];
  for (const grp of RECRUITMENT_ROLE_GROUPS) {
    if (grp.re.test(text)) {
      found.push({ id: grp.id, label: grp.label });
    }
  }
  // Sub-Inspector conflicts with Enforcement SI / Prohibition SI / ASI Steno — treat specialized SI roles distinctively
  const hasSpecificSi = found.some(
    (f) => f.id === 'enforcement_si' || f.id === 'prohibition_si' || f.id === 'asi_steno'
  );
  if (hasSpecificSi) {
    return found.filter((f) => f.id !== 'sub_inspector');
  }
  return found;
}

/**
 * Validates that a candidate link does NOT belong to a DIFFERENT recruitment or
 * advertisement number from the same department (e.g. BPSSC Forest Range Officer
 * inside a Bihar Police Sub-Inspector SI Recruitment post).
 */
export function checkRecruitmentEntityAlignment(
  candidate: { url?: string | null; label?: string | null },
  postContext?: LinkPostIdentityContext
): { ok: boolean; code: 'OK' | 'RECRUITMENT_MISMATCH' | 'ADVT_NUMBER_MISMATCH'; reason: string } {
  if (!postContext) {
    return { ok: true, code: 'OK', reason: '' };
  }
  const postText = `${postContext.title || ''} ${postContext.slug || ''} ${postContext.subcategory || ''} ${
    Array.isArray(postContext.tags) ? postContext.tags.join(' ') : ''
  } ${postContext.advertisementNumber || ''}`.trim();
  if (!postText) {
    return { ok: true, code: 'OK', reason: '' };
  }

  const candUrl = (candidate.url || '').trim();
  const candPath = safeLowerUrlPathAndQuery(candUrl);
  const candLabel = (candidate.label || '').trim();
  const candText = `${candPath} ${candLabel}`.trim();

  // 1. Check distinct recruitment role conflict (e.g. SI vs Forest Range Officer on bpssc.bihar.gov.in!)
  const postRoles = detectRecruitmentRoleIds(postText);
  const candRoles = detectRecruitmentRoleIds(candText);
  if (postRoles.length > 0 && candRoles.length > 0) {
    const postRoleIds = new Set(postRoles.map((r) => r.id));
    const sharesAnyRole = candRoles.some((r) => postRoleIds.has(r.id));
    if (!sharesAnyRole) {
      return {
        ok: false,
        code: 'RECRUITMENT_MISMATCH',
        reason: `यह लिंक दूसरी भर्ती (${candRoles.map((r) => r.label).join(', ')}) से संबंधित है, जबकि यह पोस्ट "${postRoles.map((r) => r.label).join(', ')}" के लिए है।`
      };
    }
  }

  // 2. Check explicit Advertisement Number conflict (e.g. post Advt 05/2025 vs link Advt 02/2025)
  const postAdvts = extractAdvertisementNumbers(
    `${postContext.advertisementNumber || ''} ${postContext.title || ''} ${postContext.slug || ''}`
  );
  const candAdvts = extractAdvertisementNumbers(`${candPath} ${candLabel}`);
  if (postAdvts.length > 0 && candAdvts.length > 0) {
    const postAdvtSet = new Set(postAdvts);
    const sharesAdvt = candAdvts.some((a) => postAdvtSet.has(a));
    if (!sharesAdvt) {
      return {
        ok: false,
        code: 'ADVT_NUMBER_MISMATCH',
        reason: `विज्ञापन संख्या मेल नहीं खाती: लिंक में ${candAdvts.join(', ')} है, जबकि इस पोस्ट का विज्ञापन ${postAdvts.join(', ')} है।`
      };
    }
  }

  return { ok: true, code: 'OK', reason: '' };
}

/**
 * Specific artifacts (Model Paper, Admit Card, Answer Key, Result) ALWAYS take priority
 * over broad categories (education, bihar-board, university, admission).
 */
export function detectLinkTopicKind(input: LinkTopicDetectionInput): LinkTopicKind {
  const tagsJoined = Array.isArray(input.tags) ? input.tags.join(' ') : '';
  const primary = `${input.title || ''} ${input.slug || ''} ${input.subcategory || ''} ${input.url || ''} ${tagsJoined}`.toLowerCase();
  const cat = (input.category || '').toLowerCase().trim();
  const snippet = `${primary} ${(input.sourceText || '').slice(0, 1200)}`.toLowerCase();

  // 1. Highest priority: exact artifact keywords in title / slug / subcategory / URL / tags
  if (MODEL_PAPER_RE.test(primary)) return 'model_paper';
  if (cat === 'admit-card' || ADMIT_CARD_RE.test(primary)) return 'admit_card';
  if (cat === 'answer-key' || ANSWER_KEY_RE.test(primary)) return 'answer_key';
  if (cat === 'results' || (RESULT_RE.test(primary) && !SCHOLARSHIP_RE.test(primary))) return 'result';

  // 2. Category / primary text matches
  if (
    cat === 'scholarships' ||
    cat === 'pms-scholarship' ||
    cat === 'nsp-scholarship' ||
    cat === 'kanya-utthan' ||
    SCHOLARSHIP_RE.test(primary)
  ) {
    return 'scholarship';
  }
  if (
    cat === 'jobs' ||
    cat === 'latest-jobs' ||
    cat === 'bihar-jobs' ||
    cat === 'central-jobs' ||
    RECRUITMENT_RE.test(primary)
  ) {
    return 'recruitment';
  }
  if (cat === 'admission' || ADMISSION_RE.test(primary)) {
    return 'admission';
  }
  if (
    cat === 'schemes' ||
    cat === 'bihar-yojana' ||
    cat === 'agriculture' ||
    cat === 'farmer-schemes' ||
    SCHEME_RE.test(primary)
  ) {
    return 'scheme';
  }
  if (
    cat === 'services' ||
    cat === 'aadhaar' ||
    cat === 'pan-card' ||
    cat === 'voter-id' ||
    cat === 'ration-card' ||
    cat === 'ayushman-bharat' ||
    cat === 'rtps' ||
    cat === 'e-shram' ||
    SERVICE_RE.test(primary)
  ) {
    return 'service';
  }

  // 3. Fallback scan of source snippet only when primary metadata was generic
  if (MODEL_PAPER_RE.test(snippet)) return 'model_paper';
  if (ADMIT_CARD_RE.test(snippet)) return 'admit_card';
  if (ANSWER_KEY_RE.test(snippet)) return 'answer_key';
  if (RESULT_RE.test(snippet) && !SCHOLARSHIP_RE.test(snippet)) return 'result';
  if (SCHOLARSHIP_RE.test(snippet)) return 'scholarship';
  if (RECRUITMENT_RE.test(snippet)) return 'recruitment';
  if (ADMISSION_RE.test(snippet)) return 'admission';
  if (SCHEME_RE.test(snippet)) return 'scheme';
  if (SERVICE_RE.test(snippet)) return 'service';

  return 'education';
}

export function classifyLinkTypeByTopic(
  label: string,
  url: string,
  isDirectPdf: boolean
): ClassifiedLinkType {
  const text = `${label || ''} ${url || ''}`.toLowerCase();

  // Check explicit artifact types first
  if (MODEL_PAPER_RE.test(text)) return 'model_paper';
  if (ADMIT_CARD_RE.test(text)) return 'admit_card';
  if (ANSWER_KEY_RE.test(text)) return 'answer_key';
  if (ADMISSION_RE.test(text)) return 'admission';
  if (SCHOLARSHIP_RE.test(text)) return 'scholarship';
  if (RESULT_RE.test(text)) return 'result';
  if (RECRUITMENT_RE.test(text)) return 'recruitment';
  if (SCHEME_RE.test(text)) return 'scheme';
  if (GENERIC_APPLY_RE.test(text) || /\/apply(?:\b|\/|-)/i.test(url)) return 'apply';
  if (GUIDELINE_OR_NOTICE_RE.test(text)) return isDirectPdf ? 'pdf' : 'guideline';
  if (isDirectPdf) return 'pdf';

  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    if (OFFICIAL_DOMAIN_SUFFIX_RE.test(host)) {
      if (/\b(portal|login|status|dashboard|student)\b/i.test(text)) return 'portal';
      return 'official';
    }
  } catch {
    // ignore invalid URL
  }
  if (/\b(portal|login|status|official)\b/i.test(text)) return 'portal';
  return 'other';
}

export function getTopicLinkLabels(topic: LinkTopicKind): TopicLinkLabels {
  switch (topic) {
    case 'model_paper':
      return {
        primaryEn: 'Official Model Paper Portal',
        primaryHi: 'आधिकारिक मॉडल पेपर पोर्टल',
        pdfEn: 'Model Paper PDF Download',
        pdfHi: 'मॉडल पेपर PDF डाउनलोड',
        websiteEn: 'Official Board Website',
        websiteHi: 'आधिकारिक बोर्ड वेबसाइट',
        guidelineEn: 'Official Notification / Guidelines',
        guidelineHi: 'आधिकारिक सूचना / गाइडलाइन',
        downloadActionEn: 'Download PDF',
        downloadActionHi: 'PDF डाउनलोड'
      };
    case 'admit_card':
      return {
        primaryEn: 'Admit Card Download Link',
        primaryHi: 'एडमिट कार्ड डाउनलोड लिंक',
        pdfEn: 'Exam Notification PDF',
        pdfHi: 'परीक्षा अधिसूचना PDF',
        websiteEn: 'Official Admit Card Portal',
        websiteHi: 'आधिकारिक एडमिट कार्ड पोर्टल',
        guidelineEn: 'Exam Instructions / Notice',
        guidelineHi: 'परीक्षा निर्देश / सूचना',
        downloadActionEn: 'Download Admit Card',
        downloadActionHi: 'डाउनलोड करें'
      };
    case 'result':
      return {
        primaryEn: 'Official Result Link',
        primaryHi: 'आधिकारिक रिजल्ट लिंक',
        pdfEn: 'Result / Merit List PDF',
        pdfHi: 'रिजल्ट / मेरिट लिस्ट PDF',
        websiteEn: 'Official Result Portal',
        websiteHi: 'आधिकारिक रिजल्ट पोर्टल',
        guidelineEn: 'Official Result Notification',
        guidelineHi: 'आधिकारिक परिणाम सूचना',
        downloadActionEn: 'Download PDF',
        downloadActionHi: 'PDF डाउनलोड'
      };
    case 'answer_key':
      return {
        primaryEn: 'Official Answer Key Link',
        primaryHi: 'आधिकारिक उत्तर कुंजी लिंक',
        pdfEn: 'Answer Key / Notice PDF',
        pdfHi: 'उत्तर कुंजी / सूचना PDF',
        websiteEn: 'Official Board / Commission Website',
        websiteHi: 'आधिकारिक वेबसाइट',
        guidelineEn: 'Objection / Official Notice',
        guidelineHi: 'आपत्ति / आधिकारिक सूचना',
        downloadActionEn: 'Download PDF',
        downloadActionHi: 'PDF डाउनलोड'
      };
    case 'scholarship':
      return {
        primaryEn: 'Scholarship Apply Link',
        primaryHi: 'छात्रवृत्ति ऑनलाइन आवेदन लिंक',
        pdfEn: 'Scholarship Guidelines / Notice PDF',
        pdfHi: 'छात्रवृत्ति गाइडलाइन / अधिसूचना PDF',
        websiteEn: 'Official Scholarship Portal',
        websiteHi: 'आधिकारिक छात्रवृत्ति पोर्टल',
        guidelineEn: 'Official Scholarship Guidelines',
        guidelineHi: 'आधिकारिक छात्रवृत्ति गाइडलाइन',
        downloadActionEn: 'Download PDF',
        downloadActionHi: 'PDF डाउनलोड'
      };
    case 'recruitment':
      return {
        primaryEn: 'Official Apply Online Link',
        primaryHi: 'ऑनलाइन आवेदन लिंक',
        pdfEn: 'Official Advertisement PDF',
        pdfHi: 'आधिकारिक विज्ञापन / नोटिफिकेशन PDF',
        websiteEn: 'Official Recruitment Website',
        websiteHi: 'आधिकारिक भर्ती वेबसाइट',
        guidelineEn: 'Official Recruitment Notice',
        guidelineHi: 'आधिकारिक भर्ती सूचना',
        downloadActionEn: 'Download PDF',
        downloadActionHi: 'PDF डाउनलोड'
      };
    case 'admission':
      return {
        primaryEn: 'Admission / Registration Link',
        primaryHi: 'आधिकारिक एडमिशन / रजिस्ट्रेशन लिंक',
        pdfEn: 'Admission Notification / Prospectus PDF',
        pdfHi: 'एडमिशन अधिसूचना / प्रॉस्पेक्टस PDF',
        websiteEn: 'Official Admission Portal',
        websiteHi: 'आधिकारिक एडमिशन पोर्टल',
        guidelineEn: 'Admission Guidelines / Notice',
        guidelineHi: 'एडमिशन गाइडलाइन / सूचना',
        downloadActionEn: 'Download PDF',
        downloadActionHi: 'PDF डाउनलोड'
      };
    case 'scheme':
      return {
        primaryEn: 'Official Scheme Apply Link',
        primaryHi: 'आधिकारिक योजना आवेदन लिंक',
        pdfEn: 'Scheme Guidelines / Notice PDF',
        pdfHi: 'योजना गाइडलाइन / अधिसूचना PDF',
        websiteEn: 'Official Scheme Portal',
        websiteHi: 'आधिकारिक योजना पोर्टल',
        guidelineEn: 'Official Scheme Guidelines',
        guidelineHi: 'आधिकारिक योजना निर्देश',
        downloadActionEn: 'Download PDF',
        downloadActionHi: 'PDF डाउनलोड'
      };
    case 'service':
      return {
        primaryEn: 'Direct Official Service Link',
        primaryHi: 'सीधा आधिकारिक सेवा लिंक',
        pdfEn: 'Official Guideline / Form PDF',
        pdfHi: 'आधिकारिक गाइडलाइन / फॉर्म PDF',
        websiteEn: 'Official Portal Website',
        websiteHi: 'आधिकारिक पोर्टल वेबसाइट',
        guidelineEn: 'Official Service Notice',
        guidelineHi: 'आधिकारिक सेवा सूचना',
        downloadActionEn: 'Download PDF',
        downloadActionHi: 'PDF डाउनलोड'
      };
    default:
      return {
        primaryEn: 'Related Official Link',
        primaryHi: 'संबंधित आधिकारिक लिंक',
        pdfEn: 'Official Notification / PDF',
        pdfHi: 'आधिकारिक सूचना / PDF दस्तावेज़',
        websiteEn: 'Official Board / Education Website',
        websiteHi: 'आधिकारिक बोर्ड / शिक्षा वेबसाइट',
        guidelineEn: 'Official Guidelines / Notice',
        guidelineHi: 'आधिकारिक निर्देश / सूचना',
        downloadActionEn: 'Download PDF',
        downloadActionHi: 'PDF डाउनलोड'
      };
  }
}

function safeLowerUrlPathAndQuery(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    return `${parsed.hostname.toLowerCase()} ${parsed.pathname.toLowerCase()} ${parsed.search.toLowerCase()}`;
  } catch {
    return (rawUrl || '').toLowerCase();
  }
}

/**
 * Full diagnostic validation returning BOTH ok/fail and a clear Hindi reason.
 * Checks: URL safety, third-party news/blog block, topic relevance,
 * same-department recruitment role mismatch, and advertisement number mismatch.
 */
export function validateLinkForPost(
  topic: LinkTopicKind,
  candidate: LinkCandidateMeta,
  postContext?: LinkPostIdentityContext
): LinkPostValidationDetail {
  const url = (candidate.url || '').trim();
  if (!url) {
    return { ok: false, code: 'EMPTY_URL', reason: 'लिंक URL खाली है।' };
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, code: 'INVALID_URL', reason: 'केवल http:// या https:// लिंक स्वीकार किए जाते हैं।' };
    }
  } catch {
    return { ok: false, code: 'INVALID_URL', reason: 'अमान्य URL फ़ॉर्मेट।' };
  }

  if (isThirdPartyNewsOrBlogUrl(url)) {
    return {
      ok: false,
      code: 'THIRD_PARTY_NEWS',
      reason: 'यह थर्ड-पार्टी न्यूज़/जॉब ब्लॉग वेबसाइट है; इसे Official Link के रूप में नहीं जोड़ा जा सकता।'
    };
  }

  const effectiveContext = postContext || candidate.postContext;
  const entityCheck = checkRecruitmentEntityAlignment(
    { url, label: candidate.label },
    effectiveContext
  );
  if (!entityCheck.ok) {
    return { ok: false, code: entityCheck.code, reason: entityCheck.reason };
  }

  const topicOk = isLinkTopicMatchOnly(topic, candidate);
  if (!topicOk) {
    return {
      ok: false,
      code: 'TOPIC_MISMATCH',
      reason: `यह लिंक इस पोस्ट के विषय (${topic.replace(/_/g, ' ')}) से संबंधित नहीं है।`
    };
  }

  return { ok: true, code: 'OK', reason: '' };
}

/**
 * Verifies whether a candidate URL + label genuinely belongs to the article's topic
 * AND (when postContext is supplied) the exact recruitment / advertisement number.
 * Rejects cross-topic leaks (Admission in Model Paper, Scholarship in Recruitment)
 * AND same-department cross-recruitment leaks (BPSSC Forest Range Officer in Bihar Police SI).
 */
export function isLinkRelevantToTopic(
  topic: LinkTopicKind,
  candidate: LinkCandidateMeta,
  postContext?: LinkPostIdentityContext
): boolean {
  const url = (candidate.url || '').trim();
  if (!url) return false;
  if (isThirdPartyNewsOrBlogUrl(url)) return false;

  const effectiveContext = postContext || candidate.postContext;
  if (effectiveContext) {
    const entityCheck = checkRecruitmentEntityAlignment(
      { url, label: candidate.label },
      effectiveContext
    );
    if (!entityCheck.ok) return false;
  }

  return isLinkTopicMatchOnly(topic, candidate);
}

function isLinkTopicMatchOnly(
  topic: LinkTopicKind,
  candidate: LinkCandidateMeta
): boolean {
  const url = (candidate.url || '').trim();
  if (!url) return false;

  const urlPart = safeLowerUrlPathAndQuery(url);
  const labelPart = (candidate.label || '').toLowerCase();
  const explicitType = (candidate.type || '').toLowerCase();

  // Primary relevance signal: actual URL destination + explicit link type + label
  const urlAndType = `${urlPart} ${explicitType}`;

  const urlMatchesOwn = {
    model_paper: MODEL_PAPER_RE.test(urlPart),
    admit_card: ADMIT_CARD_RE.test(urlPart),
    result: RESULT_RE.test(urlPart),
    answer_key: ANSWER_KEY_RE.test(urlPart),
    scholarship: SCHOLARSHIP_RE.test(urlPart),
    recruitment: RECRUITMENT_RE.test(urlPart),
    admission: ADMISSION_RE.test(urlPart),
    scheme: SCHEME_RE.test(urlPart),
    service: SERVICE_RE.test(urlPart)
  };

  switch (topic) {
    case 'model_paper': {
      // Actual destination URL matching model paper always wins
      if (urlMatchesOwn.model_paper) return true;
      // Strictly reject cross-topic destinations & labels even if a default label says "Model Paper"
      if (ADMISSION_RE.test(urlPart) || ADMISSION_RE.test(labelPart) || explicitType === 'admission') return false;
      if (SCHOLARSHIP_RE.test(urlAndType) || SCHOLARSHIP_RE.test(labelPart) || explicitType === 'scholarship') return false;
      if (RECRUITMENT_RE.test(urlAndType) || RECRUITMENT_RE.test(labelPart) || explicitType === 'recruitment') return false;
      if (ADMIT_CARD_RE.test(urlAndType) || ADMIT_CARD_RE.test(labelPart) || explicitType === 'admit_card') return false;
      if (RESULT_RE.test(urlAndType) || RESULT_RE.test(labelPart) || explicitType === 'result') return false;
      if (ANSWER_KEY_RE.test(urlAndType) || ANSWER_KEY_RE.test(labelPart) || explicitType === 'answer_key') return false;
      if (SCHEME_RE.test(urlAndType) || SCHEME_RE.test(labelPart) || explicitType === 'scheme') return false;
      // Model paper posts should NOT show generic "Apply Online / Registration" URLs
      if (GENERIC_APPLY_RE.test(urlPart) || /\/apply(?:\/|$|-|\?)/i.test(urlPart) || explicitType === 'apply') return false;
      // Allow direct PDFs or official guidelines/board portals with zero conflicting topic cues
      return true;
    }

    case 'admit_card': {
      if (urlMatchesOwn.admit_card) return true;
      if (SCHOLARSHIP_RE.test(urlAndType) || SCHOLARSHIP_RE.test(labelPart) || explicitType === 'scholarship') return false;
      if (ADMISSION_RE.test(urlAndType) || ADMISSION_RE.test(labelPart) || explicitType === 'admission') return false;
      if (MODEL_PAPER_RE.test(urlAndType) || MODEL_PAPER_RE.test(labelPart) || explicitType === 'model_paper') return false;
      if (SCHEME_RE.test(urlAndType) || SCHEME_RE.test(labelPart) || explicitType === 'scheme') return false;
      if (RESULT_RE.test(urlPart) || explicitType === 'result') return false;
      return true;
    }

    case 'result': {
      if (urlMatchesOwn.result) return true;
      if (ADMISSION_RE.test(urlAndType) || ADMISSION_RE.test(labelPart) || explicitType === 'admission') return false;
      if (MODEL_PAPER_RE.test(urlAndType) || MODEL_PAPER_RE.test(labelPart) || explicitType === 'model_paper') return false;
      if (SCHOLARSHIP_RE.test(urlPart) || explicitType === 'scholarship') return false;
      if (SCHEME_RE.test(urlAndType) || SCHEME_RE.test(labelPart) || explicitType === 'scheme') return false;
      if (ADMIT_CARD_RE.test(urlPart) || explicitType === 'admit_card') return false;
      return true;
    }

    case 'answer_key': {
      if (urlMatchesOwn.answer_key) return true;
      if (SCHOLARSHIP_RE.test(urlAndType) || SCHOLARSHIP_RE.test(labelPart) || explicitType === 'scholarship') return false;
      if (ADMISSION_RE.test(urlAndType) || ADMISSION_RE.test(labelPart) || explicitType === 'admission') return false;
      if (MODEL_PAPER_RE.test(urlAndType) || MODEL_PAPER_RE.test(labelPart) || explicitType === 'model_paper') return false;
      if (SCHEME_RE.test(urlAndType) || SCHEME_RE.test(labelPart) || explicitType === 'scheme') return false;
      if (ADMIT_CARD_RE.test(urlPart) || explicitType === 'admit_card') return false;
      return true;
    }

    case 'scholarship': {
      if (urlMatchesOwn.scholarship) return true;
      if (RECRUITMENT_RE.test(urlAndType) || RECRUITMENT_RE.test(labelPart) || explicitType === 'recruitment') return false;
      if (MODEL_PAPER_RE.test(urlAndType) || MODEL_PAPER_RE.test(labelPart) || explicitType === 'model_paper') return false;
      if (ADMIT_CARD_RE.test(urlAndType) || ADMIT_CARD_RE.test(labelPart) || explicitType === 'admit_card') return false;
      if (ANSWER_KEY_RE.test(urlAndType) || ANSWER_KEY_RE.test(labelPart) || explicitType === 'answer_key') return false;
      if (ADMISSION_RE.test(urlPart) || explicitType === 'admission') return false;
      return true;
    }

    case 'recruitment': {
      if (urlMatchesOwn.recruitment) return true;
      if (SCHOLARSHIP_RE.test(urlAndType) || SCHOLARSHIP_RE.test(labelPart) || explicitType === 'scholarship') return false;
      if (MODEL_PAPER_RE.test(urlAndType) || MODEL_PAPER_RE.test(labelPart) || explicitType === 'model_paper') return false;
      if (ADMISSION_RE.test(urlPart) || explicitType === 'admission') return false;
      return true;
    }

    case 'admission': {
      if (urlMatchesOwn.admission) return true;
      if (RECRUITMENT_RE.test(urlAndType) || RECRUITMENT_RE.test(labelPart) || explicitType === 'recruitment') return false;
      if (MODEL_PAPER_RE.test(urlAndType) || MODEL_PAPER_RE.test(labelPart) || explicitType === 'model_paper') return false;
      if (SCHOLARSHIP_RE.test(urlPart) || explicitType === 'scholarship') return false;
      if (RESULT_RE.test(urlPart) || explicitType === 'result') return false;
      if (ADMIT_CARD_RE.test(urlPart) || explicitType === 'admit_card') return false;
      return true;
    }

    case 'scheme': {
      if (urlMatchesOwn.scheme) return true;
      if (MODEL_PAPER_RE.test(urlAndType) || MODEL_PAPER_RE.test(labelPart) || explicitType === 'model_paper') return false;
      if (ADMIT_CARD_RE.test(urlAndType) || ADMIT_CARD_RE.test(labelPart) || explicitType === 'admit_card') return false;
      if (ANSWER_KEY_RE.test(urlAndType) || ANSWER_KEY_RE.test(labelPart) || explicitType === 'answer_key') return false;
      if (RECRUITMENT_RE.test(urlAndType) || RECRUITMENT_RE.test(labelPart) || explicitType === 'recruitment') return false;
      if (ADMISSION_RE.test(urlPart) || explicitType === 'admission') return false;
      return true;
    }

    case 'service': {
      if (urlMatchesOwn.service) return true;
      if (MODEL_PAPER_RE.test(urlAndType) || MODEL_PAPER_RE.test(labelPart) || explicitType === 'model_paper') return false;
      if (RECRUITMENT_RE.test(urlAndType) || RECRUITMENT_RE.test(labelPart) || explicitType === 'recruitment') return false;
      if (ADMISSION_RE.test(urlPart) || explicitType === 'admission') return false;
      return true;
    }

    default:
      return true;
  }
}

/**
 * Checks whether a label contains misleading cross-topic words for the current post topic
 * (for instance "आधिकारिक एडमिशन लिंक" shown on a Model Paper post).
 */
export function isLabelMismatchedForTopic(topic: LinkTopicKind, label?: string | null): boolean {
  const lbl = (label || '').trim().toLowerCase();
  if (!lbl) return false;
  if (topic === 'model_paper') {
    return (
      ADMISSION_RE.test(lbl) ||
      /\bprospectus\b|प्रॉस्पेक्टस/.test(lbl) ||
      SCHOLARSHIP_RE.test(lbl) ||
      RECRUITMENT_RE.test(lbl) ||
      GENERIC_APPLY_RE.test(lbl)
    );
  }
  if (topic === 'admit_card') {
    return SCHOLARSHIP_RE.test(lbl) || ADMISSION_RE.test(lbl) || MODEL_PAPER_RE.test(lbl);
  }
  if (topic === 'result') {
    return ADMISSION_RE.test(lbl) || MODEL_PAPER_RE.test(lbl) || SCHOLARSHIP_RE.test(lbl);
  }
  if (topic === 'answer_key') {
    return ADMISSION_RE.test(lbl) || MODEL_PAPER_RE.test(lbl) || SCHOLARSHIP_RE.test(lbl);
  }
  if (topic === 'scholarship') {
    return RECRUITMENT_RE.test(lbl) || MODEL_PAPER_RE.test(lbl) || ADMIT_CARD_RE.test(lbl);
  }
  if (topic === 'recruitment') {
    return SCHOLARSHIP_RE.test(lbl) || MODEL_PAPER_RE.test(lbl) || ADMISSION_RE.test(lbl);
  }
  if (topic === 'admission') {
    return RECRUITMENT_RE.test(lbl) || MODEL_PAPER_RE.test(lbl);
  }
  if (topic === 'scheme') {
    return MODEL_PAPER_RE.test(lbl) || ADMIT_CARD_RE.test(lbl) || RECRUITMENT_RE.test(lbl);
  }
  return false;
}

/**
 * Higher score = more relevant and prioritized in the 1–3 Important Links list.
 * Direct topic-matching PDFs always outrank generic portal pages.
 */
export function scoreLinkForTopic(
  topic: LinkTopicKind,
  candidate: LinkCandidateMeta,
  postContext?: LinkPostIdentityContext
): number {
  if (!isLinkRelevantToTopic(topic, candidate, postContext)) return -100;

  const url = (candidate.url || '').trim();
  const urlPart = safeLowerUrlPathAndQuery(url);
  const labelPart = (candidate.label || '').toLowerCase();
  const combined = `${urlPart} ${labelPart} ${candidate.type || ''}`;
  const isPdf = Boolean(candidate.isDirectPdf) || /\.pdf(?:$|[?#])/i.test(url);
  const isOfficial =
    candidate.isOfficial !== undefined
      ? candidate.isOfficial
      : (() => {
          try {
            return OFFICIAL_DOMAIN_SUFFIX_RE.test(
              new URL(url).hostname.toLowerCase().replace(/^www\./, '')
            );
          } catch {
            return false;
          }
        })();

  let score = 0;
  if (isOfficial) score += 25;
  if (isPdf) score += 30;

  const hasExactTopicMatch =
    (topic === 'model_paper' && MODEL_PAPER_RE.test(combined)) ||
    (topic === 'admit_card' && ADMIT_CARD_RE.test(combined)) ||
    (topic === 'result' && RESULT_RE.test(combined)) ||
    (topic === 'answer_key' && ANSWER_KEY_RE.test(combined)) ||
    (topic === 'scholarship' && SCHOLARSHIP_RE.test(combined)) ||
    (topic === 'recruitment' && RECRUITMENT_RE.test(combined)) ||
    (topic === 'admission' && ADMISSION_RE.test(combined)) ||
    (topic === 'scheme' && SCHEME_RE.test(combined)) ||
    (topic === 'service' && SERVICE_RE.test(combined));

  if (hasExactTopicMatch) score += 50;
  if (GUIDELINE_OR_NOTICE_RE.test(combined)) score += 15;
  if (topic === 'model_paper' && isPdf && MODEL_PAPER_RE.test(combined)) score += 40;
  if (
    (topic === 'recruitment' || topic === 'scholarship' || topic === 'admission' || topic === 'scheme') &&
    (GENERIC_APPLY_RE.test(combined) || candidate.type === 'apply')
  ) {
    score += 20;
  }

  return score;
}

/**
 * Concise category-based link selection rule block injected into AI Post Generator prompts.
 */
export function buildCategoryLinkPromptRules(topic: LinkTopicKind): string {
  switch (topic) {
    case 'model_paper':
      return 'CATEGORY LINK RULE (MODEL PAPER): Select ONLY 1–3 links relevant to Model Paper: (1) Official Board Website, (2) Direct Model Paper PDF download link(s) if found in source, (3) Official Notification/Guidelines if relevant. STRICTLY DO NOT include Admission, OFSS, Counselling, Scholarship, Recruitment, or generic Apply/Registration links — even if they appear on the same website! Leave officialApplicationUrl EMPTY ("") unless it is a direct Model Paper download portal.';
    case 'admit_card':
      return 'CATEGORY LINK RULE (ADMIT CARD): Select ONLY 1–3 links relevant to Admit Card: (1) Official Admit Card Portal, (2) Direct Admit Card Download Link if available, (3) Related Exam Notification PDF. STRICTLY DO NOT include Scholarship, Admission, Model Paper, or unrelated links.';
    case 'result':
      return 'CATEGORY LINK RULE (RESULT): Select ONLY 1–3 links relevant to Result: (1) Official Result Portal, (2) Direct Result / Merit List PDF or Check Link, (3) Related Official Notification. STRICTLY DO NOT include Admission, Scholarship Apply, Model Paper, or Admit Card links.';
    case 'answer_key':
      return 'CATEGORY LINK RULE (ANSWER KEY): Select ONLY 1–3 links relevant to Answer Key: (1) Official Board/Commission Website, (2) Direct Answer Key / Objection Link or PDF, (3) Related Notice. STRICTLY DO NOT include Admission, Scholarship, or Model Paper links.';
    case 'scholarship':
      return 'CATEGORY LINK RULE (SCHOLARSHIP): Select ONLY 1–3 links relevant to Scholarship: (1) Official Scholarship Portal, (2) Direct Scholarship Application / OTR Link, (3) Official Scholarship Guidelines / Notification PDF. STRICTLY DO NOT include Recruitment, Vacancy, Admit Card, or Model Paper links.';
    case 'recruitment':
      return 'CATEGORY LINK RULE (RECRUITMENT): Select ONLY 1–3 links relevant to Recruitment: (1) Official Recruitment Website, (2) Direct Apply Online Link (if available), (3) Official Advertisement / Notification PDF. STRICTLY DO NOT include Scholarship, Admission, or Model Paper links.';
    case 'admission':
      return 'CATEGORY LINK RULE (ADMISSION): Select ONLY 1–3 links relevant to Admission: (1) Official Admission Portal, (2) Direct Application / Registration Link, (3) Official Admission Notification / Prospectus PDF. STRICTLY DO NOT include Recruitment or Model Paper links.';
    case 'scheme':
      return 'CATEGORY LINK RULE (GOVERNMENT SCHEME): Select ONLY 1–3 links relevant to this Scheme: (1) Official Scheme Portal, (2) Direct Application Link (if available), (3) Official Guidelines / Notification PDF. STRICTLY DO NOT include Recruitment, Admission, Admit Card, or Model Paper links.';
    default:
      return 'CATEGORY LINK RULE: Select ONLY 1–3 verified official links strictly matching this exact article topic (official website, direct PDF, or notification). Never include unrelated links just because they appear on the same website. Leave unavailable URL fields empty ("").';
  }
}

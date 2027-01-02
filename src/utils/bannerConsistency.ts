export type ValidationTier = 'critical' | 'warning' | 'info';

export type BannerMatchKind =
  | 'exact_match'
  | 'semantic_match'
  | 'context_amount_match'
  | 'weak_overlap_warning'
  | 'empty_fallback'
  | 'cross_post_banner'
  | 'stale_cache'
  | 'competitor_branding'
  | 'entity_conflict'
  | 'year_conflict'
  | 'topic_mismatch';

export interface BannerConsistencyInput {
  titleHi: string;
  titleEn?: string;
  bannerHeadlineHi?: string;
  category?: string;
  shortSummaryHi?: string;
  fullContentHi?: string;
  salaryPayScale?: string;
  totalVacancies?: string;
  articleId?: string;
  bannerArticleId?: string;
  bannerContentVersion?: string;
  expectedContentVersion?: string;
  competitorNames?: string[];
}

export interface BannerConsistencyResult {
  status: 'pass' | 'warning' | 'critical';
  tier: ValidationTier;
  matchKind: BannerMatchKind;
  score: number;
  overlapConcepts: string[];
  overlapTokens: string[];
  matchedAmounts: string[];
  matchedYears: string[];
  conflictingEntities: string[];
  conflictingYears: string[];
  shouldAutoCorrect: boolean;
  suggestedHeadlineHi: string;
  reasonHi: string;
  fieldName: string;
  fixHintHi: string;
}

export interface AutoCorrectedBannerResult {
  headlineHi: string;
  contentVersion: string;
  articleId?: string;
  updated: boolean;
}

interface ConceptRule {
  id: string;
  label: string;
  kind: 'entity' | 'topic' | 'meta';
  patterns: RegExp[];
}

const DEFAULT_COMPETITOR_PATTERNS: { label: string; regex: RegExp }[] = [
  { label: 'Sarkari Result', regex: /sarkari\s*result|सरकारी\s*रिजल्ट/i },
  { label: 'Bihar Help', regex: /bihar\s*help|बिहार\s*हेल्प/i },
  { label: 'Fast Job', regex: /fast\s*job|फास्ट\s*जॉब/i },
  { label: 'Free Job Alert', regex: /free\s*job\s*alert|फ्री\s*जॉब\s*अलर्ट/i },
  { label: 'Jagran Josh', regex: /jagran\s*josh|जागरण\s*जोश/i },
  { label: 'Rojgar Result', regex: /rojgar\s*result|रोजगार\s*रिजल्ट/i },
  { label: 'Sarkari Exam', regex: /sarkari\s*exam|सरकारी\s*एग्जाम/i },
  { label: 'Adda247', regex: /adda\s*247/i },
  { label: 'Testbook', regex: /\btestbook\b/i },
  { label: 'Oliveboard', regex: /\boliveboard\b/i },
  { label: 'Career Power', regex: /career\s*power/i },
  { label: 'Careerwill', regex: /\bcareerwill\b/i },
  { label: 'Rojgar With Ankit', regex: /rojgar\s*with\s*ankit/i },
  { label: 'PW / Physics Wallah', regex: /physics\s*wallah/i },
  { label: 'News18', regex: /news\s*18/i },
  { label: 'Aaj Tak', regex: /aaj\s*tak|आज\s*तक/i },
  { label: 'ABP News', regex: /abp\s*news/i },
  { label: 'Live Hindustan', regex: /live\s*hindustan/i },
  { label: 'Dainik Bhaskar', regex: /dainik\s*bhaskar|दैनिक\s*भास्कर/i },
  { label: 'Amar Ujala', regex: /amar\s*ujala|अमर\s*उजाला/i },
  { label: 'Jansatta', regex: /\bjansatta\b|जनसत्ता/i },
];

// Cross-script Hindi <-> English concept dictionary.
// Entity rules detect scheme/exam/org conflicts even when generic terms like "भर्ती", "योजना", or "2026" match.
const CONCEPT_RULES: ConceptRule[] = [
  // === ENTITIES (schemes, exams, boards, organizations) ===
  {
    id: 'ent:azim_premji',
    label: 'Azim Premji',
    kind: 'entity',
    patterns: [/azim\s*premji|अजीम\s*प्रेमजी|premji\s*foundation|प्रेमजी\s*फाउंडेशन/i],
  },
  {
    id: 'ent:pm_scholarship',
    label: 'PM Scholarship',
    kind: 'entity',
    patterns: [/\bpm\s*scholarship\b|प्रधानमंत्री\s*छात्रवृत्ति|प्रधानमंत्री\s*स्कॉलरशिप|पीएम\s*स्कॉलरशिप|pm\s*yasasvi\s*nahi/i],
  },
  {
    id: 'ent:pm_yasasvi',
    label: 'PM Yasasvi',
    kind: 'entity',
    patterns: [/yashasvi|yasasvi|यशस्वी/i],
  },
  {
    id: 'ent:pm_kisan',
    label: 'PM Kisan',
    kind: 'entity',
    patterns: [/pm[\s-]*kisan|पीएम[\s-]*किसान|प्रधानमंत्री\s*किसान/i],
  },
  {
    id: 'ent:pm_awas',
    label: 'PM Awas',
    kind: 'entity',
    patterns: [/pm[\s-]*awas|pmay|पीएम[\s-]*आवास|प्रधानमंत्री\s*आवास/i],
  },
  {
    id: 'ent:pm_surya',
    label: 'PM Surya Ghar',
    kind: 'entity',
    patterns: [/surya\s*ghar|सूर्य\s*घर|मुफ्त\s*बिजली/i],
  },
  {
    id: 'ent:pm_vishwakarma',
    label: 'PM Vishwakarma',
    kind: 'entity',
    patterns: [/vishwakarma|विश्वकर्मा/i],
  },
  {
    id: 'ent:ayushman',
    label: 'Ayushman Bharat',
    kind: 'entity',
    patterns: [/ayushman|आयुष्मान/i],
  },
  {
    id: 'ent:eshram',
    label: 'e-Shram',
    kind: 'entity',
    patterns: [/e[\s-]*shram|ई[\s-]*श्रम/i],
  },
  {
    id: 'ent:ujjwala',
    label: 'Ujjwala Yojana',
    kind: 'entity',
    patterns: [/ujjwala|उज्ज्वला/i],
  },
  {
    id: 'ent:sukanya',
    label: 'Sukanya Samriddhi',
    kind: 'entity',
    patterns: [/sukanya|सुकन्या/i],
  },
  {
    id: 'ent:ladli_behna',
    label: 'Ladli Behna',
    kind: 'entity',
    patterns: [/ladli\s*behna|लाड़ली\s*बहना|लाडली\s*बहना/i],
  },
  {
    id: 'ent:maiya_samman',
    label: 'Maiya Samman',
    kind: 'entity',
    patterns: [/maiya\s*samman|मैया\s*सम्मान|मईया\s*सम्मान/i],
  },
  {
    id: 'ent:kanya_utthan',
    label: 'Kanya Utthan',
    kind: 'entity',
    patterns: [/kanya\s*utthan|कन्या\s*उत्थान|snatak\s*scholarship|स्नातक\s*प्रोत्साहन/i],
  },
  {
    id: 'ent:medhasoft',
    label: 'Medhasoft',
    kind: 'entity',
    patterns: [/medhasoft|मेधासॉफ्ट/i],
  },
  {
    id: 'ent:nsp',
    label: 'NSP Scholarship',
    kind: 'entity',
    patterns: [/\bnsp\b|national\s*scholarship\s*portal|एनएसपी|नेशनल\s*स्कॉलरशिप/i],
  },
  {
    id: 'ent:bihar_pms',
    label: 'Bihar Post Matric Scholarship',
    kind: 'entity',
    patterns: [/pmsonline|post[\s-]*matric\s*scholarship|पोस्ट\s*मैट्रिक\s*स्कॉलरशिप|पोस्ट\s*मैट्रिक\s*छात्रवृत्ति/i],
  },
  {
    id: 'ent:bihar_matric_scholarship',
    label: 'Bihar Matric Scholarship',
    kind: 'entity',
    patterns: [/10th\s*pass\s*scholarship|matric\s*scholarship|मैट्रिक\s*स्कॉलरशिप|मैट्रिक\s*प्रोत्साहन/i],
  },
  {
    id: 'ent:bihar_inter_scholarship',
    label: 'Bihar Inter Scholarship',
    kind: 'entity',
    patterns: [/12th\s*pass\s*scholarship|inter\s*scholarship|इंटर\s*स्कॉलरशिप|इंटर\s*प्रोत्साहन/i],
  },
  {
    id: 'ent:nmms',
    label: 'NMMS Scholarship',
    kind: 'entity',
    patterns: [/\bnmms\b|एनएमएमएस/i],
  },
  {
    id: 'ent:inspire',
    label: 'INSPIRE Scholarship',
    kind: 'entity',
    patterns: [/\binspire\b|इंस्पायर/i],
  },
  {
    id: 'ent:hdfc_scholarship',
    label: 'HDFC Scholarship',
    kind: 'entity',
    patterns: [/\bhdfc\b|एचडीएफसी/i],
  },
  {
    id: 'ent:aditya_birla',
    label: 'Aditya Birla',
    kind: 'entity',
    patterns: [/aditya\s*birla|आदित्य\s*बिरला/i],
  },
  {
    id: 'ent:tata_scholarship',
    label: 'Tata Scholarship',
    kind: 'entity',
    patterns: [/\btata\b.*scholarship|टाटा.*स्कॉलरशिप|टाटा.*छात्रवृत्ति/i],
  },
  {
    id: 'ent:bihar_police',
    label: 'Bihar Police',
    kind: 'entity',
    patterns: [/bihar\s*police|बिहार\s*पुलिस|csbc|सीएसबीसी|bppsc|बीपीपीएसस|बिहार\s*दरोगा|bihar\s*daroga/i],
  },
  {
    id: 'ent:up_police',
    label: 'UP Police',
    kind: 'entity',
    patterns: [/up\s*police|यूपी\s*पुलिस|uppbpb|उत्तर\s*प्रदेश\s*पुलिस/i],
  },
  {
    id: 'ent:delhi_police',
    label: 'Delhi Police',
    kind: 'entity',
    patterns: [/delhi\s*police|दिल्ली\s*पुलिस/i],
  },
  {
    id: 'ent:mp_police',
    label: 'MP Police',
    kind: 'entity',
    patterns: [/mp\s*police|एमपी\s*पुलिस|मध्य\s*प्रदेश\s*पुलिस/i],
  },
  {
    id: 'ent:jharkhand_police',
    label: 'Jharkhand Police',
    kind: 'entity',
    patterns: [/jharkhand\s*police|झारखंड\s*पुलिस|झारखण्ड\s*पुलिस/i],
  },
  {
    id: 'ent:railway',
    label: 'Railway / RRB',
    kind: 'entity',
    patterns: [/railway|रेलवे|\brrb\b|आरआरबी|\brrc\b|आरआरसी|ntpc|एनटीपीसी|\balp\b/i],
  },
  {
    id: 'ent:group_d',
    label: 'Group D',
    kind: 'entity',
    patterns: [/group[\s-]*d|ग्रुप[\s-]*d|ग्रुप[\s-]*डी/i],
  },
  {
    id: 'ent:bpsc',
    label: 'BPSC',
    kind: 'entity',
    patterns: [/\bbpsc\b|बीपीएससी|\bbpsc\s*tre\b/i],
  },
  {
    id: 'ent:bssc',
    label: 'BSSC',
    kind: 'entity',
    patterns: [/\bbssc\b|बीएसएससी/i],
  },
  {
    id: 'ent:btsc',
    label: 'BTSC',
    kind: 'entity',
    patterns: [/\bbtsc\b|बीटीएससी/i],
  },
  {
    id: 'ent:ssc',
    label: 'SSC',
    kind: 'entity',
    patterns: [/\bssc\b|एसएससी|ssc\s*gd|ssc\s*cgl|ssc\s*chsl|ssc\s*mts/i],
  },
  {
    id: 'ent:upsc',
    label: 'UPSC',
    kind: 'entity',
    patterns: [/\bupsc\b|यूपीएससी/i],
  },
  {
    id: 'ent:ctet',
    label: 'CTET',
    kind: 'entity',
    patterns: [/\bctet\b|सीटीईटी|सीटेट/i],
  },
  {
    id: 'ent:stet',
    label: 'STET',
    kind: 'entity',
    patterns: [/\bstet\b|एसटीईटी|एसटेट/i],
  },
  {
    id: 'ent:deled',
    label: 'D.El.Ed',
    kind: 'entity',
    patterns: [/d\.?\s*el\.?\s*ed|डीएलएड|डी\.एल\.एड/i],
  },
  {
    id: 'ent:bseb',
    label: 'BSEB / Bihar Board',
    kind: 'entity',
    patterns: [/\bbseb\b|bihar\s*board|बिहार\s*बोर्ड/i],
  },
  {
    id: 'ent:cbse',
    label: 'CBSE',
    kind: 'entity',
    patterns: [/\bcbse\b|सीबीएसई/i],
  },
  {
    id: 'ent:neet',
    label: 'NEET',
    kind: 'entity',
    patterns: [/\bneet\b|नीट/i],
  },
  {
    id: 'ent:jee',
    label: 'JEE',
    kind: 'entity',
    patterns: [/\bjee\b|जेईई/i],
  },
  {
    id: 'ent:cuet',
    label: 'CUET',
    kind: 'entity',
    patterns: [/\bcuet\b|सीयूईटी/i],
  },
  {
    id: 'ent:agniveer',
    label: 'Agniveer',
    kind: 'entity',
    patterns: [/agniveer|अग्निवीर/i],
  },
  {
    id: 'ent:indian_army',
    label: 'Indian Army',
    kind: 'entity',
    patterns: [/indian\s*army|army\s*bharti|आर्मी\s*भर्ती|भारतीय\s*सेना/i],
  },
  {
    id: 'ent:crpf',
    label: 'CRPF',
    kind: 'entity',
    patterns: [/\bcrpf\b|सीआरपीएफ/i],
  },
  {
    id: 'ent:bsf',
    label: 'BSF',
    kind: 'entity',
    patterns: [/\bbsf\b|बीएसएफ/i],
  },
  {
    id: 'ent:cisf',
    label: 'CISF',
    kind: 'entity',
    patterns: [/\bcisf\b|सीआईएसएफ/i],
  },
  {
    id: 'ent:sbi',
    label: 'SBI',
    kind: 'entity',
    patterns: [/\bsbi\b|एसबीआई/i],
  },
  {
    id: 'ent:ibps',
    label: 'IBPS',
    kind: 'entity',
    patterns: [/\bibps\b|आईबीपीएस/i],
  },
  {
    id: 'ent:post_office',
    label: 'Post Office / GDS',
    kind: 'entity',
    patterns: [/post\s*office|india\s*post|\bgds\b|डाक\s*विभाग|पोस्ट\s*ऑफिस/i],
  },
  {
    id: 'ent:lnmu',
    label: 'LNMU',
    kind: 'entity',
    patterns: [/\blnmu\b|एलएनएमयू|ललित\s*नारायण/i],
  },
  {
    id: 'ent:brabu',
    label: 'BRABU',
    kind: 'entity',
    patterns: [/\bbrabu\b|बीआरएबीयू/i],
  },
  {
    id: 'ent:ppu',
    label: 'PPU',
    kind: 'entity',
    patterns: [/\bppu\b|patliputra\s*university|पाटलिपुत्र/i],
  },
  {
    id: 'ent:ignou',
    label: 'IGNOU',
    kind: 'entity',
    patterns: [/\bignou\b|इग्नू/i],
  },
  {
    id: 'ent:pan_card',
    label: 'PAN Card',
    kind: 'entity',
    patterns: [/\bpan\s*card\b|पैन\s*कार्ड/i],
  },
  {
    id: 'ent:voter_id',
    label: 'Voter ID',
    kind: 'entity',
    patterns: [/voter\s*id|वोटर\s*आईडी|मतदाता\s*पहचान/i],
  },
  {
    id: 'ent:ration_card',
    label: 'Ration Card',
    kind: 'entity',
    patterns: [/ration\s*card|राशन\s*कार्ड/i],
  },
  {
    id: 'ent:driving_licence',
    label: 'Driving Licence',
    kind: 'entity',
    patterns: [/driving\s*licen[cs]e|ड्राइविंग\s*लाइसेंस/i],
  },

  // === TOPICS (cross-script Hindi <-> English concepts) ===
  {
    id: 'topic:scholarship',
    label: 'Scholarship',
    kind: 'topic',
    patterns: [/scholarship|स्कॉलरशिप|छात्रवृत्ति|प्रोत्साहन\s*राशि|stiped|stipend|स्टाइपेंड/i],
  },
  {
    id: 'topic:recruitment',
    label: 'Recruitment',
    kind: 'topic',
    patterns: [/recruitment|vacancy|vacancies|bharti|job|jobs|constable|भर्ती|वैकेंसी|रिक्ति|नौकरी|बहाली|पदों/i],
  },
  {
    id: 'topic:aadhaar',
    label: 'Aadhaar',
    kind: 'topic',
    patterns: [/aadha+r|adhaar|आधार/i],
  },
  {
    id: 'topic:bank',
    label: 'Bank',
    kind: 'topic',
    patterns: [/\bbank\b|\bbanking\b|बैंक|बैंकिंग/i],
  },
  {
    id: 'topic:account',
    label: 'Account',
    kind: 'topic',
    patterns: [/\baccount\b|\bkhata\b|खाता|अकाउंट/i],
  },
  {
    id: 'topic:link',
    label: 'Link / Seeding',
    kind: 'topic',
    patterns: [/\blink\b|\bseeding\b|\bseed\b|\bmapping\b|लिंक|सीडिंग|जोड़ें|जोड़े/i],
  },
  {
    id: 'topic:dbt',
    label: 'DBT',
    kind: 'topic',
    patterns: [/\bdbt\b|direct\s*benefit|npci|डीबीटी|एनपीसीआई/i],
  },
  {
    id: 'topic:yojana',
    label: 'Yojana / Scheme',
    kind: 'topic',
    patterns: [/yojana|scheme|योजना|स्कीम/i],
  },
  {
    id: 'topic:admit_card',
    label: 'Admit Card',
    kind: 'topic',
    patterns: [/admit\s*card|hall\s*ticket|एडमिट\s*कार्ड|प्रवेश\s*पत्र/i],
  },
  {
    id: 'topic:result',
    label: 'Result',
    kind: 'topic',
    patterns: [/\bresult\b|merit\s*list|रिजल्ट|परिणाम|मेरिट\s*लिस्ट/i],
  },
  {
    id: 'topic:answer_key',
    label: 'Answer Key',
    kind: 'topic',
    patterns: [/answer\s*key|आंसर\s*की|उत्तर\s*कुंजी/i],
  },
  {
    id: 'topic:syllabus',
    label: 'Syllabus',
    kind: 'topic',
    patterns: [/syllabus|सिलेबस|पाठ्यक्रम/i],
  },
  {
    id: 'topic:model_paper',
    label: 'Model Paper',
    kind: 'topic',
    patterns: [/model\s*paper|मॉडल\s*पेपर|सैंपल\s*पेपर/i],
  },
  {
    id: 'topic:admission',
    label: 'Admission',
    kind: 'topic',
    patterns: [/admission|एडमिशन|नामांकन|दाखिला/i],
  },
  {
    id: 'topic:pension',
    label: 'Pension',
    kind: 'topic',
    patterns: [/pension|पेंशन/i],
  },
  {
    id: 'topic:subsidy',
    label: 'Subsidy / Aid',
    kind: 'topic',
    patterns: [/subsidy|grant|assistance|aid|सहायता|सब्सिडी|अनुदान|मदद/i],
  },
  {
    id: 'topic:exam',
    label: 'Exam',
    kind: 'topic',
    patterns: [/\bexam\b|examination|परीक्षा|एग्जाम/i],
  },
  {
    id: 'topic:certificate',
    label: 'Certificate',
    kind: 'topic',
    patterns: [/certificate|प्रमाण\s*पत्र|सर्टिफिकेट/i],
  },
  {
    id: 'topic:status',
    label: 'Status Check',
    kind: 'topic',
    patterns: [/\bstatus\b|check|स्टेटस|स्थिति|चेक/i],
  },
  {
    id: 'topic:kyc',
    label: 'e-KYC',
    kind: 'topic',
    patterns: [/e[\s-]*kyc|\bkyc\b|केवाईसी/i],
  },
  {
    id: 'topic:online_apply',
    label: 'Apply / Form',
    kind: 'topic',
    patterns: [/apply|registration|form|आवेदन|रजिस्ट्रेशन|पंजीकरण|फॉर्म/i],
  },
  {
    id: 'topic:download',
    label: 'Download',
    kind: 'topic',
    patterns: [/download|डाउनलोड/i],
  },
  {
    id: 'topic:update',
    label: 'Update / Correction',
    kind: 'topic',
    patterns: [/update|correction|सुधार|अपडेट/i],
  },
  {
    id: 'topic:student',
    label: 'Student',
    kind: 'topic',
    patterns: [/student|छात्र|छात्रा|छात्राओं|विद्यार्थी/i],
  },
  {
    id: 'topic:farmer',
    label: 'Farmer',
    kind: 'topic',
    patterns: [/farmer|kisan|किसान/i],
  },
  {
    id: 'topic:women',
    label: 'Women / Girl',
    kind: 'topic',
    patterns: [/women|woman|female|girl|balika|mahila|महिला|बालिका|लड़कियों|कन्या/i],
  },
  {
    id: 'topic:bihar',
    label: 'Bihar',
    kind: 'meta',
    patterns: [/\bbihar\b|बिहार/i],
  },

  // === META (time/benefit descriptors) ===
  {
    id: 'meta:annual',
    label: 'Annual',
    kind: 'meta',
    patterns: [/annual|yearly|per\s*year|सालाना|प्रति\s*वर्ष|वार्षिक|हर\s*साल/i],
  },
  {
    id: 'meta:monthly',
    label: 'Monthly',
    kind: 'meta',
    patterns: [/monthly|per\s*month|महीना|मासिक|प्रति\s*माह|हर\s*महीने/i],
  },
  {
    id: 'meta:last_date',
    label: 'Last Date',
    kind: 'meta',
    patterns: [/last\s*date|deadline|अंतिम\s*तिथि|लास्ट\s*डेट/i],
  },
  {
    id: 'meta:free',
    label: 'Free',
    kind: 'meta',
    patterns: [/\bfree\b|मुफ्त|निःशुल्क|फ्री/i],
  },
];

const TOKEN_STOPWORDS = new Set([
  'के', 'की', 'का', 'को', 'में', 'से', 'पर', 'और', 'या', 'है', 'हैं', 'था', 'थे', 'लिए',
  'कैसे', 'करें', 'करे', 'जानें', 'जाने', 'पूरी', 'संपूर्ण', 'जानकारी', 'देखें', 'देखे',
  'अभी', 'यहाँ', 'यहां', 'पढ़ें', 'सब', 'कुछ', 'वाला', 'वाली', 'वाले', 'एक', 'दो', 'तक',
  'कब', 'क्या', 'क्यों', 'कौन', 'भी', 'ही', 'ने', 'तो', 'यह', 'वह', 'इस', 'उस', 'अपने',
  'होगा', 'होगी', 'गया', 'गई', 'रही', 'रहा', 'हुई', 'हुआ', 'सभी', 'नए', 'नई', 'बड़ा',
  'बड़ी', 'direct', 'link', 'online', 'how', 'to', 'the', 'and', 'for', 'with', 'from',
  'your', 'you', 'all', 'details', 'detail', 'complete', 'full', 'info', 'information',
  'check', 'step', 'steps', 'kaise', 'kare', 'karen', 'se', 'mein', 'me', 'ke', 'ki',
  'ka', 'ko', 'par', 'kya', 'kab', 'dekhe', 'janiye', 'jane', 'new', 'latest', 'update',
  'updates', 'today', 'now', 'here', 'free', 'pdf', 'hindi', 'in', 'of', 'on', 'at', 'is',
  'are', 'by', 'or', 'a', 'an', 'scheme2u', 'scheme', '2u',
]);

// Words that indicate purely generic CTA phrasing when a banner has no conflict.
const GENERIC_CTA_ONLY = /^(अभी\s*आवेदन\s*करें|ऑनलाइन\s*आवेदन|पूरी\s*जानकारी|सीधा\s*लिंक|नया\s*अपडेट|जल्द\s*आवेदन\s*करें|apply\s*now|full\s*details|check\s*now|latest\s*update|direct\s*link)[!।.\s]*$/i;

function normalizeText(value: string | undefined | null): string {
  return String(value || '')
    .replace(/\u200B|\u200C|\u200D|\uFEFF/g, '')
    .replace(/[“”"'`’‘]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

function tokenizeContent(text: string): string[] {
  const cleaned = normalizeText(text)
    .toLowerCase()
    .replace(/[₹,:;!?()[\]{}|/\\—–-]+/g, ' ');
  const parts = cleaned.split(/\s+/).map(normalizeToken).filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    if (part.length < 2) continue;
    if (/^\d{4}$/.test(part)) continue; // years tracked separately
    if (/^\d+$/.test(part)) continue; // numbers/amounts tracked separately
    if (TOKEN_STOPWORDS.has(part)) continue;
    if (!seen.has(part)) {
      seen.add(part);
      out.push(part);
    }
  }
  return out;
}

function extractYears(text: string): string[] {
  const normalized = normalizeText(text);
  const years = new Set<string>();
  // Handle academic ranges like 2026-27 or 2026–27
  const rangeRegex = /\b(20[2-3]\d)\s*[-–/]\s*(\d{2}|20[2-3]\d)\b/g;
  let match: RegExpExecArray | null;
  while ((match = rangeRegex.exec(normalized)) !== null) {
    years.add(match[1]);
    const end = match[2].length === 2 ? `${match[1].slice(0, 2)}${match[2]}` : match[2];
    years.add(end);
  }
  const singleRegex = /\b(20[2-3]\d)\b/g;
  while ((match = singleRegex.exec(normalized)) !== null) {
    years.add(match[1]);
  }
  return Array.from(years);
}

function extractAmounts(text: string): string[] {
  const normalized = normalizeText(text).replace(/,/g, '');
  const amounts = new Set<string>();
  const multiplierMap: Record<string, number> = {
    hazar: 1000,
    hazaar: 1000,
    हजार: 1000,
    हज़ार: 1000,
    thousand: 1000,
    k: 1000,
    lakh: 100000,
    lac: 100000,
    लाख: 100000,
    crore: 10000000,
    करोड़: 10000000,
    करोड: 10000000,
  };

  // Match rupee/number + optional unit (e.g. ₹30000, 30 हजार, 1.5 लाख, 25000 रुपये)
  const regex = /(?:₹|rs\.?|inr|रु\.?)?\s*(\d{1,9}(?:\.\d{1,2})?)\s*(hazaar|hazar|हज़ार|हजार|thousand|lakh|lac|लाख|crore|करोड़|करोड|k|रुपये|रुपए|rupees)?/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(normalized)) !== null) {
    const rawNum = parseFloat(match[1]);
    if (!Number.isFinite(rawNum) || rawNum <= 0) continue;
    const unit = (match[2] || '').toLowerCase();
    // Skip standalone years or small bare numbers without currency/unit context
    if (rawNum >= 2020 && rawNum <= 2035 && !unit && !/₹|rs|inr|रु/i.test(match[0])) {
      continue;
    }
    const mult = multiplierMap[unit] || 1;
    const value = Math.round(rawNum * mult);
    const hasCurrencyOrUnit =
      Boolean(unit) || /₹|rs\.?|inr|रु/i.test(match[0]) || value >= 500;
    if (hasCurrencyOrUnit && value >= 100) {
      amounts.add(String(value));
    }
  }
  return Array.from(amounts);
}

function extractConcepts(text: string): {
  entities: Map<string, string>;
  topics: Map<string, string>;
  meta: Map<string, string>;
} {
  const normalized = normalizeText(text);
  const entities = new Map<string, string>();
  const topics = new Map<string, string>();
  const meta = new Map<string, string>();

  for (const rule of CONCEPT_RULES) {
    if (rule.patterns.some((p) => p.test(normalized))) {
      if (rule.kind === 'entity') {
        entities.set(rule.id, rule.label);
      } else if (rule.kind === 'topic') {
        topics.set(rule.id, rule.label);
      } else {
        meta.set(rule.id, rule.label);
      }
    }
  }

  return { entities, topics, meta };
}

function detectCompetitorInText(text: string, extraNames?: string[]): string | null {
  const normalized = normalizeText(text);
  if (!normalized) return null;
  for (const item of DEFAULT_COMPETITOR_PATTERNS) {
    if (item.regex.test(normalized)) {
      return item.label;
    }
  }
  if (extraNames && extraNames.length > 0) {
    for (const raw of extraNames) {
      const cleaned = normalizeText(raw);
      if (cleaned.length < 3) continue;
      if (normalized.toLowerCase().includes(cleaned.toLowerCase())) {
        return cleaned;
      }
    }
  }
  return null;
}

/**
 * Computes a deterministic version token bound to the article's title/topic identity.
 * Used in client/memory validation to detect stale banners when title or post identity changes.
 */
export function computeArticleContentVersion(input: {
  titleHi?: string;
  titleEn?: string;
  slug?: string;
  category?: string;
}): string {
  const canonical = [
    normalizeText(input.titleHi).toLowerCase(),
    normalizeText(input.titleEn).toLowerCase(),
    normalizeText(input.slug).toLowerCase(),
    normalizeText(input.category).toLowerCase(),
  ].join('|');

  // FNV-1a 32-bit hash (pure JS, safe in browser and Node)
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `v_${hex}`;
}

/**
 * Derives a crisp, safe 4-7 word Hindi banner headline strictly from the current Article Title & Topic.
 * Never borrows words from unrelated cached banners or external sites.
 */
export function deriveSafeBannerHeadlineFromTitle(input: {
  titleHi?: string;
  titleEn?: string;
  category?: string;
}): string {
  let base = normalizeText(input.titleHi) || normalizeText(input.titleEn);
  if (!base) {
    const cat = normalizeText(input.category);
    return cat ? `${cat} - ताज़ा अपडेट` : 'सरकारी योजना अपडेट';
  }

  // Remove trailing site suffixes like "| Scheme 2U" or "- Bihar Help"
  base = base.replace(/\s*[|–—-]\s*(scheme\s*2u|स्कीम\s*2u|bihar\s*help|sarkari\s*result|official\s*update).*$/i, '').trim();

  // If title has a colon or dash splitting main topic from filler ("... : जानें पूरी जानकारी"), take the informative head
  const splitParts = base.split(/\s*[:–—|]\s*/).filter(Boolean);
  if (splitParts.length > 1 && splitParts[0].length >= 12) {
    base = splitParts[0];
  }

  // Strip verbose tail phrases that bloat banner headlines
  base = base
    .replace(/\s*(के\s*लिए\s*ऑनलाइन\s*आवेदन\s*कैसे\s*करें|के\s*लिए\s*आवेदन\s*कैसे\s*करें|ऑनलाइन\s*आवेदन\s*कैसे\s*करें|आवेदन\s*कैसे\s*करें|कैसे\s*करें|पूरी\s*जानकारी\s*यहाँ\s*देखें|पूरी\s*जानकारी|संपूर्ण\s*जानकारी|स्टेप\s*बाय\s*स्टेप\s*प्रक्रिया|जानें\s*सब\s*कुछ|डायरेक्ट\s*लिंक\s*जारी|सीधा\s*लिंक|how\s*to\s*apply\s*online|complete\s*details|full\s*details|direct\s*link)[?!।.,\s]*$/i, '')
    .replace(/[?!।]+$/g, '')
    .trim();

  // If title is strictly short now, return it directly
  const words = base.split(/\s+/).filter(Boolean);
  const capped = words.length > 7 ? words.slice(0, 7).join(' ') : words.join(' ');
  const finalHeadline = capped.length > 52 ? capped.slice(0, 52).replace(/\s+\S*$/, '').trim() : capped;

  return finalHeadline || normalizeText(input.titleHi).slice(0, 48).trim() || 'सरकारी योजना अपडेट';
}

/**
 * Semantic cross-script Hindi <-> English Banner-to-Title consistency evaluator.
 * Distinguishes:
 * - Same-topic different wording / amount in article context / Hindi<->English mixed -> PASS
 * - Weak generic wording with no conflict -> WARNING (does not block publish)
 * - Empty banner headline -> INFO fallback (never blocks publish)
 * - Stale cache version / cross-post banner / competitor branding / entity or year conflict / unrelated topic -> CRITICAL (blocks publish until corrected)
 */
export function evaluateBannerTitleConsistency(
  input: BannerConsistencyInput
): BannerConsistencyResult {
  const titleHi = normalizeText(input.titleHi);
  const titleEn = normalizeText(input.titleEn);
  const titleCombined = normalizeText(`${titleHi} ${titleEn}`);
  const bannerHeadline = normalizeText(input.bannerHeadlineHi);
  const suggestedHeadlineHi = deriveSafeBannerHeadlineFromTitle({
    titleHi,
    titleEn,
    category: input.category,
  });

  // 1. Cross-post banner binding check (old post banner attached to a new post)
  if (
    input.articleId &&
    input.bannerArticleId &&
    input.articleId.trim() !== '' &&
    input.bannerArticleId.trim() !== '' &&
    input.articleId.trim() !== input.bannerArticleId.trim()
  ) {
    return {
      status: 'critical',
      tier: 'critical',
      matchKind: 'cross_post_banner',
      score: 0,
      overlapConcepts: [],
      overlapTokens: [],
      matchedAmounts: [],
      matchedYears: [],
      conflictingEntities: [],
      conflictingYears: [],
      shouldAutoCorrect: true,
      suggestedHeadlineHi,
      reasonHi:
        'बैनर किसी पुराने/दूसरे पोस्ट से जुड़ा हुआ है। सुरक्षित प्रकाशन के लिए इसे वर्तमान लेख के शीर्षक से दोबारा सिंक किया जाएगा।',
      fieldName: 'bannerHeadlineHi',
      fixHintHi: 'वर्तमान लेख शीर्षक से बैनर हेडलाइन स्वतः अपडेट करके दोबारा जाँचें।',
    };
  }

  // 2. Stale content-version cache check (article title edited after banner was created)
  if (
    input.expectedContentVersion &&
    input.bannerContentVersion &&
    input.expectedContentVersion.trim() !== '' &&
    input.bannerContentVersion.trim() !== '' &&
    input.expectedContentVersion.trim() !== input.bannerContentVersion.trim()
  ) {
    return {
      status: 'critical',
      tier: 'critical',
      matchKind: 'stale_cache',
      score: 10,
      overlapConcepts: [],
      overlapTokens: [],
      matchedAmounts: [],
      matchedYears: [],
      conflictingEntities: [],
      conflictingYears: [],
      shouldAutoCorrect: true,
      suggestedHeadlineHi,
      reasonHi:
        'लेख का शीर्षक या विषय बदलने के बाद पुराना बैनर कैश बचा हुआ है। प्रकाशन से पहले बैनर हेडलाइन अपडेट करना आवश्यक है।',
      fieldName: 'bannerHeadlineHi',
      fixHintHi: 'डिज़ाइन और फोटो सुरक्षित रखते हुए केवल बैनर हेडलाइन को नए शीर्षक से सिंक करें।',
    };
  }

  // 3. Empty banner headline -> safe fallback (info tier, never blocks)
  if (!bannerHeadline) {
    return {
      status: 'pass',
      tier: 'info',
      matchKind: 'empty_fallback',
      score: 85,
      overlapConcepts: [],
      overlapTokens: [],
      matchedAmounts: [],
      matchedYears: [],
      conflictingEntities: [],
      conflictingYears: [],
      shouldAutoCorrect: false,
      suggestedHeadlineHi,
      reasonHi:
        'बैनर हेडलाइन खाली है — रेंडरर सुरक्षित रूप से वर्तमान लेख शीर्षक का उपयोग करेगा।',
      fieldName: 'bannerHeadlineHi',
      fixHintHi: 'वैकल्पिक: बेहतर लुक के लिए एक छोटी हिंदी बैनर हेडलाइन जोड़ सकते हैं।',
    };
  }

  // 4. Competitor branding in banner headline
  const competitorHit = detectCompetitorInText(bannerHeadline, input.competitorNames);
  if (competitorHit) {
    return {
      status: 'critical',
      tier: 'critical',
      matchKind: 'competitor_branding',
      score: 0,
      overlapConcepts: [],
      overlapTokens: [],
      matchedAmounts: [],
      matchedYears: [],
      conflictingEntities: [competitorHit],
      conflictingYears: [],
      shouldAutoCorrect: true,
      suggestedHeadlineHi,
      reasonHi: `बैनर हेडलाइन में बाहरी/प्रतियोगी साइट (${competitorHit}) का नाम पाया गया।`,
      fieldName: 'bannerHeadlineHi',
      fixHintHi: 'प्रतियोगी ब्रांड नाम हटाकर लेख शीर्षक पर आधारित हेडलाइन लगाएँ।',
    };
  }

  // 5. Exact / direct containment check
  if (
    titleHi &&
    (bannerHeadline.toLowerCase() === titleHi.toLowerCase() ||
      (bannerHeadline.length >= 10 && titleHi.toLowerCase().includes(bannerHeadline.toLowerCase())))
  ) {
    return {
      status: 'pass',
      tier: 'info',
      matchKind: 'exact_match',
      score: 100,
      overlapConcepts: ['exact_title'],
      overlapTokens: tokenizeContent(bannerHeadline).slice(0, 6),
      matchedAmounts: [],
      matchedYears: extractYears(bannerHeadline).filter((y) => extractYears(titleCombined).includes(y)),
      conflictingEntities: [],
      conflictingYears: [],
      shouldAutoCorrect: false,
      suggestedHeadlineHi,
      reasonHi: 'बैनर हेडलाइन वर्तमान लेख शीर्षक से पूरी तरह मेल खाती है।',
      fieldName: 'bannerHeadlineHi',
      fixHintHi: 'कोई सुधार आवश्यक नहीं।',
    };
  }

  const contextCombined = normalizeText(
    `${titleCombined} ${input.shortSummaryHi || ''} ${input.salaryPayScale || ''} ${input.totalVacancies || ''} ${(input.fullContentHi || '').slice(0, 4500)}`
  );

  const titleConcepts = extractConcepts(titleCombined);
  const bannerConcepts = extractConcepts(bannerHeadline);
  const contextConcepts = extractConcepts(contextCombined);

  const titleYears = extractYears(titleCombined);
  const bannerYears = extractYears(bannerHeadline);
  const matchedYears = bannerYears.filter((y) => titleYears.includes(y));
  const conflictingYears =
    titleYears.length > 0 && bannerYears.length > 0 && matchedYears.length === 0
      ? bannerYears
      : [];

  const contextAmounts = extractAmounts(contextCombined);
  const bannerAmounts = extractAmounts(bannerHeadline);
  const matchedAmounts = bannerAmounts.filter((a) => contextAmounts.includes(a));

  const titleEntityIds = Array.from(titleConcepts.entities.keys());
  const bannerEntityIds = Array.from(bannerConcepts.entities.keys());
  const entityOverlap = bannerEntityIds.filter(
    (id) => titleConcepts.entities.has(id) || contextConcepts.entities.has(id)
  );
  const bannerExtraEntities = bannerEntityIds.filter(
    (id) => !titleConcepts.entities.has(id) && !contextConcepts.entities.has(id)
  );

  // Entity conflict: banner explicitly names a different scheme/exam/organization than the title
  const conflictingEntities: string[] = [];
  if (titleEntityIds.length > 0 && bannerEntityIds.length > 0 && entityOverlap.length === 0) {
    for (const id of bannerEntityIds) {
      conflictingEntities.push(bannerConcepts.entities.get(id) || id);
    }
  } else if (bannerExtraEntities.length > 0 && entityOverlap.length === 0) {
    // Even if the title uses an unlisted scheme name, a banner claiming a known unrelated entity (e.g. Railway Group D) is a conflict
    for (const id of bannerExtraEntities) {
      conflictingEntities.push(bannerConcepts.entities.get(id) || id);
    }
  }

  // Hard block on entity/scheme conflict (e.g. Bihar Police vs Railway Group D, PM Scholarship vs Azim Premji)
  if (conflictingEntities.length > 0) {
    return {
      status: 'critical',
      tier: 'critical',
      matchKind: 'entity_conflict',
      score: 12,
      overlapConcepts: [],
      overlapTokens: [],
      matchedAmounts,
      matchedYears,
      conflictingEntities,
      conflictingYears,
      shouldAutoCorrect: true,
      suggestedHeadlineHi,
      reasonHi: `बैनर हेडलाइन में अलग योजना/भर्ती/संस्था (${conflictingEntities.join(', ')}) का उल्लेख है, जो लेख के शीर्षक से मेल नहीं खाता।`,
      fieldName: 'bannerHeadlineHi',
      fixHintHi: 'फोटो और डिज़ाइन सुरक्षित रखते हुए केवल बैनर हेडलाइन को वर्तमान लेख शीर्षक से अपडेट करें।',
    };
  }

  // Hard block on explicit year conflict (e.g. 2026 vs 2027)
  if (conflictingYears.length > 0) {
    return {
      status: 'critical',
      tier: 'critical',
      matchKind: 'year_conflict',
      score: 25,
      overlapConcepts: [],
      overlapTokens: [],
      matchedAmounts,
      matchedYears: [],
      conflictingEntities: [],
      conflictingYears,
      shouldAutoCorrect: true,
      suggestedHeadlineHi,
      reasonHi: `बैनर हेडलाइन का वर्ष (${conflictingYears.join(', ')}) लेख शीर्षक के वर्ष (${titleYears.join(', ')}) से मेल नहीं खाता।`,
      fieldName: 'bannerHeadlineHi',
      fixHintHi: `बैनर हेडलाइन में वर्ष सुधारकर ${titleYears[0]} या वर्तमान शीर्षक के अनुरूप करें।`,
    };
  }

  // Collect cross-script semantic concept overlaps (entities + topics + meta)
  const overlapConceptsSet = new Set<string>();
  for (const id of bannerConcepts.entities.keys()) {
    if (titleConcepts.entities.has(id) || contextConcepts.entities.has(id)) {
      overlapConceptsSet.add(bannerConcepts.entities.get(id) || id);
    }
  }
  for (const id of bannerConcepts.topics.keys()) {
    if (titleConcepts.topics.has(id) || contextConcepts.topics.has(id)) {
      overlapConceptsSet.add(bannerConcepts.topics.get(id) || id);
    }
  }
  for (const id of bannerConcepts.meta.keys()) {
    if (titleConcepts.meta.has(id) || contextConcepts.meta.has(id)) {
      overlapConceptsSet.add(bannerConcepts.meta.get(id) || id);
    }
  }
  const overlapConcepts = Array.from(overlapConceptsSet);

  // Collect direct lexical token overlaps (supports same-script Hindi or English matches)
  const titleTokens = new Set(tokenizeContent(titleCombined));
  const bannerTokens = tokenizeContent(bannerHeadline);
  const overlapTokens = bannerTokens.filter(
    (tok) =>
      titleTokens.has(tok) ||
      (tok.length >= 4 &&
        Array.from(titleTokens).some((tt) => tt.startsWith(tok) || tok.startsWith(tt)))
  );

  // Strong semantic pass: cross-script concepts, tokens, or verified article amounts match
  const hasTopicMatch = overlapConcepts.length >= 1;
  const hasTokenMatch = overlapTokens.length >= 1;
  const hasAmountMatch = matchedAmounts.length >= 1;

  if (
    overlapConcepts.length >= 2 ||
    (hasTopicMatch && hasAmountMatch) ||
    (hasTopicMatch && hasTokenMatch) ||
    overlapTokens.length >= 2
  ) {
    const score = Math.min(
      100,
      78 + overlapConcepts.length * 6 + overlapTokens.length * 4 + matchedAmounts.length * 5
    );
    return {
      status: 'pass',
      tier: 'info',
      matchKind: hasAmountMatch && overlapConcepts.length < 2 ? 'context_amount_match' : 'semantic_match',
      score,
      overlapConcepts,
      overlapTokens,
      matchedAmounts,
      matchedYears,
      conflictingEntities: [],
      conflictingYears: [],
      shouldAutoCorrect: false,
      suggestedHeadlineHi,
      reasonHi: 'बैनर हेडलाइन वर्तमान लेख के विषय और मुख्य तथ्यों से मेल खाती है।',
      fieldName: 'bannerHeadlineHi',
      fixHintHi: 'कोई सुधार आवश्यक नहीं।',
    };
  }

  // Same-topic wording variation (e.g. "₹30,000 सालाना स्कॉलरशिप" vs "अजीम प्रेमजी स्कॉलरशिप 2026...")
  if (hasTopicMatch || hasAmountMatch) {
    return {
      status: 'pass',
      tier: 'info',
      matchKind: hasAmountMatch && !hasTopicMatch ? 'context_amount_match' : 'semantic_match',
      score: hasAmountMatch ? 86 : 82,
      overlapConcepts,
      overlapTokens,
      matchedAmounts,
      matchedYears,
      conflictingEntities: [],
      conflictingYears: [],
      shouldAutoCorrect: false,
      suggestedHeadlineHi,
      reasonHi: hasAmountMatch
        ? 'बैनर हेडलाइन में दी गई राशि और संदर्भ लेख की सामग्री से मेल खाते हैं।'
        : `बैनर हेडलाइन लेख के समान विषय (${overlapConcepts.join(', ')}) से जुड़ी है।`,
      fieldName: 'bannerHeadlineHi',
      fixHintHi: 'कोई सुधार आवश्यक नहीं।',
    };
  }

  // Mild wording difference with partial token or year overlap and NO conflict -> Warning (review, no auto-block)
  if (
    hasTokenMatch ||
    matchedYears.length >= 1 ||
    GENERIC_CTA_ONLY.test(bannerHeadline)
  ) {
    return {
      status: 'warning',
      tier: 'warning',
      matchKind: 'weak_overlap_warning',
      score: 65,
      overlapConcepts,
      overlapTokens,
      matchedAmounts,
      matchedYears,
      conflictingEntities: [],
      conflictingYears: [],
      shouldAutoCorrect: false,
      suggestedHeadlineHi,
      reasonHi:
        'बैनर हेडलाइन के शब्द लेख शीर्षक से अलग हैं, लेकिन कोई विषय-टकराव नहीं मिला। प्रकाशन से पहले एक बार जांच लें।',
      fieldName: 'bannerHeadlineHi',
      fixHintHi: `सुझाव: चाहें तो हेडलाइन को "${suggestedHeadlineHi}" कर सकते हैं।`,
    };
  }

  // Zero concept, zero token, zero amount, zero year match -> genuine unrelated topic
  return {
    status: 'critical',
    tier: 'critical',
    matchKind: 'topic_mismatch',
    score: 18,
    overlapConcepts: [],
    overlapTokens: [],
    matchedAmounts: [],
    matchedYears: [],
    conflictingEntities: [],
    conflictingYears: [],
    shouldAutoCorrect: true,
    suggestedHeadlineHi,
    reasonHi:
      'बैनर हेडलाइन का विषय लेख शीर्षक या मुख्य सामग्री से मेल नहीं खाता — संभवतः पुराना या गलत टेक्स्ट है।',
    fieldName: 'bannerHeadlineHi',
    fixHintHi: 'फोटो और डिज़ाइन सुरक्षित रखते हुए केवल बैनर हेडलाइन को वर्तमान लेख शीर्षक से स्वतः अपडेट करें।',
  };
}

/**
 * Returns a safe headline derived from the current article title and binds it to the current content version.
 * Callers preserve existing photo, background, badge, subline, and banner layout.
 */
export function buildAutoCorrectedBannerHeadline(input: {
  titleHi: string;
  titleEn?: string;
  slug?: string;
  category?: string;
  articleId?: string;
  currentHeadlineHi?: string;
}): AutoCorrectedBannerResult {
  const headlineHi = deriveSafeBannerHeadlineFromTitle({
    titleHi: input.titleHi,
    titleEn: input.titleEn,
    category: input.category,
  });
  const contentVersion = computeArticleContentVersion({
    titleHi: input.titleHi,
    titleEn: input.titleEn,
    slug: input.slug,
    category: input.category,
  });
  return {
    headlineHi,
    contentVersion,
    articleId: input.articleId,
    updated: normalizeText(input.currentHeadlineHi) !== normalizeText(headlineHi),
  };
}

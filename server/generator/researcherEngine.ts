/**
 * Scheme 2U — AI Researcher, 3-State Fact Checker, Dynamic Category Completeness
 * Blueprint, and Professional Editor Auto-Audit Engine.
 *
 * Pipeline stages powered by this module:
 *   SOURCE -> RESEARCH BRIEF -> 3-STATE FACT LEDGER -> CATEGORY STRUCTURE
 *          -> DRAFT ARTICLE -> PROFESSIONAL EDITOR AUDIT -> AUTO-EDIT REPAIR
 *          -> FINAL VERIFIED COVERAGE REPORT
 *
 * Strictly zero fabrication: never upgrades an unverified/guess item to "Source Confirmed".
 */

import type { SourceFactRecord, SourceConflictRecord } from './chunkedExtractor';
import { isRecognizedOfficialPortalUrl } from '../../src/utils/articleSanitizer';
import { isPromotionalOrSocialUrl } from './brandingScrubber';
import {
  detectInternalVerificationLabels,
  PUBLIC_CONTENT_CLEANLINESS_PROMPT_RULE
} from '../../src/utils/publicContentCleaner';

export type ResearchCategoryKey =
  | 'recruitment'
  | 'scholarship'
  | 'admission'
  | 'education'
  | 'scheme'
  | 'result'
  | 'admit_card'
  | 'answer_key'
  | 'agriculture'
  | 'service'
  | 'other';

export type FactVerificationLabel =
  | 'Source Confirmed'
  | 'Unverified'
  | 'Conflicting Information';

export interface VerifiedFactRecord {
  field: string;
  labelHi: string;
  value: string;
  sourceUrl: string;
  sourceKind: SourceFactRecord['sourceKind'];
  isOfficialSource: boolean;
  verificationStatus: FactVerificationLabel;
  reasonHi: string;
  snippet: string;
}

export interface DynamicSectionPlanItem {
  key: string;
  headingHi: string;
  requiredByCategory: boolean;
  presentInSource: boolean;
  action: 'include' | 'include_if_verified' | 'omit_not_in_source';
  noteHi: string;
}

export interface AiResearchBrief {
  categoryKey: ResearchCategoryKey;
  categoryLabelHi: string;
  topicTitle: string;
  readerQuestionsHi: string[];
  availableHighlightsHi: string[];
  missingOrIncompleteHi: string[];
  needsOfficialVerificationHi: string[];
  sectionPlan: DynamicSectionPlanItem[];
  sourceConfirmedCount: number;
  unverifiedCount: number;
  conflictingCount: number;
}

export interface EditorIssueItem {
  code:
    | 'MISSING_SOURCE_FACT'
    | 'PDF_URL_IN_PROSE'
    | 'RAW_PIPE_OR_MARKDOWN'
    | 'DUPLICATE_CONTENT'
    | 'THIN_SECTION'
    | 'EMPTY_HEADING'
    | 'RAW_JSON_OR_METADATA'
    | 'INCOMPLETE_ENDING'
    | 'UNCONFIRMED_CONFLICT'
    | 'INTERNAL_VERIFICATION_LABEL';
  severity: 'high' | 'medium' | 'info';
  messageHi: string;
}

export interface ProfessionalEditorReport {
  checkedAt: string;
  issuesBeforeRepair: EditorIssueItem[];
  issuesAfterRepair: EditorIssueItem[];
  movedPdfUrlsFromProse: string[];
  autoEditAttempted: boolean;
  autoEditApplied: boolean;
  autoEditNoteHi: string;
  generationIncomplete: boolean;
  incompleteReasonHi?: string;
}

export const CATEGORY_LABELS_HI: Record<ResearchCategoryKey, string> = {
  recruitment: 'Recruitment (सरकारी भर्ती)',
  scholarship: 'Scholarship (छात्रवृत्ति)',
  admission: 'Admission (नामांकन / प्रवेश)',
  education: 'Education (शिक्षा / मॉडल पेपर / सिलेबस)',
  scheme: 'Government Scheme (सरकारी योजना)',
  result: 'Result (परिणाम / मेरिट लिस्ट)',
  admit_card: 'Admit Card (प्रवेश पत्र)',
  answer_key: 'Answer Key (उत्तर कुंजी)',
  agriculture: 'Agriculture (कृषि / किसान योजना)',
  service: 'Online Services (ऑनलाइन सेवाएँ)',
  other: 'Other (अन्य सरकारी अपडेट)'
};

interface CategorySectionSpec {
  key: string;
  headingHi: string;
  requiredByCategory: boolean;
  sourceRegex: RegExp;
}

const CATEGORY_SECTION_SPECS: Record<ResearchCategoryKey, CategorySectionSpec[]> = {
  recruitment: [
    { key: 'intro', headingHi: 'भर्ती परिचय एवं विभाग', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'vacancies', headingHi: 'पद विवरण (Post & Category-wise Vacancy)', requiredByCategory: true, sourceRegex: /(vacanc|total\s*post|posts?|पद|रिक्ति)/i },
    { key: 'dates', headingHi: 'महत्वपूर्ण तिथियाँ (Important Dates)', requiredByCategory: true, sourceRegex: /(last\s*date|start\s*date|exam\s*date|\d{1,2}[/-]\d{1,2}[/-]20\d{2}|तिथि)/i },
    { key: 'fee', headingHi: 'आवेदन शुल्क (Application Fee)', requiredByCategory: false, sourceRegex: /(application\s*fee|exam\s*fee|शुल्क|फीस)/i },
    { key: 'age', headingHi: 'आयु सीमा (Age Limit)', requiredByCategory: false, sourceRegex: /(age\s*limit|minimum\s*age|maximum\s*age|आयु\s*सीमा|उम्र)/i },
    { key: 'qualification', headingHi: 'शैक्षणिक योग्यता (Qualification)', requiredByCategory: true, sourceRegex: /(qualif|eligib|degree|graduate|10th|12th|योग्यता|पात्रता)/i },
    { key: 'salary', headingHi: 'वेतनमान (Pay Scale)', requiredByCategory: false, sourceRegex: /(salary|pay\s*scale|pay\s*level|वेतन)/i },
    { key: 'selection', headingHi: 'चयन प्रक्रिया (Selection Process)', requiredByCategory: false, sourceRegex: /(selection\s*process|written\s*exam|interview|चयन\s*प्रक्रिया)/i },
    { key: 'documents', headingHi: 'आवश्यक दस्तावेज़', requiredByCategory: false, sourceRegex: /(document|aadhaar|photo|signature|certificate|दस्तावे[ज़ज])/i },
    { key: 'apply', headingHi: 'आवेदन प्रक्रिया (How to Apply)', requiredByCategory: true, sourceRegex: /(apply|registration|online\s*form|आवेदन)/i },
    { key: 'instructions', headingHi: 'महत्वपूर्ण निर्देश', requiredByCategory: false, sourceRegex: /(instruction|note|guideline|निर्देश)/i }
  ],
  scholarship: [
    { key: 'intro', headingHi: 'योजना परिचय एवं उद्देश्य', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'amount', headingHi: 'छात्रवृत्ति राशि (Scholarship Amount)', requiredByCategory: true, sourceRegex: /(amount|₹|\brs\.?|stipend|grant|राशि|लाभ)/i },
    { key: 'eligibility', headingHi: 'पात्रता (Eligibility)', requiredByCategory: true, sourceRegex: /(eligib|income|category|marks|percentage|पात्रता|योग्यता)/i },
    { key: 'dates', headingHi: 'महत्वपूर्ण तिथियाँ', requiredByCategory: true, sourceRegex: /(last\s*date|deadline|\d{1,2}[/-]\d{1,2}[/-]20\d{2}|तिथि)/i },
    { key: 'documents', headingHi: 'आवश्यक दस्तावेज़', requiredByCategory: true, sourceRegex: /(document|bonafide|income|caste|marksheet|aadhaar|दस्तावे[ज़ज])/i },
    { key: 'renewal', headingHi: 'Fresh एवं Renewal नियम', requiredByCategory: false, sourceRegex: /(fresh|renewal|renew|नवीनीकरण|रिन्यूअल)/i },
    { key: 'apply', headingHi: 'आवेदन प्रक्रिया', requiredByCategory: true, sourceRegex: /(apply|registration|otr|portal|आवेदन)/i },
    { key: 'inst_verify', headingHi: 'Institute Verification प्रक्रिया', requiredByCategory: false, sourceRegex: /(institute\s*verif|college\s*verif|school\s*verif|संस्थान\s*सत्यापन)/i },
    { key: 'dept_verify', headingHi: 'Department / Nodal Verification', requiredByCategory: false, sourceRegex: /(district\s*nodal|state\s*nodal|department\s*verif|विभागीय\s*सत्यापन|नोडल)/i },
    { key: 'payment', headingHi: 'Payment Details एवं DBT स्थिति', requiredByCategory: false, sourceRegex: /(dbt|pfms|payment|bank\s*account|भुगतान|खाता)/i }
  ],
  education: [
    { key: 'intro', headingHi: 'विषय परिचय एवं जारीकर्ता बोर्ड', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'class_session', headingHi: 'Class / Course एवं Session विवरण', requiredByCategory: true, sourceRegex: /(class\s*\d+|10th|12th|matric|inter|ug|pg|session|20\d{2}|कक्षा|सत्र)/i },
    { key: 'subjects', headingHi: 'विषय सूची (Subject Information)', requiredByCategory: true, sourceRegex: /(subject|hindi|english|maths?|science|social|sanskrit|physics|chemistry|biology|विषय|गणित|विज्ञान)/i },
    { key: 'exam_info', headingHi: 'परीक्षा जानकारी / पैटर्न (Exam Information)', requiredByCategory: false, sourceRegex: /(exam|pattern|marks|objective|subjective|परीक्षा|अंक|पैटर्न)/i },
    { key: 'model_syllabus', headingHi: 'Model Paper / Syllabus विवरण', requiredByCategory: true, sourceRegex: /(model\s*paper|sample\s*paper|syllabus|question\s*paper|मॉडल\s*पेपर|सिलेबस)/i },
    { key: 'download', headingHi: 'डाउनलोड प्रक्रिया (Download Process)', requiredByCategory: true, sourceRegex: /(download|pdf|official\s*website|डाउनलोड)/i },
    { key: 'dates', headingHi: 'महत्वपूर्ण तिथियाँ', requiredByCategory: false, sourceRegex: /(date|\d{1,2}[/-]\d{1,2}[/-]20\d{2}|तिथि)/i },
    { key: 'instructions', headingHi: 'आधिकारिक निर्देश (Official Instructions)', requiredByCategory: false, sourceRegex: /(instruction|guideline|note|निर्देश)/i }
  ],
  admission: [
    { key: 'intro', headingHi: 'संस्थान / नामांकन परिचय', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'course', headingHi: 'कोर्स / कक्षा एवं सीट विवरण', requiredByCategory: true, sourceRegex: /(course|class|seat|stream|ug|pg|inter|कोर्स|सीट|कक्षा)/i },
    { key: 'dates', headingHi: 'महत्वपूर्ण तिथियाँ (आवेदन, मेरिट, काउंसलिंग)', requiredByCategory: true, sourceRegex: /(date|merit|counsel|last\s*date|\d{1,2}[/-]\d{1,2}[/-]20\d{2}|तिथि)/i },
    { key: 'eligibility', headingHi: 'पात्रता एवं योग्यता', requiredByCategory: true, sourceRegex: /(eligib|qualif|marks|pass|पात्रता|योग्यता)/i },
    { key: 'fee', headingHi: 'आवेदन शुल्क', requiredByCategory: false, sourceRegex: /(fee|₹|\brs\.?|शुल्क|फीस)/i },
    { key: 'documents', headingHi: 'आवश्यक दस्तावेज़', requiredByCategory: true, sourceRegex: /(document|marksheet|tc|clc|aadhaar|photo|दस्तावे[ज़ज])/i },
    { key: 'apply', headingHi: 'आवेदन एवं चयन प्रक्रिया', requiredByCategory: true, sourceRegex: /(apply|selection|merit\s*list|counsel|आवेदन|चयन)/i }
  ],
  scheme: [
    { key: 'intro', headingHi: 'योजना का परिचय एवं उद्देश्य', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'benefits', headingHi: 'मिलने वाले लाभ एवं राशि', requiredByCategory: true, sourceRegex: /(benefit|amount|subsidy|₹|\brs\.?|grant|pension|लाभ|राशि|सहायता)/i },
    { key: 'eligibility', headingHi: 'पात्रता एवं अपात्रता शर्तें', requiredByCategory: true, sourceRegex: /(eligib|criteria|ineligib|पात्रता|अपात्रता|शर्त)/i },
    { key: 'dates', headingHi: 'महत्वपूर्ण तिथियाँ', requiredByCategory: false, sourceRegex: /(date|last\s*date|\d{1,2}[/-]\d{1,2}[/-]20\d{2}|तिथि)/i },
    { key: 'documents', headingHi: 'आवश्यक दस्तावेज़', requiredByCategory: true, sourceRegex: /(document|aadhaar|ration|bank|certificate|दस्तावे[ज़ज])/i },
    { key: 'apply', headingHi: 'आवेदन प्रक्रिया', requiredByCategory: true, sourceRegex: /(apply|register|portal|आवेदन|पंजीकरण)/i },
    { key: 'payment', headingHi: 'सत्यापन एवं DBT भुगतान स्थिति', requiredByCategory: false, sourceRegex: /(verif|dbt|pfms|status|payment|सत्यापन|भुगतान)/i }
  ],
  result: [
    { key: 'intro', headingHi: 'परिणाम (Result) परिचय एवं जारीकर्ता बोर्ड', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'dates', headingHi: 'परीक्षा व परिणाम तिथियाँ', requiredByCategory: true, sourceRegex: /(date|declared|release|\d{1,2}[/-]\d{1,2}[/-]20\d{2}|तिथि)/i },
    { key: 'details', headingHi: 'परिणाम / कटऑफ / मेरिट विवरण', requiredByCategory: false, sourceRegex: /(cut[\s-]*off|merit|percentage|score|pass|कटऑफ|मेरिट|अंक)/i },
    { key: 'check_process', headingHi: 'रिजल्ट चेक करने की प्रक्रिया', requiredByCategory: true, sourceRegex: /(check|roll\s*number|download|website|देखें|चेक|रोल)/i },
    { key: 'instructions', headingHi: 'महत्वपूर्ण निर्देश व आगे की प्रक्रिया', requiredByCategory: false, sourceRegex: /(instruction|recheck|scrutiny|compartment|document|निर्देश)/i }
  ],
  admit_card: [
    { key: 'intro', headingHi: 'एडमिट कार्ड परिचय एवं परीक्षा विवरण', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'dates', headingHi: 'परीक्षा एवं एडमिट कार्ड तिथियाँ', requiredByCategory: true, sourceRegex: /(exam\s*date|admit\s*card|release|\d{1,2}[/-]\d{1,2}[/-]20\d{2}|तिथि)/i },
    { key: 'download', headingHi: 'एडमिट कार्ड डाउनलोड प्रक्रिया', requiredByCategory: true, sourceRegex: /(download|login|roll|application\s*id|डाउनलोड)/i },
    { key: 'details', headingHi: 'एडमिट कार्ड पर जाँचे जाने वाले विवरण', requiredByCategory: false, sourceRegex: /(centre|center|shift|reporting|photo|signature|केंद्र|पाली)/i },
    { key: 'instructions', headingHi: 'परीक्षा केंद्र निर्देश एवं आवश्यक दस्तावेज़', requiredByCategory: false, sourceRegex: /(instruction|id\s*proof|guideline|निर्देश|पहचान)/i }
  ],
  answer_key: [
    { key: 'intro', headingHi: 'उत्तर कुंजी (Answer Key) परिचय', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'dates', headingHi: 'जारी एवं आपत्ति (Objection) तिथियाँ', requiredByCategory: true, sourceRegex: /(objection|challenge|date|\d{1,2}[/-]\d{1,2}[/-]20\d{2}|आपत्ति|तिथि)/i },
    { key: 'download', headingHi: 'उत्तर कुंजी डाउनलोड प्रक्रिया', requiredByCategory: true, sourceRegex: /(download|pdf|set|shift|डाउनलोड)/i },
    { key: 'objection', headingHi: 'आपत्ति दर्ज करने की प्रक्रिया व शुल्क', requiredByCategory: false, sourceRegex: /(objection|challenge|fee|provisional|final|आपत्ति|शुल्क)/i }
  ],
  agriculture: [
    { key: 'intro', headingHi: 'कृषि योजना परिचय एवं विभाग', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'benefits', headingHi: 'सब्सिडी / किस्त / मिलने वाला लाभ', requiredByCategory: true, sourceRegex: /(subsidy|installment|amount|₹|\brs\.?|किस्त|अनुदान|सब्सिडी|लाभ)/i },
    { key: 'eligibility', headingHi: 'किसान पात्रता व भूमि / e-KYC शर्तें', requiredByCategory: true, sourceRegex: /(eligib|farmer|land|ekyc|e-kyc|पात्रता|किसान|भूमि)/i },
    { key: 'documents', headingHi: 'आवश्यक दस्तावेज़', requiredByCategory: true, sourceRegex: /(document|khata|khesra|aadhaar|bank|lpc|दस्तावे[ज़ज]|रसीद)/i },
    { key: 'apply', headingHi: 'पंजीकरण एवं आवेदन प्रक्रिया', requiredByCategory: true, sourceRegex: /(apply|register|dbt|portal|आवेदन|पंजीकरण)/i },
    { key: 'payment', headingHi: 'DBT भुगतान स्थिति व महत्वपूर्ण निर्देश', requiredByCategory: false, sourceRegex: /(status|payment|dbt|pfms|भुगतान|स्थिति)/i }
  ],
  service: [
    { key: 'intro', headingHi: 'ऑनलाइन सेवा का परिचय व उद्देश्य', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'eligibility', headingHi: 'पात्रता एवं शर्तें', requiredByCategory: false, sourceRegex: /(eligib|who\s*can|पात्रता|शर्त)/i },
    { key: 'documents', headingHi: 'आवश्यक दस्तावेज़', requiredByCategory: true, sourceRegex: /(document|aadhaar|address|proof|photo|दस्तावे[ज़ज])/i },
    { key: 'fee', headingHi: 'शुल्क (यदि लागू हो)', requiredByCategory: false, sourceRegex: /(fee|charge|free|₹|\brs\.?|शुल्क|फीस)/i },
    { key: 'apply', headingHi: 'Step-by-Step आवेदन प्रक्रिया', requiredByCategory: true, sourceRegex: /(apply|step|online|portal|आवेदन|प्रक्रिया)/i },
    { key: 'status', headingHi: 'Status Check एवं डाउनलोड प्रक्रिया', requiredByCategory: false, sourceRegex: /(status|track|download|certificate|स्थिति|डाउनलोड)/i }
  ],
  other: [
    { key: 'intro', headingHi: 'मुख्य परिचय', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'details', headingHi: 'प्रमुख विवरण', requiredByCategory: true, sourceRegex: /.+/ },
    { key: 'dates', headingHi: 'महत्वपूर्ण तिथियाँ', requiredByCategory: false, sourceRegex: /(date|\d{1,2}[/-]\d{1,2}[/-]20\d{2}|तिथि)/i },
    { key: 'process', headingHi: 'आवेदन / डाउनलोड प्रक्रिया', requiredByCategory: false, sourceRegex: /(apply|download|process|प्रक्रिया|आवेदन|डाउनलोड)/i },
    { key: 'instructions', headingHi: 'महत्वपूर्ण निर्देश', requiredByCategory: false, sourceRegex: /(instruction|note|guideline|निर्देश)/i }
  ]
};

const READER_QUESTIONS_BY_CATEGORY: Record<ResearchCategoryKey, string[]> = {
  recruitment: [
    'कितने पदों पर भर्ती है और विज्ञापन संख्या क्या है?',
    'आवेदन कब से कब तक है और योग्यता/आयु सीमा क्या है?',
    'आवेदन शुल्क, वेतनमान और चयन प्रक्रिया क्या है?',
    'आवेदन करने का सही चरण और आधिकारिक लिंक क्या है?'
  ],
  scholarship: [
    'छात्रवृत्ति की राशि कितनी है और कौन छात्र पात्र हैं?',
    'Fresh और Renewal आवेदन की क्या शर्तें व तिथियाँ हैं?',
    'Institute व Department Verification और DBT भुगतान कैसे होगा?',
    'कौन-कौन से दस्तावेज़ जरूरी हैं?'
  ],
  education: [
    'यह किस कक्षा, विषय और शैक्षणिक सत्र के लिए है?',
    'कौन-से विषयों के मॉडल पेपर/सिलेबस उपलब्ध हैं?',
    'आधिकारिक पेज/PDF से डाउनलोड कैसे करें?',
    'परीक्षा पैटर्न व जरूरी आधिकारिक निर्देश क्या हैं?'
  ],
  admission: [
    'किस कोर्स/कक्षा में नामांकन खुला है और सीटें कितनी हैं?',
    'आवेदन, मेरिट लिस्ट और काउंसलिंग की तारीखें क्या हैं?',
    'पात्रता, दस्तावेज़ और आवेदन शुल्क क्या है?'
  ],
  scheme: [
    'योजना का वास्तविक लाभ/राशि क्या है?',
    'कौन पात्र है और कौन अपात्र?',
    'दस्तावेज़, आवेदन प्रक्रिया और DBT/Status जांच कैसे करें?'
  ],
  result: [
    'रिजल्ट/मेरिट लिस्ट कब और किस बोर्ड द्वारा जारी हुई?',
    'रोल नंबर/विवरण से रिजल्ट कैसे चेक करें?',
    'पास/कटऑफ और आगे की प्रक्रिया क्या है?'
  ],
  admit_card: [
    'परीक्षा और एडमिट कार्ड जारी होने की तारीख क्या है?',
    'एडमिट कार्ड डाउनलोड कैसे करें?',
    'परीक्षा केंद्र पर क्या दस्तावेज़ व निर्देश लागू हैं?'
  ],
  answer_key: [
    'आंसर की कैसे डाउनलोड करें?',
    'आपत्ति (Objection) की अंतिम तिथि व प्रक्रिया क्या है?'
  ],
  agriculture: [
    'किसानों को कितनी सब्सिडी या किस्त राशि मिलेगी?',
    'भूमि/e-KYC पात्रता और आवश्यक दस्तावेज़ क्या हैं?',
    'पंजीकरण और DBT भुगतान स्थिति कैसे जाँचें?'
  ],
  service: [
    'यह ऑनलाइन सेवा किसके लिए है और क्या दस्तावेज़ लगते हैं?',
    'आवेदन, शुल्क, Status Check और डाउनलोड की प्रक्रिया क्या है?'
  ],
  other: [
    'इस अपडेट का मुख्य उद्देश्य और महत्वपूर्ण विवरण क्या है?',
    'आधिकारिक प्रक्रिया और संबंधित तिथियाँ क्या हैं?'
  ]
};

export function mapTopicKindToResearchCategory(topicKind?: string, category?: string): ResearchCategoryKey {
  const tk = (topicKind || '').toLowerCase();
  const cat = (category || '').toLowerCase();
  if (tk === 'recruitment' || cat === 'jobs') return 'recruitment';
  if (tk === 'scholarship' || cat === 'scholarships') return 'scholarship';
  if (tk === 'admission' || cat === 'admission' || cat === 'university') return 'admission';
  if (tk === 'model_paper' || tk === 'education' || cat === 'education') return 'education';
  if (tk === 'agriculture') return 'agriculture';
  if (tk === 'scheme' || cat === 'schemes') return 'scheme';
  if (tk === 'result' || cat === 'results') return 'result';
  if (tk === 'admit_card' || cat === 'admit-card') return 'admit_card';
  if (tk === 'answer_key' || cat === 'answer-key') return 'answer_key';
  if (tk === 'service' || cat === 'services') return 'service';
  return 'other';
}

/**
 * Classifies every extracted source fact into STRICTLY 3 honest verification states:
 *  - "Source Confirmed": Official government/board domain or official PDF, with zero conflict
 *  - "Unverified": Only found on third-party/reference page (no official confirmation yet)
 *  - "Conflicting Information": Conflicting values detected across chunks/sources
 */
export function buildVerifiedFactLedger(params: {
  facts: SourceFactRecord[];
  conflicts: SourceConflictRecord[];
}): VerifiedFactRecord[] {
  const conflictFields = new Set(params.conflicts.map((c) => c.field));
  const conflictByField = new Map<string, SourceConflictRecord>();
  for (const c of params.conflicts) conflictByField.set(c.field, c);

  const seenIdx = new Map<string, number>();
  const ledger: VerifiedFactRecord[] = [];

  for (const f of params.facts || []) {
    const key = `${f.field}|${f.value.toLowerCase().trim()}`;
    const isOfficial =
      Boolean(f.isOfficialSource) || isRecognizedOfficialPortalUrl(f.sourceUrl);

    let nextEntry: VerifiedFactRecord;
    if (conflictFields.has(f.field)) {
      const cf = conflictByField.get(f.field);
      nextEntry = {
        field: f.field,
        labelHi: f.labelHi,
        value: f.value,
        sourceUrl: f.sourceUrl,
        sourceKind: f.sourceKind,
        isOfficialSource: isOfficial,
        verificationStatus: 'Conflicting Information',
        reasonHi:
          cf?.messageHi ||
          'स्रोत में इस तथ्य के अलग-अलग मान मिले — आधिकारिक PDF से पुष्टि आवश्यक।',
        snippet: f.snippet
      };
    } else if (isOfficial) {
      nextEntry = {
        field: f.field,
        labelHi: f.labelHi,
        value: f.value,
        sourceUrl: f.sourceUrl,
        sourceKind: f.sourceKind,
        isOfficialSource: true,
        verificationStatus: 'Source Confirmed',
        reasonHi: 'आधिकारिक स्रोत/PDF/बोर्ड पोर्टल में बिना विरोधाभास के मिला।',
        snippet: f.snippet
      };
    } else {
      nextEntry = {
        field: f.field,
        labelHi: f.labelHi,
        value: f.value,
        sourceUrl: f.sourceUrl,
        sourceKind: f.sourceKind,
        isOfficialSource: false,
        verificationStatus: 'Unverified',
        reasonHi:
          'तृतीय-पक्ष रेफरेंस स्रोत से प्राप्त — आधिकारिक पोर्टल से सत्यापन शेष।',
        snippet: f.snippet
      };
    }

    const existingIdx = seenIdx.get(key);
    if (existingIdx !== undefined) {
      // If an official source confirms a value previously seen on a third-party page, upgrade it!
      const existing = ledger[existingIdx];
      if (
        existing.verificationStatus === 'Unverified' &&
        nextEntry.verificationStatus === 'Source Confirmed'
      ) {
        ledger[existingIdx] = nextEntry;
      }
      continue;
    }

    seenIdx.set(key, ledger.length);
    ledger.push(nextEntry);
  }

  return ledger.slice(0, 80);
}

/**
 * Generates the AI Researcher Brief before article writing so the model plans sections
 * dynamically based on category + what actually exists in the source.
 */
export function buildResearchBrief(params: {
  topicTitle: string;
  topicKind?: string;
  category?: string;
  combinedSourceText: string;
  verifiedFacts: VerifiedFactRecord[];
  conflicts: SourceConflictRecord[];
  scanStatus: string;
}): AiResearchBrief {
  const categoryKey = mapTopicKindToResearchCategory(params.topicKind, params.category);
  const specs = CATEGORY_SECTION_SPECS[categoryKey] || CATEGORY_SECTION_SPECS.other;
  const src = params.combinedSourceText || '';

  const sectionPlan: DynamicSectionPlanItem[] = specs.map((sp) => {
    const present = sp.sourceRegex.test(src);
    if (present) {
      return {
        key: sp.key,
        headingHi: sp.headingHi,
        requiredByCategory: sp.requiredByCategory,
        presentInSource: true,
        action: 'include',
        noteHi: 'स्रोत में उपलब्ध — लेख में शामिल करें।'
      };
    }
    return {
      key: sp.key,
      headingHi: sp.headingHi,
      requiredByCategory: sp.requiredByCategory,
      presentInSource: false,
      action: sp.requiredByCategory ? 'include_if_verified' : 'omit_not_in_source',
      noteHi: sp.requiredByCategory
        ? 'स्रोत में स्पष्ट नहीं — अनुमान न लगाएँ, केवल पुष्टि अभाव नोट करें।'
        : 'स्रोत में उपलब्ध नहीं — अनावश्यक सेक्शन न जोड़ें।'
    };
  });

  const availableHighlightsHi = sectionPlan
    .filter((s) => s.presentInSource)
    .map((s) => s.headingHi);
  const missingOrIncompleteHi = sectionPlan
    .filter((s) => !s.presentInSource && s.requiredByCategory)
    .map((s) => `${s.headingHi} (स्रोत में स्पष्ट विवरण नहीं मिला)`);

  if (params.scanStatus !== 'COMPLETE') {
    missingOrIncompleteHi.push('स्रोत पेज आंशिक रूप से स्कैन हुआ — कुछ भाग उपलब्ध नहीं हो सके।');
  }

  const needsOfficialVerificationHi = params.verifiedFacts
    .filter((f) => f.verificationStatus !== 'Source Confirmed')
    .slice(0, 8)
    .map((f) => `${f.labelHi}: ${f.value} (${f.verificationStatus})`);

  for (const c of params.conflicts) {
    const msg = `${c.labelHi} विरोधाभास: ${c.values.join(' बनाम ')}`;
    if (!needsOfficialVerificationHi.includes(msg)) {
      needsOfficialVerificationHi.unshift(msg);
    }
  }

  return {
    categoryKey,
    categoryLabelHi: CATEGORY_LABELS_HI[categoryKey],
    topicTitle: (params.topicTitle || '').trim().slice(0, 200),
    readerQuestionsHi: READER_QUESTIONS_BY_CATEGORY[categoryKey] || READER_QUESTIONS_BY_CATEGORY.other,
    availableHighlightsHi,
    missingOrIncompleteHi,
    needsOfficialVerificationHi: needsOfficialVerificationHi.slice(0, 12),
    sectionPlan,
    sourceConfirmedCount: params.verifiedFacts.filter((f) => f.verificationStatus === 'Source Confirmed').length,
    unverifiedCount: params.verifiedFacts.filter((f) => f.verificationStatus === 'Unverified').length,
    conflictingCount: params.verifiedFacts.filter((f) => f.verificationStatus === 'Conflicting Information').length
  };
}

export function formatResearchBriefForPrompt(
  brief: AiResearchBrief,
  verifiedFacts: VerifiedFactRecord[]
): string {
  const lines: string[] = [];
  lines.push(`AI RESEARCHER BRIEF (MANDATORY EDITORIAL PLAN):`);
  lines.push(`- Category: ${brief.categoryLabelHi}`);
  lines.push(`- Reader Questions To Answer Using ONLY Source Data:`);
  for (const q of brief.readerQuestionsHi) {
    lines.push(`  * ${q}`);
  }
  lines.push(`- Dynamic Section Plan (Include ONLY relevant sections supported by source; NEVER force empty boilerplate):`);
  for (const sp of brief.sectionPlan) {
    lines.push(`  * [${sp.action.toUpperCase()}] ${sp.headingHi}`);
  }
  if (verifiedFacts.length > 0) {
    lines.push(
      `- Verified Fact Counts: Source Confirmed=${brief.sourceConfirmedCount}, Unverified=${brief.unverifiedCount}, Conflicting=${brief.conflictingCount}`
    );
    lines.push(
      `- INTERNAL Fact Status Ledger (STRICTLY INTERNAL — NEVER copy bracketed tags like [Source Confirmed], [Unverified], [Conflicting Information], "संदर्भ स्रोत अनुसार", or "असत्यापित" into the public article or tables!):`
    );
    for (const vf of verifiedFacts.filter((x) => x.field !== 'official_url').slice(0, 100)) {
      lines.push(`  * [${vf.verificationStatus}] ${vf.labelHi}: "${vf.value}"`);
    }
    lines.push(
      `- ZERO OMISSION RULE: Include EVERY non-conflicting verified fact above inside its appropriate Hindi section. Do NOT shorten or omit dates, fees, eligibility, documents, selection process, vacancies, or bottom-of-page instructions.`
    );
    lines.push(
      `- PUBLIC DISPLAY RULE: Write confirmed facts cleanly with zero brackets. If a date/fact is Conflicting without official confirmation, do NOT publish the disputed date as confirmed — write plain Hindi ("आधिकारिक अंतिम तिथि की पुष्टि उपलब्ध नहीं है। कृपया आधिकारिक नोटिस देखें।" / "आधिकारिक तिथि की पुष्टि उपलब्ध नहीं है। कृपया आधिकारिक नोटिस देखें।") and record the conflict ONLY inside warnings[] / sourceEvidence[].`
    );
  }
  return lines.join('\n');
}

/**
 * Strips raw PDF URLs out of prose paragraphs/bullets so PDF URLs stay strictly in Important Links
 * (never cluttering article body text). Returns the cleaned prose + extracted PDF URLs.
 */
export function extractAndStripPdfUrlsFromProse(rawBody: string): {
  cleanedBody: string;
  extractedPdfUrls: Array<{ label: string; url: string }>;
} {
  const extracted: Array<{ label: string; url: string }> = [];
  const seen = new Set<string>();

  const recordPdf = (label: string, rawUrl: string) => {
    const url = rawUrl.trim().replace(/[.,;)]+$/, '');
    if (!/^https?:\/\//i.test(url)) return;
    if (isPromotionalOrSocialUrl(url)) return;
    const norm = url.toLowerCase().replace(/\/+$/, '');
    if (seen.has(norm)) return;
    seen.add(norm);
    const cleanLabel = label.replace(/[*_`#]+/g, '').trim() || 'Official Document PDF';
    extracted.push({ label: cleanLabel.slice(0, 140), url });
  };

  // 1. Replace markdown links pointing to .pdf with plain label text (recording the PDF URL)
  let body = (rawBody || '').replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+\.pdf(?:\?[^\s)]*)?)\)/gi,
    (_full, label: string, url: string) => {
      recordPdf(label, url);
      return `${label.trim()} (नीचे Important Links सेक्शन में उपलब्ध)`;
    }
  );

  // 2. Replace bare PDF URLs sitting inline in prose/bullets
  body = body.replace(
    /(https?:\/\/[^\s)"'\]]+\.pdf(?:\?[^\s)"'\]]*)?)/gi,
    (match: string) => {
      recordPdf('संबंधित आधिकारिक PDF', match);
      return '(नीचे Important Links में उपलब्ध)';
    }
  );

  // Clean double parenthetical notes created on the same line
  body = body
    .replace(/:\s*\(नीचे Important Links में उपलब्ध\)/g, ' — नीचे Important Links में उपलब्ध')
    .replace(/\(\s*\(नीचे Important Links में उपलब्ध\)\s*\)/g, '(नीचे Important Links में उपलब्ध)')
    .replace(/[ \t]{2,}/g, ' ');

  return { cleanedBody: body, extractedPdfUrls: extracted };
}

/**
 * Checks whether Gemini's raw output was truncated/incomplete/token-cut so we never
 * silently save a half-written article as Complete.
 */
export function detectIncompleteAiGeneration(params: {
  interactionStatus?: string;
  rawText: string;
  fullContentHi: string;
  titleHi: string;
}): { incomplete: boolean; reasonHi?: string } {
  const status = (params.interactionStatus || '').toLowerCase();
  if (status && ['incomplete', 'failed', 'cancelled', 'max_tokens'].some((s) => status.includes(s))) {
    return {
      incomplete: true,
      reasonHi: `AI उत्तर अधूरा समाप्त हुआ (status: ${params.interactionStatus})। कृपया दोबारा Generate करें।`
    };
  }
  const content = (params.fullContentHi || '').trim();
  if (!params.titleHi.trim()) {
    return { incomplete: true, reasonHi: 'AI लेख में शीर्षक (Title) नहीं आया।' };
  }
  if (content.length < 180) {
    return {
      incomplete: true,
      reasonHi: `AI लेख बहुत छोटा (${content.length} अक्षर) है — संभवतः उत्तर कट गया या स्रोत अधूरा था।`
    };
  }
  const raw = (params.rawText || '').trim();
  if (raw.startsWith('{') && !raw.endsWith('}')) {
    return {
      incomplete: true,
      reasonHi: 'AI JSON उत्तर बीच में कट गया था। कृपया दोबारा Generate करें।'
    };
  }
  return { incomplete: false };
}

/**
 * Runs deterministic Professional Editor checks on the generated article draft.
 */
export function inspectDraftAsProfessionalEditor(params: {
  fullContentHi: string;
  rawPipeLinesRemaining: number;
  duplicateLinesRemoved: number;
  missingFacts: Array<{ field: string; labelHi: string; value: string; sourceUrl: string }>;
  conflictsCount: number;
  movedPdfUrlsCount: number;
  generationIncomplete: boolean;
  incompleteReasonHi?: string;
}): EditorIssueItem[] {
  const issues: EditorIssueItem[] = [];
  const body = (params.fullContentHi || '').trim();

  if (params.generationIncomplete) {
    issues.push({
      code: 'INCOMPLETE_ENDING',
      severity: 'high',
      messageHi: params.incompleteReasonHi || 'AI उत्तर अधूरा लगता है — पूर्ण जनरेशन आवश्यक।'
    });
  }
  if (params.missingFacts.length > 0) {
    issues.push({
      code: 'MISSING_SOURCE_FACT',
      severity: params.missingFacts.length >= 2 ? 'high' : 'medium',
      messageHi: `स्रोत में मौजूद ${params.missingFacts.length} मुख्य तथ्य लेख में छूट गए हैं: ${params.missingFacts
        .slice(0, 4)
        .map((m) => `${m.labelHi} (${m.value})`)
        .join(', ')}।`
    });
  }
  if (params.movedPdfUrlsCount > 0) {
    issues.push({
      code: 'PDF_URL_IN_PROSE',
      severity: 'info',
      messageHi: `${params.movedPdfUrlsCount} raw PDF URL को लेख के मुख्य टेक्स्ट से हटाकर Important Links में सुरक्षित किया गया।`
    });
  }
  if (params.rawPipeLinesRemaining > 0) {
    issues.push({
      code: 'RAW_PIPE_OR_MARKDOWN',
      severity: 'high',
      messageHi: `लेख में अभी भी ${params.rawPipeLinesRemaining} अधूरी/टूटी table pipe पंक्तियाँ हैं।`
    });
  }
  if (/\{\s*"[a-zA-Z0-9_]+"\s*:/.test(body) || /```json|CHUNK \d+\/\d+|\[HAS_TABLE\]|EXTRACTED PAGE LINKS/i.test(body)) {
    issues.push({
      code: 'RAW_JSON_OR_METADATA',
      severity: 'high',
      messageHi: 'लेख में Raw JSON या आंतरिक मेटाडेटा का संकेत मिला।'
    });
  }
  const leakedInternalLabels = detectInternalVerificationLabels(body);
  if (leakedInternalLabels.length > 0) {
    issues.push({
      code: 'INTERNAL_VERIFICATION_LABEL',
      severity: 'high',
      messageHi: `Public लेख में ${leakedInternalLabels.length} आंतरिक सत्यापन/तकनीकी लेबल मिले (${leakedInternalLabels
        .slice(0, 3)
        .map((l) => l.label)
        .join(', ')}) — इन्हें हटाकर साफ पाठक-उपयोगी हिंदी लिखें।`
    });
  }
  if (params.duplicateLinesRemoved > 0) {
    issues.push({
      code: 'DUPLICATE_CONTENT',
      severity: 'info',
      messageHi: `Auto-Sanitizer ने ${params.duplicateLinesRemoved} दोहराई गई पंक्तियाँ/बिंदु साफ किए।`
    });
  }
  // Check empty headings
  const lines = body.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (/^#{2,3}\s+/.test(lines[i].trim())) {
      let nextIdx = i + 1;
      while (nextIdx < lines.length && !lines[nextIdx].trim()) nextIdx++;
      if (nextIdx >= lines.length || /^#{2,3}\s+/.test(lines[nextIdx].trim())) {
        issues.push({
          code: 'EMPTY_HEADING',
          severity: 'medium',
          messageHi: `खाली हेडिंग मिली: "${lines[i].trim().slice(0, 60)}"`
        });
        break;
      }
    }
  }
  // Check thin section (< 25 chars directly under a non-disclaimer heading)
  if (body.length < 400) {
    issues.push({
      code: 'THIN_SECTION',
      severity: 'medium',
      messageHi: 'लेख काफी छोटा है — कृपया जाँचें कि स्रोत की सभी संबंधित जानकारी शामिल है।'
    });
  }
  if (params.conflictsCount > 0) {
    issues.push({
      code: 'UNCONFIRMED_CONFLICT',
      severity: 'medium',
      messageHi: `स्रोत में ${params.conflictsCount} विरोधाभासी तथ्य मिले — Admin को आधिकारिक PDF से पुष्टि करनी चाहिए।`
    });
  }

  return issues;
}

/**
 * Builds a tightly-grounded Editor Auto-Repair prompt for a single fast revision pass
 * when missing verified facts or broken formatting are detected after drafting.
 */
export function buildEditorRepairPrompt(params: {
  titleHi: string;
  currentBodyHi: string;
  missingFacts: Array<{
    field: string;
    labelHi: string;
    value: string;
    sourceUrl: string;
    snippet?: string;
    sectionHintHi?: string;
  }>;
  issues: EditorIssueItem[];
}): string {
  const missingBlock = params.missingFacts
    .slice(0, 50)
    .map((m, idx) => {
      const target = m.sectionHintHi ? ` | Target Section: ${m.sectionHintHi}` : '';
      const ctx = m.snippet ? ` | Source Context: "${m.snippet.slice(0, 160)}"` : '';
      return `${idx + 1}. ${m.labelHi}: "${m.value}"${target}${ctx}`;
    })
    .join('\n');

  const issueBlock = params.issues
    .filter((i) => i.severity !== 'info')
    .map((i) => `- ${i.messageHi}`)
    .join('\n');

  return `You are the Senior Hindi Professional Editor & Fact-Checker for **Scheme 2U**.
Review and revise ONLY the provided Hindi Markdown article below to fix EVERY listed issue and weave in EVERY missing verified source fact.

STRICT RULES:
1. **ZERO OMISSION**: Insert EVERY single missing non-conflicting source fact numbered below into its exact Target Section (create the matching clean Hindi "## " heading if it does not exist yet). Copy dates, amounts, fees, advt numbers, and counts EXACTLY — NEVER change, shorten, drop, or invent any number, date, URL, or rule.
2. **NO CONFLICTING DATE CONFIRMATION**: Never invent or confirm a disputed/conflicting date. If an issue warns about a conflict, keep the neutral Hindi confirmation message.
3. Remove any raw JSON, internal metadata, stray pipe dividers ("| --- |", "||"), empty headings, or duplicate paragraphs/bullets.
4. Every Markdown table row MUST be on its own line starting and ending with "|", with a proper "| --- | --- |" divider on line 2 and equal column counts. If tabular data cannot fit cleanly, convert it into a crisp bullet list.
5. Do NOT embed raw .pdf URLs inside prose paragraphs (keep links only as general references to the Important Links section below).
6. Preserve ALL accurate existing Hindi content, simple natural Devanagari style, and the disclaimer at the end. NEVER drop existing dates or tables while inserting new facts.
7. ${PUBLIC_CONTENT_CLEANLINESS_PROMPT_RULE}

ARTICLE TITLE: ${params.titleHi}

DETECTED EDITOR ISSUES TO FIX:
${issueBlock || '- Polish clarity and structure without dropping facts.'}

MISSING SOURCE FACTS TO WEAVE IN EXACTLY (ALL ${params.missingFacts.length}):
${missingBlock || '- None'}

CURRENT ARTICLE MARKDOWN:
${params.currentBodyHi}

Return ONLY the revised clean Hindi Markdown article text (no JSON wrapper, no code fences, no commentary).`;
}

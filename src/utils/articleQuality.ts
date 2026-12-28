import type { CmsPost } from '../types/cms';
import {
  getPostProfileType,
  isMissingConfirmationText,
  MISSING_CONFIRMATION_HI,
  type PostProfileType
} from './postStructure';

export interface ArticleSectionSpec {
  id: string;
  headingHi: string;
  headingEn: string;
  part: 1 | 2 | 3;
  required: boolean;
  /** Keywords (lowercase HI/EN) used to detect whether this section is already covered in the article or structured fields */
  keywords: string[];
  /** Optional structured CmsPost fields that satisfy this section */
  structuredFields?: Array<keyof CmsPost>;
}

export interface TopicBlueprint {
  profileType: PostProfileType;
  labelHi: string;
  labelEn: string;
  targetMinWords: number;
  targetMaxWords: number;
  recommendedFaqMin: number;
  recommendedFaqMax: number;
  writingGuidanceHi: string;
  sections: ArticleSectionSpec[];
}

export const TOPIC_BLUEPRINTS: Record<PostProfileType, TopicBlueprint> = {
  scholarship: {
    profileType: 'scholarship',
    labelHi: 'छात्रवृत्ति गाइड (Scholarship)',
    labelEn: 'Scholarship Complete Guide',
    targetMinWords: 2000,
    targetMaxWords: 2800,
    recommendedFaqMin: 5,
    recommendedFaqMax: 7,
    writingGuidanceHi:
      'छात्रवृत्ति लेख में योजना का उद्देश्य, Fresh व Renewal नियम, पात्रता, आय सीमा, राशि, Institute/District/State Verification, DBT/NPCI बैंक सीडिंग, Correction और भुगतान स्थिति विस्तार से सरल हिंदी पैराग्राफ में समझाएँ।',
    sections: [
      { id: 'intro', headingHi: 'विषय का विस्तृत परिचय', headingEn: 'Detailed Overview', part: 1, required: true, keywords: ['परिचय', 'overview', 'introduction', 'उद्देश्य'], structuredFields: ['shortSummaryHi', 'shortSummaryEn'] },
      { id: 'importance', headingHi: 'यह छात्रवृत्ति क्यों महत्वपूर्ण है?', headingEn: 'Why Important', part: 1, required: true, keywords: ['महत्वपूर्ण', 'क्यों', 'लाभ क्या', 'उद्देश्य', 'purpose'] },
      { id: 'scope', headingHi: 'राज्य / क्षेत्र एवं लागू सत्र', headingEn: 'State Scope & Session', part: 1, required: true, keywords: ['राज्य', 'बिहार', 'सत्र', 'session', 'क्षेत्र', 'लागू'] },
      { id: 'eligibility', headingHi: 'कौन आवेदन कर सकता है व पूरी पात्रता', headingEn: 'Eligibility & Income Limit', part: 1, required: true, keywords: ['पात्रता', 'योग्यता', 'आय सीमा', 'eligibility', 'income', 'कौन आवेदन'], structuredFields: ['eligibility'] },
      { id: 'academic', headingHi: 'शैक्षणिक योग्यता एवं Fresh / Renewal नियम', headingEn: 'Academic & Fresh/Renewal', part: 1, required: true, keywords: ['शैक्षणिक', 'fresh', 'renewal', 'नवीनीकरण', 'कोर्स', 'कक्षा'] },
      { id: 'category_amount', headingHi: 'Category Wise लाभ एवं छात्रवृत्ति राशि', headingEn: 'Category-wise Amount & Benefits', part: 1, required: true, keywords: ['राशि', 'लाभ', 'श्रेणीवार', 'category', 'amount', 'dbt', 'किस्त'], structuredFields: ['totalVacancies', 'salaryPayScale'] },
      { id: 'dates_fee', headingHi: 'महत्वपूर्ण तिथियां एवं आवेदन शुल्क', headingEn: 'Important Dates & Fee', part: 1, required: true, keywords: ['तिथि', 'अंतिम तिथि', 'शुल्क', 'important dates', 'fee'], structuredFields: ['applicationStartDate', 'applicationLastDate'] },
      { id: 'documents', headingHi: 'जरूरी दस्तावेज़ व सावधानियाँ', headingEn: 'Required Documents', part: 2, required: true, keywords: ['दस्तावेज', 'दस्तावेज़', 'documents', 'प्रमाणपत्र', 'बोनाफाइड'], structuredFields: ['requiredDocuments'] },
      { id: 'before_apply', headingHi: 'आवेदन शुरू करने से पहले जरूरी तैयारी', headingEn: 'Pre-Application Preparation', part: 2, required: true, keywords: ['तैयारी', 'पहले', 'npci', 'aadhaar seeding', 'बैंक खाता', 'otr'] },
      { id: 'how_to_apply', headingHi: 'Step-by-Step आवेदन प्रक्रिया', headingEn: 'Detailed How to Apply', part: 2, required: true, keywords: ['आवेदन कैसे', 'how to apply', 'step 1', 'चरण 1', 'ऑनलाइन आवेदन'], structuredFields: ['howToApply'] },
      { id: 'verification', headingHi: 'आवेदन के बाद Verification प्रक्रिया (Institute / District / State)', headingEn: 'Verification Flow', part: 2, required: true, keywords: ['verification', 'सत्यापन', 'institute', 'district', 'nodal', 'संस्थान'] },
      { id: 'status_payment', headingHi: 'Application Status एवं DBT Payment Tracking', headingEn: 'Status & Payment Check', part: 3, required: true, keywords: ['status', 'स्थिति', 'payment', 'भुगतान', 'ट्रैक', 'pfms'] },
      { id: 'correction_reject', headingHi: 'Correction प्रक्रिया और Form Reject होने के कारण', headingEn: 'Correction & Rejection Reasons', part: 3, required: true, keywords: ['correction', 'सुधार', 'reject', 'त्रुटि', 'गलती', 'अस्वीकार'] },
      { id: 'troubleshoot', headingHi: 'OTP, Login या Portal समस्याओं का समाधान', headingEn: 'Portal Troubleshooting', part: 3, required: false, keywords: ['समस्या', 'otp', 'login', 'समाधान', 'server', 'error', 'troubleshooting'] },
      { id: 'precautions', headingHi: 'जरूरी सावधानियाँ एवं फर्जी वेबसाइट से बचाव', headingEn: 'Precautions & Safety', part: 3, required: true, keywords: ['सावधान', 'सावधानी', 'फर्जी', 'दलाल', 'precaution', 'सुरक्षा'] },
      { id: 'official_links', headingHi: 'आधिकारिक पोर्टल और महत्वपूर्ण लिंक', headingEn: 'Official Links & Sources', part: 3, required: true, keywords: ['आधिकारिक', 'official link', 'पोर्टल', 'वेबसाइट'], structuredFields: ['officialWebsiteUrl', 'officialApplicationUrl', 'officialPdfUrl'] },
      { id: 'conclusion', headingHi: 'निष्कर्ष एवं उपयोगी सलाह', headingEn: 'Conclusion', part: 3, required: true, keywords: ['निष्कर्ष', 'conclusion', 'अंतिम सलाह'] }
    ]
  },

  job: {
    profileType: 'job',
    labelHi: 'सरकारी नौकरी एवं भर्ती गाइड (Job)',
    labelEn: 'Government Job Recruitment Guide',
    targetMinWords: 2000,
    targetMaxWords: 3000,
    recommendedFaqMin: 5,
    recommendedFaqMax: 7,
    writingGuidanceHi:
      'भर्ती लेख में विभाग, विज्ञापन संख्या, कुल व श्रेणीवार पद, वेतनमान, आयु सीमा व छूट, शैक्षणिक योग्यता, शुल्क, चयन प्रक्रिया, परीक्षा पैटर्न/सिलेबस, दस्तावेज़, विस्तृत आवेदन चरण, Admit Card/Result/DV और सावधानियाँ शामिल करें।',
    sections: [
      { id: 'intro', headingHi: 'भर्ती का विस्तृत परिचय', headingEn: 'Recruitment Overview', part: 1, required: true, keywords: ['परिचय', 'overview', 'भर्ती विवरण', 'introduction'], structuredFields: ['shortSummaryHi', 'shortSummaryEn'] },
      { id: 'importance', headingHi: 'यह भर्ती क्यों महत्वपूर्ण है व विभाग का उद्देश्य', headingEn: 'Importance & Department Purpose', part: 1, required: true, keywords: ['महत्वपूर्ण', 'उद्देश्य', 'आयोग', 'विभाग', 'क्यों'] },
      { id: 'vacancies', headingHi: 'कुल पद, Post Details एवं Category Wise रिक्तियां', headingEn: 'Vacancy & Post Details', part: 1, required: true, keywords: ['कुल पद', 'रिक्ति', 'vacancy', 'श्रेणीवार', 'post detail', 'ur', 'ews', 'obc'], structuredFields: ['totalVacancies'] },
      { id: 'salary', headingHi: 'वेतनमान (Salary / Pay Scale) एवं भत्ते', headingEn: 'Salary & Pay Scale', part: 1, required: true, keywords: ['वेतन', 'pay scale', 'salary', 'भत्ते', 'पे मैट्रिक्स'], structuredFields: ['salaryPayScale'] },
      { id: 'eligibility', headingHi: 'पूरी Eligibility Criteria व शैक्षणिक योग्यता', headingEn: 'Eligibility & Qualification', part: 1, required: true, keywords: ['पात्रता', 'योग्यता', 'eligibility', 'शैक्षणिक', 'qualification'], structuredFields: ['eligibility'] },
      { id: 'age_limit', headingHi: 'आयु सीमा एवं आरक्षित वर्ग को छूट', headingEn: 'Age Limit & Relaxation', part: 1, required: true, keywords: ['आयु', 'age limit', 'उम्र', 'छूट', 'relaxation'], structuredFields: ['ageLimit'] },
      { id: 'dates_fee', headingHi: 'महत्वपूर्ण तिथियां एवं श्रेणीवार आवेदन शुल्क', headingEn: 'Dates & Application Fee', part: 1, required: true, keywords: ['तिथि', 'अंतिम तिथि', 'शुल्क', 'application fee', 'exam date'], structuredFields: ['applicationStartDate', 'applicationLastDate', 'applicationFee'] },
      { id: 'selection_pattern', headingHi: 'चयन प्रक्रिया, परीक्षा पैटर्न एवं सिलेबस', headingEn: 'Selection Process, Pattern & Syllabus', part: 2, required: true, keywords: ['चयन प्रक्रिया', 'selection', 'परीक्षा पैटर्न', 'सिलेबस', 'syllabus', 'exam pattern', 'written'], structuredFields: ['selectionProcess'] },
      { id: 'documents', headingHi: 'जरूरी दस्तावेज़ व Photo/Signature गाइडलाइन', headingEn: 'Required Documents', part: 2, required: true, keywords: ['दस्तावेज', 'दस्तावेज़', 'documents', 'photo', 'signature', 'प्रमाणपत्र'], structuredFields: ['requiredDocuments'] },
      { id: 'before_apply', headingHi: 'आवेदन शुरू करने से पहले जरूरी तैयारी', headingEn: 'Pre-Application Checklist', part: 2, required: true, keywords: ['तैयारी', 'पहले', 'checklist', 'मोबाइल', 'ईमेल', 'otr'] },
      { id: 'how_to_apply', headingHi: 'Step-by-Step ऑनलाइन आवेदन प्रक्रिया', headingEn: 'Detailed How to Apply', part: 2, required: true, keywords: ['आवेदन कैसे', 'how to apply', 'step 1', 'चरण 1', 'ऑनलाइन आवेदन'], structuredFields: ['howToApply'] },
      { id: 'post_apply', headingHi: 'आवेदन के बाद प्रक्रिया (Admit Card, Exam, Result, DV)', headingEn: 'Post-Apply Stages', part: 3, required: true, keywords: ['आवेदन के बाद', 'एडमिट कार्ड', 'admit card', 'dv', 'दस्तावेज सत्यापन', 'मेरिट', 'result'] },
      { id: 'correction_reject', headingHi: 'Correction नियम व Form Reject होने के सामान्य कारण', headingEn: 'Correction & Rejection Causes', part: 3, required: true, keywords: ['correction', 'सुधार', 'reject', 'त्रुटि', 'गलती', 'रद्द'] },
      { id: 'troubleshoot', headingHi: 'भुगतान, Login या Portal समस्याओं का समाधान', headingEn: 'Troubleshooting', part: 3, required: false, keywords: ['समस्या', 'समाधान', 'otp', 'payment fail', 'login', 'troubleshooting'] },
      { id: 'precautions', headingHi: 'जरूरी सावधानियाँ एवं फर्जी नोटिस से बचाव', headingEn: 'Precautions & Safety', part: 3, required: true, keywords: ['सावधान', 'फर्जी', 'अफवाह', 'आधिकारिक pdf', 'नोटिफिकेशन'] },
      { id: 'official_links', headingHi: 'आधिकारिक लिंक एवं अधिसूचना स्रोत', headingEn: 'Official Links', part: 3, required: true, keywords: ['आधिकारिक', 'official', 'नोटिफिकेशन pdf', 'वेबसाइट'], structuredFields: ['officialWebsiteUrl', 'officialApplicationUrl', 'officialPdfUrl'] },
      { id: 'conclusion', headingHi: 'निष्कर्ष एवं उम्मीदवारों को सलाह', headingEn: 'Conclusion', part: 3, required: true, keywords: ['निष्कर्ष', 'conclusion', 'अंतिम सलाह'] }
    ]
  },

  scheme: {
    profileType: 'scheme',
    labelHi: 'सरकारी योजना गाइड (Scheme)',
    labelEn: 'Government Scheme Guide',
    targetMinWords: 2000,
    targetMaxWords: 2800,
    recommendedFaqMin: 5,
    recommendedFaqMax: 7,
    writingGuidanceHi:
      'सरकारी योजना लेख में योजना का उद्देश्य, लागू राज्य/क्षेत्र, लाभार्थी पात्रता, मिलने वाली राशि व किस्त/DBT विवरण, आवश्यक दस्तावेज़, आवेदन चरण, सत्यापन, लाभार्थी सूची/स्टेटस, शिकायत निवारण व सावधानियाँ विस्तार से लिखें।',
    sections: [
      { id: 'intro', headingHi: 'योजना का विस्तृत परिचय', headingEn: 'Scheme Overview', part: 1, required: true, keywords: ['परिचय', 'overview', 'introduction', 'योजना के बारे'], structuredFields: ['shortSummaryHi', 'shortSummaryEn'] },
      { id: 'purpose', headingHi: 'योजना का उद्देश्य और यह क्यों महत्वपूर्ण है?', headingEn: 'Purpose & Importance', part: 1, required: true, keywords: ['उद्देश्य', 'महत्वपूर्ण', 'क्यों', 'purpose', 'लक्ष्य'] },
      { id: 'scope', headingHi: 'किस राज्य / क्षेत्र के लिए लागू है?', headingEn: 'State / Region Coverage', part: 1, required: true, keywords: ['राज्य', 'बिहार', 'क्षेत्र', 'लागू', 'scope', 'ग्रामीण', 'शहरी'] },
      { id: 'eligibility', headingHi: 'कौन आवेदन कर सकता है व अपात्रता नियम', headingEn: 'Eligibility & Exclusions', part: 1, required: true, keywords: ['पात्रता', 'योग्यता', 'eligibility', 'अपात्र', 'आय सीमा', 'कौन आवेदन'], structuredFields: ['eligibility'] },
      { id: 'benefits', headingHi: 'लाभ, वित्तीय सहायता राशि और DBT भुगतान तरीका', headingEn: 'Benefits, Amount & DBT Mode', part: 1, required: true, keywords: ['लाभ', 'राशि', 'अनुदान', 'किस्त', 'dbt', 'benefit', 'payment'], structuredFields: ['totalVacancies', 'salaryPayScale'] },
      { id: 'dates_fee', headingHi: 'महत्वपूर्ण तिथियां एवं आवेदन शुल्क', headingEn: 'Dates & Application Fee', part: 1, required: false, keywords: ['तिथि', 'अंतिम तिथि', 'शुल्क', 'fee', 'dates'], structuredFields: ['applicationStartDate', 'applicationLastDate'] },
      { id: 'documents', headingHi: 'आवश्यक दस्तावेज़ सूची', headingEn: 'Required Documents', part: 2, required: true, keywords: ['दस्तावेज', 'दस्तावेज़', 'documents', 'आधार', 'बैंक पासबुक'], structuredFields: ['requiredDocuments'] },
      { id: 'before_apply', headingHi: 'आवेदन से पहले जरूरी तैयारी (e-KYC / Aadhaar-Bank Link)', headingEn: 'Pre-Application Preparation', part: 2, required: true, keywords: ['तैयारी', 'पहले', 'ekyc', 'e-kyc', 'सीडेड', 'npci'] },
      { id: 'how_to_apply', headingHi: 'Step-by-Step आवेदन प्रक्रिया (Online / Offline)', headingEn: 'Step-by-Step How to Apply', part: 2, required: true, keywords: ['आवेदन कैसे', 'how to apply', 'step 1', 'चरण 1', 'ऑनलाइन आवेदन'], structuredFields: ['howToApply'] },
      { id: 'verification', headingHi: 'आवेदन के बाद Verification एवं मंजूरी प्रक्रिया', headingEn: 'Verification Process', part: 2, required: true, keywords: ['सत्यापन', 'verification', 'मंजूरी', 'जांच', 'प्रखंड', 'जिला'] },
      { id: 'status_payment', headingHi: 'Application Status, Beneficiary List व Payment Check', headingEn: 'Status & Payment Tracking', part: 3, required: true, keywords: ['status', 'स्थिति', 'beneficiary', 'लाभार्थी सूची', 'payment', 'भुगतान'] },
      { id: 'correction_reject', headingHi: 'Correction, Objection एवं आवेदन Reject होने के कारण', headingEn: 'Correction & Rejection Reasons', part: 3, required: true, keywords: ['correction', 'सुधार', 'reject', 'गलती', 'अस्वीकार', 'त्रुटि'] },
      { id: 'grievance', headingHi: 'हेल्पलाइन व शिकायत निवारण (Grievance)', headingEn: 'Helpline & Grievance Redressal', part: 3, required: false, keywords: ['हेल्पलाइन', 'शिकायत', 'grievance', 'सहायता', 'संपर्क'] },
      { id: 'precautions', headingHi: 'जरूरी सावधानियाँ एवं फर्जी लिंक से बचाव', headingEn: 'Precautions & Safety', part: 3, required: true, keywords: ['सावधान', 'दलाल', 'फर्जी', 'धोखाधड़ी', 'केवल आधिकारिक'] },
      { id: 'official_links', headingHi: 'आधिकारिक पोर्टल और लिंक', headingEn: 'Official Links', part: 3, required: true, keywords: ['आधिकारिक', 'official', 'पोर्टल', 'वेबसाइट'], structuredFields: ['officialWebsiteUrl', 'officialApplicationUrl', 'officialPdfUrl'] },
      { id: 'conclusion', headingHi: 'निष्कर्ष एवं अंतिम सलाह', headingEn: 'Conclusion', part: 3, required: true, keywords: ['निष्कर्ष', 'conclusion', 'अंतिम सलाह'] }
    ]
  },

  admission: {
    profileType: 'admission',
    labelHi: 'एडमिशन एवं शिक्षा गाइड (Admission / Education)',
    labelEn: 'Admission & Education Guide',
    targetMinWords: 1800,
    targetMaxWords: 2500,
    recommendedFaqMin: 5,
    recommendedFaqMax: 7,
    writingGuidanceHi:
      'एडमिशन व शिक्षा लेख में कोर्स/सत्र, विश्वविद्यालय/बोर्ड, कुल सीटें, पात्रता, शुल्क, तिथियां, आवश्यक दस्तावेज़, प्रवेश परीक्षा/काउंसलिंग/मेरिट लिस्ट, कॉलेज रिपोर्टिंग, सुधार प्रक्रिया और आधिकारिक लिंक शामिल करें।',
    sections: [
      { id: 'intro', headingHi: 'एडमिशन / शिक्षा अपडेट का विस्तृत परिचय', headingEn: 'Detailed Overview', part: 1, required: true, keywords: ['परिचय', 'overview', 'introduction'], structuredFields: ['shortSummaryHi', 'shortSummaryEn'] },
      { id: 'course_scope', headingHi: 'कोर्स, सत्र, विश्वविद्यालय / बोर्ड एवं सीट विवरण', headingEn: 'Course, Session & Seats', part: 1, required: true, keywords: ['कोर्स', 'सत्र', 'सीट', 'विश्वविद्यालय', 'बोर्ड', 'session', 'seat'] },
      { id: 'eligibility', headingHi: 'शैक्षणिक योग्यता एवं पात्रता मानदंड', headingEn: 'Eligibility Criteria', part: 1, required: true, keywords: ['पात्रता', 'योग्यता', 'eligibility', 'अंक', 'उत्तीर्ण'], structuredFields: ['eligibility'] },
      { id: 'dates_fee', headingHi: 'महत्वपूर्ण तिथियां एवं आवेदन / काउंसलिंग शुल्क', headingEn: 'Important Dates & Fee', part: 1, required: true, keywords: ['तिथि', 'अंतिम तिथि', 'शुल्क', 'fee', 'dates', 'काउंसलिंग'], structuredFields: ['applicationStartDate', 'applicationLastDate'] },
      { id: 'documents', headingHi: 'आवेदन एवं कॉलेज रिपोर्टिंग के लिए जरूरी दस्तावेज़', headingEn: 'Required Documents', part: 2, required: true, keywords: ['दस्तावेज', 'दस्तावेज़', 'documents', 'clc', 'marksheet', 'मार्कशीट'], structuredFields: ['requiredDocuments'] },
      { id: 'before_apply', headingHi: 'आवेदन से पहले जरूरी तैयारी', headingEn: 'Pre-Application Preparation', part: 2, required: false, keywords: ['तैयारी', 'पहले', 'कॉलेज विकल्प', 'choice filling'] },
      { id: 'how_to_apply', headingHi: 'Step-by-Step ऑनलाइन आवेदन प्रक्रिया', headingEn: 'How to Apply Steps', part: 2, required: true, keywords: ['आवेदन कैसे', 'how to apply', 'step 1', 'चरण 1'], structuredFields: ['howToApply'] },
      { id: 'merit_counselling', headingHi: 'प्रवेश परीक्षा / Merit List / Counselling प्रक्रिया', headingEn: 'Merit List & Counselling', part: 2, required: true, keywords: ['मेरिट', 'merit list', 'counselling', 'काउंसलिंग', 'प्रवेश परीक्षा', 'selection'], structuredFields: ['selectionProcess'] },
      { id: 'post_admission', headingHi: 'Admission के बाद कॉलेज रिपोर्टिंग व सत्यापन', headingEn: 'Post-Admission Reporting', part: 3, required: true, keywords: ['रिपोर्टिंग', 'कॉलेज', 'नामांकन', 'सत्यापन', 'आगे की प्रक्रिया', 'slide up'] },
      { id: 'correction_mistakes', headingHi: 'Correction प्रक्रिया एवं आम गलतियाँ', headingEn: 'Correction & Common Mistakes', part: 3, required: true, keywords: ['correction', 'सुधार', 'गलती', 'त्रुटि', 'सावधान'] },
      { id: 'official_links', headingHi: 'आधिकारिक पोर्टल और प्रॉस्पेक्टस लिंक', headingEn: 'Official Links', part: 3, required: true, keywords: ['आधिकारिक', 'official', 'प्रॉस्पेक्टस', 'वेबसाइट'], structuredFields: ['officialWebsiteUrl', 'officialApplicationUrl', 'officialPdfUrl'] },
      { id: 'conclusion', headingHi: 'निष्कर्ष एवं छात्रों को सलाह', headingEn: 'Conclusion', part: 3, required: true, keywords: ['निष्कर्ष', 'conclusion', 'अंतिम सलाह'] }
    ]
  },

  exam_update: {
    profileType: 'exam_update',
    labelHi: 'एडमिट कार्ड / रिजल्ट / उत्तर कुंजी गाइड',
    labelEn: 'Exam Update (Admit Card / Result / Answer Key)',
    targetMinWords: 1800,
    targetMaxWords: 2500,
    recommendedFaqMin: 5,
    recommendedFaqMax: 7,
    writingGuidanceHi:
      'परीक्षा अपडेट लेख में सूचना का महत्व, जारी होने की तिथि, परीक्षा विवरण, डाउनलोड/चेक करने के Step-by-Step चरण, जरूरी क्रेडेंशियल, त्रुटि सुधार/आपत्ति प्रक्रिया, आगे के चरण (DV/PET/Interview) व सावधानियाँ लिखें।',
    sections: [
      { id: 'intro', headingHi: 'ताज़ा अपडेट का विस्तृत परिचय', headingEn: 'Detailed Update Overview', part: 1, required: true, keywords: ['परिचय', 'overview', 'अपडेट', 'जारी'], structuredFields: ['shortSummaryHi', 'shortSummaryEn'] },
      { id: 'importance', headingHi: 'यह नोटिस क्यों महत्वपूर्ण है व मुख्य विवरण', headingEn: 'Key Notice Details', part: 1, required: true, keywords: ['महत्वपूर्ण', 'विवरण', 'नोटिस', 'आयोग', 'बोर्ड', 'सूचना संख्या'] },
      { id: 'dates', headingHi: 'महत्वपूर्ण तिथियां एवं परीक्षा कार्यक्रम', headingEn: 'Dates & Exam Schedule', part: 1, required: true, keywords: ['तिथि', 'परीक्षा तिथि', 'exam date', 'release date', 'आपत्ति'], structuredFields: ['examDate', 'admitCardDate', 'resultDate'] },
      { id: 'credentials_docs', headingHi: 'डाउनलोड / DV के लिए आवश्यक विवरण व दस्तावेज़', headingEn: 'Credentials & Documents', part: 2, required: true, keywords: ['रोल नंबर', 'roll number', 'दस्तावेज', 'दस्तावेज़', 'registration', 'dob'], structuredFields: ['requiredDocuments'] },
      { id: 'how_to_apply', headingHi: 'Step-by-Step डाउनलोड / चेक प्रक्रिया', headingEn: 'How to Download / Check', part: 2, required: true, keywords: ['कैसे डाउनलोड', 'कैसे चेक', 'how to download', 'step 1', 'चरण 1'], structuredFields: ['howToApply'] },
      { id: 'details_check', headingHi: 'Admit Card / Result में क्या-क्या जानकारी जाँचें', headingEn: 'Details to Verify', part: 2, required: true, keywords: ['जांच', 'जाँच', 'विवरण मिलाएं', 'नाम', 'फोटो', 'केंद्र', 'cut off'] },
      { id: 'objection_correction', headingHi: 'त्रुटि सुधार / Answer Key आपत्ति प्रक्रिया', headingEn: 'Correction / Objection Process', part: 3, required: true, keywords: ['आपत्ति', 'objection', 'सुधार', 'correction', 'त्रुटि', 'गलती'] },
      { id: 'next_stage', headingHi: 'आगे की प्रक्रिया (Exam / PET / DV / Merit)', headingEn: 'Next Stage Process', part: 3, required: true, keywords: ['आगे की प्रक्रिया', 'dv', 'pet', 'interview', 'दस्तावेज सत्यापन', 'मेरिट'], structuredFields: ['selectionProcess'] },
      { id: 'precautions', headingHi: 'परीक्षा केंद्र / डाउनलोड संबंधी जरूरी सावधानियाँ', headingEn: 'Important Instructions & Precautions', part: 3, required: true, keywords: ['सावधान', 'निर्देश', 'फर्जी', 'अंतिम तिथि', 'आधिकारिक'] },
      { id: 'official_links', headingHi: 'सीधा आधिकारिक डाउनलोड लिंक', headingEn: 'Official Links', part: 3, required: true, keywords: ['आधिकारिक', 'official', 'लिंक', 'वेबसाइट'], structuredFields: ['officialWebsiteUrl', 'officialApplicationUrl', 'officialPdfUrl'] },
      { id: 'conclusion', headingHi: 'निष्कर्ष एवं उम्मीदवारों को सलाह', headingEn: 'Conclusion', part: 3, required: true, keywords: ['निष्कर्ष', 'conclusion', 'अंतिम सलाह'] }
    ]
  },

  service: {
    profileType: 'service',
    labelHi: 'ऑनलाइन सरकारी सेवा गाइड (Online Service)',
    labelEn: 'Online Government Service Guide',
    targetMinWords: 1800,
    targetMaxWords: 2500,
    recommendedFaqMin: 5,
    recommendedFaqMax: 7,
    writingGuidanceHi:
      'ऑनलाइन सेवा गाइड में सेवा का उद्देश्य व लाभ, कौन आवेदन कर सकता है, आधिकारिक शुल्क, आवश्यक दस्तावेज़, आवेदन से पहले तैयारी, विस्तृत Step-by-Step पोर्टल प्रक्रिया, Status/Download, आम गलतियाँ और सुरक्षा सावधानियाँ शामिल करें।',
    sections: [
      { id: 'intro', headingHi: 'ऑनलाइन सेवा का विस्तृत परिचय', headingEn: 'Service Overview', part: 1, required: true, keywords: ['परिचय', 'overview', 'introduction', 'सेवा'], structuredFields: ['shortSummaryHi', 'shortSummaryEn'] },
      { id: 'purpose', headingHi: 'सेवा का उद्देश्य, महत्व और लाभ', headingEn: 'Purpose & Benefits', part: 1, required: true, keywords: ['उद्देश्य', 'महत्व', 'लाभ', 'क्यों', 'purpose'] },
      { id: 'scope', headingHi: 'कहाँ और किसके लिए लागू है?', headingEn: 'Scope & Applicability', part: 1, required: true, keywords: ['राज्य', 'बिहार', 'भारत', 'लागू', 'क्षेत्र'] },
      { id: 'eligibility', headingHi: 'कौन-कौन आवेदन कर सकता है (Eligibility)', headingEn: 'Eligibility', part: 1, required: true, keywords: ['पात्रता', 'कौन आवेदन', 'eligibility', 'योग्यता'], structuredFields: ['eligibility'] },
      { id: 'fee_time', headingHi: 'आधिकारिक सेवा शुल्क व प्रोसेसिंग समय', headingEn: 'Fee & Processing Time', part: 1, required: true, keywords: ['शुल्क', 'fee', 'समय', 'वैधता', 'processing'], structuredFields: ['applicationFee'] },
      { id: 'documents', headingHi: 'आवश्यक दस्तावेज़ व स्कैन साइज नियम', headingEn: 'Required Documents', part: 2, required: true, keywords: ['दस्तावेज', 'दस्तावेज़', 'documents', 'साइज', 'फोटो'], structuredFields: ['requiredDocuments'] },
      { id: 'before_apply', headingHi: 'आवेदन शुरू करने से पहले जरूरी तैयारी', headingEn: 'Pre-Application Preparation', part: 2, required: true, keywords: ['तैयारी', 'पहले', 'मोबाइल', 'otp', 'आधार'] },
      { id: 'how_to_apply', headingHi: 'Step-by-Step ऑनलाइन आवेदन / सुधार प्रक्रिया', headingEn: 'Detailed How to Apply', part: 2, required: true, keywords: ['आवेदन कैसे', 'how to apply', 'step 1', 'चरण 1', 'ऑनलाइन'], structuredFields: ['howToApply'] },
      { id: 'after_submit', headingHi: 'Submit के बाद रसीद, Status चेक एवं Certificate डाउनलोड', headingEn: 'Post-Submit, Status & Download', part: 3, required: true, keywords: ['submit', 'रसीद', 'status', 'स्थिति', 'डाउनलोड', 'certificate', 'card'] },
      { id: 'mistakes_correction', headingHi: 'Correction, Reject होने के कारण व आम गलतियाँ', headingEn: 'Correction & Common Mistakes', part: 3, required: true, keywords: ['गलती', 'correction', 'सुधार', 'reject', 'त्रुटि', 'समाधान'] },
      { id: 'troubleshoot', headingHi: 'OTP / Login / Portal समस्याओं का समाधान', headingEn: 'Troubleshooting', part: 3, required: false, keywords: ['otp', 'login', 'समस्या', 'समाधान', 'portal'] },
      { id: 'precautions', headingHi: 'जरूरी सुरक्षा सावधानियाँ व फर्जी साइट से बचाव', headingEn: 'Safety Precautions', part: 3, required: true, keywords: ['सावधान', 'फर्जी', 'सुरक्षा', 'केवल आधिकारिक', 'दलाल'] },
      { id: 'official_links', headingHi: 'आधिकारिक पोर्टल और डायरेक्ट लिंक', headingEn: 'Official Links', part: 3, required: true, keywords: ['आधिकारिक', 'official', 'पोर्टल', 'वेबसाइट'], structuredFields: ['officialWebsiteUrl', 'officialApplicationUrl', 'officialPdfUrl'] },
      { id: 'conclusion', headingHi: 'निष्कर्ष एवं उपयोगी सलाह', headingEn: 'Conclusion', part: 3, required: true, keywords: ['निष्कर्ष', 'conclusion', 'अंतिम सलाह'] }
    ]
  },

  general: {
    profileType: 'general',
    labelHi: 'सामान्य सरकारी अपडेट गाइड (General)',
    labelEn: 'General Government Update Guide',
    targetMinWords: 1200,
    targetMaxWords: 1800,
    recommendedFaqMin: 4,
    recommendedFaqMax: 6,
    writingGuidanceHi:
      'सामान्य सरकारी अपडेट को स्पष्ट, सरल हिंदी में विस्तृत गाइड की तरह लिखें — बिना दोहराव या अनावश्यक विस्तार के विषय का महत्व, पात्रता, लाभ, जरूरी दस्तावेज़, आवेदन प्रक्रिया, सावधानियाँ और आधिकारिक लिंक समझाएँ।',
    sections: [
      { id: 'intro', headingHi: 'अपडेट का विस्तृत परिचय', headingEn: 'Overview', part: 1, required: true, keywords: ['परिचय', 'overview', 'introduction'], structuredFields: ['shortSummaryHi', 'shortSummaryEn'] },
      { id: 'importance', headingHi: 'यह अपडेट क्यों महत्वपूर्ण है?', headingEn: 'Why Important', part: 1, required: true, keywords: ['महत्वपूर्ण', 'उद्देश्य', 'क्यों'] },
      { id: 'eligibility', headingHi: 'कौन प्रभावित / पात्र हैं', headingEn: 'Eligibility & Scope', part: 1, required: true, keywords: ['पात्रता', 'योग्यता', 'कौन', 'eligibility'], structuredFields: ['eligibility'] },
      { id: 'dates_benefits', headingHi: 'महत्वपूर्ण तिथियां, लाभ या मुख्य नियम', headingEn: 'Dates & Key Rules', part: 1, required: true, keywords: ['तिथि', 'लाभ', 'नियम', 'dates', 'fee'], structuredFields: ['applicationStartDate', 'applicationLastDate'] },
      { id: 'documents', headingHi: 'जरूरी दस्तावेज़', headingEn: 'Required Documents', part: 2, required: false, keywords: ['दस्तावेज', 'दस्तावेज़', 'documents'], structuredFields: ['requiredDocuments'] },
      { id: 'how_to_apply', headingHi: 'आवेदन / प्रक्रिया के चरण', headingEn: 'Process Steps', part: 2, required: true, keywords: ['प्रक्रिया', 'आवेदन कैसे', 'step 1', 'चरण 1', 'how to apply'], structuredFields: ['howToApply'] },
      { id: 'precautions', headingHi: 'जरूरी सावधानियाँ एवं आम गलतियाँ', headingEn: 'Precautions', part: 3, required: true, keywords: ['सावधान', 'गलती', 'नोटिस', 'सत्यापित'] },
      { id: 'official_links', headingHi: 'आधिकारिक स्रोत और लिंक', headingEn: 'Official Links', part: 3, required: true, keywords: ['आधिकारिक', 'official', 'वेबसाइट'], structuredFields: ['officialWebsiteUrl', 'officialApplicationUrl', 'officialPdfUrl'] },
      { id: 'conclusion', headingHi: 'निष्कर्ष एवं अंतिम सलाह', headingEn: 'Conclusion', part: 3, required: true, keywords: ['निष्कर्ष', 'conclusion', 'अंतिम सलाह'] }
    ]
  }
};

export function getTopicBlueprint(category?: string): TopicBlueprint {
  return TOPIC_BLUEPRINTS[getPostProfileType(category)];
}

/**
 * Counts words reliably across Hindi (Devanagari), English, and numbers.
 * Strips markdown symbols and HTML tags before counting.
 */
export function countArticleWords(rawText?: string | null): number {
  if (!rawText || typeof rawText !== 'string') return 0;
  const cleaned = rawText
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_>#|~:;-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 0;
  // Filter tokens that contain at least one letter/number/Devanagari char
  const tokens = cleaned
    .split(' ')
    .filter((tok) => /[\p{L}\p{N}\u0900-\u097F]/u.test(tok));
  return tokens.length;
}

export function countArticleChars(rawText?: string | null): number {
  if (!rawText || typeof rawText !== 'string') return 0;
  return rawText.replace(/\s+/g, ' ').trim().length;
}

export function getVerificationStatusBadge(
  post: Partial<CmsPost>
): { code: 'VERIFIED' | 'NEEDS REVIEW' | 'HOLD' | 'EXPIRED / CLOSED'; labelHi: string; colorClass: string } {
  const pub = post.publicationStatus;
  const ver = post.verificationStatus;

  if (pub === 'expired') {
    return {
      code: 'EXPIRED / CLOSED',
      labelHi: 'समाप्त / बंद',
      colorClass: 'bg-slate-200 text-slate-800 border-slate-300'
    };
  }
  if (pub === 'rejected' || pub === 'archived' || pub === 'unpublished') {
    return {
      code: 'HOLD',
      labelHi: 'होल्ड / अप्रकाशित',
      colorClass: 'bg-rose-50 text-rose-800 border-rose-200'
    };
  }
  if (ver === 'verified' && !post.sourceChangedFlag) {
    return {
      code: 'VERIFIED',
      labelHi: 'आधिकारिक स्रोत सत्यापित',
      colorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200'
    };
  }
  if (ver === 'needs_review' || post.sourceChangedFlag || pub === 'review_required') {
    return {
      code: 'NEEDS REVIEW',
      labelHi: 'समीक्षा आवश्यक',
      colorClass: 'bg-amber-50 text-amber-900 border-amber-300'
    };
  }
  return {
    code: 'HOLD',
    labelHi: 'सत्यापन लंबित',
    colorClass: 'bg-orange-50 text-orange-900 border-orange-200'
  };
}

export type ArticleLengthStatus = 'short' | 'partial' | 'good' | 'comprehensive';

export interface ArticleQualityReport {
  profileType: PostProfileType;
  profileLabelHi: string;
  profileLabelEn: string;
  wordCount: number;
  bodyWordCount: number;
  charCount: number;
  readingMinutes: number;
  targetMinWords: number;
  targetMaxWords: number;
  lengthStatus: ArticleLengthStatus;
  lengthLabelEn: string;
  lengthLabelHi: string;
  presentSections: ArticleSectionSpec[];
  missingSections: ArticleSectionSpec[];
  sectionCoveragePercent: number;
  faqCount: number;
  hasOfficialSource: boolean;
  hasOfficialLinks: boolean;
  placeholderCount: number;
  seoStatus: {
    score: number;
    label: 'Complete' | 'Good' | 'Needs Work' | 'Incomplete';
    issues: string[];
    faqSchemaReady: boolean;
  };
  verificationBadge: ReturnType<typeof getVerificationStatusBadge>;
}

function isFieldFilled(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return !isMissingConfirmationText(trimmed);
}

/**
 * Pure deterministic quality & SEO audit for an article draft or published post.
 * Never modifies data, never auto-fills facts, and works identically on client & server.
 */
export function analyzeArticleQuality(post: Partial<CmsPost>): ArticleQualityReport {
  const blueprint = getTopicBlueprint(post.category);

  const mainBody = (post.fullContentHi || post.fullContentEn || '').trim();
  const structuredTextParts = [
    post.titleHi || post.titleEn || '',
    post.shortSummaryHi || post.shortSummaryEn || '',
    mainBody,
    post.eligibility || '',
    post.ageLimit || '',
    post.applicationFee || '',
    post.requiredDocuments || '',
    post.selectionProcess || '',
    post.howToApply || '',
    post.importantInstructions || '',
    ...(Array.isArray(post.faqs) ? post.faqs.map((f) => `${f?.q || ''} ${f?.a || ''}`) : [])
  ];

  const combinedText = structuredTextParts
    .filter((s) => s && !isMissingConfirmationText(s))
    .join('\n\n');

  const bodyWordCount = countArticleWords(mainBody);
  const wordCount = countArticleWords(combinedText);
  const charCount = countArticleChars(combinedText);
  // Hindi readers average ~175-185 wpm comfortably on mobile/desktop guides
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 180));

  let lengthStatus: ArticleLengthStatus = 'short';
  let lengthLabelEn = 'Too Short';
  let lengthLabelHi = 'छोटा लेख — विस्तार आवश्यक';

  if (wordCount >= blueprint.targetMaxWords) {
    lengthStatus = 'comprehensive';
    lengthLabelEn = 'Comprehensive Guide';
    lengthLabelHi = 'विस्तृत पूर्ण गाइड';
  } else if (wordCount >= blueprint.targetMinWords) {
    lengthStatus = 'good';
    lengthLabelEn = 'Target Length Met';
    lengthLabelHi = 'उचित लंबाई पूर्ण';
  } else if (wordCount >= Math.round(blueprint.targetMinWords * 0.6)) {
    lengthStatus = 'partial';
    lengthLabelEn = 'Moderate — Can Expand';
    lengthLabelHi = 'मध्यम — और विस्तार संभव';
  }

  const lowerCombined = `${post.titleHi || ''}\n${post.shortSummaryHi || ''}\n${mainBody}\n${post.howToApply || ''}`.toLowerCase();

  const presentSections: ArticleSectionSpec[] = [];
  const missingSections: ArticleSectionSpec[] = [];

  for (const sec of blueprint.sections) {
    const coveredByStructured = Boolean(
      sec.structuredFields &&
        sec.structuredFields.some((fieldKey) => isFieldFilled(String(post[fieldKey] || '')))
    );
    const coveredByHeadingOrBody = sec.keywords.some((kw) => lowerCombined.includes(kw.toLowerCase()));
    if (coveredByStructured || coveredByHeadingOrBody) {
      presentSections.push(sec);
    } else if (sec.required) {
      missingSections.push(sec);
    }
  }

  const requiredTotal = presentSections.length + missingSections.length;
  const sectionCoveragePercent =
    requiredTotal > 0 ? Math.round((presentSections.length / requiredTotal) * 100) : 100;

  const validFaqs = Array.isArray(post.faqs)
    ? post.faqs.filter((f) => f && isFieldFilled(f.q) && isFieldFilled(f.a))
    : [];
  const faqCount = validFaqs.length;

  const hasOfficialSource = Boolean(
    post.officialSourceUrl && /^https?:\/\//i.test(post.officialSourceUrl.trim())
  );
  const hasOfficialLinks = Boolean(
    (post.officialApplicationUrl && /^https?:\/\//i.test(post.officialApplicationUrl.trim())) ||
      (post.officialWebsiteUrl && /^https?:\/\//i.test(post.officialWebsiteUrl.trim())) ||
      (post.officialPdfUrl && /^https?:\/\//i.test(post.officialPdfUrl.trim()))
  );

  const placeholderMatches = `${mainBody}\n${post.eligibility || ''}\n${post.applicationFee || ''}\n${post.applicationLastDate || ''}\n${post.howToApply || ''}`.match(
    new RegExp(MISSING_CONFIRMATION_HI.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')
  );
  const placeholderCount = placeholderMatches ? placeholderMatches.length : 0;

  // SEO Score (0..100)
  const seoIssues: string[] = [];
  let seoScore = 0;

  if (post.seoTitle?.trim() && post.seoTitle.trim().length >= 25) seoScore += 18;
  else seoIssues.push('Missing/Short SEO Title');

  if (post.seoDescription?.trim() && post.seoDescription.trim().length >= 70) seoScore += 18;
  else seoIssues.push('Missing/Short Meta Description');

  if (post.slug?.trim() && /^[a-z0-9-]+$/.test(post.slug.trim())) seoScore += 12;
  else seoIssues.push('Invalid/Missing Slug');

  if (post.focusKeywords?.trim()) seoScore += 12;
  else seoIssues.push('Missing Keywords');

  if (Array.isArray(post.tags) && post.tags.length >= 2) seoScore += 8;
  else seoIssues.push('Add Tags (2+)');

  if (!post.featuredImageUrl || post.imageAltText?.trim()) seoScore += 10;
  else seoIssues.push('Missing Image ALT');

  if (/^##\s+/m.test(mainBody)) seoScore += 10;
  else seoIssues.push('Add H2 Headings');

  if (hasOfficialSource) seoScore += 6;
  else seoIssues.push('Missing Official Source');

  if (faqCount >= 3) seoScore += 6;
  else seoIssues.push('Add 3+ FAQs for Schema');

  const seoLabel: ArticleQualityReport['seoStatus']['label'] =
    seoScore >= 88
      ? 'Complete'
      : seoScore >= 70
      ? 'Good'
      : seoScore >= 45
      ? 'Needs Work'
      : 'Incomplete';

  return {
    profileType: blueprint.profileType,
    profileLabelHi: blueprint.labelHi,
    profileLabelEn: blueprint.labelEn,
    wordCount,
    bodyWordCount,
    charCount,
    readingMinutes,
    targetMinWords: blueprint.targetMinWords,
    targetMaxWords: blueprint.targetMaxWords,
    lengthStatus,
    lengthLabelEn,
    lengthLabelHi,
    presentSections,
    missingSections,
    sectionCoveragePercent,
    faqCount,
    hasOfficialSource,
    hasOfficialLinks,
    placeholderCount,
    seoStatus: {
      score: Math.min(100, seoScore),
      label: seoLabel,
      issues: seoIssues,
      faqSchemaReady: faqCount > 0
    },
    verificationBadge: getVerificationStatusBadge(post)
  };
}

function normalizeHeadingForCompare(headingLine: string): string {
  return headingLine
    .replace(/^#{1,4}\s+/, '')
    .replace(/[*_`()\[\]:!?।,\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function splitIntoMarkdownSections(md: string): { heading: string; key: string; block: string }[] {
  const clean = md.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  const lines = clean.split('\n');
  const sections: { heading: string; key: string; lines: string[] }[] = [];
  let current: { heading: string; key: string; lines: string[] } | null = null;

  for (const line of lines) {
    if (/^##\s+/.test(line.trim())) {
      if (current) sections.push(current);
      current = {
        heading: line.trim(),
        key: normalizeHeadingForCompare(line.trim()),
        lines: [line]
      };
    } else if (current) {
      current.lines.push(line);
    } else {
      current = {
        heading: '',
        key: '__preamble__',
        lines: [line]
      };
    }
  }
  if (current) sections.push(current);
  return sections.map((s) => ({
    heading: s.heading,
    key: s.key,
    block: s.lines.join('\n').trim()
  }));
}

/**
 * Safely merges a newly generated continuation part onto existing article markdown.
 * - NEVER deletes or overwrites already generated/edited content.
 * - Skips sections whose exact H2 heading already exists (preventing duplicate bloat).
 * - Preserves natural vertical reading order (if a "निष्कर्ष" conclusion exists at the end,
 *   new non-conclusion sections are inserted right BEFORE the conclusion).
 */
export function mergeArticleParts(existingMarkdown: string, newPartMarkdown: string): {
  merged: string;
  addedSectionsCount: number;
  skippedDuplicateCount: number;
} {
  const base = (existingMarkdown || '').trim();
  const addition = (newPartMarkdown || '').trim();
  if (!addition) {
    return { merged: base, addedSectionsCount: 0, skippedDuplicateCount: 0 };
  }
  if (!base) {
    const added = splitIntoMarkdownSections(addition).length || 1;
    return { merged: addition, addedSectionsCount: added, skippedDuplicateCount: 0 };
  }

  const existingSections = splitIntoMarkdownSections(base);
  const incomingSections = splitIntoMarkdownSections(addition);

  const existingKeys = new Set(existingSections.map((s) => s.key).filter(Boolean));
  const newUniqueBlocks: string[] = [];
  let skippedDuplicateCount = 0;

  for (const inc of incomingSections) {
    if (inc.key !== '__preamble__' && existingKeys.has(inc.key)) {
      skippedDuplicateCount += 1;
      continue;
    }
    if (inc.key === '__preamble__' && base.includes(inc.block.slice(0, 80))) {
      skippedDuplicateCount += 1;
      continue;
    }
    existingKeys.add(inc.key);
    newUniqueBlocks.push(inc.block);
  }

  if (newUniqueBlocks.length === 0) {
    return { merged: base, addedSectionsCount: 0, skippedDuplicateCount };
  }

  const conclusionIdx = existingSections.findIndex(
    (s) =>
      s.key.includes('निष्कर्ष') ||
      s.key.includes('conclusion') ||
      s.key.includes('अंतिम सलाह')
  );

  let mergedBlocks: string[];
  if (conclusionIdx >= 0) {
    const beforeConclusion = existingSections.slice(0, conclusionIdx).map((s) => s.block);
    const conclusionAndAfter = existingSections.slice(conclusionIdx).map((s) => s.block);
    const incomingConclusionBlocks = newUniqueBlocks.filter((b) => {
      const firstLine = normalizeHeadingForCompare(b.split('\n')[0] || '');
      return firstLine.includes('निष्कर्ष') || firstLine.includes('conclusion');
    });
    const incomingBodyBlocks = newUniqueBlocks.filter((b) => !incomingConclusionBlocks.includes(b));
    mergedBlocks = [...beforeConclusion, ...incomingBodyBlocks, ...conclusionAndAfter];
  } else {
    mergedBlocks = [...existingSections.map((s) => s.block), ...newUniqueBlocks];
  }

  return {
    merged: mergedBlocks.filter(Boolean).join('\n\n'),
    addedSectionsCount: newUniqueBlocks.length,
    skippedDuplicateCount
  };
}

export function mergeUniqueFaqs(
  existingFaqs: Array<{ q: string; a: string }>,
  newFaqs: Array<{ q: string; a: string }>,
  maxItems = 12
): Array<{ q: string; a: string }> {
  const seen = new Set<string>();
  const merged: Array<{ q: string; a: string }> = [];

  for (const item of [...(existingFaqs || []), ...(newFaqs || [])]) {
    const q = (item?.q || '').trim();
    const a = (item?.a || '').trim();
    if (!q || !a) continue;
    const norm = q.toLowerCase().replace(/[?।!.,\s]+/g, ' ').trim();
    if (seen.has(norm)) continue;
    seen.add(norm);
    merged.push({ q, a });
    if (merged.length >= maxItems) break;
  }

  return merged;
}

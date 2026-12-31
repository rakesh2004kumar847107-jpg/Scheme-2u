import { CmsPost } from '../types/cms';
import {
  detectLinkTopicKind,
  getTopicLinkLabels,
  type LinkTopicDetectionInput
} from './linkRelevance';

export const MISSING_CONFIRMATION_HI = 'अभी आधिकारिक पुष्टि उपलब्ध नहीं है।';
export const MISSING_CONFIRMATION_EN = 'Official confirmation not available';

export type PostProfileType =
  | 'scholarship'
  | 'job'
  | 'exam_update'
  | 'scheme'
  | 'admission'
  | 'service'
  | 'general';

export interface FieldConfig {
  showByDefault: boolean;
  important: boolean;
  labelEn: string;
  labelHi: string;
  placeholderEn?: string;
  placeholderHi?: string;
}

export interface PostContentProfile {
  type: PostProfileType;
  badgeEn: string;
  badgeHi: string;
  descriptionEn: string;
  descriptionHi: string;
  fields: {
    postName: FieldConfig;
    advertisementNumber: FieldConfig;
    totalVacancies: FieldConfig;
    salaryPayScale: FieldConfig;
    applicationStartDate: FieldConfig;
    applicationLastDate: FieldConfig;
    examDate: FieldConfig;
    admitCardDate: FieldConfig;
    resultDate: FieldConfig;
    eligibility: FieldConfig;
    ageLimit: FieldConfig;
    applicationFee: FieldConfig;
    requiredDocuments: FieldConfig;
    selectionProcess: FieldConfig;
    howToApply: FieldConfig;
    officialApplicationUrl: FieldConfig;
    officialPdfUrl: FieldConfig;
    officialWebsiteUrl: FieldConfig;
  };
}

const SCHOLARSHIP_CATEGORIES = new Set([
  'scholarships',
  'pms-scholarship',
  'nsp-scholarship',
  'kanya-utthan'
]);

const JOB_CATEGORIES = new Set([
  'jobs',
  'latest-jobs',
  'bihar-jobs',
  'central-jobs'
]);

const EXAM_UPDATE_CATEGORIES = new Set([
  'admit-card',
  'results',
  'answer-key'
]);

const SCHEME_CATEGORIES = new Set([
  'schemes',
  'bihar-yojana',
  'agriculture',
  'farmer-schemes'
]);

const ADMISSION_CATEGORIES = new Set([
  'admission',
  'education',
  'bihar-board',
  'university',
  'lnmu',
  'deled'
]);

const SERVICE_CATEGORIES = new Set([
  'services',
  'aadhaar',
  'pan-card',
  'voter-id',
  'ration-card',
  'ayushman-bharat',
  'rtps',
  'e-shram'
]);

export function getPostProfileType(category?: string): PostProfileType {
  const cat = (category || '').toLowerCase().trim();
  if (SCHOLARSHIP_CATEGORIES.has(cat)) return 'scholarship';
  if (JOB_CATEGORIES.has(cat)) return 'job';
  if (EXAM_UPDATE_CATEGORIES.has(cat)) return 'exam_update';
  if (SCHEME_CATEGORIES.has(cat)) return 'scheme';
  if (ADMISSION_CATEGORIES.has(cat)) return 'admission';
  if (SERVICE_CATEGORIES.has(cat)) return 'service';
  return 'general';
}

export function getPostContentProfile(
  category?: string,
  context?: Omit<LinkTopicDetectionInput, 'category'>
): PostContentProfile {
  const type = getPostProfileType(category);
  const detectedTopic = context
    ? detectLinkTopicKind({ ...context, category })
    : null;
  const catLower = (category || '').toLowerCase().trim();
  const isStrictAdmissionCategory =
    catLower === 'admission' || catLower === 'deled';

  const applyTopicLinkOverrides = (profile: PostContentProfile): PostContentProfile => {
    if (
      detectedTopic &&
      (detectedTopic === 'model_paper' ||
        detectedTopic === 'admit_card' ||
        detectedTopic === 'result' ||
        detectedTopic === 'answer_key')
    ) {
      const lbl = getTopicLinkLabels(detectedTopic);
      return {
        ...profile,
        badgeEn:
          detectedTopic === 'model_paper'
            ? 'Model Paper'
            : detectedTopic === 'admit_card'
            ? 'Admit Card'
            : detectedTopic === 'result'
            ? 'Result'
            : 'Answer Key',
        badgeHi:
          detectedTopic === 'model_paper'
            ? 'मॉडल पेपर'
            : detectedTopic === 'admit_card'
            ? 'एडमिट कार्ड'
            : detectedTopic === 'result'
            ? 'रिजल्ट'
            : 'उत्तर कुंजी',
        fields: {
          ...profile.fields,
          officialApplicationUrl: {
            ...profile.fields.officialApplicationUrl,
            labelEn: lbl.primaryEn,
            labelHi: lbl.primaryHi
          },
          officialPdfUrl: {
            ...profile.fields.officialPdfUrl,
            labelEn: lbl.pdfEn,
            labelHi: lbl.pdfHi
          },
          officialWebsiteUrl: {
            ...profile.fields.officialWebsiteUrl,
            labelEn: lbl.websiteEn,
            labelHi: lbl.websiteHi
          }
        }
      };
    }

    // Never force "Admission" labels onto general education / bihar-board / university posts
    if (profile.type === 'admission' && !isStrictAdmissionCategory && detectedTopic !== 'admission') {
      const neutral = getTopicLinkLabels('education');
      return {
        ...profile,
        fields: {
          ...profile.fields,
          officialApplicationUrl: {
            ...profile.fields.officialApplicationUrl,
            labelEn: neutral.primaryEn,
            labelHi: neutral.primaryHi
          },
          officialPdfUrl: {
            ...profile.fields.officialPdfUrl,
            labelEn: neutral.pdfEn,
            labelHi: neutral.pdfHi
          },
          officialWebsiteUrl: {
            ...profile.fields.officialWebsiteUrl,
            labelEn: neutral.websiteEn,
            labelHi: neutral.websiteHi
          }
        }
      };
    }

    return profile;
  };

  switch (type) {
    case 'scholarship':
      return {
        type: 'scholarship',
        badgeEn: 'Scholarship Guide',
        badgeHi: 'छात्रवृत्ति गाइड',
        descriptionEn: 'Covers amount, Fresh/Renewal details, income limit, academic requirements, institute verification, documents, payment process, and official links.',
        descriptionHi: 'राशि, Fresh/Renewal, आय सीमा, शैक्षणिक योग्यता, संस्थान सत्यापन, दस्तावेज, भुगतान प्रक्रिया और आधिकारिक लिंक।',
        fields: {
          postName: { showByDefault: true, important: false, labelEn: 'Scholarship Scheme / Type (EN)', labelHi: 'छात्रवृत्ति योजना / प्रकार (Fresh / Renewal)', placeholderEn: 'e.g., Fresh & Renewal Post Matric Scholarship' },
          advertisementNumber: { showByDefault: true, important: false, labelEn: 'Session / Notice Number', labelHi: 'सत्र / सूचना संख्या', placeholderEn: 'e.g., Session 2026-27' },
          totalVacancies: { showByDefault: true, important: true, labelEn: 'Scholarship Amount / Benefit', labelHi: 'छात्रवृत्ति राशि / लाभ', placeholderEn: 'Only verified amount (leave blank if unconfirmed)' },
          salaryPayScale: { showByDefault: true, important: false, labelEn: 'Payment Mode / DBT / Installments', labelHi: 'भुगतान का तरीका / DBT विवरण', placeholderEn: 'e.g., Direct Benefit Transfer (DBT)' },
          applicationStartDate: { showByDefault: true, important: true, labelEn: 'Application Start Date', labelHi: 'आवेदन शुरू तिथि' },
          applicationLastDate: { showByDefault: true, important: true, labelEn: 'Application Last Date', labelHi: 'आवेदन की अंतिम तिथि' },
          examDate: { showByDefault: false, important: false, labelEn: 'Institute Verification Date (if any)', labelHi: 'संस्थान सत्यापन तिथि (यदि हो)' },
          admitCardDate: { showByDefault: false, important: false, labelEn: 'Correction Window Date (if any)', labelHi: 'सुधार (Correction) तिथि (यदि हो)' },
          resultDate: { showByDefault: false, important: false, labelEn: 'Payment / Merit Release Date', labelHi: 'भुगतान / मेरिट सूची तिथि' },
          eligibility: { showByDefault: true, important: true, labelEn: 'Eligibility, Income Limit & Academic Criteria', labelHi: 'पात्रता, आय सीमा एवं शैक्षणिक योग्यता', placeholderEn: 'Category, domicile, annual income limit, passing marks, Fresh/Renewal rules' },
          ageLimit: { showByDefault: false, important: false, labelEn: 'Age Limit (if officially stated)', labelHi: 'आयु सीमा (यदि आधिकारिक हो)' },
          applicationFee: { showByDefault: true, important: false, labelEn: 'Application Fee / Income Limit Summary', labelHi: 'आवेदन शुल्क / आय सीमा सारांश', placeholderEn: 'e.g., Rs. 0 / No official fee announced' },
          requiredDocuments: { showByDefault: true, important: true, labelEn: 'Required Documents', labelHi: 'आवश्यक दस्तावेज', placeholderEn: 'One document per line (Aadhaar, Income, Caste, Bonafide, Passbook...)' },
          selectionProcess: { showByDefault: true, important: true, labelEn: 'Institute Verification, Selection & Payment Process', labelHi: 'संस्थान सत्यापन, चयन एवं भुगतान प्रक्रिया', placeholderEn: 'Include OTR/institute verification, nodal officer approval, DBT payment' },
          howToApply: { showByDefault: true, important: true, labelEn: 'How to Apply (Short Numbered Steps)', labelHi: 'आवेदन कैसे करें (संक्षिप्त क्रमबद्ध चरण)' },
          officialApplicationUrl: { showByDefault: true, important: true, labelEn: 'Official Scholarship Apply / OTR Link', labelHi: 'आधिकारिक आवेदन / OTR लिंक' },
          officialPdfUrl: { showByDefault: true, important: false, labelEn: 'Official Guidelines / Notice PDF', labelHi: 'आधिकारिक गाइडलाइन / सूचना PDF' },
          officialWebsiteUrl: { showByDefault: true, important: true, labelEn: 'Official Scholarship Portal', labelHi: 'आधिकारिक छात्रवृत्ति पोर्टल' }
        }
      };

    case 'job':
      return {
        type: 'job',
        badgeEn: 'Government Job',
        badgeHi: 'सरकारी नौकरी',
        descriptionEn: 'Covers vacancies, pay scale, eligibility, age limit, fee, dates, documents, selection process, short How to Apply steps, and official links.',
        descriptionHi: 'कुल पद, वेतनमान, योग्यता, आयु सीमा, शुल्क, तिथियां, दस्तावेज, चयन प्रक्रिया, आवेदन चरण और आधिकारिक लिंक।',
        fields: {
          postName: { showByDefault: true, important: false, labelEn: 'Post Name (EN)', labelHi: 'पद का नाम (EN)', placeholderEn: 'e.g., Constable / Teacher / Officer' },
          advertisementNumber: { showByDefault: true, important: true, labelEn: 'Advt. / Notification Number', labelHi: 'विज्ञापन / नोटिफिकेशन संख्या', placeholderEn: 'e.g., Advt. No. 01/2026' },
          totalVacancies: { showByDefault: true, important: true, labelEn: 'Total Vacancies', labelHi: 'कुल रिक्तियां / पद', placeholderEn: 'Verified count only' },
          salaryPayScale: { showByDefault: true, important: false, labelEn: 'Salary / Pay Scale', labelHi: 'वेतनमान / पे स्केल' },
          applicationStartDate: { showByDefault: true, important: true, labelEn: 'Application Start Date', labelHi: 'आवेदन शुरू तिथि' },
          applicationLastDate: { showByDefault: true, important: true, labelEn: 'Application Last Date', labelHi: 'आवेदन की अंतिम तिथि' },
          examDate: { showByDefault: true, important: false, labelEn: 'Exam Date', labelHi: 'परीक्षा तिथि' },
          admitCardDate: { showByDefault: true, important: false, labelEn: 'Admit Card Date', labelHi: 'एडमिट कार्ड तिथि' },
          resultDate: { showByDefault: true, important: false, labelEn: 'Result Date', labelHi: 'रिजल्ट तिथि' },
          eligibility: { showByDefault: true, important: true, labelEn: 'Qualification & Eligibility', labelHi: 'शैक्षणिक योग्यता एवं पात्रता' },
          ageLimit: { showByDefault: true, important: true, labelEn: 'Age Limit & Relaxation', labelHi: 'आयु सीमा एवं छूट' },
          applicationFee: { showByDefault: true, important: true, labelEn: 'Application Fee', labelHi: 'आवेदन शुल्क' },
          requiredDocuments: { showByDefault: true, important: true, labelEn: 'Required Documents', labelHi: 'आवश्यक दस्तावेज' },
          selectionProcess: { showByDefault: true, important: true, labelEn: 'Selection Process', labelHi: 'चयन प्रक्रिया' },
          howToApply: { showByDefault: true, important: true, labelEn: 'How to Apply (Short Numbered Steps)', labelHi: 'आवेदन कैसे करें (संक्षिप्त क्रमबद्ध चरण)' },
          officialApplicationUrl: { showByDefault: true, important: true, labelEn: 'Official Apply Online Link', labelHi: 'ऑनलाइन आवेदन लिंक' },
          officialPdfUrl: { showByDefault: true, important: true, labelEn: 'Official Notification PDF', labelHi: 'आधिकारिक नोटिफिकेशन PDF' },
          officialWebsiteUrl: { showByDefault: true, important: true, labelEn: 'Official Commission / Dept. Website', labelHi: 'आधिकारिक वेबसाइट' }
        }
      };

    case 'exam_update':
      return {
        type: 'exam_update',
        badgeEn: 'Admit Card / Result / Answer Key',
        badgeHi: 'एडमिट कार्ड / रिजल्ट / उत्तर कुंजी',
        descriptionEn: 'Focused on release dates, notice number, exam schedule, and direct official download/check steps. Job vacancy fields are optional.',
        descriptionHi: 'तिथियां, सूचना संख्या, परीक्षा विवरण और आधिकारिक डाउनलोड/चेक करने के सरल चरण।',
        fields: {
          postName: { showByDefault: true, important: false, labelEn: 'Exam / Post Name', labelHi: 'परीक्षा / पद का नाम' },
          advertisementNumber: { showByDefault: true, important: true, labelEn: 'Advt. / Notice Number', labelHi: 'विज्ञापन / सूचना संख्या' },
          totalVacancies: { showByDefault: false, important: false, labelEn: 'Total Posts (if relevant)', labelHi: 'कुल पद (यदि लागू हो)' },
          salaryPayScale: { showByDefault: false, important: false, labelEn: 'Pay Scale (optional)', labelHi: 'वेतनमान (वैकल्पिक)' },
          applicationStartDate: { showByDefault: false, important: false, labelEn: 'Original Form Date / Objection Start', labelHi: 'आपत्ति शुरू तिथि (यदि हो)' },
          applicationLastDate: { showByDefault: false, important: false, labelEn: 'Objection / Download Last Date', labelHi: 'आपत्ति / डाउनलोड अंतिम तिथि' },
          examDate: { showByDefault: true, important: true, labelEn: 'Exam Date', labelHi: 'परीक्षा तिथि' },
          admitCardDate: { showByDefault: true, important: false, labelEn: 'Admit Card Release Date', labelHi: 'एडमिट कार्ड जारी तिथि' },
          resultDate: { showByDefault: true, important: false, labelEn: 'Result / Answer Key Release Date', labelHi: 'रिजल्ट / उत्तर कुंजी जारी तिथि' },
          eligibility: { showByDefault: false, important: false, labelEn: 'Who Can Download / Check (optional)', labelHi: 'कौन डाउनलोड / चेक कर सकते हैं' },
          ageLimit: { showByDefault: false, important: false, labelEn: 'Age Limit (optional)', labelHi: 'आयु सीमा (वैकल्पिक)' },
          applicationFee: { showByDefault: false, important: false, labelEn: 'Objection Fee (if any)', labelHi: 'आपत्ति शुल्क (यदि लागू हो)' },
          requiredDocuments: { showByDefault: true, important: false, labelEn: 'Details / Documents Needed to Download', labelHi: 'डाउनलोड / DV के लिए आवश्यक विवरण व दस्तावेज' },
          selectionProcess: { showByDefault: true, important: false, labelEn: 'Next Stage (PET / DV / Interview / Merit)', labelHi: 'आगे की प्रक्रिया (DV / PET / इंटरव्यू)' },
          howToApply: { showByDefault: true, important: true, labelEn: 'How to Download / Check (Short Steps)', labelHi: 'डाउनलोड / चेक कैसे करें (संक्षिप्त चरण)' },
          officialApplicationUrl: { showByDefault: true, important: true, labelEn: 'Direct Official Download / Result Link', labelHi: 'सीधा आधिकारिक डाउनलोड / रिजल्ट लिंक' },
          officialPdfUrl: { showByDefault: true, important: true, labelEn: 'Official Notice / Result PDF', labelHi: 'आधिकारिक सूचना / रिजल्ट PDF' },
          officialWebsiteUrl: { showByDefault: true, important: true, labelEn: 'Official Board / Commission Website', labelHi: 'आधिकारिक वेबसाइट' }
        }
      };

    case 'scheme':
      return {
        type: 'scheme',
        badgeEn: 'Government Scheme',
        badgeHi: 'सरकारी योजना',
        descriptionEn: 'Covers benefits/subsidy amount, eligibility, required documents, payment/DBT process, dates, and official portal links.',
        descriptionHi: 'लाभ / अनुदान राशि, पात्रता, आवश्यक दस्तावेज, DBT भुगतान प्रक्रिया, तिथियां और आधिकारिक लिंक।',
        fields: {
          postName: { showByDefault: true, important: false, labelEn: 'Scheme / Component Name', labelHi: 'योजना / घटक का नाम' },
          advertisementNumber: { showByDefault: true, important: false, labelEn: 'Notification / Order / Memo No.', labelHi: 'अधिसूचना / आदेश संख्या' },
          totalVacancies: { showByDefault: true, important: true, labelEn: 'Financial Benefit / Subsidy Amount', labelHi: 'लाभ / अनुदान राशि' },
          salaryPayScale: { showByDefault: true, important: false, labelEn: 'Installment / DBT Schedule', labelHi: 'किस्त / DBT भुगतान विवरण' },
          applicationStartDate: { showByDefault: true, important: false, labelEn: 'Application Start Date', labelHi: 'आवेदन शुरू तिथि' },
          applicationLastDate: { showByDefault: true, important: false, labelEn: 'Application Last Date', labelHi: 'आवेदन की अंतिम तिथि' },
          examDate: { showByDefault: false, important: false, labelEn: 'Verification / Camp Date (if any)', labelHi: 'सत्यापन तिथि (यदि हो)' },
          admitCardDate: { showByDefault: false, important: false, labelEn: 'Correction Date (if any)', labelHi: 'सुधार तिथि (यदि हो)' },
          resultDate: { showByDefault: false, important: false, labelEn: 'Beneficiary List / Payment Date', labelHi: 'लाभार्थी सूची / भुगतान तिथि' },
          eligibility: { showByDefault: true, important: true, labelEn: 'Eligibility & Income / Category Rules', labelHi: 'पात्रता एवं आय / वर्ग नियम' },
          ageLimit: { showByDefault: false, important: false, labelEn: 'Age Limit (if officially stated)', labelHi: 'आयु सीमा (यदि आधिकारिक हो)' },
          applicationFee: { showByDefault: true, important: false, labelEn: 'Application Fee (if any)', labelHi: 'आवेदन शुल्क (यदि हो)' },
          requiredDocuments: { showByDefault: true, important: true, labelEn: 'Required Documents', labelHi: 'आवश्यक दस्तावेज' },
          selectionProcess: { showByDefault: true, important: false, labelEn: 'Verification & Payment Process', labelHi: 'सत्यापन एवं भुगतान प्रक्रिया' },
          howToApply: { showByDefault: true, important: true, labelEn: 'How to Apply (Short Numbered Steps)', labelHi: 'आवेदन कैसे करें (संक्षिप्त क्रमबद्ध चरण)' },
          officialApplicationUrl: { showByDefault: true, important: true, labelEn: 'Official Scheme Apply Link', labelHi: 'आधिकारिक योजना आवेदन लिंक' },
          officialPdfUrl: { showByDefault: true, important: false, labelEn: 'Official Scheme Notice / Guidelines PDF', labelHi: 'आधिकारिक आदेश / गाइडलाइन PDF' },
          officialWebsiteUrl: { showByDefault: true, important: true, labelEn: 'Official Department Portal', labelHi: 'आधिकारिक विभाग पोर्टल' }
        }
      };

    case 'admission':
      return applyTopicLinkOverrides({
        type: 'admission',
        badgeEn: 'Admission / Education',
        badgeHi: 'एडमिशन / शिक्षा अपडेट',
        descriptionEn: 'Covers seats/courses, session details, eligibility, fee, documents, admission dates, and official portal links.',
        descriptionHi: 'सीट / कोर्स, सत्र, पात्रता, शुल्क, दस्तावेज, महत्वपूर्ण तिथियां और आधिकारिक लिंक।',
        fields: {
          postName: { showByDefault: true, important: false, labelEn: 'Course / Program / Session', labelHi: 'कोर्स / कार्यक्रम / सत्र' },
          advertisementNumber: { showByDefault: true, important: false, labelEn: 'Notice / Advertisement Number', labelHi: 'सूचना / विज्ञापन संख्या' },
          totalVacancies: { showByDefault: true, important: false, labelEn: 'Total Seats / Intake', labelHi: 'कुल सीटें' },
          salaryPayScale: { showByDefault: false, important: false, labelEn: 'Duration / Mode (optional)', labelHi: 'अवधि / माध्यम (वैकल्पिक)' },
          applicationStartDate: { showByDefault: true, important: true, labelEn: 'Application / Registration Start', labelHi: 'आवेदन / रजिस्ट्रेशन शुरू' },
          applicationLastDate: { showByDefault: true, important: true, labelEn: 'Last Date to Apply', labelHi: 'आवेदन की अंतिम तिथि' },
          examDate: { showByDefault: true, important: false, labelEn: 'Entrance Exam Date', labelHi: 'प्रवेश परीक्षा तिथि' },
          admitCardDate: { showByDefault: true, important: false, labelEn: 'Admit Card Date', labelHi: 'एडमिट कार्ड तिथि' },
          resultDate: { showByDefault: true, important: false, labelEn: 'Merit List / Result Date', labelHi: 'मेरिट लिस्ट / रिजल्ट तिथि' },
          eligibility: { showByDefault: true, important: true, labelEn: 'Academic Qualification & Eligibility', labelHi: 'शैक्षणिक योग्यता एवं पात्रता' },
          ageLimit: { showByDefault: false, important: false, labelEn: 'Age Limit (if applicable)', labelHi: 'आयु सीमा (यदि लागू हो)' },
          applicationFee: { showByDefault: true, important: false, labelEn: 'Application / Counselling Fee', labelHi: 'आवेदन / काउंसलिंग शुल्क' },
          requiredDocuments: { showByDefault: true, important: true, labelEn: 'Required Documents', labelHi: 'आवश्यक दस्तावेज' },
          selectionProcess: { showByDefault: true, important: false, labelEn: 'Admission / Counselling Process', labelHi: 'प्रवेश / काउंसलिंग प्रक्रिया' },
          howToApply: { showByDefault: true, important: true, labelEn: 'How to Apply (Short Numbered Steps)', labelHi: 'आवेदन कैसे करें (संक्षिप्त क्रमबद्ध चरण)' },
          officialApplicationUrl: {
            showByDefault: true,
            important: true,
            labelEn: isStrictAdmissionCategory ? 'Official Admission Apply Link' : 'Related Official Link',
            labelHi: isStrictAdmissionCategory ? 'आधिकारिक एडमिशन लिंक' : 'संबंधित आधिकारिक लिंक'
          },
          officialPdfUrl: {
            showByDefault: true,
            important: false,
            labelEn: isStrictAdmissionCategory ? 'Official Prospectus / Notice PDF' : 'Official Notification / PDF',
            labelHi: isStrictAdmissionCategory ? 'आधिकारिक प्रॉस्पेक्टस / सूचना PDF' : 'आधिकारिक सूचना / PDF दस्तावेज़'
          },
          officialWebsiteUrl: { showByDefault: true, important: true, labelEn: 'Official Board / University Portal', labelHi: 'आधिकारिक बोर्ड / विश्वविद्यालय पोर्टल' }
        }
      });

    case 'service':
      return {
        type: 'service',
        badgeEn: 'Online Service',
        badgeHi: 'ऑनलाइन सेवा',
        descriptionEn: 'Covers who can apply, required documents, official fee (if any), verification/processing time, and concise official portal steps.',
        descriptionHi: 'पात्रता, आवश्यक दस्तावेज, आधिकारिक शुल्क (यदि हो), सत्यापन प्रक्रिया और ऑनलाइन आवेदन चरण।',
        fields: {
          postName: { showByDefault: true, important: false, labelEn: 'Service Name', labelHi: 'सेवा का नाम' },
          advertisementNumber: { showByDefault: false, important: false, labelEn: 'Order / Reference No. (optional)', labelHi: 'आदेश / संदर्भ संख्या (वैकल्पिक)' },
          totalVacancies: { showByDefault: false, important: false, labelEn: 'Benefit / Validity (optional)', labelHi: 'लाभ / वैधता (वैकल्पिक)' },
          salaryPayScale: { showByDefault: false, important: false, labelEn: 'Processing Time (if officially stated)', labelHi: 'प्रोसेसिंग समय (यदि आधिकारिक हो)' },
          applicationStartDate: { showByDefault: false, important: false, labelEn: 'Effective From Date (optional)', labelHi: 'लागू तिथि (वैकल्पिक)' },
          applicationLastDate: { showByDefault: false, important: false, labelEn: 'Deadline (if any)', labelHi: 'अंतिम तिथि (यदि हो)' },
          examDate: { showByDefault: false, important: false, labelEn: 'Schedule Date (optional)', labelHi: 'निर्धारित तिथि (वैकल्पिक)' },
          admitCardDate: { showByDefault: false, important: false, labelEn: 'Update Date (optional)', labelHi: 'अपडेट तिथि (वैकल्पिक)' },
          resultDate: { showByDefault: false, important: false, labelEn: 'Delivery / Status Info (optional)', labelHi: 'डिलीवरी / स्टेटस जानकारी (वैकल्पिक)' },
          eligibility: { showByDefault: true, important: false, labelEn: 'Who Can Use This Service', labelHi: 'कौन इस सेवा के पात्र हैं' },
          ageLimit: { showByDefault: false, important: false, labelEn: 'Age Criteria (if any)', labelHi: 'आयु नियम (यदि हो)' },
          applicationFee: { showByDefault: true, important: false, labelEn: 'Official Service Fee', labelHi: 'आधिकारिक सेवा शुल्क' },
          requiredDocuments: { showByDefault: true, important: true, labelEn: 'Required Documents', labelHi: 'आवश्यक दस्तावेज' },
          selectionProcess: { showByDefault: true, important: false, labelEn: 'Verification & Delivery Process', labelHi: 'सत्यापन एवं वितरण प्रक्रिया' },
          howToApply: { showByDefault: true, important: true, labelEn: 'How to Apply / Update Online (Short Steps)', labelHi: 'ऑनलाइन आवेदन / सुधार कैसे करें (संक्षिप्त चरण)' },
          officialApplicationUrl: { showByDefault: true, important: true, labelEn: 'Direct Official Service Link', labelHi: 'सीधा आधिकारिक सेवा लिंक' },
          officialPdfUrl: { showByDefault: true, important: false, labelEn: 'Official Guideline / Form PDF', labelHi: 'आधिकारिक गाइडलाइन / फॉर्म PDF' },
          officialWebsiteUrl: { showByDefault: true, important: true, labelEn: 'Official Portal Website', labelHi: 'आधिकारिक पोर्टल वेबसाइट' }
        }
      };

    default:
      return applyTopicLinkOverrides({
        type: 'general',
        badgeEn: 'Government Update',
        badgeHi: 'सरकारी अपडेट',
        descriptionEn: 'General government update format. Fill only verified, relevant fields — empty optional sections stay hidden for readers.',
        descriptionHi: 'सामान्य सरकारी अपडेट। केवल सत्यापित व आवश्यक जानकारी भरें — खाली वैकल्पिक भाग पाठकों को नहीं दिखेंगे।',
        fields: {
          postName: { showByDefault: true, important: false, labelEn: 'Subject / Scheme / Post Name', labelHi: 'विषय / योजना / पद का नाम' },
          advertisementNumber: { showByDefault: true, important: false, labelEn: 'Advt. / Notice Number', labelHi: 'विज्ञापन / सूचना संख्या' },
          totalVacancies: { showByDefault: true, important: false, labelEn: 'Total Vacancies / Benefit Amount', labelHi: 'कुल पद / लाभ राशि' },
          salaryPayScale: { showByDefault: true, important: false, labelEn: 'Salary / Amount / Payment Mode', labelHi: 'वेतनमान / राशि / भुगतान विवरण' },
          applicationStartDate: { showByDefault: true, important: false, labelEn: 'Application Start Date', labelHi: 'आवेदन शुरू तिथि' },
          applicationLastDate: { showByDefault: true, important: false, labelEn: 'Application Last Date', labelHi: 'आवेदन की अंतिम तिथि' },
          examDate: { showByDefault: true, important: false, labelEn: 'Exam Date', labelHi: 'परीक्षा तिथि' },
          admitCardDate: { showByDefault: true, important: false, labelEn: 'Admit Card Date', labelHi: 'एडमिट कार्ड तिथि' },
          resultDate: { showByDefault: true, important: false, labelEn: 'Result Date', labelHi: 'रिजल्ट तिथि' },
          eligibility: { showByDefault: true, important: false, labelEn: 'Eligibility Criteria', labelHi: 'पात्रता एवं योग्यता' },
          ageLimit: { showByDefault: true, important: false, labelEn: 'Age Limit', labelHi: 'आयु सीमा' },
          applicationFee: { showByDefault: true, important: false, labelEn: 'Application Fee', labelHi: 'आवेदन शुल्क' },
          requiredDocuments: { showByDefault: true, important: false, labelEn: 'Required Documents', labelHi: 'आवश्यक दस्तावेज' },
          selectionProcess: { showByDefault: true, important: false, labelEn: 'Selection / Payment Process', labelHi: 'चयन एवं भुगतान प्रक्रिया' },
          howToApply: { showByDefault: true, important: false, labelEn: 'How to Apply (Short Numbered Steps)', labelHi: 'आवेदन कैसे करें (संक्षिप्त क्रमबद्ध चरण)' },
          officialApplicationUrl: { showByDefault: true, important: false, labelEn: 'Official Application Link', labelHi: 'आधिकारिक आवेदन लिंक' },
          officialPdfUrl: { showByDefault: true, important: false, labelEn: 'Official Notification PDF', labelHi: 'आधिकारिक नोटिफिकेशन PDF' },
          officialWebsiteUrl: { showByDefault: true, important: false, labelEn: 'Official Website Link', labelHi: 'आधिकारिक वेबसाइट' }
        }
      });
  }
}

const MISSING_CONFIRMATION_PHRASES_RE =
  /(?:अभी\s*)?आधिकारिक\s*(?:पुष्टि|जानकारी)\s*उपलब्ध\s*नहीं\s*(?:है)?|पुष्टि\s*लंबित\s*है|official\s+confirmation\s+(?:is\s+)?(?:not\s+available|pending)/i;

export function isMissingConfirmationText(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return false;
  return (
    normalized === MISSING_CONFIRMATION_HI.toLowerCase() ||
    normalized === MISSING_CONFIRMATION_EN.toLowerCase() ||
    MISSING_CONFIRMATION_PHRASES_RE.test(normalized)
  );
}

/**
 * Strips repetitive unavailable-confirmation filler lines, bullets, table rows,
 * and empty Markdown tables without altering genuine verified information.
 */
export function stripMissingConfirmationLines(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const lines = raw.split(/\r?\n/);
  const filtered: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      filtered.push('');
      continue;
    }

    // Markdown table row containing a filler phrase (skip separator rows)
    if (/^\|.*\|$/.test(trimmed) && !/^\|[\s:|\-]+\|$/.test(trimmed)) {
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      if (cells.some((c) => c && isMissingConfirmationText(c))) {
        continue;
      }
      filtered.push(line);
      continue;
    }

    // Bullet/numbered/plain line whose value is solely or primarily a missing-confirmation phrase
    const strippedBullet = trimmed
      .replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '')
      .trim();

    // Check "Label: filler" pattern (bold or plain label)
    const labelValueMatch = strippedBullet.match(/^\*{0,2}[^:*\n]{1,60}\*{0,2}\s*[:：-]\s*\*{0,2}(.+?)\*{0,2}$/);
    if (labelValueMatch && isMissingConfirmationText(labelValueMatch[1].replace(/[।.]+$/, ''))) {
      continue;
    }

    // Standalone filler line
    if (
      strippedBullet.length <= 120 &&
      isMissingConfirmationText(strippedBullet.replace(/[।.]+$/, ''))
    ) {
      continue;
    }

    // Inline trailing sentence with exact repetitive phrase
    const cleaned = line
      .replace(
        /(?:\s*(?:अभी\s*)?आधिकारिक\s*(?:पुष्टि|जानकारी)\s*उपलब्ध\s*नहीं\s*है[।.]?|\s*पुष्टि\s*लंबित\s*है[।.]?|\s*official\s+confirmation\s+(?:is\s+)?(?:not\s+available|pending)\.?)/gi,
        ''
      )
      .replace(/\s{2,}/g, ' ')
      .trimEnd();

    if (cleaned.trim()) {
      filtered.push(cleaned);
    }
  }

  // Drop empty markdown tables where only header + separator rows remain
  const finalLines: string[] = [];
  for (let i = 0; i < filtered.length; i += 1) {
    const curr = filtered[i].trim();
    const next = (filtered[i + 1] || '').trim();
    const isTableHeader = /^\|.+\|$/.test(curr) && !/^\|[\s:|\-]+\|$/.test(curr);
    const isTableSep = /^\|[\s:|\-]+\|$/.test(next);
    if (isTableHeader && isTableSep) {
      const afterSep = (filtered[i + 2] || '').trim();
      if (!/^\|.+\|$/.test(afterSep)) {
        i += 1; // skip header + separator
        continue;
      }
    }
    finalLines.push(filtered[i]);
  }

  return finalLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Parses `howToApply` into clean, concise numbered step strings without inventing any steps.
 * Returns [] if the input is empty or contains only a missing-confirmation placeholder.
 */
export function parseHowToApplySteps(raw?: string | null): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed || isMissingConfirmationText(trimmed)) return [];

  const rawLines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^#{1,4}\s+/.test(line));

  const cleaned: string[] = [];
  for (const line of rawLines) {
    // Strip leading numbering ("1.", "1)", "Step 1:", "चरण 1:") or bullet markers ("- ", "• ", "* ")
    const step = line
      .replace(/^(?:step\s*\d+\s*[:.)-]\s*|चरण\s*\d+\s*[:.)-]\s*|\d+\s*[.)]\s*|[-•*]\s+)/i, '')
      .trim();
    if (step) {
      cleaned.push(step);
    }
  }

  // Only treat as structured step cards when there is at least one step
  return cleaned;
}

export interface StructuredHowToStep {
  stepNumber: number;
  title: string;
  details: string[];
}

/**
 * Parses `howToApply` into rich vertical Step cards (`title` + nested bullet `details`)
 * preserving multi-line instructions for both old simple lists and new detailed guides.
 */
export function parseStructuredHowToApply(raw?: string | null): StructuredHowToStep[] {
  if (!raw || typeof raw !== 'string') return [];
  const trimmed = raw.replace(/\r\n/g, '\n').trim();
  if (!trimmed || isMissingConfirmationText(trimmed)) return [];

  const lines = trimmed
    .split('\n')
    .map((line) => line.replace(/<\/?(?:p|br|div|li|ul|ol|strong|b)\b[^>]*>/gi, '').trim())
    .filter((line) => line && !/^#{1,4}\s+/.test(line));

  if (lines.length === 0) return [];

  const hasExplicitSteps = lines.some((l) =>
    /^(?:step\s*\d+|चरण\s*\d+)\s*[:.)-]/i.test(l.replace(/\*\*/g, ''))
  );

  if (hasExplicitSteps) {
    const steps: StructuredHowToStep[] = [];
    let current: StructuredHowToStep | null = null;

    for (const line of lines) {
      const cleanNoStars = line.replace(/\*\*/g, '').trim();
      const stepMatch = cleanNoStars.match(/^(?:step\s*\d+|चरण\s*\d+)\s*[:.)-]\s*(.*)$/i);
      if (stepMatch) {
        if (current) steps.push(current);
        current = {
          stepNumber: steps.length + 1,
          title: stepMatch[1].trim() || `चरण ${steps.length + 1}`,
          details: []
        };
      } else if (current) {
        const cleanedDetail = line.replace(/^[-•*]\s+/, '').trim();
        if (cleanedDetail) current.details.push(cleanedDetail);
      } else {
        // Introductory line before Step 1
        current = {
          stepNumber: 1,
          title: line.replace(/^[-•*]\s+/, '').replace(/\*\*/g, '').trim(),
          details: []
        };
      }
    }
    if (current) steps.push(current);
    return steps;
  }

  // Fallback for legacy posts (numbered lines or simple bullets)
  const legacySteps = parseHowToApplySteps(trimmed);
  return legacySteps.map((stepText, idx) => {
    const colonIdx = stepText.indexOf(':');
    if (colonIdx > 3 && colonIdx < 55) {
      return {
        stepNumber: idx + 1,
        title: stepText.slice(0, colonIdx).replace(/\*\*/g, '').trim(),
        details: [stepText.slice(colonIdx + 1).trim()].filter(Boolean)
      };
    }
    return {
      stepNumber: idx + 1,
      title: stepText,
      details: []
    };
  });
}

export interface PostMissingInfoAudit {
  profile: PostContentProfile;
  missingImportant: { key: string; labelEn: string; labelHi: string }[];
  missingOptional: { key: string; labelEn: string; labelHi: string }[];
  placeholderFieldLabels: string[];
  readinessPercent: number;
}

function isEffectivelyPresent(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  const t = val.trim();
  if (!t) return false;
  return !isMissingConfirmationText(t);
}

/**
 * Audits a post draft for missing category-relevant facts without auto-filling or inventing values.
 */
export function auditPostMissingInfo(post: Partial<CmsPost>): PostMissingInfoAudit {
  const profile = getPostContentProfile(post.category);
  const missingImportant: { key: string; labelEn: string; labelHi: string }[] = [];
  const missingOptional: { key: string; labelEn: string; labelHi: string }[] = [];
  const placeholderFieldLabels: string[] = [];

  const checks: { key: keyof CmsPost; cfg: FieldConfig }[] = [
    { key: 'postNameEn', cfg: profile.fields.postName },
    { key: 'advertisementNumber', cfg: profile.fields.advertisementNumber },
    { key: 'totalVacancies', cfg: profile.fields.totalVacancies },
    { key: 'salaryPayScale', cfg: profile.fields.salaryPayScale },
    { key: 'applicationStartDate', cfg: profile.fields.applicationStartDate },
    { key: 'applicationLastDate', cfg: profile.fields.applicationLastDate },
    { key: 'examDate', cfg: profile.fields.examDate },
    { key: 'admitCardDate', cfg: profile.fields.admitCardDate },
    { key: 'resultDate', cfg: profile.fields.resultDate },
    { key: 'eligibility', cfg: profile.fields.eligibility },
    { key: 'ageLimit', cfg: profile.fields.ageLimit },
    { key: 'applicationFee', cfg: profile.fields.applicationFee },
    { key: 'requiredDocuments', cfg: profile.fields.requiredDocuments },
    { key: 'selectionProcess', cfg: profile.fields.selectionProcess },
    { key: 'howToApply', cfg: profile.fields.howToApply },
    { key: 'officialApplicationUrl', cfg: profile.fields.officialApplicationUrl },
    { key: 'officialPdfUrl', cfg: profile.fields.officialPdfUrl },
    { key: 'officialWebsiteUrl', cfg: profile.fields.officialWebsiteUrl }
  ];

  // Always check core editorial fields
  let importantTotal = 3; // title + summary/content + officialSourceUrl
  let importantFilled = 0;

  if (isEffectivelyPresent(post.titleHi) || isEffectivelyPresent(post.titleEn)) {
    importantFilled += 1;
  } else {
    missingImportant.push({ key: 'title', labelEn: 'Headline / Title', labelHi: 'शीर्षक' });
  }

  if (isEffectivelyPresent(post.shortSummaryHi) || isEffectivelyPresent(post.fullContentHi) || isEffectivelyPresent(post.fullContentEn)) {
    importantFilled += 1;
  } else {
    missingImportant.push({ key: 'content', labelEn: 'Summary / Article Content', labelHi: 'सारांश / मुख्य लेख' });
  }

  if (isEffectivelyPresent(post.officialSourceUrl)) {
    importantFilled += 1;
  } else {
    missingImportant.push({ key: 'officialSourceUrl', labelEn: 'Official Source URL', labelHi: 'आधिकारिक स्रोत URL' });
  }

  for (const item of checks) {
    const rawVal = item.key === 'postNameEn'
      ? (post.postNameHi || post.postNameEn || '')
      : String(post[item.key] || '');

    if (rawVal.trim() && isMissingConfirmationText(rawVal)) {
      placeholderFieldLabels.push(item.cfg.labelEn);
    }

    const filled = isEffectivelyPresent(rawVal);
    if (item.cfg.important) {
      importantTotal += 1;
      if (filled) {
        importantFilled += 1;
      } else {
        missingImportant.push({
          key: String(item.key),
          labelEn: item.cfg.labelEn,
          labelHi: item.cfg.labelHi
        });
      }
    } else if (item.cfg.showByDefault && !filled) {
      missingOptional.push({
        key: String(item.key),
        labelEn: item.cfg.labelEn,
        labelHi: item.cfg.labelHi
      });
    }
  }

  const readinessPercent = importantTotal > 0 ? Math.round((importantFilled / importantTotal) * 100) : 100;

  return {
    profile,
    missingImportant,
    missingOptional,
    placeholderFieldLabels,
    readinessPercent
  };
}

/**
 * Extracts a normalized update lifecycle stage from title/slug/subcategory
 * so genuine follow-up updates (admit card, exam date, result, DV, payment, renewal, corrigendum)
 * are distinguished from true duplicate posts.
 */
export function extractLifecycleStage(text?: string | null): string {
  const s = (text || '').toLowerCase();
  if (!s) return 'general';
  if (/\b(corrigendum|amendment|revised notice|संशोधन|शुद्धिपत्र)\b/.test(s)) return 'corrigendum';
  if (/\b(date extended|extension|last date extended|तिथि बढ़ी|अंतिम तिथि बढ़ी)\b/.test(s)) return 'extended_date';
  if (/\b(correction window|edit option|form correction|त्रुटि सुधार|सुधार)\b/.test(s)) return 'correction';
  if (/\b(answer key|provisional key|final key|objection|उत्तर कुंजी|आपत्ति)\b/.test(s)) return 'answer_key';
  if (/\b(admit card|hall ticket|call letter|प्रवेश पत्र|एडमिट कार्ड)\b/.test(s)) return 'admit_card';
  if (/\b(exam date|exam schedule|exam city|परीक्षा तिथि|परीक्षा कार्यक्रम)\b/.test(s)) return 'exam_date';
  if (/\b(document verification|\bdv\b|counseling|counselling|दस्तावेज सत्यापन|काउंसलिंग)\b/.test(s)) return 'dv';
  if (/\b(pet|pst|physical test|physical exam|interview|शारीरिक परीक्षा|साक्षात्कार)\b/.test(s)) return 'pet_interview';
  if (/\b(result|merit list|cut off|cutoff|scorecard|score card|रिजल्ट|परिणाम|मेरिट सूची)\b/.test(s)) return 'result';
  if (/\b(payment status|payment release|dbt status|installment|भुगतान|किस्त|राशि जारी)\b/.test(s)) return 'payment';
  if (/\b(renewal|renew|नवीनीकरण)\b/.test(s)) return 'renewal';
  if (/\b(otr|one time registration|वन टाइम रजिस्ट्रेशन)\b/.test(s)) return 'otr';
  if (/\b(institute verification|institution verification|संस्थान सत्यापन)\b/.test(s)) return 'institute_verification';
  if (/\b(notification|recruitment|vacancy|apply online|भर्ती|अधिसूचना|विज्ञापन)\b/.test(s)) return 'notification';
  return 'general';
}

export function getJobArticleTemplate(): string {
  return [
    '## भर्ती का विस्तृत परिचय और महत्व',
    MISSING_CONFIRMATION_HI,
    '',
    '## विभाग, विज्ञापन संख्या और लागू क्षेत्र',
    `- **विभाग / आयोग:** ${MISSING_CONFIRMATION_HI}`,
    `- **विज्ञापन संख्या:** ${MISSING_CONFIRMATION_HI}`,
    `- **कुल पद:** ${MISSING_CONFIRMATION_HI}`,
    `- **राज्य / क्षेत्र:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## पदों का विवरण व Category Wise रिक्तियां',
    '| पद का नाम | कुल पद | UR | EWS | OBC / BC / EBC | SC / ST |',
    '| --- | --- | --- | --- | --- | --- |',
    `| ${MISSING_CONFIRMATION_HI} | - | - | - | - | - |`,
    '',
    '## वेतनमान (Salary / Pay Scale) एवं चयन प्रक्रिया',
    `- **वेतनमान:** ${MISSING_CONFIRMATION_HI}`,
    `- **चयन के चरण:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## परीक्षा पैटर्न एवं सिलेबस',
    `- **परीक्षा माध्यम / चरण:** ${MISSING_CONFIRMATION_HI}`,
    `- **विषय / अंक / समय:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## आवेदन शुरू करने से पहले जरूरी तैयारी',
    '- सभी शैक्षणिक प्रमाणपत्र, जाति/निवास/EWS प्रमाणपत्र (यदि लागू हो), सक्रिय मोबाइल नंबर, ईमेल और निर्धारित साइज में फोटो-सिग्नेचर तैयार रखें।',
    '',
    '## आवेदन के बाद आगे की प्रक्रिया (Admit Card, Exam, Result, DV)',
    `- **एडमिट कार्ड / परीक्षा / मेरिट / दस्तावेज़ सत्यापन:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## Correction नियम एवं Form Reject होने के कारण',
    `- **सुधार (Correction) नियम:** ${MISSING_CONFIRMATION_HI}`,
    '- गलत नाम/जन्मतिथि, धुंधली फोटो-सिग्नेचर या अधूरे भुगतान के कारण आवेदन अस्वीकार हो सकता है।',
    '',
    '## जरूरी सावधानियाँ एवं फर्जी नोटिस से बचाव',
    '- केवल आधिकारिक आयोग/विभाग के पोर्टल पर ही आवेदन करें और भुगतान रसीद सुरक्षित रखें।',
    '',
    '## निष्कर्ष / अंतिम सलाह',
    '- आवेदन से पहले आधिकारिक नोटिफिकेशन PDF में सभी नियम, तिथि, पात्रता और शुल्क स्वयं अवश्य जाँचें।'
  ].join('\n');
}

export function getScholarshipArticleTemplate(): string {
  return [
    '## छात्रवृत्ति का विस्तृत परिचय और महत्व',
    MISSING_CONFIRMATION_HI,
    '',
    '## योजना का उद्देश्य एवं किस राज्य / सत्र के लिए लागू है',
    `- **उद्देश्य:** ${MISSING_CONFIRMATION_HI}`,
    `- **राज्य / क्षेत्र व शैक्षणिक सत्र:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## Fresh / Renewal नियम एवं श्रेणीवार छात्रवृत्ति राशि',
    `- **Fresh / Renewal नियम:** ${MISSING_CONFIRMATION_HI}`,
    `- **वार्षिक आय सीमा:** ${MISSING_CONFIRMATION_HI}`,
    `- **श्रेणीवार राशि / DBT भुगतान:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## आवेदन शुरू करने से पहले जरूरी तैयारी',
    '- सक्रिय मोबाइल नंबर, ईमेल, मूल दस्तावेज़ और आधार (NPCI/DBT) से सीडेड बैंक खाता पहले से तैयार रखें।',
    '',
    '## सत्यापन प्रक्रिया (Institute / District / State Verification)',
    `- **Institute Verification:** ${MISSING_CONFIRMATION_HI}`,
    `- **District / State Verification:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## Application Status, DBT Payment एवं Correction प्रक्रिया',
    `- **Application Status कैसे जांचें:** ${MISSING_CONFIRMATION_HI}`,
    `- **DBT Payment Status:** ${MISSING_CONFIRMATION_HI}`,
    `- **त्रुटि सुधार (Correction):** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## Form Reject होने के सामान्य कारण एवं समाधान',
    '- नाम/जन्मतिथि का आधार व मार्कशीट से मेल न खाना, आय प्रमाणपत्र पुराना होना या बैंक खाता DBT-सीडेड न होना प्रमुख कारण हैं।',
    '',
    '## जरूरी सावधानियाँ',
    '- आवेदन केवल आधिकारिक छात्रवृत्ति पोर्टल पर ही करें और अंतिम सबमिट के बाद रसीद सुरक्षित रखें।',
    '',
    '## निष्कर्ष / अंतिम सलाह',
    '- समय-समय पर पोर्टल पर लॉगिन करके Verification व Payment Status अवश्य जाँचते रहें।'
  ].join('\n');
}

export function getAdmissionArticleTemplate(): string {
  return [
    '## एडमिशन / शिक्षा अपडेट का विस्तृत परिचय',
    MISSING_CONFIRMATION_HI,
    '',
    '## कोर्स, सत्र, विश्वविद्यालय / बोर्ड एवं सीट विवरण',
    `- **संस्थान / विश्वविद्यालय:** ${MISSING_CONFIRMATION_HI}`,
    `- **कोर्स एवं सत्र:** ${MISSING_CONFIRMATION_HI}`,
    `- **विषय एवं कुल सीटें:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## आवेदन से पहले जरूरी तैयारी',
    '- सभी पिछली कक्षाओं की मार्कशीट, जाति/आय/निवास (यदि लागू हो), फोटो, सिग्नेचर व कॉलेज प्राथमिकता सूची पहले से तैयार रखें।',
    '',
    '## प्रवेश परीक्षा / Merit List / Counselling प्रक्रिया',
    `- **मेरिट सूची / काउंसलिंग चरण:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## Admission के बाद कॉलेज रिपोर्टिंग व सत्यापन',
    `- **कॉलेज रिपोर्टिंग एवं दस्तावेज़ सत्यापन:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## Correction नियम एवं आम गलतियाँ',
    `- **त्रुटि सुधार (Correction):** ${MISSING_CONFIRMATION_HI}`,
    '- गलत कोर्स/कॉलेज विकल्प या अधूरे दस्तावेज़ अपलोड करने से बचें।',
    '',
    '## निष्कर्ष / अंतिम सलाह',
    '- केवल संबंधित बोर्ड या विश्वविद्यालय की आधिकारिक वेबसाइट से ही प्रॉस्पेक्टस व नोटिस सत्यापित करें।'
  ].join('\n');
}

export function getSchemeArticleTemplate(): string {
  return [
    '## योजना का विस्तृत परिचय और यह क्यों महत्वपूर्ण है?',
    MISSING_CONFIRMATION_HI,
    '',
    '## योजना का उद्देश्य एवं किस राज्य / क्षेत्र के लिए लागू है',
    `- **मुख्य उद्देश्य:** ${MISSING_CONFIRMATION_HI}`,
    `- **लागू राज्य / क्षेत्र:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## लाभ, वित्तीय सहायता राशि एवं DBT भुगतान का तरीका',
    `- **वित्तीय सहायता / अनुदान:** ${MISSING_CONFIRMATION_HI}`,
    `- **किस्त / भुगतान का तरीका (DBT):** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## आवेदन शुरू करने से पहले जरूरी तैयारी',
    '- आधार कार्ड, सक्रिय मोबाइल नंबर, बैंक पासबुक (DBT/NPCI सीडेड) व आवश्यक प्रमाणपत्र पहले से तैयार रखें।',
    '',
    '## सत्यापन, लाभार्थी सूची और Application Status जांच',
    `- **सत्यापन प्रक्रिया:** ${MISSING_CONFIRMATION_HI}`,
    `- **स्थिति जांच (Status Check):** ${MISSING_CONFIRMATION_HI}`,
    `- **हेल्पलाइन / शिकायत निवारण:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## Correction प्रक्रिया व आवेदन Reject होने के कारण',
    `- **सुधार प्रक्रिया:** ${MISSING_CONFIRMATION_HI}`,
    '- अधूरे दस्तावेज़, गलत बैंक विवरण या e-KYC न होना आवेदन अस्वीकार होने के प्रमुख कारण हैं।',
    '',
    '## जरूरी सावधानियाँ एवं फर्जी वेबसाइट से बचाव',
    '- किसी अनधिकृत दलाल को भुगतान न करें; आवेदन केवल आधिकारिक सरकारी पोर्टल पर करें।',
    '',
    '## निष्कर्ष / अंतिम सलाह',
    '- केवल आधिकारिक अधिसूचना व सरकारी वेबसाइट से ही ताज़ा तिथि और पात्रता की पुष्टि करें।'
  ].join('\n');
}

export function getOnlineServiceArticleTemplate(): string {
  return [
    '## ऑनलाइन सेवा का विस्तृत परिचय और महत्व',
    MISSING_CONFIRMATION_HI,
    '',
    '## सेवा का उद्देश्य, लाभ और आधिकारिक शुल्क',
    `- **मुख्य लाभ:** ${MISSING_CONFIRMATION_HI}`,
    `- **आधिकारिक सेवा शुल्क व समय:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## आवेदन शुरू करने से पहले जरूरी तैयारी',
    '- सक्रिय मोबाइल नंबर, ईमेल आईडी व सभी मूल प्रमाणपत्र स्पष्ट स्कैन करके निर्धारित साइज में तैयार रखें।',
    '',
    '## फॉर्म भरते समय मुख्य सावधानियाँ',
    `- **नाम, पता व मोबाइल मिलान:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## आवेदन Submit करने के बाद क्या करें?',
    `- **आवेदन संख्या (Application Number) सुरक्षित रखना:** ${MISSING_CONFIRMATION_HI}`,
    `- **Status चेक व Certificate/Card डाउनलोड:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## आम गलतियाँ, Reject कारण और समाधान',
    `- ${MISSING_CONFIRMATION_HI}`,
    '',
    '## जरूरी सुरक्षा सावधानियाँ',
    '- OTP किसी अनजान व्यक्ति के साथ साझा न करें और केवल आधिकारिक सरकारी पोर्टल का ही उपयोग करें।',
    '',
    '## निष्कर्ष / अंतिम सलाह',
    '- आवेदन पूरा होने के बाद रसीद डाउनलोड कर सुरक्षित रखें और नियमित रूप से Status जांचते रहें।'
  ].join('\n');
}

export function getHowToApplyTemplate(profileType: PostProfileType): string {
  if (profileType === 'exam_update') {
    return [
      `Step 1: Official Website खोलें (${MISSING_CONFIRMATION_HI})`,
      '- केवल संबंधित बोर्ड/आयोग के आधिकारिक पोर्टल पर जाएं।',
      '- Admit Card / Result / Answer Key अनुभाग खोजें।',
      'Step 2: Login / आवश्यक विवरण दर्ज करें',
      '- Application Number / Roll Number / Date of Birth भरें।',
      'Step 3: PDF देखें और डाउनलोड करें',
      '- सभी विवरण (नाम, परीक्षा तिथि, केंद्र) जाँचकर प्रिंट सुरक्षित रखें।',
      'Step 4: आगे की प्रक्रिया',
      '- नोटिस में दिए गए अगले चरण (परीक्षा / आपत्ति / DV) का पालन करें।'
    ].join('\n');
  }
  if (profileType === 'scholarship') {
    return [
      `Step 1: Official Scholarship Portal खोलें (${MISSING_CONFIRMATION_HI})`,
      '- Fresh या Renewal विकल्प चुनें (केवल लागू होने पर)।',
      'Step 2: Registration / OTR पूरा करें',
      '- आधार, मोबाइल नंबर और ईमेल के साथ OTP सत्यापन पूरा करें।',
      'Step 3: Login कर Application Form भरें',
      '- नाम, जन्मतिथि, संस्थान का नाम, कोर्स व आय विवरण मूल दस्तावेजों के अनुसार भरें।',
      'Step 4: Documents Upload करें',
      '- निर्धारित साइज/फॉर्मेट में सभी आवश्यक प्रमाणपत्र अपलोड करें।',
      'Step 5: Preview और Final Submit करें',
      '- सबमिट से पहले हर विवरण दोबारा जांच लें; Final Submit के बाद Receipt डाउनलोड करें।',
      'Step 6: Institute एवं आगे का Verification चेक करें',
      '- अपने Portal से Institute/District Verification और Payment Status समय-समय पर देखते रहें।'
    ].join('\n');
  }
  return [
    `Step 1: Official Website खोलें (${MISSING_CONFIRMATION_HI})`,
    '- विभाग के आधिकारिक पोर्टल पर जाएं और संबंधित लिंक चुनें।',
    'Step 2: New Registration करें (यदि लागू हो)',
    '- सक्रिय मोबाइल नंबर व ईमेल से पंजीकरण एवं OTP सत्यापन पूरा करें।',
    'Step 3: Login कर Application Form भरें',
    '- व्यक्तिगत, पता व शैक्षणिक विवरण मूल प्रमाणपत्र के अनुसार सावधानी से भरें।',
    'Step 4: Documents / Photo / Signature Upload करें',
    '- आधिकारिक अधिसूचना में दी गई साइज सीमा के अनुसार अपलोड करें।',
    'Step 5: Preview करें और शुल्क भुगतान (यदि लागू हो)',
    '- सबमिट से पहले हर कॉलम जाँचें, त्रुटि हो तो तुरंत सुधारें।',
    'Step 6: Final Submit और Receipt प्रिंट करें',
    '- Application Number सुरक्षित रखें और PDF रसीद डाउनलोड करें।',
    'Step 7: आगे की प्रक्रिया',
    '- आधिकारिक पोर्टल पर Status / Admit Card / Merit List के अपडेट जाँचते रहें।'
  ].join('\n');
}

export function getFollowUpUpdateTemplate(): string {
  return [
    '## ताज़ा अपडेट (Follow-Up Update)',
    `- **अपडेट का प्रकार (Exam Date / Admit Card / Result / Correction / Payment):** ${MISSING_CONFIRMATION_HI}`,
    `- **नई सूचना / मेमो संख्या:** ${MISSING_CONFIRMATION_HI}`,
    `- **जारी होने की तिथि:** ${MISSING_CONFIRMATION_HI}`,
    `- **क्या नया बदला है:** ${MISSING_CONFIRMATION_HI}`,
    '',
    '## महत्वपूर्ण निर्देश',
    '- पिछली मुख्य भर्ती / योजना सूचना से अलग, इस अपडेट की पुष्टि केवल नए आधिकारिक नोटिस / PDF से करें।'
  ].join('\n');
}

import { CategoryType, PostItem } from '../types';

export interface TopicPageConfig {
  id: string;
  titleEn: string;
  titleHi: string;
  shortEn: string;
  shortHi: string;
  descriptionEn: string;
  descriptionHi: string;
  parentCategory?: CategoryType;
  stateFilter?: 'Bihar' | 'Central' | 'All';
  keywords: string[];
  officialPortalUrl?: string;
  officialPortalName?: string;
  group: 'jobs' | 'exams' | 'schemes' | 'scholarships' | 'education' | 'agriculture' | 'services';
  highlights?: {
    labelEn: string;
    labelHi: string;
    valueEn: string;
    valueHi: string;
  }[];
  stepsEn?: string[];
  stepsHi?: string[];
}

export const TOPIC_PAGES: Record<string, TopicPageConfig> = {
  'latest-jobs': {
    id: 'latest-jobs',
    titleEn: 'Latest Government Jobs 2026',
    titleHi: 'लेटेस्ट सरकारी नौकरी 2026 (Latest Jobs)',
    shortEn: 'Latest Jobs',
    shortHi: 'लेटेस्ट जॉब',
    descriptionEn: 'Latest verified Bihar and Central Government recruitment notifications, vacancies, eligibility, fees, and direct apply online links.',
    descriptionHi: 'बिहार और भारत सरकार की सभी ताज़ा सरकारी भर्तियां, कुल पद, योग्यता, अंतिम तिथि और सीधा ऑनलाइन आवेदन लिंक।',
    parentCategory: 'jobs',
    keywords: ['job', 'vacancy', 'recruitment', 'bharti', 'bpsc', 'ssc', 'rrb', 'police'],
    group: 'jobs'
  },
  'bihar-jobs': {
    id: 'bihar-jobs',
    titleEn: 'Bihar Government Jobs 2026',
    titleHi: 'बिहार सरकारी नौकरी 2026 (Bihar Jobs)',
    shortEn: 'Bihar Jobs',
    shortHi: 'बिहार जॉब्स',
    descriptionEn: 'All Bihar state recruitment updates including BPSC, BSSC, CSBC Bihar Police, Daroga, Teacher TRE 4.0, and District jobs.',
    descriptionHi: 'BPSC, BSSC, CSBC बिहार पुलिस, दरोगा, शिक्षक भर्ती (TRE 4.0) और जिला स्तरीय सभी बिहार सरकारी नौकरियां।',
    parentCategory: 'jobs',
    stateFilter: 'Bihar',
    keywords: ['bihar', 'bpsc', 'bssc', 'csbc', 'bpssc', 'daroga', 'constable', 'tre', 'teacher', 'rojgar'],
    group: 'jobs'
  },
  'central-jobs': {
    id: 'central-jobs',
    titleEn: 'Central Government Jobs 2026',
    titleHi: 'केंद्रीय सरकारी नौकरी 2026 (Central Jobs)',
    shortEn: 'Central Jobs',
    shortHi: 'सेंट्रल जॉब्स',
    descriptionEn: 'All-India Central Govt vacancies from SSC, UPSC, Indian Railways (RRB), Banking, Defence, Army, and PSUs.',
    descriptionHi: 'SSC, UPSC, रेलवे (RRB), बैंकिंग, सेना, डिफेंस और केंद्रीय विभागों की अखिल भारतीय सरकारी नौकरियां।',
    parentCategory: 'jobs',
    stateFilter: 'Central',
    keywords: ['ssc', 'rrb', 'railway', 'upsc', 'bank', 'sbi', 'bob', 'army', 'aoc', 'aai', 'income tax', 'central'],
    group: 'jobs'
  },
  'bihar-yojana': {
    id: 'bihar-yojana',
    titleEn: 'Bihar Government Schemes (Bihar Yojana 2026)',
    titleHi: 'बिहार सरकारी योजना 2026 (Bihar Yojana)',
    shortEn: 'Bihar Yojana',
    shortHi: 'बिहार योजना',
    descriptionEn: 'Flagship Bihar state welfare schemes: Kanya Utthan, Student Credit Card, Udyami Yojana, Diesel Anudan, Sauchalay Yojana, and DBT subsidies.',
    descriptionHi: 'बिहार सरकार की प्रमुख योजनाएं: कन्या उत्थान, स्टूडेंट क्रेडिट कार्ड, उद्यमी योजना, डीजल अनुदान, शौचालय योजना व डीबीटी लाभ।',
    parentCategory: 'schemes',
    stateFilter: 'Bihar',
    keywords: ['bihar', 'yojana', 'scheme', 'udyami', 'kanya', 'credit card', 'diesel', 'sauchalay', 'tricycle', 'sahyog'],
    group: 'schemes'
  },
  'pms-scholarship': {
    id: 'pms-scholarship',
    titleEn: 'Bihar Post Matric Scholarship (PMS 2026)',
    titleHi: 'बिहार पोस्ट मैट्रिक स्कॉलरशिप (PMS 2026)',
    shortEn: 'PMS Scholarship',
    shortHi: 'PMS छात्रवृत्ति',
    descriptionEn: 'Complete guide to Bihar PMS Online Portal for SC, ST, BC, and EBC students studying in 11th, 12th, ITI, Diploma, UG, and PG courses.',
    descriptionHi: 'SC, ST, BC और EBC वर्ग के छात्रों के लिए बिहार पोस्ट मैट्रिक छात्रवृत्ति (11वीं, 12वीं, स्नातक, ITI, डिप्लोमा, पीजी) ऑनलाइन आवेदन व स्टेटस।',
    parentCategory: 'scholarships',
    stateFilter: 'Bihar',
    keywords: ['pms', 'post matric', 'medhasoft', 'bc', 'ebc', 'sc', 'st', 'scholarship'],
    officialPortalUrl: 'https://pmsonline.bih.nic.in',
    officialPortalName: 'pmsonline.bih.nic.in',
    group: 'scholarships',
    highlights: [
      { labelEn: 'Eligible Categories', labelHi: 'पात्र वर्ग', valueEn: 'SC, ST, BC & EBC (Bihar)', valueHi: 'SC, ST, BC एवं EBC (बिहार)' },
      { labelEn: 'Courses Covered', labelHi: 'कोर्स', valueEn: '11th, 12th, ITI, Diploma, UG, PG', valueHi: '11वीं, 12वीं, ITI, डिप्लोमा, UG, PG' },
      { labelEn: 'Payment Mode', labelHi: 'भुगतान माध्यम', valueEn: 'Direct Bank Transfer (DBT)', valueHi: 'सीधे खाते में (DBT)' }
    ],
    stepsEn: [
      'Visit official Bihar PMS Online Portal at pmsonline.bih.nic.in.',
      'Select BC/EBC or SC/ST Student Registration portal and verify Aadhaar.',
      'Upload Domicile, Caste, Income Certificate, Bonafide & Fee Receipt.',
      'Submit final application and track Institute & District verification status.'
    ],
    stepsHi: [
      'आधिकारिक पोर्टल pmsonline.bih.nic.in पर जाएं।',
      'अपनी श्रेणी (BC/EBC या SC/ST) चुनकर आधार सत्यापन व पंजीकरण पूरा करें।',
      'निवास, जाति, आय प्रमाण पत्र, बोनाफाइड और फीस रसीद अपलोड करें।',
      'फॉर्म सबमिट करें और कॉलेज व जिला स्तर पर वेरिफिकेशन स्टेटस चेक करें।'
    ]
  },
  'nsp-scholarship': {
    id: 'nsp-scholarship',
    titleEn: 'National Scholarship Portal (NSP 2026)',
    titleHi: 'नेशनल स्कॉलरशिप पोर्टल (NSP 2026)',
    shortEn: 'NSP Scholarship',
    shortHi: 'NSP छात्रवृत्ति',
    descriptionEn: 'Central Government National Scholarship Portal (scholarships.gov.in) OTR registration, Central Sector Scheme, Pre/Post Matric, and renewal guide.',
    descriptionHi: 'भारत सरकार के नेशनल स्कॉलरशिप पोर्टल (scholarships.gov.in) पर OTR रजिस्ट्रेशन, सेंट्रल सेक्टर, प्री/पोस्ट मैट्रिक व नवीनीकरण प्रक्रिया।',
    parentCategory: 'scholarships',
    stateFilter: 'Central',
    keywords: ['nsp', 'national scholarship', 'otr', 'central sector', 'minority', 'scholarship'],
    officialPortalUrl: 'https://scholarships.gov.in',
    officialPortalName: 'scholarships.gov.in',
    group: 'scholarships',
    highlights: [
      { labelEn: 'Registration', labelHi: 'पंजीकरण', valueEn: 'One Time Registration (OTR)', valueHi: 'वन टाइम रजिस्ट्रेशन (OTR)' },
      { labelEn: 'Coverage', labelHi: 'कवरेज', valueEn: 'All India Students (Class 1–PG)', valueHi: 'संपूर्ण भारत (कक्षा 1 से PG)' },
      { labelEn: 'Official Site', labelHi: 'पोर्टल', valueEn: 'scholarships.gov.in', valueHi: 'scholarships.gov.in' }
    ]
  },
  'kanya-utthan': {
    id: 'kanya-utthan',
    titleEn: 'Mukhyamantri Kanya Utthan Yojana 2026',
    titleHi: 'मुख्यमंत्री कन्या उत्थान योजना 2026',
    shortEn: 'Kanya Utthan',
    shortHi: 'कन्या उत्थान',
    descriptionEn: 'Bihar Medhasoft Portal updates for Inter Pass (₹25,000) and Graduation Pass (₹50,000) Mukhyamantri Kanya Utthan incentive scheme.',
    descriptionHi: 'बिहार मेधासॉफ्ट पोर्टल पर इंटर पास (₹25,000) व स्नातक पास (₹50,000) मुख्यमंत्री कन्या उत्थान प्रोत्साहन राशि आवेदन, लिस्ट व पेमेंट स्टेटस।',
    parentCategory: 'scholarships',
    stateFilter: 'Bihar',
    keywords: ['kanya utthan', 'medhasoft', '50000', '25000', 'snatak', 'graduation', 'inter pass', 'balika'],
    officialPortalUrl: 'https://medhasoft.bih.nic.in',
    officialPortalName: 'medhasoft.bih.nic.in',
    group: 'scholarships',
    highlights: [
      { labelEn: 'Inter Pass Benefit', labelHi: 'इंटर पास राशि', valueEn: '₹25,000 (Unmarried Girls)', valueHi: '₹25,000 (अविवाहित छात्राएं)' },
      { labelEn: 'Graduation Benefit', labelHi: 'स्नातक पास राशि', valueEn: '₹50,000 (All Categories)', valueHi: '₹50,000 (सभी वर्ग)' },
      { labelEn: 'Portal', labelHi: 'आधिकारिक पोर्टल', valueEn: 'medhasoft.bih.nic.in', valueHi: 'medhasoft.bih.nic.in' }
    ]
  },
  'bihar-board': {
    id: 'bihar-board',
    titleEn: 'Bihar Board (BSEB) Updates 2026',
    titleHi: 'बिहार बोर्ड (BSEB) अपडेट्स 2026',
    shortEn: 'Bihar Board',
    shortHi: 'बिहार बोर्ड',
    descriptionEn: 'BSEB Matric (10th), Inter (12th), OFSS Admission, STET, DElEd, Dummy Admit Card, Results, Scrutiny, and Compartment updates.',
    descriptionHi: 'बिहार विद्यालय परीक्षा समिति (BSEB) मैट्रिक (10वीं), इंटर (12वीं), OFSS एडमिशन, STET, DElEd, एडमिट कार्ड और रिजल्ट अपडेट्स।',
    parentCategory: 'education',
    stateFilter: 'Bihar',
    keywords: ['bseb', 'bihar board', 'matric', 'inter', 'ofss', '10th', '12th', 'stet', 'deled'],
    officialPortalUrl: 'https://biharboardonline.bihar.gov.in',
    officialPortalName: 'biharboardonline.bihar.gov.in',
    group: 'education'
  },
  'lnmu': {
    id: 'lnmu',
    titleEn: 'LNMU Darbhanga Updates 2026',
    titleHi: 'ललित नारायण मिथिला विश्वविद्यालय (LNMU) 2026',
    shortEn: 'LNMU',
    shortHi: 'LNMU अपडेट',
    descriptionEn: 'Lalit Narayan Mithila University (Darbhanga) UG/PG Admission, Merit List, Exam Form, Admit Card, Part 1/2/3 & Semester Results.',
    descriptionHi: 'LNMU दरभंगा UG/PG एडमिशन, मेरिट लिस्ट, परीक्षा फॉर्म, एडमिट कार्ड, पार्ट-1/2/3 और सेमेस्टर रिजल्ट की ताज़ा जानकारी।',
    parentCategory: 'university',
    stateFilter: 'Bihar',
    keywords: ['lnmu', 'darbhanga', 'mithila', 'university', 'ug', 'pg', 'semester', 'merit list', 'b.ed'],
    officialPortalUrl: 'https://lnmu.ac.in',
    officialPortalName: 'lnmu.ac.in',
    group: 'education'
  },
  'deled': {
    id: 'deled',
    titleEn: 'Bihar DElEd 2026 Updates',
    titleHi: 'बिहार D.El.Ed. 2026 अपडेट्स',
    shortEn: 'DElEd',
    shortHi: 'D.El.Ed.',
    descriptionEn: 'Bihar Board DElEd Entrance Exam 2026, Answer Key, Result, Rank Card, Counselling, Merit List, and College Allotment.',
    descriptionHi: 'बिहार D.El.Ed. संयुक्त प्रवेश परीक्षा, उत्तर कुंजी, रिजल्ट, रैंक कार्ड, काउंसलिंग और कॉलेज आवंटन मेरिट लिस्ट अपडेट।',
    parentCategory: 'admission',
    stateFilter: 'Bihar',
    keywords: ['deled', 'd.el.ed', 'bseb', 'teacher', 'admission', 'counselling', 'entrance'],
    officialPortalUrl: 'https://www.deledbihar.com',
    officialPortalName: 'deledbihar.com',
    group: 'education'
  },
  'agriculture': {
    id: 'agriculture',
    titleEn: 'Agriculture & Krishi Updates 2026',
    titleHi: 'कृषि एवं किसान अपडेट्स 2026 (Agriculture)',
    shortEn: 'Agriculture',
    shortHi: 'कृषि विभाग',
    descriptionEn: 'DBT Agriculture Bihar, PM Kisan, Diesel Anudan, Seed Subsidy, Crop Insurance, KCC, and Agricultural Department notices.',
    descriptionHi: 'डीबीटी एग्रीकल्चर बिहार, पीएम किसान, डीजल अनुदान, बीज अनुदान, फसल सहायता योजना और कृषि विभाग की ताज़ा सूचनाएं।',
    parentCategory: 'schemes',
    keywords: ['agriculture', 'kisan', 'farmer', 'diesel', 'anudan', 'krishi', 'crop', 'dbt', 'seed'],
    officialPortalUrl: 'https://dbtagriculture.bihar.gov.in',
    officialPortalName: 'dbtagriculture.bihar.gov.in',
    group: 'agriculture'
  },
  'farmer-schemes': {
    id: 'farmer-schemes',
    titleEn: 'Farmer Schemes & Subsidies 2026',
    titleHi: 'किसान सरकारी योजनाएं एवं अनुदान 2026',
    shortEn: 'Farmer Schemes',
    shortHi: 'किसान योजनाएं',
    descriptionEn: 'Complete information on PM Kisan ₹6,000 installment, eKYC, Bihar Diesel Anudan, PM Fasal Bima Yojana, and Kisan Credit Card.',
    descriptionHi: 'पीएम किसान सम्मान निधि ₹6,000 किस्त व eKYC, बिहार डीजल अनुदान, फसल बीमा योजना और किसान क्रेडिट कार्ड (KCC) की पूरी जानकारी।',
    parentCategory: 'schemes',
    keywords: ['kisan', 'pm kisan', 'farmer', 'diesel', 'anudan', 'subsidy', 'ekyc', 'agriculture'],
    officialPortalUrl: 'https://pmkisan.gov.in',
    officialPortalName: 'pmkisan.gov.in',
    group: 'agriculture',
    highlights: [
      { labelEn: 'PM Kisan Grant', labelHi: 'पीएम किसान सहायता', valueEn: '₹6,000 / Year (3 Installments)', valueHi: '₹6,000 / वर्ष (3 किस्त)' },
      { labelEn: 'Bihar Diesel Anudan', labelHi: 'बिहार डीजल अनुदान', valueEn: 'DBT Subsidy per Acre', valueHi: 'प्रति एकड़ डीबीटी अनुदान' },
      { labelEn: 'Key Requirement', labelHi: 'मुख्य शर्त', valueEn: 'Aadhaar eKYC & NPCI Bank', valueHi: 'आधार eKYC व NPCI खाता' }
    ]
  },
  'aadhaar': {
    id: 'aadhaar',
    titleEn: 'Aadhaar Card Online Services (UIDAI)',
    titleHi: 'आधार कार्ड ऑनलाइन सेवाएं (Aadhaar)',
    shortEn: 'Aadhaar',
    shortHi: 'आधार कार्ड',
    descriptionEn: 'Download e-Aadhaar, update address/name online, check PVC card status, link mobile/PAN, and verify Aadhaar history via myAadhaar.',
    descriptionHi: 'ई-आधार डाउनलोड, पता व नाम सुधार, PVC कार्ड ऑर्डर, आधार-पैन लिंक और स्टेटस जांच की आधिकारिक UIDAI सेवाएं।',
    parentCategory: 'services',
    keywords: ['aadhaar', 'uidai', 'ekyc', 'aadhar', 'identity'],
    officialPortalUrl: 'https://myaadhaar.uidai.gov.in',
    officialPortalName: 'myaadhaar.uidai.gov.in',
    group: 'services',
    stepsEn: [
      'Open the official UIDAI portal at myaadhaar.uidai.gov.in.',
      'Login using your 12-digit Aadhaar number and registered mobile OTP.',
      'Select Download Aadhaar, Update Address, Order PVC Card, or Document Update.'
    ],
    stepsHi: [
      'आधिकारिक पोर्टल myaadhaar.uidai.gov.in पर जाएं।',
      '12 अंकों का आधार नंबर और मोबाइल OTP दर्ज करके लॉगिन करें।',
      'ई-आधार डाउनलोड, पता सुधार, डॉक्यूमेंट अपडेट या PVC कार्ड सेवा चुनें।'
    ]
  },
  'pan-card': {
    id: 'pan-card',
    titleEn: 'PAN Card & Instant e-PAN Services',
    titleHi: 'पैन कार्ड व इंस्टेंट ई-पैन सेवाएं (PAN Card)',
    shortEn: 'PAN Card',
    shortHi: 'पैन कार्ड',
    descriptionEn: 'Apply for Instant e-PAN free via Income Tax portal, link Aadhaar with PAN, reprint PAN card, and verify PAN status online.',
    descriptionHi: 'आयकर विभाग पोर्टल से निशुल्क इंस्टेंट ई-पैन आवेदन, पैन-आधार लिंक, सुधार, री-प्रिंट और पैन स्टेटस जांच की पूरी प्रक्रिया।',
    parentCategory: 'services',
    keywords: ['pan', 'e-pan', 'income tax', 'nsdl', 'uti', 'aadhaar link'],
    officialPortalUrl: 'https://www.incometax.gov.in',
    officialPortalName: 'incometax.gov.in',
    group: 'services',
    stepsEn: [
      'Visit incometax.gov.in for Instant e-PAN (free using Aadhaar OTP).',
      'Click "Instant e-PAN" → "Get New e-PAN" or "Check Status / Download PAN".',
      'Verify Aadhaar-PAN link status directly from Quick Links.'
    ],
    stepsHi: [
      'निशुल्क इंस्टेंट ई-पैन हेतु incometax.gov.in पर जाएं।',
      '"Instant e-PAN" विकल्प चुनें और आधार OTP से वेरिफाई करें।',
      'Quick Links से आधार-पैन लिंक स्टेटस की तुरंत जांच करें।'
    ]
  },
  'voter-id': {
    id: 'voter-id',
    titleEn: 'Voter ID Card & e-EPIC Services (ECI)',
    titleHi: 'वोटर आईडी कार्ड व e-EPIC सेवाएं (Voter ID)',
    shortEn: 'Voter ID',
    shortHi: 'वोटर कार्ड',
    descriptionEn: 'New Voter Registration (Form 6), Correction/Address Change (Form 8), e-EPIC download, and application status on voters.eci.gov.in.',
    descriptionHi: 'नया वोटर कार्ड (फॉर्म-6), नाम/पता सुधार (फॉर्म-8), e-EPIC डाउनलोड और स्टेटस चेक करने की आधिकारिक निर्वाचन आयोग सेवा।',
    parentCategory: 'services',
    keywords: ['voter', 'epic', 'nvsp', 'form 8', 'form 6', 'election'],
    officialPortalUrl: 'https://voters.eci.gov.in',
    officialPortalName: 'voters.eci.gov.in',
    group: 'services',
    stepsEn: [
      'Go to voters.eci.gov.in and login with your registered mobile number.',
      'Fill Form 6 for new registration or Form 8 for name/address/photo correction.',
      'Download digital e-EPIC card once approved by BLO/ERO.'
    ],
    stepsHi: [
      'voters.eci.gov.in पोर्टल पर मोबाइल नंबर से लॉगिन करें।',
      'नए कार्ड के लिए फॉर्म-6 या सुधार के लिए फॉर्म-8 ऑनलाइन भरें।',
      'सत्यापन के बाद अपना डिजिटल e-EPIC वोटर कार्ड डाउनलोड करें।'
    ]
  },
  'ration-card': {
    id: 'ration-card',
    titleEn: 'Bihar Ration Card (EPDS) Services',
    titleHi: 'बिहार राशन कार्ड ऑनलाइन सेवाएं (EPDS)',
    shortEn: 'Ration Card',
    shortHi: 'राशन कार्ड',
    descriptionEn: 'Apply for new Bihar Ration Card, add/remove family members, download ration card list, check status, and eKYC guide via EPDS Bihar.',
    descriptionHi: 'नए बिहार राशन कार्ड आवेदन, सदस्य जोड़ने/हटाने, लाभार्थी सूची डाउनलोड, स्टेटस और राशन कार्ड eKYC की संपूर्ण जानकारी।',
    parentCategory: 'services',
    stateFilter: 'Bihar',
    keywords: ['ration', 'epds', 'rcms', 'ekyc', 'food', 'nfsa'],
    officialPortalUrl: 'https://epds.bihar.gov.in',
    officialPortalName: 'epds.bihar.gov.in',
    group: 'services',
    stepsEn: [
      'Visit epds.bihar.gov.in for RCMS reports, lists & application portal.',
      'Login via Jan Parichay (MeriPehchaan) to apply for new card or modification.',
      'Track verification status and complete dealer biometric eKYC.'
    ],
    stepsHi: [
      'राशन कार्ड सूची व स्थिति जांच हेतु epds.bihar.gov.in पर जाएं।',
      'नए आवेदन या सुधार के लिए जन परिचय (MeriPehchaan) से लॉगिन करें।',
      'आवेदन स्थिति ट्रैक करें और नजदीकी डीलर के पास eKYC पूरा करें।'
    ]
  },
  'ayushman-bharat': {
    id: 'ayushman-bharat',
    titleEn: 'Ayushman Bharat Card (PM-JAY ₹5 Lakh Health Cover)',
    titleHi: 'आयुष्मान भारत कार्ड (₹5 लाख मुफ्त इलाज)',
    shortEn: 'Ayushman Bharat',
    shortHi: 'आयुष्मान भारत',
    descriptionEn: 'Check Ayushman Bharat PM-JAY eligibility, download Golden Card online, complete eKYC, and locate empaneled hospitals.',
    descriptionHi: 'आयुष्मान भारत (PM-JAY) पात्रता जांच, गोल्डन कार्ड डाउनलोड, आधार eKYC और मुफ्त इलाज वाले सूचीबद्ध अस्पतालों की जानकारी।',
    parentCategory: 'services',
    keywords: ['ayushman', 'pm-jay', 'health', 'golden card', 'nha', '5 lakh'],
    officialPortalUrl: 'https://beneficiary.nha.gov.in',
    officialPortalName: 'beneficiary.nha.gov.in',
    group: 'services',
    highlights: [
      { labelEn: 'Annual Health Cover', labelHi: 'सालाना मुफ्त इलाज', valueEn: '₹5,00,000 per Family', valueHi: '₹5,00,000 प्रति परिवार' },
      { labelEn: 'Official Portal', labelHi: 'आधिकारिक पोर्टल', valueEn: 'beneficiary.nha.gov.in', valueHi: 'beneficiary.nha.gov.in' },
      { labelEn: 'Eligibility Check', labelHi: 'पात्रता जांच', valueEn: 'Ration Card / Family ID', valueHi: 'राशन कार्ड / आधार संख्या' }
    ]
  },
  'rtps': {
    id: 'rtps',
    titleEn: 'RTPS Bihar (Caste, Income, Domicile & NCL)',
    titleHi: 'RTPS बिहार (जाति, आय, निवास एवं NCL प्रमाण पत्र)',
    shortEn: 'RTPS Bihar',
    shortHi: 'RTPS बिहार',
    descriptionEn: 'Apply online and download Caste, Income, Residence (Domicile), OBC NCL, and EWS certificates directly from Bihar ServicePlus portal.',
    descriptionHi: 'बिहार सर्विस प्लस (RTPS) पोर्टल से जाति, आय, निवास, OBC NCL एवं EWS प्रमाण पत्र ऑनलाइन आवेदन, स्टेटस व डाउनलोड करने की विधि।',
    parentCategory: 'services',
    stateFilter: 'Bihar',
    keywords: ['rtps', 'caste', 'income', 'residence', 'domicile', 'ncl', 'ews', 'serviceplus', 'certificate'],
    officialPortalUrl: 'https://serviceonline.bihar.gov.in',
    officialPortalName: 'serviceonline.bihar.gov.in',
    group: 'services',
    stepsEn: [
      'Open serviceonline.bihar.gov.in (RTPS Bihar ServicePlus).',
      'Go to General Administration Department → Caste / Income / Residence Certificate.',
      'Fill details, upload Aadhaar copy, and download digitally signed certificate via Application Reference No.'
    ],
    stepsHi: [
      'serviceonline.bihar.gov.in (RTPS बिहार) पर जाएं।',
      'सामान्य प्रशासन विभाग चुनकर जाति, आय या निवास प्रमाण पत्र का चयन करें।',
      'विवरण भरें, आधार अपलोड करें और आवेदन संख्या से प्रमाण पत्र डाउनलोड करें।'
    ]
  },
  'e-shram': {
    id: 'e-shram',
    titleEn: 'E-Shram Card Registration & Update 2026',
    titleHi: 'ई-श्रम कार्ड पंजीकरण एवं अपडेट 2026 (E-Shram)',
    shortEn: 'E-Shram',
    shortHi: 'ई-श्रम कार्ड',
    descriptionEn: 'Self-registration for unorganized workers, E-Shram UAN card download, profile update, and PM-SYM pension benefits.',
    descriptionHi: 'असंगठित क्षेत्र के श्रमिकों के लिए ई-श्रम कार्ड रजिस्ट्रेशन, UAN कार्ड डाउनलोड, प्रोफाइल अपडेट और सरकारी बीमा/पेंशन लाभ।',
    parentCategory: 'services',
    keywords: ['eshram', 'e-shram', 'uan', 'shramik', 'labour', 'worker'],
    officialPortalUrl: 'https://eshram.gov.in',
    officialPortalName: 'eshram.gov.in',
    group: 'services',
    stepsEn: [
      'Visit eshram.gov.in and click "Register on eShram".',
      'Verify Aadhaar linked mobile number with OTP.',
      'Enter bank, occupation & address details and download your UAN e-Shram Card.'
    ],
    stepsHi: [
      'eshram.gov.in पर जाएं और "Register on eShram" चुनें।',
      'आधार से लिंक मोबाइल नंबर पर प्राप्त OTP से सत्यापन करें।',
      'बैंक व काम का विवरण भरकर अपना UAN ई-श्रम कार्ड डाउनलोड करें।'
    ]
  }
};

export const getTopicPage = (id: string): TopicPageConfig | undefined => {
  return TOPIC_PAGES[id];
};

export const filterPostsForTopic = (posts: PostItem[], topic: TopicPageConfig): PostItem[] => {
  const byKeyword = posts.filter((post) => {
    const haystack = [
      post.titleEn,
      post.titleHi,
      post.shortSummaryEn,
      post.shortSummaryHi,
      post.organizationEn,
      post.organizationHi,
      post.subcategory || '',
      post.department || '',
      post.slug,
      ...(post.tags || []),
      ...(post.seoKeywords || [])
    ].join(' ').toLowerCase();

    if (topic.stateFilter === 'Bihar' && post.stateScope !== 'Bihar') return false;
    if (topic.stateFilter === 'Central' && post.stateScope !== 'Central') return false;

    const categoryMatch = topic.parentCategory ? post.category === topic.parentCategory : false;
    const keywordMatch = topic.keywords.some((kw) => haystack.includes(kw.toLowerCase()));

    // For broad pages like latest-jobs/bihar-jobs/central-jobs/bihar-yojana, match category + state strictly
    if (['latest-jobs', 'bihar-jobs', 'central-jobs', 'bihar-yojana'].includes(topic.id)) {
      if (topic.id === 'bihar-jobs') {
        return post.stateScope === 'Bihar' && (post.category === 'jobs' || post.category === 'bihar');
      }
      if (topic.id === 'central-jobs') {
        return post.stateScope === 'Central' && (post.category === 'jobs' || post.category === 'central');
      }
      if (topic.id === 'latest-jobs') {
        return post.category === 'jobs' || post.category === 'central';
      }
      if (topic.id === 'bihar-yojana') {
        return post.stateScope === 'Bihar' && (post.category === 'schemes' || post.category === 'scholarships');
      }
    }

    return keywordMatch || (categoryMatch && topic.stateFilter && topic.stateFilter !== 'All');
  });

  // Fallback to parent category if exact keyword filter is empty so pages stay rich & useful
  if (byKeyword.length === 0 && topic.parentCategory) {
    return posts.filter((p) => {
      if (topic.stateFilter === 'Bihar' && p.stateScope !== 'Bihar') return false;
      if (topic.stateFilter === 'Central' && p.stateScope !== 'Central') return false;
      return p.category === topic.parentCategory;
    });
  }

  return byKeyword;
};

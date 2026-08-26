import React, { useState } from 'react';
import { 
  PlusCircle, 
  Trash2, 
  Edit3, 
  Save, 
  Download, 
  RefreshCw, 
  ArrowLeft, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  ShieldCheck, 
  Lock, 
  Key,
  User,
  KeyRound,
  LogOut, 
  AlertCircle, 
  ExternalLink, 
  Globe, 
  Sparkles, 
  FileText, 
  Search,
  Building2, 
  Calendar, 
  DollarSign, 
  UserCheck, 
  Check, 
  BarChart3, 
  Layers, 
  ShieldAlert, 
  Shield, 
  RotateCcw,
  Plus,
  Award,
  HelpCircle,
  Clock
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PostItem, CategoryType, VerificationStatus, ComputedStatus, EligibilityItem, FaqItem } from '../types';
import { CATEGORIES } from '../data/categories';

// Generates a random 5-character alphanumeric captcha
const generateCaptchaCode = (): string => {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

// Preset templates for quick post creation
const POST_TEMPLATES: Record<string, { label: string; icon: string; data: Partial<PostItem> }> = {
  job: {
    label: '💼 सरकारी नौकरी (Govt Job)',
    icon: '💼',
    data: {
      category: 'jobs',
      year: 2026,
      stateScope: 'Bihar',
      computedStatus: 'LIVE',
      verificationStatus: 'OFFICIAL_VERIFIED',
      titleEn: 'BPSC Recruitment 2026 Online Application Form',
      titleHi: 'बीपीएससी भर्ती 2026 ऑनलाइन आवेदन फॉर्म',
      shortSummaryEn: 'Online applications are invited for recruitment of various posts in Bihar Govt departments.',
      shortSummaryHi: 'बिहार सरकार के विभागों में विभिन्न पदों पर भर्ती हेतु ऑनलाइन आवेदन आमंत्रित किए गए हैं।',
      organizationEn: 'Bihar Public Service Commission (BPSC)',
      organizationHi: 'बिहार लोक सेवा आयोग (बीपीएससी)',
      postNameEn: 'Various Posts 2026',
      postNameHi: 'विभिन्न पद 2026',
      advertisementNumber: 'Advt No. 02/2026',
      totalVacanciesOrAmount: '1,500 Posts',
      salaryPayScale: 'Level-7 (₹44,900 - ₹1,42,400)',
      importantDates: {
        notificationDate: '2026-02-01',
        applicationStart: 'Active Now',
        applicationLastDate: '2026-03-31',
        feePaymentLastDate: '2026-03-31',
        examDate: 'May 2026',
        admitCardDate: 'To be notified'
      },
      applicationFee: {
        generalObcEws: '₹600/-',
        scStPwd: '₹150/-',
        female: '₹150/-',
        paymentMode: 'Online Net Banking / Debit / Credit Card / UPI'
      },
      ageLimit: {
        minAge: '20 Years',
        maxAge: '37 Years (Male) / 40 Years (Female)',
        asOnDate: '01/08/2026',
        ageRelaxationRule: 'As per Bihar Govt Rules (BC/EBC: 3 Years, SC/ST: 5 Years)'
      },
      vacancyBreakdown: {
        ur: '550',
        ews: '150',
        obc: '200',
        ebc: '270',
        sc: '240',
        st: '20',
        female: '525',
        total: '1,500'
      },
      eligibility: [
        {
          postName: 'General Administrative Posts',
          totalPosts: '1,500 Posts',
          qualification: 'Bachelor Degree in any stream from a recognized University',
          eligibilityEn: 'Passed Graduation from any UGC recognized university.',
          eligibilityHi: 'किसी भी मान्यता प्राप्त विश्वविद्यालय से स्नातक (Graduation) उत्तीर्ण।'
        }
      ],
      selectionProcess: {
        en: ['Preliminary Written Exam (Objective)', 'Main Written Exam (Descriptive)', 'Personal Interview', 'Document Verification & Medical Test'],
        hi: ['प्रारंभिक वस्तुनिष्ठ परीक्षा', 'मुख्य लिखित परीक्षा', 'साक्षात्कार (Interview)', 'दस्तावेज सत्यापन व मेडिकल जांच']
      },
      requiredDocuments: {
        en: ['Aadhaar Card / Photo ID', 'Educational Certificates & Marksheets', 'Category / Caste Certificate (if applicable)', 'Recent Passport Size Photograph & Signature'],
        hi: ['आधार कार्ड / फोटो पहचान पत्र', 'शैक्षणिक योग्यता अंक पत्र एवं प्रमाण पत्र', 'जाति / ईडब्ल्यूएस प्रमाण पत्र', 'हाल की पासपोर्ट साइज फोटो एवं हस्ताक्षर']
      },
      howToApply: {
        en: ['Visit the official website of the commission.', 'Click on Online Application link.', 'Complete registration with mobile and email.', 'Fill personal & educational details, upload photo and signature.', 'Pay application fee and print confirmation page.'],
        hi: ['आयोग की आधिकारिक वेबसाइट पर जाएं।', 'ऑनलाइन आवेदन लिंक पर क्लिक करें।', 'पंजीकरण कर व्यक्तिगत व शैक्षणिक विवरण भरें।', 'फोटो एवं हस्ताक्षर अपलोड करें।', 'आवेदन शुल्क का भुगतान कर अंतिम प्रिंटआउट सुरक्षित रखें।']
      },
      officialLinks: {
        applyOnlineUrl: 'https://onlinebpsc.bihar.gov.in',
        officialNotificationPdfUrl: 'https://bpsc.bihar.gov.in/notices/2026.pdf',
        officialWebsiteUrl: 'https://bpsc.bihar.gov.in'
      },
      primarySourceName: 'Bihar Public Service Commission (bpsc.bihar.gov.in)',
      primarySourceUrl: 'https://bpsc.bihar.gov.in',
      faqs: [
        {
          questionEn: 'What is the last date to apply?',
          questionHi: 'आवेदन करने की अंतिम तिथि क्या है?',
          answerEn: 'The last date to submit online application is 31 March 2026.',
          answerHi: 'ऑनलाइन आवेदन जमा करने की अंतिम तिथि 31 मार्च 2026 है।'
        }
      ],
      tags: ['Scheme 2 U', 'BPSC 2026', 'Bihar Govt Job']
    }
  },
  admitCard: {
    label: '🎫 प्रवेश पत्र (Admit Card)',
    icon: '🎫',
    data: {
      category: 'admit-card',
      year: 2026,
      stateScope: 'Bihar',
      computedStatus: 'ADMIT_CARD',
      verificationStatus: 'OFFICIAL_VERIFIED',
      titleEn: 'Bihar Police Constable Admit Card 2026 Download Hall Ticket',
      titleHi: 'बिहार पुलिस कांस्टेबल एडमिट कार्ड 2026 डाउनलोड हॉल टिकट',
      shortSummaryEn: 'Download official admit card and check exam city center for Constable written exam.',
      shortSummaryHi: 'सिपाही भर्ती लिखित परीक्षा हेतु आधिकारिक प्रवेश पत्र व परीक्षा केंद्र विवरण डाउनलोड करें।',
      organizationEn: 'Central Selection Board of Constable (CSBC)',
      organizationHi: 'केंद्रीय चयन पर्षद (सिपाही भर्ती)',
      postNameEn: 'Constable (सिपाही)',
      advertisementNumber: 'Advt No. 01/2026',
      totalVacanciesOrAmount: '19,500 Posts',
      importantDates: {
        admitCardDate: 'Available Now',
        examDate: 'March / April 2026',
        resultDate: 'To be notified'
      },
      officialLinks: {
        admitCardUrl: 'https://csbc.bihar.gov.in/admit-card',
        officialWebsiteUrl: 'https://csbc.bihar.gov.in'
      },
      primarySourceName: 'CSBC Bihar Portal',
      primarySourceUrl: 'https://csbc.bihar.gov.in',
      tags: ['CSBC 2026', 'Admit Card', 'Bihar Police']
    }
  },
  result: {
    label: '📜 परीक्षा परिणाम (Result)',
    icon: '📜',
    data: {
      category: 'results',
      year: 2026,
      stateScope: 'Bihar',
      computedStatus: 'RESULT',
      verificationStatus: 'OFFICIAL_VERIFIED',
      titleEn: 'BSEB Bihar Board 10th / 12th Result 2026 Scorecard',
      titleHi: 'बिहार बोर्ड मैट्रिक / इंटर परीक्षा परिणाम 2026 स्कोरकार्ड',
      shortSummaryEn: 'Bihar School Examination Board has declared the annual secondary result. Check roll code & roll number.',
      shortSummaryHi: 'बिहार विद्यालय परीक्षा समिति द्वारा वार्षिक परीक्षा परिणाम जारी कर दिया गया है। रोल कोड व रोल नंबर से चेक करें।',
      organizationEn: 'Bihar School Examination Board (BSEB)',
      organizationHi: 'बिहार विद्यालय परीक्षा समिति',
      postNameEn: 'Annual Secondary / Senior Secondary Examination 2026',
      advertisementNumber: 'BSEB Annual 2026',
      importantDates: {
        resultDate: 'Declared Today',
        examDate: 'February 2026'
      },
      officialLinks: {
        resultUrl: 'https://results.biharboardonline.com',
        officialWebsiteUrl: 'https://biharboardonline.bihar.gov.in'
      },
      primarySourceName: 'BSEB Official Portal',
      primarySourceUrl: 'https://biharboardonline.bihar.gov.in',
      tags: ['BSEB 2026', 'Result', 'Scorecard']
    }
  },
  scholarship: {
    label: '🎓 छात्रवृत्ति / योजना (Scholarship / Scheme)',
    icon: '🎓',
    data: {
      category: 'scholarships',
      year: 2026,
      stateScope: 'Bihar',
      computedStatus: 'LIVE',
      verificationStatus: 'OFFICIAL_VERIFIED',
      titleEn: 'Bihar Post Matric Scholarship (PMS) 2026 Online Apply',
      titleHi: 'बिहार पोस्ट मैट्रिक स्कॉलरशिप (PMS) 2026 ऑनलाइन आवेदन',
      shortSummaryEn: 'Direct financial assistance for SC, ST, BC & EBC students pursuing post-matric courses in Bihar.',
      shortSummaryHi: 'बिहार में 10वीं के बाद उच्च शिक्षा प्राप्त कर रहे अनुसूचित जाति, जनजाति व पिछड़ा वर्ग के छात्रों हेतु छात्रवृत्ति।',
      organizationEn: 'Education Department, Govt of Bihar',
      organizationHi: 'शिक्षा विभाग, बिहार सरकार',
      postNameEn: 'Post Matric Scholarship 2026',
      advertisementNumber: 'PMS Bihar 2026',
      totalVacanciesOrAmount: '₹2,000 to ₹1,00,000+ Fee Reversal',
      importantDates: {
        applicationStart: 'Active Now',
        applicationLastDate: '30 April 2026',
        scholarshipDisbursal: 'Direct to Bank (DBT)'
      },
      applicationFee: {
        generalObcEws: '₹0 (No Fee)',
        scStPwd: '₹0 (Free)',
        female: '₹0 (Free)',
        paymentMode: 'Free Application'
      },
      requiredDocuments: {
        en: ['Aadhaar Card linked with Bank Account (DBT Active)', 'Caste Certificate (जाति)', 'Income Certificate (आय - below 3 Lakhs)', 'Residential Certificate (निवास)', 'Fee Receipt & Bonafide Certificate from College'],
        hi: ['आधार कार्ड (बैंक डीबीटी सक्रिय)', 'जाति प्रमाण पत्र', 'आय प्रमाण पत्र (3 लाख से कम)', 'निवास प्रमाण पत्र', 'कॉलेज बोनाफाइड व शुल्क रसीद']
      },
      officialLinks: {
        applyOnlineUrl: 'https://pmsonline.bih.nic.in',
        officialWebsiteUrl: 'https://pmsonline.bih.nic.in'
      },
      primarySourceName: 'Medhasoft Bihar NIC Portal',
      primarySourceUrl: 'https://pmsonline.bih.nic.in',
      tags: ['Bihar PMS', 'Scholarship 2026', 'Medhasoft']
    }
  }
};

export const AdminPostManager: React.FC = () => {
  const { 
    language, 
    posts, 
    addPost, 
    updatePost, 
    deletePost, 
    resetPostsToDefault, 
    navigateToHome, 
    navigateToPost,
    isAdminAuthenticated, 
    loginAdmin, 
    logoutAdmin, 
    changeAdminPassword,
    resetAdminPassword,
    isCustomPasswordSet,
    showToast,
    sources
  } = useApp();

  const isHindi = language === 'hi';

  // Login Form State (Single Master Password)
  const [loginPasscode, setLoginPasscode] = useState('');
  const [showLoginPasscode, setShowLoginPasscode] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Password Change Form State
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmPassInput, setConfirmPassInput] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [passwordChangeStatus, setPasswordChangeStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Active Admin Tab - Defaulting to 'posts' so user immediately sees posts & creation
  const [adminTab, setAdminTab] = useState<'posts' | 'audit' | 'sources' | 'security'>('posts');

  // Search & Filter state in All Posts tab
  const [postSearchQuery, setPostSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');

  // Edit / Add Form State
  const [isEditing, setIsEditing] = useState(false);
  const [activeEditingId, setActiveEditingId] = useState<string | null>(null);
  const [formTab, setFormTab] = useState<'basics' | 'dates' | 'fees-age' | 'eligibility' | 'process' | 'links-faqs'>('basics');

  // Form Data State
  const [formData, setFormData] = useState<Partial<PostItem>>({
    year: 2026,
    category: 'jobs',
    stateScope: 'Bihar',
    verificationStatus: 'OFFICIAL_VERIFIED',
    titleEn: '',
    titleHi: '',
    shortSummaryEn: '',
    shortSummaryHi: '',
    organizationEn: '',
    organizationHi: '',
    postNameEn: '',
    postNameHi: '',
    advertisementNumber: 'Advt No. 01/2026',
    totalVacanciesOrAmount: '',
    salaryPayScale: '',
    computedStatus: 'LIVE',
    isNew: true,
    importantDates: {
      applicationStart: 'Active Now',
      applicationLastDate: 'Not Announced',
      examDate: 'To be notified'
    },
    applicationFee: {
      generalObcEws: '₹600/-',
      scStPwd: '₹150/-',
      female: '₹150/-',
      paymentMode: 'Online'
    },
    ageLimit: {
      minAge: '18 Years',
      maxAge: '37 Years',
      asOnDate: '01/08/2026',
      ageRelaxationRule: 'As per Govt Rules'
    },
    vacancyBreakdown: { total: '' },
    eligibility: [
      {
        postName: 'General Post',
        qualification: '10th / 12th / Graduate from recognized Board or University',
        eligibilityEn: 'Passed with required marks from recognized institution.',
        eligibilityHi: 'मान्यता प्राप्त बोर्ड या विश्वविद्यालय से उत्तीर्ण।'
      }
    ],
    requiredDocuments: {
      en: ['Aadhaar Card', 'Educational Marksheets', 'Photo & Signature'],
      hi: ['आधार कार्ड', 'शैक्षणिक अंक पत्र', 'फोटो व हस्ताक्षर']
    },
    selectionProcess: {
      en: ['Written Examination', 'Document Verification'],
      hi: ['लिखित परीक्षा', 'दस्तावेज सत्यापन']
    },
    howToApply: {
      en: ['Visit official website', 'Fill online application form and pay fee', 'Download final printout'],
      hi: ['आधिकारिक वेबसाइट पर जाएं', 'ऑनलाइन फॉर्म भरें व शुल्क जमा करें', 'फाइनल प्रिंटआउट निकालें']
    },
    officialLinks: {
      applyOnlineUrl: '',
      officialNotificationPdfUrl: '',
      officialWebsiteUrl: 'https://bihar.gov.in'
    },
    primarySourceName: 'Government Official Portal',
    primarySourceUrl: 'https://bihar.gov.in',
    faqs: [
      {
        questionEn: 'How to apply for this vacancy?',
        questionHi: 'इस भर्ती के लिए आवेदन कैसे करें?',
        answerEn: 'You can apply online via the official website before the last date.',
        answerHi: 'अंतिम तिथि से पहले आधिकारिक वेबसाइट पर जाकर ऑनलाइन आवेदन कर सकते हैं।'
      }
    ],
    tags: ['Scheme 2 U', '2026 Update', 'Bihar']
  });

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const trimmedPass = loginPasscode.trim();

    if (!trimmedPass) {
      setLoginError(isHindi ? 'कृपया एडमिन पासवर्ड दर्ज करें।' : 'Please enter Admin Password.');
      return;
    }

    setIsLoggingIn(true);
    setTimeout(() => {
      const success = loginAdmin(trimmedPass);
      setIsLoggingIn(false);
      if (!success) {
        setLoginError(isHindi ? 'गलत पासवर्ड! कृपया सही एडमिन पासवर्ड दर्ज करें।' : 'Invalid Password! Please enter the correct admin password.');
      } else {
        setLoginError(null);
        setLoginPasscode('');
      }
    }, 150);
  };

  const handleChangePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChangeStatus(null);

    if (!currentPassInput.trim()) {
      setPasswordChangeStatus({
        type: 'error',
        message: isHindi ? 'कृपया वर्तमान एडमिन पासवर्ड दर्ज करें!' : 'Please enter your current admin password!'
      });
      return;
    }

    if (newPassInput.trim().length < 3) {
      setPasswordChangeStatus({
        type: 'error',
        message: isHindi ? 'नया पासवर्ड कम से कम 3 अक्षरों का होना चाहिए!' : 'New password must be at least 3 characters long!'
      });
      return;
    }

    if (newPassInput !== confirmPassInput) {
      setPasswordChangeStatus({
        type: 'error',
        message: isHindi ? 'नया पासवर्ड और पुष्टि पासवर्ड मेल नहीं खाते!' : 'New password and confirmation do not match!'
      });
      return;
    }

    const res = changeAdminPassword(currentPassInput, newPassInput);
    if (res.success) {
      setPasswordChangeStatus({
        type: 'success',
        message: res.message
      });
      setCurrentPassInput('');
      setNewPassInput('');
      setConfirmPassInput('');
    } else {
      setPasswordChangeStatus({
        type: 'error',
        message: res.message
      });
    }
  };

  const handleApplyTemplate = (key: string) => {
    const template = POST_TEMPLATES[key];
    if (template) {
      setFormData(prev => ({
        ...prev,
        ...template.data
      }));
      showToast(isHindi ? `${template.label} टेम्पलेट लोड किया गया!` : `${template.label} loaded!`);
    }
  };

  const handleStartNew = () => {
    setIsEditing(true);
    setActiveEditingId(null);
    setFormTab('basics');
    handleApplyTemplate('job');
  };

  const handleStartEdit = (post: PostItem) => {
    setIsEditing(true);
    setActiveEditingId(post.id);
    setFormTab('basics');
    setFormData({ ...post });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.titleEn || !formData.titleHi) {
      alert(isHindi ? 'कृपया अंग्रेजी और हिंदी दोनों शीर्षक भरें।' : 'Please enter both English and Hindi titles.');
      return;
    }

    const slug = formData.slug || formData.titleEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    const completePost: PostItem = {
      ...(formData as PostItem),
      id: activeEditingId || `post-custom-${Date.now()}`,
      slug: slug,
      year: formData.year || 2026,
      category: (formData.category || 'jobs') as CategoryType,
      stateScope: (formData.stateScope || 'Bihar') as any,
      verificationStatus: (formData.verificationStatus || 'OFFICIAL_VERIFIED') as VerificationStatus,
      isDemoData: false,
      titleEn: formData.titleEn || '',
      titleHi: formData.titleHi || '',
      shortSummaryEn: formData.shortSummaryEn || formData.titleEn || '',
      shortSummaryHi: formData.shortSummaryHi || formData.titleHi || '',
      organizationEn: formData.organizationEn || 'Government Department',
      organizationHi: formData.organizationHi || 'सरकारी विभाग',
      postNameEn: formData.postNameEn || 'Various Posts',
      postNameHi: formData.postNameHi || 'विभिन्न पद',
      lastUpdated: new Date().toISOString().split('T')[0],
      lastVerifiedDate: new Date().toISOString().split('T')[0],
      postedDate: formData.postedDate || new Date().toISOString().split('T')[0],
      importantDates: formData.importantDates || { applicationLastDate: 'Not Announced' },
      applicationFee: formData.applicationFee || {},
      ageLimit: formData.ageLimit || {},
      vacancyBreakdown: formData.vacancyBreakdown || { total: formData.totalVacanciesOrAmount || '' },
      eligibility: formData.eligibility || [],
      requiredDocuments: formData.requiredDocuments || { en: ['Aadhaar Card'], hi: ['आधार कार्ड'] },
      selectionProcess: formData.selectionProcess || { en: ['Written Exam'], hi: ['लिखित परीक्षा'] },
      howToApply: formData.howToApply || { en: ['Apply online'], hi: ['ऑनलाइन आवेदन करें'] },
      officialLinks: formData.officialLinks || {
        officialWebsiteUrl: 'https://bihar.gov.in'
      },
      primarySourceName: formData.primarySourceName || 'Official Government Portal',
      primarySourceUrl: formData.primarySourceUrl || 'https://bihar.gov.in',
      faqs: formData.faqs || [],
      tags: formData.tags || ['Scheme 2 U', '2026']
    };

    if (activeEditingId) {
      updatePost(completePost);
      showToast(isHindi ? 'पोस्ट सफलतापूर्वक अपडेट हो गई!' : 'Post updated successfully!');
    } else {
      addPost(completePost);
      showToast(isHindi ? 'नई पोस्ट सफलतापूर्वक प्रकाशित हो गई!' : 'New post created & published!');
    }

    setIsEditing(false);
    setActiveEditingId(null);
  };

  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(posts, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `scheme2u_database_2026_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast(isHindi ? 'डेटाबेस JSON डाउनलोड हो गया!' : 'Database JSON exported successfully!');
  };

  // Filtered posts in All Posts view
  const filteredPosts = posts.filter(p => {
    const matchesCategory = selectedCategoryFilter === 'all' || p.category === selectedCategoryFilter;
    const query = postSearchQuery.toLowerCase().trim();
    const matchesSearch = !query || 
      p.titleEn.toLowerCase().includes(query) || 
      p.titleHi.toLowerCase().includes(query) || 
      (p.advertisementNumber && p.advertisementNumber.toLowerCase().includes(query)) ||
      (p.organizationEn && p.organizationEn.toLowerCase().includes(query)) ||
      (p.organizationHi && p.organizationHi.toLowerCase().includes(query));
    return matchesCategory && matchesSearch;
  });

  // Dynamic row additions for Eligibility & FAQs
  const addEligibilityRow = () => {
    const newRow: EligibilityItem = {
      postName: 'General Post',
      qualification: 'Graduate / 10+2 from recognized Board/University',
      eligibilityEn: 'Passed with required marks.',
      eligibilityHi: 'मान्यता प्राप्त बोर्ड या विश्वविद्यालय से उत्तीर्ण।'
    };
    setFormData({
      ...formData,
      eligibility: [...(formData.eligibility || []), newRow]
    });
  };

  const removeEligibilityRow = (index: number) => {
    const current = [...(formData.eligibility || [])];
    current.splice(index, 1);
    setFormData({ ...formData, eligibility: current });
  };

  const addFaqRow = () => {
    const newFaq: FaqItem = {
      questionEn: 'What is the last date to apply?',
      questionHi: 'आवेदन करने की अंतिम तिथि क्या है?',
      answerEn: 'Please refer to the Important Dates table above for verified deadline.',
      answerHi: 'सत्यापित अंतिम तिथि के लिए ऊपर दी गई महत्वपूर्ण तिथियां तालिका देखें।'
    };
    setFormData({
      ...formData,
      faqs: [...(formData.faqs || []), newFaq]
    });
  };

  const removeFaqRow = (index: number) => {
    const current = [...(formData.faqs || [])];
    current.splice(index, 1);
    setFormData({ ...formData, faqs: current });
  };

  // 1. If not authenticated, render Login Card
  if (!isAdminAuthenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto border border-blue-200 dark:border-blue-800 shadow-xs">
            <ShieldCheck className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white">
              {isHindi ? 'Scheme 2 U एडमिन कंट्रोल पैनल' : 'Scheme 2 U Admin Portal'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {isHindi 
                ? 'नया पोस्ट जोड़ने या किसी भी पोस्ट को संपादित करने के लिए एडमिन पासवर्ड दर्ज करें।' 
                : 'Enter your Admin Password to create, edit, or manage posts.'}
            </p>
          </div>

          {/* Auto-Lock Security Notice */}
          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-left text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>{isHindi ? 'स्वतः लॉग आउट सुरक्षा (Auto-Logout Shield)' : 'Auto-Logout Protection Active'}</span>
            </div>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
              {isHindi
                ? 'वेबसाइट पर हर नई विज़िट, टैब बदलने या 5 मिनट निष्क्रिय रहने पर स्वतः लॉग आउट हो जाता है, जिससे आपकी पोस्ट पूरी तरह सुरक्षित रहती है।'
                : 'Automatically logs out whenever you navigate away, switch tabs, or stay idle for 5 minutes to prevent unauthorized edits.'}
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4 text-left">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {isHindi ? 'एडमिन पासवर्ड (Password):' : 'Admin Password:'}
              </label>
              <div className="relative">
                <Key className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showLoginPasscode ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={loginPasscode}
                  onChange={(e) => setLoginPasscode(e.target.value)}
                  autoFocus
                  className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPasscode(!showLoginPasscode)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
                  title={showLoginPasscode ? "Hide Password" : "Show Password"}
                >
                  {showLoginPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isLoggingIn ? (
                <span>{isHindi ? 'सत्यापित हो रहा है...' : 'Logging in...'}</span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isHindi ? 'एडमिन लॉगिन करें (Login)' : 'Login to Admin Panel'}</span>
                </>
              )}
            </button>

            <div className="pt-2 text-center">
              <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                <Lock className="w-3 h-3" />
                <span>{isHindi ? 'सुरक्षित एडमिन एक्सेस: केवल अधिकृत व्यवस्थापक ही लॉगिन कर सकते हैं।' : 'Protected Admin Access: Authorized personnel only.'}</span>
              </p>
            </div>
          </form>

          <div className="pt-2">
            <button
              onClick={navigateToHome}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 cursor-pointer"
            >
              {isHindi ? '← मुख्य वेबसाइट पर वापस जाएं' : '← Back to Website'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Authenticated Admin Dashboard
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <button
              onClick={navigateToHome}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              title="Home"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>{isHindi ? 'एडमिन पोस्ट प्रबंधन एवं नियंत्रण पैनल' : 'Admin Post Management & Editor'}</span>
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {isHindi 
              ? 'नई सरकारी अधिसूचना प्रकाशित करें, किसी भी पोस्ट को संपादित करें या श्रेणीवार जानकारी अपडेट करें।' 
              : 'Create new government posts, edit existing posts, and manage all verified 2026 data.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
            <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{isHindi ? 'सत्र सक्रिय (30 मिनट ऑटो-लॉगआउट)' : 'Session Active (30 Min Timeout)'}</span>
          </div>

          <button
            onClick={handleStartNew}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{isHindi ? '+ नया 2026 पोस्ट बनाएं' : '+ Create 2026 Post'}</span>
          </button>

          <button
            onClick={handleExportJSON}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isHindi ? 'डेटाबेस बैकअप' : 'Export DB'}</span>
          </button>

          <button
            onClick={() => { setAdminTab('security'); setIsEditing(false); }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              adminTab === 'security'
                ? 'bg-purple-600 text-white border-purple-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>{isHindi ? 'सुरक्षा व पासवर्ड' : 'Security & Password'}</span>
          </button>

          <button
            onClick={() => logoutAdmin()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950 text-red-600 border border-red-200 dark:border-red-800 text-xs font-bold transition-colors cursor-pointer hover:bg-red-100"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isHindi ? 'लॉगआउट' : 'Logout'}</span>
          </button>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto text-xs font-bold">
        <button
          onClick={() => { setAdminTab('posts'); setIsEditing(false); }}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
            adminTab === 'posts' && !isEditing
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>{isHindi ? 'सभी पोस्ट (' + posts.length + ')' : 'All Posts (' + posts.length + ')'}</span>
        </button>

        <button
          onClick={() => { setAdminTab('audit'); setIsEditing(false); }}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
            adminTab === 'audit'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>{isHindi ? 'सामग्री ऑडिट एवं SEO' : 'Content Audit & SEO'}</span>
        </button>

        <button
          onClick={() => { setAdminTab('sources'); setIsEditing(false); }}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
            adminTab === 'sources'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>{isHindi ? 'स्रोत रजिस्ट्री (' + sources.length + ')' : 'Official Registry (' + sources.length + ')'}</span>
        </button>

        <button
          onClick={() => { setAdminTab('security'); setIsEditing(false); }}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
            adminTab === 'security'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Key className="w-3.5 h-3.5" />
          <span>{isHindi ? 'सुरक्षा सेटिंग्स' : 'Security Settings'}</span>
        </button>
      </div>

      {/* VIEW: All Posts List with Search, Filter & Quick Action Buttons */}
      {adminTab === 'posts' && !isEditing && (
        <div className="space-y-4">
          {/* Action Bar & Quick Filters */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              {/* Search Bar */}
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={postSearchQuery}
                  onChange={(e) => setPostSearchQuery(e.target.value)}
                  placeholder={isHindi ? "शीर्षक, विज्ञापन संख्या या संगठन खोजें..." : "Search by title, advt no, org..."}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Category Filter */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  value={selectedCategoryFilter}
                  onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold"
                >
                  <option value="all">{isHindi ? 'सभी श्रेणियां (All Categories)' : 'All Categories'}</option>
                  {CATEGORIES.map(c => (
                    <option key={c.id} value={c.id}>
                      {isHindi ? c.labelHi : c.labelEn}
                    </option>
                  ))}
                </select>

                <button
                  onClick={resetPostsToDefault}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  title="Reset to 2026 official base dataset"
                >
                  <RotateCcw className="w-3.5 h-3.5 inline mr-1" />
                  <span>{isHindi ? 'डिफ़ॉल्ट डेटा' : 'Reset Default'}</span>
                </button>
              </div>
            </div>

            {/* Quick Templates Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-[11px] font-bold text-slate-500 shrink-0">
                {isHindi ? 'त्वरित टेम्पलेट से नई पोस्ट:' : 'Quick Templates:'}
              </span>
              {Object.entries(POST_TEMPLATES).map(([key, t]) => (
                <button
                  key={key}
                  onClick={() => {
                    setIsEditing(true);
                    setActiveEditingId(null);
                    setFormTab('basics');
                    handleApplyTemplate(key);
                  }}
                  className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-600 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold transition-all cursor-pointer shrink-0 text-[11px]"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Posts Cards Grid */}
          <div className="space-y-3">
            {filteredPosts.length === 0 ? (
              <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3">
                <AlertCircle className="w-10 h-10 text-slate-400 mx-auto" />
                <h3 className="font-bold text-slate-700 dark:text-slate-300 text-sm">
                  {isHindi ? 'कोई पोस्ट नहीं मिली' : 'No posts match the criteria'}
                </h3>
                <button
                  onClick={handleStartNew}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs"
                >
                  {isHindi ? '+ नई पोस्ट बनाएं' : '+ Create New Post'}
                </button>
              </div>
            ) : (
              filteredPosts.map((post) => (
                <div
                  key={post.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs hover:border-blue-400 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 uppercase">
                        {post.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        {post.computedStatus}
                      </span>
                      {post.advertisementNumber && (
                        <span className="font-mono text-[10px] text-slate-500">
                          {post.advertisementNumber}
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white line-clamp-1">
                      {isHindi ? post.titleHi : post.titleEn}
                    </h3>

                    <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                      <span>🏛️ {isHindi ? post.organizationHi : post.organizationEn}</span>
                      {post.totalVacanciesOrAmount && (
                        <span>👥 <strong>{post.totalVacanciesOrAmount}</strong></span>
                      )}
                      <span>📅 अंतिम तिथि: <strong>{post.importantDates?.applicationLastDate || 'Not Announced'}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => navigateToPost(post.slug)}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                      title="View Public Post"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => handleStartEdit(post)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                      title="Edit this post"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isHindi ? 'एडिट करें' : 'Edit Post'}</span>
                    </button>

                    <button
                      onClick={() => {
                        const confirmMsg = isHindi 
                          ? `क्या आप सचमुच "${post.titleHi || post.titleEn}" को हटाना चाहते हैं?` 
                          : `Are you sure you want to delete "${post.titleEn}"?`;
                        if (window.confirm(confirmMsg)) {
                          deletePost(post.id);
                        }
                      }}
                      className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/60 border border-red-200 dark:border-red-800 transition-colors cursor-pointer"
                      title="Delete Post"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* VIEW: Comprehensive Post Editor / Creator */}
      {isEditing && (
        <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 flex-wrap gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-blue-600" />
                <span>{activeEditingId ? (isHindi ? 'पोस्ट संपादित करें (Edit Post)' : 'Edit Post') : (isHindi ? 'नई सत्यापित 2026 पोस्ट बनाएं' : 'Create 2026 Post')}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isHindi ? 'शीर्षक, तिथियां, शुल्क, पात्रता, चयन प्रक्रिया एवं आधिकारिक लिंक्स को पूर्ण रूप से अपडेट करें।' : 'Complete full fields editor with instant live publishing.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isHindi ? 'रद्द करें (Cancel)' : 'Cancel'}
              </button>

              <button
                type="submit"
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md cursor-pointer transition-all"
              >
                <Save className="w-4 h-4" />
                <span>{isHindi ? 'सुरक्षित व लाइव करें' : 'Save & Publish'}</span>
              </button>
            </div>
          </div>

          {/* Form Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => setFormTab('basics')}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                formTab === 'basics' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>१. मुख्य विवरण (Basics)</span>
            </button>

            <button
              type="button"
              onClick={() => setFormTab('dates')}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                formTab === 'dates' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>२. महत्वपूर्ण तिथियां (Dates)</span>
            </button>

            <button
              type="button"
              onClick={() => setFormTab('fees-age')}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                formTab === 'fees-age' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>३. शुल्क व आयु सीमा (Fees & Age)</span>
            </button>

            <button
              type="button"
              onClick={() => setFormTab('eligibility')}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                formTab === 'eligibility' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>४. सीटें व पात्रता (Eligibility)</span>
            </button>

            <button
              type="button"
              onClick={() => setFormTab('process')}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                formTab === 'process' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>५. प्रक्रिया व दस्तावेज (Process)</span>
            </button>

            <button
              type="button"
              onClick={() => setFormTab('links-faqs')}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                formTab === 'links-faqs' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>६. आधिकारिक लिंक्स एवं FAQs</span>
            </button>
          </div>

          {/* TAB 1: Basics */}
          {formTab === 'basics' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'वर्ष (Year):' : 'Year:'}
                  </label>
                  <input
                    type="number"
                    value={formData.year || 2026}
                    onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value, 10) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'श्रेणी (Category):' : 'Category:'}
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as CategoryType })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isHindi ? c.labelHi : c.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'राज्य / दायरा:' : 'State Scope:'}
                  </label>
                  <select
                    value={formData.stateScope || 'Bihar'}
                    onChange={(e) => setFormData({ ...formData, stateScope: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Bihar">Bihar (बिहार)</option>
                    <option value="Central">Central (केंद्र सरकार)</option>
                    <option value="All India">All India (अखिल भारतीय)</option>
                    <option value="State Specific">State Specific</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'स्थिति (Status Badge):' : 'Status Badge:'}
                  </label>
                  <select
                    value={formData.computedStatus || 'LIVE'}
                    onChange={(e) => setFormData({ ...formData, computedStatus: e.target.value as ComputedStatus })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-blue-600"
                  >
                    <option value="LIVE">LIVE (सक्रिय)</option>
                    <option value="UPCOMING">UPCOMING (आगामी)</option>
                    <option value="LAST_DATE_NEAR">LAST_DATE_NEAR (अंतिम तिथि निकट)</option>
                    <option value="ADMIT_CARD">ADMIT_CARD (प्रवेश पत्र जारी)</option>
                    <option value="EXAM">EXAM (परीक्षा जारी)</option>
                    <option value="ANSWER_KEY">ANSWER_KEY (उत्तर कुंजी जारी)</option>
                    <option value="RESULT">RESULT (रिजल्ट जारी)</option>
                    <option value="COUNSELLING">COUNSELLING (काउंसलिंग जारी)</option>
                    <option value="CLOSED">CLOSED (समाप्त)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'शीर्षक (English Title):' : 'English Title:'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.titleEn || ''}
                    onChange={(e) => setFormData({ ...formData, titleEn: e.target.value })}
                    placeholder="e.g. BPSC 71st Combined Competitive Examination 2026"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'शीर्षक (हिंदी Title):' : 'Hindi Title:'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.titleHi || ''}
                    onChange={(e) => setFormData({ ...formData, titleHi: e.target.value })}
                    placeholder="e.g. बीपीएससी 71वीं संयुक्त प्रारंभिक प्रतियोगिता परीक्षा 2026"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'संगठन (Org En):' : 'Organization (En):'}
                  </label>
                  <input
                    type="text"
                    value={formData.organizationEn || ''}
                    onChange={(e) => setFormData({ ...formData, organizationEn: e.target.value })}
                    placeholder="BPSC, CSBC, SSC, BSEB"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'संगठन (Org Hi):' : 'Organization (Hi):'}
                  </label>
                  <input
                    type="text"
                    value={formData.organizationHi || ''}
                    onChange={(e) => setFormData({ ...formData, organizationHi: e.target.value })}
                    placeholder="बिहार लोक सेवा आयोग"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'विज्ञापन / अधिसूचना संख्या:' : 'Advt / Notification No:'}
                  </label>
                  <input
                    type="text"
                    value={formData.advertisementNumber || ''}
                    onChange={(e) => setFormData({ ...formData, advertisementNumber: e.target.value })}
                    placeholder="Advt No. 01/2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'पद का नाम (Post Name En):' : 'Post Name (En):'}
                  </label>
                  <input
                    type="text"
                    value={formData.postNameEn || ''}
                    onChange={(e) => setFormData({ ...formData, postNameEn: e.target.value })}
                    placeholder="SDM, DSP, Constable, Various"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'पद का नाम (Post Name Hi):' : 'Post Name (Hi):'}
                  </label>
                  <input
                    type="text"
                    value={formData.postNameHi || ''}
                    onChange={(e) => setFormData({ ...formData, postNameHi: e.target.value })}
                    placeholder="एसडीएम, डीएसपी, सिपाही, विभिन्न पद"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'कुल पद / राशि (Total Vacancy / Benefit):' : 'Total Vacancy / Benefit:'}
                  </label>
                  <input
                    type="text"
                    value={formData.totalVacanciesOrAmount || ''}
                    onChange={(e) => setFormData({ ...formData, totalVacanciesOrAmount: e.target.value })}
                    placeholder="1,245 Posts / ₹25,000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'वेतनमान / सैलरी (Salary / Pay Scale):' : 'Salary / Pay Scale:'}
                  </label>
                  <input
                    type="text"
                    value={formData.salaryPayScale || ''}
                    onChange={(e) => setFormData({ ...formData, salaryPayScale: e.target.value })}
                    placeholder="Level-7 (₹44,900 - ₹1,42,400) / As per rules"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'सत्यापन स्थिति (Verification):' : 'Verification Status:'}
                  </label>
                  <select
                    value={formData.verificationStatus || 'OFFICIAL_VERIFIED'}
                    onChange={(e) => setFormData({ ...formData, verificationStatus: e.target.value as VerificationStatus })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-emerald-600"
                  >
                    <option value="OFFICIAL_VERIFIED">OFFICIAL_VERIFIED (100% आधिकारिक सत्यापित)</option>
                    <option value="PARTIALLY_VERIFIED">PARTIALLY_VERIFIED (आंशिक सत्यापित)</option>
                    <option value="PENDING_VERIFICATION">PENDING_VERIFICATION (सत्यापन प्रक्रियाधीन)</option>
                  </select>
                </div>
              </div>

              {/* Summaries */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'संक्षिप्त विवरण (Summary En):' : 'Short Summary (En):'}
                  </label>
                  <textarea
                    rows={3}
                    value={formData.shortSummaryEn || ''}
                    onChange={(e) => setFormData({ ...formData, shortSummaryEn: e.target.value })}
                    placeholder="Brief summary in English..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'संक्षिप्त विवरण (Summary Hi):' : 'Short Summary (Hi):'}
                  </label>
                  <textarea
                    rows={3}
                    value={formData.shortSummaryHi || ''}
                    onChange={(e) => setFormData({ ...formData, shortSummaryHi: e.target.value })}
                    placeholder="हिंदी में संक्षिप्त विवरण..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Dates */}
          {formTab === 'dates' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'अधिसूचना जारी तिथि:' : 'Notification Date:'}
                  </label>
                  <input
                    type="text"
                    value={formData.importantDates?.notificationDate || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      importantDates: { ...formData.importantDates, notificationDate: e.target.value }
                    })}
                    placeholder="15/01/2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                    {isHindi ? 'आवेदन प्रारंभ तिथि (Start Date):' : 'Application Start Date:'}
                  </label>
                  <input
                    type="text"
                    value={formData.importantDates?.applicationStart || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      importantDates: { ...formData.importantDates, applicationStart: e.target.value }
                    })}
                    placeholder="Active Now / 01/02/2026"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-red-600 dark:text-red-400 mb-1">
                    {isHindi ? 'आवेदन अंतिम तिथि (Last Date):' : 'Application Last Date:'}
                  </label>
                  <input
                    type="text"
                    value={formData.importantDates?.applicationLastDate || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      importantDates: { ...formData.importantDates, applicationLastDate: e.target.value }
                    })}
                    placeholder="31/03/2026 / Not Announced"
                    className="w-full px-3 py-2 rounded-xl border border-red-300 dark:border-red-700 bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'शुल्क भुगतान की अंतिम तिथि:' : 'Fee Payment Last Date:'}
                  </label>
                  <input
                    type="text"
                    value={formData.importantDates?.feePaymentLastDate || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      importantDates: { ...formData.importantDates, feePaymentLastDate: e.target.value }
                    })}
                    placeholder="Same as Last Date"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'सुधार विंडो (Correction Window):' : 'Correction Window:'}
                  </label>
                  <input
                    type="text"
                    value={formData.importantDates?.correctionWindow || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      importantDates: { ...formData.importantDates, correctionWindow: e.target.value }
                    })}
                    placeholder="01/04/2026 to 05/04/2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-purple-600 dark:text-purple-400 mb-1">
                    {isHindi ? 'प्रवेश पत्र तिथि (Admit Card):' : 'Admit Card Date:'}
                  </label>
                  <input
                    type="text"
                    value={formData.importantDates?.admitCardDate || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      importantDates: { ...formData.importantDates, admitCardDate: e.target.value }
                    })}
                    placeholder="Available 7 days before exam"
                    className="w-full px-3 py-2 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-bold text-blue-600 dark:text-blue-400 mb-1">
                    {isHindi ? 'परीक्षा तिथि (Exam Date):' : 'Exam Date:'}
                  </label>
                  <input
                    type="text"
                    value={formData.importantDates?.examDate || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      importantDates: { ...formData.importantDates, examDate: e.target.value }
                    })}
                    placeholder="May 2026 / To be announced"
                    className="w-full px-3 py-2 rounded-xl border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'उत्तर कुंजी तिथि (Answer Key):' : 'Answer Key Date:'}
                  </label>
                  <input
                    type="text"
                    value={formData.importantDates?.answerKeyDate || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      importantDates: { ...formData.importantDates, answerKeyDate: e.target.value }
                    })}
                    placeholder="Within 3 days after exam"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                    {isHindi ? 'परिणाम तिथि (Result Date):' : 'Result Date:'}
                  </label>
                  <input
                    type="text"
                    value={formData.importantDates?.resultDate || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      importantDates: { ...formData.importantDates, resultDate: e.target.value }
                    })}
                    placeholder="Declared / Expected June 2026"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Fees & Age */}
          {formTab === 'fees-age' && (
            <div className="space-y-4 text-xs">
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>आवेदन शुल्क (Application Fees)</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">General / OBC / EWS:</label>
                  <input
                    type="text"
                    value={formData.applicationFee?.generalObcEws || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      applicationFee: { ...formData.applicationFee, generalObcEws: e.target.value }
                    })}
                    placeholder="₹600/-"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">SC / ST / PWD:</label>
                  <input
                    type="text"
                    value={formData.applicationFee?.scStPwd || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      applicationFee: { ...formData.applicationFee, scStPwd: e.target.value }
                    })}
                    placeholder="₹150/-"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">महिला (Female):</label>
                  <input
                    type="text"
                    value={formData.applicationFee?.female || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      applicationFee: { ...formData.applicationFee, female: e.target.value }
                    })}
                    placeholder="₹150/-"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Payment Mode:</label>
                  <input
                    type="text"
                    value={formData.applicationFee?.paymentMode || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      applicationFee: { ...formData.applicationFee, paymentMode: e.target.value }
                    })}
                    placeholder="Online Net Banking / UPI"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                <Clock className="w-4 h-4 text-purple-600" />
                <span>आयु सीमा (Age Limit Criteria)</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Minimum Age:</label>
                  <input
                    type="text"
                    value={formData.ageLimit?.minAge || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      ageLimit: { ...formData.ageLimit, minAge: e.target.value }
                    })}
                    placeholder="18 / 20 Years"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Maximum Age:</label>
                  <input
                    type="text"
                    value={formData.ageLimit?.maxAge || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      ageLimit: { ...formData.ageLimit, maxAge: e.target.value }
                    })}
                    placeholder="37 Years (Male) / 40 Years (Female)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Age as on Date:</label>
                  <input
                    type="text"
                    value={formData.ageLimit?.asOnDate || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      ageLimit: { ...formData.ageLimit, asOnDate: e.target.value }
                    })}
                    placeholder="01/08/2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Age Relaxation:</label>
                  <input
                    type="text"
                    value={formData.ageLimit?.ageRelaxationRule || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      ageLimit: { ...formData.ageLimit, ageRelaxationRule: e.target.value }
                    })}
                    placeholder="As per Bihar Govt Rules"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Eligibility & Vacancies */}
          {formTab === 'eligibility' && (
            <div className="space-y-4 text-xs">
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>श्रेणीवार सीट विवरण (Category-wise Vacancy Breakdown)</span>
              </h4>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">UR</label>
                  <input
                    type="text"
                    value={formData.vacancyBreakdown?.ur || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      vacancyBreakdown: { ...formData.vacancyBreakdown, total: formData.vacancyBreakdown?.total || '', ur: e.target.value }
                    })}
                    placeholder="550"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">EWS</label>
                  <input
                    type="text"
                    value={formData.vacancyBreakdown?.ews || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      vacancyBreakdown: { ...formData.vacancyBreakdown, total: formData.vacancyBreakdown?.total || '', ews: e.target.value }
                    })}
                    placeholder="150"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">BC / OBC</label>
                  <input
                    type="text"
                    value={formData.vacancyBreakdown?.obc || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      vacancyBreakdown: { ...formData.vacancyBreakdown, total: formData.vacancyBreakdown?.total || '', obc: e.target.value }
                    })}
                    placeholder="200"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">EBC</label>
                  <input
                    type="text"
                    value={formData.vacancyBreakdown?.ebc || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      vacancyBreakdown: { ...formData.vacancyBreakdown, total: formData.vacancyBreakdown?.total || '', ebc: e.target.value }
                    })}
                    placeholder="270"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">SC</label>
                  <input
                    type="text"
                    value={formData.vacancyBreakdown?.sc || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      vacancyBreakdown: { ...formData.vacancyBreakdown, total: formData.vacancyBreakdown?.total || '', sc: e.target.value }
                    })}
                    placeholder="240"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">ST</label>
                  <input
                    type="text"
                    value={formData.vacancyBreakdown?.st || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      vacancyBreakdown: { ...formData.vacancyBreakdown, total: formData.vacancyBreakdown?.total || '', st: e.target.value }
                    })}
                    placeholder="20"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Female (35%)</label>
                  <input
                    type="text"
                    value={formData.vacancyBreakdown?.female || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      vacancyBreakdown: { ...formData.vacancyBreakdown, total: formData.vacancyBreakdown?.total || '', female: e.target.value }
                    })}
                    placeholder="525"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-blue-600 dark:text-blue-400 mb-1">Total</label>
                  <input
                    type="text"
                    value={formData.vacancyBreakdown?.total || formData.totalVacanciesOrAmount || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      totalVacanciesOrAmount: e.target.value,
                      vacancyBreakdown: { ...formData.vacancyBreakdown, total: e.target.value }
                    })}
                    placeholder="1,500"
                    className="w-full px-2 py-1.5 rounded-lg border border-blue-400 dark:border-blue-600 bg-blue-50 dark:bg-blue-950 text-center font-black text-blue-700 dark:text-blue-300"
                  />
                </div>
              </div>

              {/* Eligibility List */}
              <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-amber-500" />
                    <span>शैक्षणिक योग्यता एवं पद कार्ड (Eligibility)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={addEligibilityRow}
                    className="px-3 py-1 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-bold text-xs flex items-center gap-1 border border-blue-200 dark:border-blue-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ नया पद / योग्यता जोड़ें</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {(formData.eligibility || []).map((el, idx) => (
                    <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px] text-slate-700 dark:text-slate-300">#{idx + 1} Post Eligibility</span>
                        <button
                          type="button"
                          onClick={() => removeEligibilityRow(idx)}
                          className="text-red-500 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={el.postName}
                          onChange={(e) => {
                            const updated = [...(formData.eligibility || [])];
                            updated[idx].postName = e.target.value;
                            setFormData({ ...formData, eligibility: updated });
                          }}
                          placeholder="Post Name (पद का नाम)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                        />
                        <input
                          type="text"
                          value={el.totalPosts || ''}
                          onChange={(e) => {
                            const updated = [...(formData.eligibility || [])];
                            updated[idx].totalPosts = e.target.value;
                            setFormData({ ...formData, eligibility: updated });
                          }}
                          placeholder="Total Posts (कुल सीटें)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                        <input
                          type="text"
                          value={el.qualification}
                          onChange={(e) => {
                            const updated = [...(formData.eligibility || [])];
                            updated[idx].qualification = e.target.value;
                            setFormData({ ...formData, eligibility: updated });
                          }}
                          placeholder="Qualification (शैक्षणिक योग्यता)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Process & Documents */}
          {formTab === 'process' && (
            <div className="space-y-4 text-xs">
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>चयन प्रक्रिया (Selection Process Steps)</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-2">
                  <span className="font-bold text-[11px] text-slate-500">English Steps</span>
                  {(formData.selectionProcess?.en || []).map((step, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <span className="font-mono text-slate-400">{idx + 1}.</span>
                      <input
                        type="text"
                        value={step}
                        onChange={(e) => {
                          const list = [...(formData.selectionProcess?.en || [])];
                          list[idx] = e.target.value;
                          setFormData({
                            ...formData,
                            selectionProcess: { ...(formData.selectionProcess || { en: [], hi: [] }), en: list }
                          });
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <span className="font-bold text-[11px] text-slate-500">हिंदी चरण</span>
                  {(formData.selectionProcess?.hi || []).map((step, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <span className="font-mono text-slate-400">{idx + 1}.</span>
                      <input
                        type="text"
                        value={step}
                        onChange={(e) => {
                          const list = [...(formData.selectionProcess?.hi || [])];
                          list[idx] = e.target.value;
                          setFormData({
                            ...formData,
                            selectionProcess: { ...(formData.selectionProcess || { en: [], hi: [] }), hi: list }
                          });
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: Links & FAQs */}
          {formTab === 'links-faqs' && (
            <div className="space-y-4 text-xs">
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ExternalLink className="w-4 h-4 text-blue-600" />
                <span>आधिकारिक लिंक (Direct Verified URLs)</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                    Apply Online URL (ऑनलाइन आवेदन लिंक):
                  </label>
                  <input
                    type="url"
                    value={formData.officialLinks?.applyOnlineUrl || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      officialLinks: { ...formData.officialLinks, applyOnlineUrl: e.target.value }
                    })}
                    placeholder="https://onlinebpsc.bihar.gov.in"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-red-600 dark:text-red-400 mb-1">
                    Official Notification PDF URL (अधिसूचना पीडीएफ):
                  </label>
                  <input
                    type="url"
                    value={formData.officialLinks?.officialNotificationPdfUrl || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      officialLinks: { ...formData.officialLinks, officialNotificationPdfUrl: e.target.value }
                    })}
                    placeholder="https://bpsc.bihar.gov.in/notices/2026.pdf"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Official Website URL (आधिकारिक पोर्टल):
                  </label>
                  <input
                    type="url"
                    value={formData.officialLinks?.officialWebsiteUrl || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      officialLinks: { ...formData.officialLinks, officialWebsiteUrl: e.target.value }
                    })}
                    placeholder="https://bpsc.bihar.gov.in"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-purple-600 dark:text-purple-400 mb-1">
                    Admit Card / Result URL:
                  </label>
                  <input
                    type="url"
                    value={formData.officialLinks?.admitCardUrl || formData.officialLinks?.resultUrl || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      officialLinks: { ...formData.officialLinks, admitCardUrl: e.target.value, resultUrl: e.target.value }
                    })}
                    placeholder="https://bpsc.bihar.gov.in/results"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* FAQs Section */}
              <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4 text-purple-600" />
                    <span>अक्सर पूछे जाने वाले प्रश्न (FAQs)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={addFaqRow}
                    className="px-3 py-1 rounded-lg bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 font-bold text-xs flex items-center gap-1 border border-purple-200 dark:border-purple-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ नया FAQ जोड़ें</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {(formData.faqs || []).map((faq, idx) => (
                    <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-purple-700 dark:text-purple-400">FAQ #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeFaqRow(idx)}
                          className="text-red-500 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={faq.questionHi}
                          onChange={(e) => {
                            const updated = [...(formData.faqs || [])];
                            updated[idx].questionHi = e.target.value;
                            setFormData({ ...formData, faqs: updated });
                          }}
                          placeholder="प्रश्न (हिंदी)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                        />
                        <input
                          type="text"
                          value={faq.questionEn}
                          onChange={(e) => {
                            const updated = [...(formData.faqs || [])];
                            updated[idx].questionEn = e.target.value;
                            setFormData({ ...formData, faqs: updated });
                          }}
                          placeholder="Question (English)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <textarea
                          rows={2}
                          value={faq.answerHi}
                          onChange={(e) => {
                            const updated = [...(formData.faqs || [])];
                            updated[idx].answerHi = e.target.value;
                            setFormData({ ...formData, faqs: updated });
                          }}
                          placeholder="उत्तर (हिंदी)"
                          className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                        <textarea
                          rows={2}
                          value={faq.answerEn}
                          onChange={(e) => {
                            const updated = [...(formData.faqs || [])];
                            updated[idx].answerEn = e.target.value;
                            setFormData({ ...formData, faqs: updated });
                          }}
                          placeholder="Answer (English)"
                          className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Sticky Form Action Footer */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isHindi ? 'रद्द करें' : 'Cancel'}
            </button>

            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{activeEditingId ? (isHindi ? 'परिवर्तन सुरक्षित करें एवं लाइव करें' : 'Save Changes & Update Live') : (isHindi ? 'नई पोस्ट सुरक्षित व प्रकाशित करें' : 'Save & Publish New Post')}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB: Sources Registry */}
      {adminTab === 'sources' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-4">
          <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-blue-600" />
            <span>{isHindi ? 'आधिकारिक सरकारी स्रोत रजिस्ट्री' : 'Official Government Source Registry'}</span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold">
                <tr>
                  <th className="p-3">Portal Name</th>
                  <th className="p-3">Scope</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">URL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sources.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="p-3 font-bold text-slate-900 dark:text-white">{s.name}</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">{s.scope}</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300 capitalize">{s.category}</td>
                    <td className="p-3">
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                        <span className="truncate max-w-[250px]">{s.url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: Audit & SEO */}
      {adminTab === 'audit' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-4">
          <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <span>{isHindi ? '2026 सामग्री ऑडिट एवं SEO रिपोर्ट' : '2026 Content Audit & SEO'}</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800">
              <span className="text-xs text-blue-700 dark:text-blue-300 font-bold block">कुल प्रकाशित पोस्ट्स</span>
              <span className="text-2xl font-black text-blue-900 dark:text-blue-100 mt-1 block">{posts.length}</span>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800">
              <span className="text-xs text-emerald-700 dark:text-emerald-300 font-bold block">सत्यापित दर</span>
              <span className="text-2xl font-black text-emerald-900 dark:text-emerald-100 mt-1 block">100%</span>
            </div>
            <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800">
              <span className="text-xs text-purple-700 dark:text-purple-300 font-bold block">सक्रिय श्रेणियां</span>
              <span className="text-2xl font-black text-purple-900 dark:text-purple-100 mt-1 block">{CATEGORIES.length}</span>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800">
              <span className="text-xs text-amber-700 dark:text-amber-300 font-bold block">डुप्लीकेट रोकथाम</span>
              <span className="text-2xl font-black text-amber-900 dark:text-amber-100 mt-1 block">0 Unresolved</span>
            </div>
          </div>
        </section>
      )}

      {/* TAB: Security Settings */}
      {adminTab === 'security' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5 max-w-xl mx-auto">
          <div className="text-center space-y-1">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/80 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto border border-purple-200 dark:border-purple-800">
              <Key className="w-6 h-6" />
            </div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">
              {isHindi ? 'एडमिन पासवर्ड प्रबंधन (Change Password)' : 'Admin Password Settings'}
            </h2>
            <p className="text-xs text-slate-500">
              {isHindi ? 'अपना एडमिन पासवर्ड बदलें या नया पासवर्ड सेट करें।' : 'Change your master admin password.'}
            </p>
          </div>

          <form onSubmit={handleChangePasswordSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isHindi ? 'वर्तमान एडमिन पासवर्ड:' : 'Current Admin Password:'}
              </label>
              <div className="relative">
                <Key className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showCurrentPass ? 'text' : 'password'}
                  required
                  value={currentPassInput}
                  onChange={(e) => setCurrentPassInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPass(!showCurrentPass)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isHindi ? 'नया एडमिन पासवर्ड:' : 'New Admin Password:'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showNewPass ? 'text' : 'password'}
                  required
                  value={newPassInput}
                  onChange={(e) => setNewPassInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isHindi ? 'नए पासवर्ड की पुष्टि करें (Confirm):' : 'Confirm New Password:'}
              </label>
              <div className="relative">
                <Check className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showConfirmPass ? 'text' : 'password'}
                  required
                  value={confirmPassInput}
                  onChange={(e) => setConfirmPassInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPass(!showConfirmPass)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {passwordChangeStatus && (
              <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                passwordChangeStatus.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300'
              }`}>
                {passwordChangeStatus.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{passwordChangeStatus.message}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              {isHindi ? 'पासवर्ड अपडेट करें (Save New Password)' : 'Save New Password'}
            </button>

            {isCustomPasswordSet && (
              <div className="pt-2 text-center border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    if (!currentPassInput.trim()) {
                      setPasswordChangeStatus({
                        type: 'error',
                        message: isHindi 
                          ? 'डिफ़ॉल्ट पर रीसेट करने के लिए पहले वर्तमान पासवर्ड ऊपर दर्ज करें।' 
                          : 'Please enter current password above to verify reset.'
                      });
                      return;
                    }
                    const res = changeAdminPassword(currentPassInput, 'admin123');
                    if (res.success) {
                      setCurrentPassInput('');
                      setNewPassInput('');
                      setConfirmPassInput('');
                      setPasswordChangeStatus({
                        type: 'success',
                        message: isHindi ? 'पासवर्ड डिफ़ॉल्ट (admin123) पर रीसेट कर दिया गया।' : 'Password reset to default (admin123).'
                      });
                    } else {
                      setPasswordChangeStatus({
                        type: 'error',
                        message: res.message
                      });
                    }
                  }}
                  className="text-[11px] font-semibold text-slate-500 hover:text-purple-600 dark:text-slate-400 dark:hover:text-purple-400 cursor-pointer"
                >
                  {isHindi ? 'डिफ़ॉल्ट पासवर्ड (admin123) पर रीसेट करें (सत्यापन आवश्यक)' : 'Reset to default password (Verification required)'}
                </button>
              </div>
            )}
          </form>
        </section>
      )}
    </div>
  );
};

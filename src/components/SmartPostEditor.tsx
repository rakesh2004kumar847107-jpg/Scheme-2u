import React, { useState, useEffect, useRef } from 'react';
import { 
  Save, 
  X, 
  Plus, 
  Trash2, 
  Calendar, 
  Link as LinkIcon, 
  Sparkles, 
  FileText, 
  Globe, 
  Image as ImageIcon, 
  Upload, 
  Eye, 
  CheckCircle2, 
  AlertCircle, 
  Layers, 
  ShieldCheck, 
  Tag, 
  HelpCircle, 
  DollarSign, 
  UserCheck, 
  Award, 
  ExternalLink, 
  RefreshCw, 
  Search, 
  Check, 
  AlertTriangle, 
  Info, 
  Play, 
  FileCheck,
  ChevronDown,
  ChevronUp,
  Share2,
  Bookmark,
  Building2,
  Languages
} from 'lucide-react';
import { 
  PostItem, 
  CategoryType, 
  PostType, 
  PostStatus, 
  CustomImportantDate, 
  DynamicLink, 
  SeoMetadata, 
  RichArticleContent,
  EligibilityItem, 
  FaqItem,
  ArticleHeading
} from '../types';
import { CATEGORIES } from '../data/categories';
import { translateText } from '../utils/translator';
import { PostBannerThumbnail } from './PostBannerThumbnail';
import { AllInOnePostForm } from './AllInOnePostForm';
import { Zap } from 'lucide-react';

export type SmartEditorTab = 
  | 'all-in-one'
  | 'basic' 
  | 'dates' 
  | 'details' 
  | 'links' 
  | 'seo' 
  | 'content' 
  | 'preview';

interface SmartPostEditorProps {
  initialPost?: Partial<PostItem>;
  isOpen?: boolean;
  onSave: (savedPost: PostItem) => void;
  onCancel: () => void;
  isHindiDefault?: boolean;
}

export const SmartPostEditor: React.FC<SmartPostEditorProps> = ({
  initialPost,
  onSave,
  onCancel,
  isHindiDefault = false
}) => {
  const [activeTab, setActiveTab] = useState<SmartEditorTab>('all-in-one');
  const [isHindi, setIsHindi] = useState(isHindiDefault);
  const [isTranslating, setIsTranslating] = useState(false);
  const [activeTranslatingField, setActiveTranslatingField] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // File upload ref
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');

  // Main Form State
  const [formData, setFormData] = useState<Partial<PostItem>>(() => ({
    id: initialPost?.id || `post-smart-${Date.now()}`,
    slug: initialPost?.slug || '',
    year: initialPost?.year || 2026,
    category: initialPost?.category || 'jobs',
    postType: initialPost?.postType || 'job',
    postStatus: initialPost?.postStatus || 'published',
    stateScope: initialPost?.stateScope || 'Bihar',
    verificationStatus: initialPost?.verificationStatus || 'OFFICIAL_VERIFIED',
    computedStatus: initialPost?.computedStatus || 'LIVE',
    isDemoData: false,
    titleEn: initialPost?.titleEn || '',
    titleHi: initialPost?.titleHi || '',
    postNameEn: initialPost?.postNameEn || '',
    postNameHi: initialPost?.postNameHi || '',
    organizationEn: initialPost?.organizationEn || 'Government Department',
    organizationHi: initialPost?.organizationHi || 'सरकारी विभाग',
    examName: initialPost?.examName || '',
    examNameHi: initialPost?.examNameHi || '',
    subcategory: initialPost?.subcategory || '',
    department: initialPost?.department || '',
    advertisementNumber: initialPost?.advertisementNumber || 'Advt No. 01/2026',
    notificationDate: initialPost?.notificationDate || new Date().toISOString().split('T')[0],
    postedDate: initialPost?.postedDate || new Date().toISOString().split('T')[0],
    lastUpdated: new Date().toISOString().split('T')[0],
    lastVerifiedDate: new Date().toISOString().split('T')[0],
    totalVacanciesOrAmount: initialPost?.totalVacanciesOrAmount || '',
    salaryPayScale: initialPost?.salaryPayScale || '',
    jobLocation: initialPost?.jobLocation || 'Bihar / All India',
    experience: initialPost?.experience || 'Freshers Eligible',
    authorName: initialPost?.authorName || 'Scheme 2U Editorial Team',
    shortSummaryEn: initialPost?.shortSummaryEn || '',
    shortSummaryHi: initialPost?.shortSummaryHi || '',
    longDescriptionEn: initialPost?.longDescriptionEn || '',
    longDescriptionHi: initialPost?.longDescriptionHi || '',
    importantDates: {
      notificationDate: initialPost?.importantDates?.notificationDate || '',
      applicationStart: initialPost?.importantDates?.applicationStart || 'Active Now',
      applicationLastDate: initialPost?.importantDates?.applicationLastDate || '',
      feePaymentLastDate: initialPost?.importantDates?.feePaymentLastDate || '',
      correctionLastDate: initialPost?.importantDates?.correctionLastDate || '',
      examDate: initialPost?.importantDates?.examDate || '',
      admitCardDate: initialPost?.importantDates?.admitCardDate || '',
      resultDate: initialPost?.importantDates?.resultDate || '',
      answerKeyDate: initialPost?.importantDates?.answerKeyDate || '',
      interviewDate: (initialPost?.importantDates as any)?.interviewDate || ''
    },
    customImportantDates: initialPost?.customImportantDates || [],
    applicationFee: {
      generalObcEws: initialPost?.applicationFee?.generalObcEws || '₹600/-',
      scStPwd: initialPost?.applicationFee?.scStPwd || '₹150/-',
      female: initialPost?.applicationFee?.female || '₹150/-',
      paymentMode: initialPost?.applicationFee?.paymentMode || 'Online (Debit/Credit/UPI/Net Banking)',
      feeExemptionNote: initialPost?.applicationFee?.feeExemptionNote || ''
    },
    ageLimit: {
      minAge: initialPost?.ageLimit?.minAge || '18 Years',
      maxAge: initialPost?.ageLimit?.maxAge || '37 Years',
      asOnDate: initialPost?.ageLimit?.asOnDate || '01/08/2026',
      ageRelaxationRule: initialPost?.ageLimit?.ageRelaxationRule || 'As per Govt rules (OBC: 3 Yrs, SC/ST: 5 Yrs)'
    },
    vacancyBreakdown: initialPost?.vacancyBreakdown || {
      ur: '',
      ews: '',
      obc: '',
      ebc: '',
      sc: '',
      st: '',
      female: '',
      total: initialPost?.totalVacanciesOrAmount || ''
    },
    eligibility: initialPost?.eligibility && initialPost.eligibility.length > 0 ? initialPost.eligibility : [
      {
        postName: 'General Post',
        qualification: 'Bachelor Degree in any stream or 10+2 / Matriculation from recognized board/university.',
        eligibilityEn: 'Candidates must possess requisite qualifications before the closing date.',
        eligibilityHi: 'उम्मीदवारों के पास आवेदन की अंतिम तिथि से पूर्व निर्धारित शैक्षणिक योग्यता होनी अनिवार्य है।'
      }
    ],
    selectionProcess: initialPost?.selectionProcess || {
      en: ['Written Examination (Objective / CBT)', 'Document Verification', 'Medical Examination'],
      hi: ['लिखित परीक्षा (CBT / वस्तुनिष्ठ)', 'दस्तावेज सत्यापन', 'चिकित्सा परीक्षण']
    },
    requiredDocuments: initialPost?.requiredDocuments || {
      en: ['Aadhaar Card / Photo ID', 'Educational Certificates & Marksheets', 'Category / Caste Certificate', 'Recent Photograph & Signature'],
      hi: ['आधार कार्ड / फोटो पहचान पत्र', 'शैक्षणिक अंक पत्र एवं प्रमाण पत्र', 'जाति / ईडब्ल्यूएस प्रमाण पत्र', 'हाल की पासपोर्ट साइज फोटो एवं हस्ताक्षर']
    },
    howToApply: initialPost?.howToApply || {
      en: ['Visit the official recruitment portal.', 'Click on Online Application / New Registration link.', 'Fill in personal, academic, and contact details carefully.', 'Upload scanned photograph, signature, and required certificates.', 'Pay the application fee online and download the final confirmation slip.'],
      hi: ['आधिकारिक भर्ती पोर्टल पर जाएं।', 'ऑनलाइन आवेदन / नवीन पंजीकरण लिंक पर क्लिक करें।', 'व्यक्तिगत, शैक्षणिक एवं संपर्क विवरण ध्यानपूर्वक भरें।', 'फोटो, हस्ताक्षर एवं आवश्यक दस्तावेज अपलोड करें।', 'ऑनलाइन माध्यम से आवेदन शुल्क का भुगतान कर फाइनल रसीद सुरक्षित रखें।']
    },
    officialLinks: initialPost?.officialLinks || {
      applyOnlineUrl: '',
      officialNotificationPdfUrl: '',
      officialWebsiteUrl: 'https://bihar.gov.in',
      admitCardUrl: '',
      resultUrl: '',
      answerKeyUrl: '',
      syllabusPdfUrl: ''
    },
    dynamicLinks: initialPost?.dynamicLinks || [
      {
        id: 'link-apply',
        title: 'Apply Online (Registration / Login)',
        buttonText: 'Click Here',
        url: initialPost?.officialLinks?.applyOnlineUrl || '',
        linkType: 'apply',
        openInNewTab: true,
        buttonStyle: 'primary'
      },
      {
        id: 'link-notif',
        title: 'Download Official Notification PDF',
        buttonText: 'Download PDF',
        url: initialPost?.officialLinks?.officialNotificationPdfUrl || '',
        linkType: 'notification',
        openInNewTab: true,
        buttonStyle: 'danger'
      },
      {
        id: 'link-web',
        title: 'Official Website',
        buttonText: 'Visit Official Portal',
        url: initialPost?.officialLinks?.officialWebsiteUrl || 'https://bihar.gov.in',
        linkType: 'website',
        openInNewTab: true,
        buttonStyle: 'outline'
      }
    ],
    primarySourceName: initialPost?.primarySourceName || 'Official Government Portal',
    primarySourceUrl: initialPost?.primarySourceUrl || 'https://bihar.gov.in',
    faqs: initialPost?.faqs || [
      {
        questionEn: 'What is the last date to apply for this vacancy?',
        questionHi: 'इस भर्ती के लिए आवेदन करने की अंतिम तिथि क्या है?',
        answerEn: 'Please refer to the Important Dates section for the official deadline.',
        answerHi: 'आधिकारिक अंतिम तिथि के लिए ऊपर दी गई महत्वपूर्ण तिथियां तालिका देखें।'
      },
      {
        questionEn: 'What is the application fee for General and Reserved categories?',
        questionHi: 'सामान्य एवं आरक्षित वर्गों के लिए आवेदन शुल्क कितना है?',
        answerEn: 'Application fees are structured as per government norms detailed in the Fee section.',
        answerHi: 'आवेदन शुल्क सरकारी नियमानुसार निर्धारित है, जिसका विवरण शुल्क तालिका में दिया गया है।'
      }
    ],
    tags: initialPost?.tags || ['Scheme 2 U', 'Sarkari Job 2026', 'Online Form'],
    seo: initialPost?.seo || {
      seoTitle: initialPost?.titleEn || '',
      metaDescription: initialPost?.shortSummaryEn || '',
      focusKeyword: initialPost?.postNameEn || '',
      secondaryKeywords: ['Scheme 2 U', 'Sarkari Result', 'Govt Job 2026'],
      slug: initialPost?.slug || '',
      metaRobots: 'index, follow',
      schemaType: 'JobPosting'
    },
    richContent: initialPost?.richContent || {
      headings: [],
      noticeBox: {
        type: 'important',
        titleEn: 'Important Advisory for Applicants',
        titleHi: 'उम्मीदवारों के लिए आवश्यक सूचना',
        textEn: 'Candidates are strictly advised to submit online forms before the last date to avoid server rush.',
        textHi: 'उम्मीदवारों को सलाह दी जाती है कि अंतिम तिथि का इंतजार किए बिना समय पर आवेदन पूर्ण करें।'
      },
      customTable: undefined,
      youtubeVideoUrl: '',
      pdfViewerUrl: ''
    },
    customBannerImage: initialPost?.customBannerImage,
    bannerType: initialPost?.bannerType || 'dynamic'
  }));

  // Toast Helper
  const showLocalToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Helper to translate single fields
  const handleTranslateField = async (sourceText: string, targetKey: keyof typeof formData) => {
    if (!sourceText.trim()) return;
    setIsTranslating(true);
    setActiveTranslatingField(targetKey as string);
    try {
      const translated = await translateText(sourceText, 'en', 'hi');
      setFormData(prev => ({
        ...prev,
        [targetKey]: translated
      }));
      showLocalToast('हिंदी अनुवाद सफल!');
    } catch {
      showLocalToast('अनुवाद विफल');
    } finally {
      setIsTranslating(false);
      setActiveTranslatingField(null);
    }
  };

  // Auto Generate SEO Metadata from Form Content
  const handleAutoGenerateSeo = () => {
    const title = formData.titleEn || formData.postNameEn || 'Recruitment 2026';
    const org = formData.organizationEn || 'Govt Portal';
    const vacancies = formData.totalVacanciesOrAmount ? ` - ${formData.totalVacanciesOrAmount}` : '';
    const slugGen = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    const generatedSeoTitle = `${title}${vacancies} | Apply Online Scheme 2U`.slice(0, 60);
    const generatedMetaDesc = (
      formData.shortSummaryEn || 
      `${org} has released official notification for ${title}. Check eligibility, total vacancies, important dates, and apply online before last date.`
    ).slice(0, 160);

    const generatedKeywords = [
      formData.postNameEn || 'Sarkari Job',
      org,
      `${formData.postNameEn || 'Recruitment'} 2026`,
      'Apply Online',
      'Scheme 2 U',
      formData.stateScope || 'Bihar'
    ].filter(Boolean);

    setFormData(prev => ({
      ...prev,
      slug: prev.slug || slugGen,
      seo: {
        ...prev.seo,
        seoTitle: generatedSeoTitle,
        metaDescription: generatedMetaDesc,
        focusKeyword: formData.postNameEn || title.split(' ')[0],
        secondaryKeywords: generatedKeywords,
        slug: prev.slug || slugGen,
        canonicalUrl: `https://scheme2u.com/post/${prev.slug || slugGen}`,
        ogTitle: generatedSeoTitle,
        ogDescription: generatedMetaDesc,
        schemaType: (formData.postType === 'job' ? 'JobPosting' : formData.postType === 'result' ? 'Article' : 'NewsArticle') as any
      }
    }));

    showLocalToast('✨ SEO Title, Meta Description व Slug तैयार हो गया!');
  };

  // Image Upload handler
  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showLocalToast('कृपया एक वैध फोटो फ़ाइल चुनें');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1200;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          setFormData(prev => ({
            ...prev,
            customBannerImage: dataUrl,
            bannerType: 'custom'
          }));
          showLocalToast('✅ गैलरी से फोटो अपलोड हो गई!');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Dynamic Dates Helpers
  const handleAddCustomDate = () => {
    const newDate: CustomImportantDate = {
      id: `date-${Date.now()}`,
      label: 'New Important Event Date',
      labelHi: 'नई महत्वपूर्ण तिथि',
      value: 'To be notified',
      isHighlight: false,
      category: 'other'
    };
    setFormData(prev => ({
      ...prev,
      customImportantDates: [...(prev.customImportantDates || []), newDate]
    }));
    showLocalToast('+ नई कस्टम तिथि जोड़ी गई');
  };

  const handleUpdateCustomDate = (id: string, updates: Partial<CustomImportantDate>) => {
    setFormData(prev => ({
      ...prev,
      customImportantDates: (prev.customImportantDates || []).map(d => 
        d.id === id ? { ...d, ...updates } : d
      )
    }));
  };

  const handleRemoveCustomDate = (id: string) => {
    setFormData(prev => ({
      ...prev,
      customImportantDates: (prev.customImportantDates || []).filter(d => d.id !== id)
    }));
  };

  // Dynamic Links Helpers
  const handleAddDynamicLink = () => {
    const newLink: DynamicLink = {
      id: `link-${Date.now()}`,
      title: 'New Official Action Link',
      buttonText: 'Click Here',
      url: '',
      linkType: 'other',
      openInNewTab: true,
      buttonStyle: 'primary'
    };
    setFormData(prev => ({
      ...prev,
      dynamicLinks: [...(prev.dynamicLinks || []), newLink]
    }));
    showLocalToast('+ नया महत्वपूर्ण लिंक जोड़ा गया');
  };

  const handleUpdateDynamicLink = (id: string, updates: Partial<DynamicLink>) => {
    setFormData(prev => ({
      ...prev,
      dynamicLinks: (prev.dynamicLinks || []).map(l => 
        l.id === id ? { ...l, ...updates } : l
      )
    }));
  };

  const handleRemoveDynamicLink = (id: string) => {
    setFormData(prev => ({
      ...prev,
      dynamicLinks: (prev.dynamicLinks || []).filter(l => l.id !== id)
    }));
  };

  // Rich Content Headings Helpers
  const handleAddHeadingBlock = (level: 'h2' | 'h3') => {
    const newHeading: ArticleHeading = {
      id: `heading-${Date.now()}`,
      level,
      titleEn: `Section Heading (${level.toUpperCase()})`,
      titleHi: 'अनुभाग शीर्षक',
      contentEn: 'Write your detailed informative content and guidance here.',
      contentHi: 'यहाँ अपनी विस्तृत जानकारी और निर्देश लिखें।'
    };
    setFormData(prev => ({
      ...prev,
      richContent: {
        ...prev.richContent,
        headings: [...(prev.richContent?.headings || []), newHeading]
      }
    }));
    showLocalToast(`+ ${level.toUpperCase()} हेडिंग ब्लॉक जोड़ा गया`);
  };

  const handleUpdateHeadingBlock = (id: string, updates: Partial<ArticleHeading>) => {
    setFormData(prev => ({
      ...prev,
      richContent: {
        ...prev.richContent,
        headings: (prev.richContent?.headings || []).map(h => 
          h.id === id ? { ...h, ...updates } : h
        )
      }
    }));
  };

  const handleRemoveHeadingBlock = (id: string) => {
    setFormData(prev => ({
      ...prev,
      richContent: {
        ...prev.richContent,
        headings: (prev.richContent?.headings || []).filter(h => h.id !== id)
      }
    }));
  };

  // Eligibility rows
  const handleAddEligibilityRow = () => {
    const newRow: EligibilityItem = {
      postName: 'Post Name / Qualification',
      totalPosts: '100 Posts',
      qualification: 'Educational qualification required',
      eligibilityEn: 'Passed from recognized institution.',
      eligibilityHi: 'मान्यता प्राप्त संस्थान से उत्तीर्ण।'
    };
    setFormData(prev => ({
      ...prev,
      eligibility: [...(prev.eligibility || []), newRow]
    }));
  };

  const handleRemoveEligibilityRow = (index: number) => {
    const list = [...(formData.eligibility || [])];
    list.splice(index, 1);
    setFormData(prev => ({ ...prev, eligibility: list }));
  };

  // FAQs
  const handleAddFaq = () => {
    const newFaq: FaqItem = {
      questionEn: 'New Frequently Asked Question?',
      questionHi: 'नया अक्सर पूछे जाने वाला प्रश्न?',
      answerEn: 'Accurate answer and guidance for candidates.',
      answerHi: 'उम्मीदवारों के लिए सटीक उत्तर एवं दिशा-निर्देश।'
    };
    setFormData(prev => ({
      ...prev,
      faqs: [...(prev.faqs || []), newFaq]
    }));
  };

  const handleRemoveFaq = (index: number) => {
    const list = [...(formData.faqs || [])];
    list.splice(index, 1);
    setFormData(prev => ({ ...prev, faqs: list }));
  };

  // Final Submit Handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.titleEn?.trim() || !formData.titleHi?.trim()) {
      showLocalToast('⚠️ कृपया अंग्रेजी और हिंदी दोनों शीर्षक भरें!');
      setActiveTab('basic');
      return;
    }

    const calculatedSlug = formData.slug?.trim() || (formData.titleEn || 'post')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    const completePost: PostItem = {
      id: formData.id || `post-smart-${Date.now()}`,
      slug: calculatedSlug,
      year: formData.year || 2026,
      category: formData.category || 'jobs',
      postType: formData.postType || 'job',
      postStatus: formData.postStatus || 'published',
      scheduledPublishDate: formData.scheduledPublishDate,
      stateScope: formData.stateScope || 'Bihar',
      subcategory: formData.subcategory,
      department: formData.department,
      examName: formData.examName,
      examNameHi: formData.examNameHi,
      organizationEn: formData.organizationEn || 'Government Department',
      organizationHi: formData.organizationHi || 'सरकारी विभाग',
      postNameEn: formData.postNameEn || formData.titleEn || 'Post',
      postNameHi: formData.postNameHi || formData.titleHi || 'पद',
      titleEn: formData.titleEn || '',
      titleHi: formData.titleHi || '',
      shortSummaryEn: formData.shortSummaryEn || formData.titleEn || '',
      shortSummaryHi: formData.shortSummaryHi || formData.titleHi || '',
      longDescriptionEn: formData.longDescriptionEn,
      longDescriptionHi: formData.longDescriptionHi,
      advertisementNumber: formData.advertisementNumber || 'Advt No. 01/2026',
      notificationDate: formData.notificationDate,
      postedDate: formData.postedDate || new Date().toISOString().split('T')[0],
      lastUpdated: new Date().toISOString().split('T')[0],
      lastVerifiedDate: new Date().toISOString().split('T')[0],
      totalVacanciesOrAmount: formData.totalVacanciesOrAmount || '',
      salaryPayScale: formData.salaryPayScale,
      jobLocation: formData.jobLocation,
      experience: formData.experience,
      authorName: formData.authorName || 'Scheme 2U Editorial Team',
      computedStatus: formData.computedStatus || 'LIVE',
      verificationStatus: formData.verificationStatus || 'OFFICIAL_VERIFIED',
      isDemoData: false,
      importantDates: formData.importantDates || {},
      customImportantDates: formData.customImportantDates || [],
      applicationFee: formData.applicationFee || {},
      ageLimit: formData.ageLimit || {},
      vacancyBreakdown: formData.vacancyBreakdown || { total: formData.totalVacanciesOrAmount || '' },
      eligibility: formData.eligibility || [],
      requiredDocuments: formData.requiredDocuments || { en: [], hi: [] },
      selectionProcess: formData.selectionProcess || { en: [], hi: [] },
      howToApply: formData.howToApply || { en: [], hi: [] },
      officialLinks: {
        applyOnlineUrl: formData.dynamicLinks?.find(l => l.linkType === 'apply')?.url || formData.officialLinks?.applyOnlineUrl || '',
        officialNotificationPdfUrl: formData.dynamicLinks?.find(l => l.linkType === 'notification')?.url || formData.officialLinks?.officialNotificationPdfUrl || '',
        officialWebsiteUrl: formData.dynamicLinks?.find(l => l.linkType === 'website')?.url || formData.officialLinks?.officialWebsiteUrl || 'https://bihar.gov.in',
        admitCardUrl: formData.dynamicLinks?.find(l => l.linkType === 'admitCard')?.url || formData.officialLinks?.admitCardUrl || '',
        resultUrl: formData.dynamicLinks?.find(l => l.linkType === 'result')?.url || formData.officialLinks?.resultUrl || '',
        answerKeyUrl: formData.dynamicLinks?.find(l => l.linkType === 'answerKey')?.url || formData.officialLinks?.answerKeyUrl || ''
      },
      dynamicLinks: formData.dynamicLinks || [],
      primarySourceName: formData.primarySourceName || formData.organizationEn || 'Official Portal',
      primarySourceUrl: formData.primarySourceUrl || 'https://bihar.gov.in',
      faqs: formData.faqs || [],
      tags: formData.tags || ['Scheme 2 U', '2026 Update'],
      seo: formData.seo,
      richContent: formData.richContent,
      customBannerImage: formData.customBannerImage,
      bannerType: formData.bannerType || 'dynamic'
    };

    onSave(completePost);
  };

  // Post Type quick switch handlers
  const handlePostTypeChange = (type: PostType) => {
    setFormData(prev => {
      let mappedCat: CategoryType = 'jobs';
      if (type === 'job') mappedCat = 'jobs';
      else if (type === 'result') mappedCat = 'results';
      else if (type === 'admit-card') mappedCat = 'admit-card';
      else if (type === 'answer-key') mappedCat = 'answer-key';
      else if (type === 'admission') mappedCat = 'admission';
      else if (type === 'scholarship') mappedCat = 'scholarships';
      else if (type === 'scheme') mappedCat = 'schemes';
      else mappedCat = 'education';

      return {
        ...prev,
        postType: type,
        category: mappedCat
      };
    });
    showLocalToast(`पोस्ट प्रकार बदलकर '${type.toUpperCase()}' किया गया`);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl overflow-hidden text-slate-900 dark:text-slate-100 animate-in fade-in duration-200">
      
      {/* Top Header Bar */}
      <div className="p-4 sm:p-6 bg-slate-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-black uppercase tracking-wider">
              Smart Post Manager
            </span>
            <span className="text-xs text-slate-400">
              {formData.id ? `ID: ${formData.id}` : 'New 2026 Article'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-black mt-1">
            {formData.titleEn ? formData.titleEn : 'Create & Publish New Professional Education Post'}
          </h2>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Post Status Badge */}
          <select
            value={formData.postStatus || 'published'}
            onChange={(e) => setFormData({ ...formData, postStatus: e.target.value as PostStatus })}
            aria-label="Post Status"
            className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-bold focus:outline-none focus:border-blue-500"
          >
            <option value="published">🟢 Published (Live)</option>
            <option value="draft">🟡 Draft (Hidden)</option>
            <option value="scheduled">⏱️ Scheduled</option>
          </select>

          <button
            type="button"
            onClick={handleAutoGenerateSeo}
            className="px-3 py-1.5 rounded-xl bg-purple-600/90 hover:bg-purple-600 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
            title="Auto generate SEO Title, Meta Description and Slug"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Auto SEO</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'preview' ? 'basic' : 'preview')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'preview'
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{activeTab === 'preview' ? 'Edit Form' : 'Live Preview'}</span>
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>Save & Publish</span>
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Post Type Selector Pills Bar */}
      <div className="bg-slate-50 dark:bg-slate-950 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto text-xs">
        <span className="text-[11px] font-bold text-slate-500 shrink-0">
          Post Category Type:
        </span>
        {[
          { id: 'job', label: '💼 Govt Job / Recruitment' },
          { id: 'result', label: '📜 Result / Scorecard' },
          { id: 'admit-card', label: '🎫 Admit Card / Hall Ticket' },
          { id: 'answer-key', label: '🔑 Answer Key' },
          { id: 'admission', label: '🎓 Admission 2026' },
          { id: 'scholarship', label: '💰 Scholarship (PMS/NSP)' },
          { id: 'scheme', label: '🌾 Sarkari Yojana / Scheme' },
          { id: 'notification', label: '📢 Notice & Updates' }
        ].map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => handlePostTypeChange(item.id as PostType)}
            className={`px-3 py-1 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer text-xs ${
              formData.postType === item.id
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Tab Navigation Bar */}
      <div className="flex items-center gap-1 px-4 sm:px-6 pt-3 border-b border-slate-200 dark:border-slate-800 overflow-x-auto text-xs font-bold bg-white dark:bg-slate-900">
        {[
          { id: 'all-in-one', label: '⚡ All-in-One (सभी जानकारी एक साथ)', icon: Zap },
          { id: 'basic', label: '1. Basic Info & Overview', icon: FileText },
          { id: 'dates', label: `2. Important Dates (${(formData.customImportantDates || []).length + 6})`, icon: Calendar },
          { id: 'details', label: '3. Vacancy, Fees & Age', icon: Award },
          { id: 'links', label: `4. Important Links (${(formData.dynamicLinks || []).length})`, icon: LinkIcon },
          { id: 'seo', label: '5. SEO & Social Meta', icon: Sparkles },
          { id: 'content', label: '6. Rich Blocks & FAQs', icon: Layers },
          { id: 'preview', label: '7. Live Article Preview', icon: Eye }
        ].map(tab => {
          const Icon = tab.icon;
          const isAllInOne = tab.id === 'all-in-one';
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as SmartEditorTab)}
              className={`px-3.5 py-2.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 border-b-2 font-bold ${
                activeTab === tab.id
                  ? isAllInOne
                    ? 'border-amber-500 text-amber-600 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-950/40 shadow-xs'
                    : 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isAllInOne ? 'text-amber-500' : ''}`} />
              <span>{tab.label}</span>
              {isAllInOne && (
                <span className="px-1.5 py-0.2 rounded-md bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                  Fast
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Floating Local Toast */}
      {toastMsg && (
        <div className="p-3 bg-slate-900 text-white text-xs font-bold rounded-xl shadow-lg border border-slate-700 m-4 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Tab Contents Area */}
      {activeTab === 'all-in-one' ? (
        <div className="p-4 sm:p-6">
          <AllInOnePostForm
            formData={formData}
            setFormData={setFormData}
            onSave={(post) => {
              // Ensure required fields
              if (!post.titleEn?.trim() && !post.titleHi?.trim()) {
                showLocalToast('⚠️ कृपया पोस्ट का शीर्षक अवश्य भरें!');
                return;
              }
              const calculatedSlug = post.slug?.trim() || (post.titleEn || 'post')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/(^-|-$)+/g, '');

              const completePost: PostItem = {
                ...post,
                id: post.id || `post-smart-${Date.now()}`,
                slug: calculatedSlug,
                year: post.year || 2026,
                category: post.category || 'jobs',
                postType: post.postType || 'job',
                postStatus: post.postStatus || 'published',
                stateScope: post.stateScope || 'Bihar',
                organizationEn: post.organizationEn || 'Government Department',
                organizationHi: post.organizationHi || 'सरकारी विभाग',
                postNameEn: post.postNameEn || post.titleEn || 'Post',
                postNameHi: post.postNameHi || post.titleHi || 'पद',
                titleEn: post.titleEn || '',
                titleHi: post.titleHi || '',
                shortSummaryEn: post.shortSummaryEn || post.titleEn || '',
                shortSummaryHi: post.shortSummaryHi || post.titleHi || '',
                advertisementNumber: post.advertisementNumber || 'Advt No. 01/2026',
                postedDate: post.postedDate || new Date().toISOString().split('T')[0],
                lastUpdated: new Date().toISOString().split('T')[0],
                lastVerifiedDate: new Date().toISOString().split('T')[0],
                computedStatus: post.computedStatus || 'LIVE',
                verificationStatus: post.verificationStatus || 'OFFICIAL_VERIFIED',
                isDemoData: false,
                importantDates: post.importantDates || {},
                customImportantDates: post.customImportantDates || [],
                applicationFee: post.applicationFee || {},
                ageLimit: post.ageLimit || {},
                vacancyBreakdown: post.vacancyBreakdown || { total: post.totalVacanciesOrAmount || '' },
                eligibility: post.eligibility || [],
                requiredDocuments: post.requiredDocuments || { en: [], hi: [] },
                selectionProcess: post.selectionProcess || { en: [], hi: [] },
                howToApply: post.howToApply || { en: [], hi: [] },
                officialLinks: {
                  applyOnlineUrl: post.dynamicLinks?.find(l => l.linkType === 'apply')?.url || post.officialLinks?.applyOnlineUrl || '',
                  officialNotificationPdfUrl: post.dynamicLinks?.find(l => l.linkType === 'notification')?.url || post.officialLinks?.officialNotificationPdfUrl || '',
                  officialWebsiteUrl: post.dynamicLinks?.find(l => l.linkType === 'website')?.url || post.officialLinks?.officialWebsiteUrl || 'https://bihar.gov.in',
                  admitCardUrl: post.dynamicLinks?.find(l => l.linkType === 'admitCard')?.url || post.officialLinks?.admitCardUrl || '',
                  resultUrl: post.dynamicLinks?.find(l => l.linkType === 'result')?.url || post.officialLinks?.resultUrl || '',
                  answerKeyUrl: post.dynamicLinks?.find(l => l.linkType === 'answerKey')?.url || post.officialLinks?.answerKeyUrl || ''
                },
                dynamicLinks: post.dynamicLinks || [],
                primarySourceName: post.primarySourceName || post.organizationEn || 'Official Portal',
                primarySourceUrl: post.primarySourceUrl || 'https://bihar.gov.in',
                faqs: post.faqs || [],
                tags: post.tags || ['Scheme 2 U', '2026 Update'],
                seo: post.seo,
                richContent: post.richContent,
                customBannerImage: post.customBannerImage,
                bannerType: post.bannerType || 'dynamic'
              } as PostItem;

              onSave(completePost);
            }}
            onPreview={() => setActiveTab('preview')}
            onCancel={onCancel}
            showToast={showLocalToast}
          />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-6">

        {/* TAB 1: BASIC INFORMATION & OVERVIEW */}
        {activeTab === 'basic' && (
          <div className="space-y-6">
            <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-300">
              💡 <strong>Smart System:</strong> यहाँ मुख्य विवरण भरें। फ्रंटएंड पर यह स्वचालित रूप से शीर्ष हेडर, ओवरव्यू सारांश और मुख्य विवरण तालिका में व्यवस्थित हो जाएगा।
            </div>

            {/* Post Titles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Post Title (English) <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleTranslateField(formData.titleEn || '', 'titleHi')}
                    disabled={isTranslating || !formData.titleEn}
                    className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Languages className="w-3 h-3" />
                    <span>Auto-Translate to Hindi</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={formData.titleEn || ''}
                  onChange={(e) => setFormData({ ...formData, titleEn: e.target.value })}
                  placeholder="e.g. BPSC Recruitment 2026 Apply Online for 1500 Various Posts"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Post Title (Hindi - हिंदी शीर्षक) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.titleHi || ''}
                  onChange={(e) => setFormData({ ...formData, titleHi: e.target.value })}
                  placeholder="उदा. बीपीएससी भर्ती 2026 विभिन्न 1500 पदों के लिए ऑनलाइन आवेदन करें"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            {/* Short Title & Post Designation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Short Title / Post Name (English)
                </label>
                <input
                  type="text"
                  value={formData.postNameEn || ''}
                  onChange={(e) => setFormData({ ...formData, postNameEn: e.target.value })}
                  placeholder="e.g. BPSC Various Posts 2026"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Short Title / Post Name (Hindi)
                </label>
                <input
                  type="text"
                  value={formData.postNameHi || ''}
                  onChange={(e) => setFormData({ ...formData, postNameHi: e.target.value })}
                  placeholder="उदा. बीपीएससी विभिन्न पद 2026"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>
            </div>

            {/* Organization Name */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Organization / Board / Department (English)
                </label>
                <input
                  type="text"
                  value={formData.organizationEn || ''}
                  onChange={(e) => setFormData({ ...formData, organizationEn: e.target.value })}
                  placeholder="e.g. Bihar Public Service Commission (BPSC)"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Organization / Board / Department (Hindi)
                </label>
                <input
                  type="text"
                  value={formData.organizationHi || ''}
                  onChange={(e) => setFormData({ ...formData, organizationHi: e.target.value })}
                  placeholder="उदा. बिहार लोक सेवा आयोग (बीपीएससी)"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>
            </div>

            {/* Category, Sub-Category, Advt Number & State Scope */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Post Category
                </label>
                <select
                  value={formData.category || 'jobs'}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as CategoryType })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                >
                  {CATEGORIES.map(c => (
                    <option key={c.id} value={c.id}>{c.labelEn} / {c.labelHi}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Sub-Category / Department
                </label>
                <input
                  type="text"
                  value={formData.subcategory || ''}
                  onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                  placeholder="e.g. Police, Education, Agriculture"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Advertisement / Notice No.
                </label>
                <input
                  type="text"
                  value={formData.advertisementNumber || ''}
                  onChange={(e) => setFormData({ ...formData, advertisementNumber: e.target.value })}
                  placeholder="e.g. Advt No. 02/2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  State / Scope
                </label>
                <select
                  value={formData.stateScope || 'Bihar'}
                  onChange={(e) => setFormData({ ...formData, stateScope: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                >
                  <option value="Bihar">Bihar (बिहार)</option>
                  <option value="Central">Central Govt (केंद्र सरकार)</option>
                  <option value="All India">All India (अखिल भारतीय)</option>
                  <option value="State Specific">State Specific (अन्य राज्य)</option>
                </select>
              </div>
            </div>

            {/* Featured Banner / Image Section */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-blue-600" />
                  <span>Featured Image / Banner Options</span>
                </h3>
                <span className="text-[11px] text-slate-500">
                  Dynamic generator with host photo & custom image upload
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Upload from Device */}
                <div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageFileUpload}
                    accept="image/*"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2.5 px-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 bg-white dark:bg-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Upload className="w-4 h-4 text-blue-600" />
                    <span>Upload Custom Image / Banner from Device</span>
                  </button>
                </div>

                {/* Paste Image URL */}
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste direct image URL (https://...)"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (imageUrlInput.trim()) {
                        setFormData({ ...formData, customBannerImage: imageUrlInput.trim(), bannerType: 'custom' });
                        setImageUrlInput('');
                        showLocalToast('इमेज URL सेट किया गया');
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer"
                  >
                    Set URL
                  </button>
                </div>
              </div>

              {formData.customBannerImage && (
                <div className="flex items-center gap-3 pt-2">
                  <img
                    src={formData.customBannerImage}
                    alt="Preview"
                    className="w-20 h-12 object-cover rounded-lg border border-slate-300"
                  />
                  <span className="text-xs text-emerald-600 font-bold">Custom Image Attached</span>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, customBannerImage: undefined, bannerType: 'dynamic' })}
                    className="text-xs text-red-600 hover:underline ml-auto font-bold cursor-pointer"
                  >
                    Reset to Default Smart Banner
                  </button>
                </div>
              )}
            </div>

            {/* Short Descriptions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Short Description (English Highlights)
                  </label>
                  <button
                    type="button"
                    onClick={() => handleTranslateField(formData.shortSummaryEn || '', 'shortSummaryHi')}
                    disabled={isTranslating || !formData.shortSummaryEn}
                    className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Languages className="w-3 h-3" />
                    <span>Auto-Translate</span>
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={formData.shortSummaryEn || ''}
                  onChange={(e) => setFormData({ ...formData, shortSummaryEn: e.target.value })}
                  placeholder="Summary of post, total vacancies, qualifications, and important highlights..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Short Description (Hindi Highlights - संक्षिप्त विवरण)
                </label>
                <textarea
                  rows={3}
                  value={formData.shortSummaryHi || ''}
                  onChange={(e) => setFormData({ ...formData, shortSummaryHi: e.target.value })}
                  placeholder="पोस्ट का संक्षिप्त विवरण, कुल पद, योग्यता और महत्वपूर्ण बिंदु..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

          </div>
        )}

        {/* TAB 2: DYNAMIC IMPORTANT DATES */}
        {activeTab === 'dates' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs">
              <div className="text-amber-900 dark:text-amber-300">
                📅 <strong>Dynamic Important Dates Manager:</strong> नीचे मानक तिथियां भरें अथवा <strong className="font-bold">"+ Add More Date"</strong> पर क्लिक करके कोई भी असीमित कस्टम तिथि जोड़ें।
              </div>
              <button
                type="button"
                onClick={handleAddCustomDate}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add More Date</span>
              </button>
            </div>

            {/* Standard Important Dates Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Application Start Date
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.applicationStart || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, applicationStart: e.target.value }
                  })}
                  placeholder="e.g. Active Now / 01 March 2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-red-600 dark:text-red-400">
                  Application Last Date (अंतिम तिथि)
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.applicationLastDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, applicationLastDate: e.target.value }
                  })}
                  placeholder="e.g. 31 March 2026"
                  className="w-full px-3 py-2 rounded-xl border border-red-300 dark:border-red-900 bg-red-50/30 dark:bg-red-950/20 text-xs font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Fee Payment Last Date
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.feePaymentLastDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, feePaymentLastDate: e.target.value }
                  })}
                  placeholder="e.g. 31 March 2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Correction Last Date / Window
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.correctionLastDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, correctionLastDate: e.target.value }
                  })}
                  placeholder="e.g. 05 to 10 April 2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Exam Date / CBT Date
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.examDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, examDate: e.target.value }
                  })}
                  placeholder="e.g. May / June 2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Admit Card Release Date
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.admitCardDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, admitCardDate: e.target.value }
                  })}
                  placeholder="e.g. 10 Days Before Exam"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Result Date / Merit List
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.resultDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, resultDate: e.target.value }
                  })}
                  placeholder="e.g. Declared Today / To be notified"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Answer Key Date
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.answerKeyDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, answerKeyDate: e.target.value }
                  })}
                  placeholder="e.g. Within 7 Days of Exam"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Interview / DV Date
                </label>
                <input
                  type="text"
                  value={(formData.importantDates as any)?.interviewDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, interviewDate: e.target.value } as any
                  })}
                  placeholder="e.g. July 2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>
            </div>

            {/* Custom Unlimited Dynamic Dates Table */}
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <span>Custom Unlimited Important Dates</span>
                </h3>
                <button
                  type="button"
                  onClick={handleAddCustomDate}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  + Add Custom Date Row
                </button>
              </div>

              {(formData.customImportantDates || []).length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                  कोई कस्टम तिथि नहीं जोड़ी गई है। अतिरिक्त तिथियां (उदा. Physical Test Date, Counselling Date) जोड़ने के लिए '+ Add More Date' पर क्लिक करें।
                </div>
              ) : (
                <div className="space-y-2.5">
                  {formData.customImportantDates?.map((d, index) => (
                    <div
                      key={d.id}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                    >
                      <span className="text-xs font-black text-slate-400 w-6">#{index + 1}</span>

                      {/* Date Label */}
                      <input
                        type="text"
                        value={d.label}
                        onChange={(e) => handleUpdateCustomDate(d.id, { label: e.target.value })}
                        placeholder="Date Label (e.g. Physical Test Date / Mains Exam)"
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                      />

                      {/* Date Value */}
                      <input
                        type="text"
                        value={d.value}
                        onChange={(e) => handleUpdateCustomDate(d.id, { value: e.target.value })}
                        placeholder="Date Value (e.g. 15 September 2026)"
                        className="w-full sm:w-48 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-blue-600 dark:text-blue-400"
                      />

                      {/* Highlight Toggle */}
                      <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={d.isHighlight || false}
                          onChange={(e) => handleUpdateCustomDate(d.id, { isHighlight: e.target.checked })}
                          className="rounded text-blue-600"
                        />
                        <span>Highlight</span>
                      </label>

                      {/* Remove Button */}
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomDate(d.id)}
                        className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950 rounded-lg cursor-pointer"
                        title="Delete this date"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: APPLICATION & VACANCY DETAILS (DYNAMIC CONTEXTUAL) */}
        {activeTab === 'details' && (
          <div className="space-y-6">
            <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-300">
              💼 <strong>Vacancy & Criteria Section:</strong> यह अनुभाग पोस्ट के प्रकार ({formData.postType?.toUpperCase()}) के अनुसार स्वतः अनुकूलित होता है।
            </div>

            {/* Total Vacancies, Salary & Job Location */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {formData.postType === 'scholarship' ? 'Scholarship Amount' : 'Total Vacancies / Posts'}
                </label>
                <input
                  type="text"
                  value={formData.totalVacanciesOrAmount || ''}
                  onChange={(e) => setFormData({ ...formData, totalVacanciesOrAmount: e.target.value })}
                  placeholder="e.g. 1,500 Posts / ₹50,000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Salary / Pay Scale (वेतनमान)
                </label>
                <input
                  type="text"
                  value={formData.salaryPayScale || ''}
                  onChange={(e) => setFormData({ ...formData, salaryPayScale: e.target.value })}
                  placeholder="e.g. Level-7 (₹44,900 - ₹1,42,400)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Job Location / Work Area
                </label>
                <input
                  type="text"
                  value={formData.jobLocation || ''}
                  onChange={(e) => setFormData({ ...formData, jobLocation: e.target.value })}
                  placeholder="e.g. Bihar (All Districts)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>
            </div>

            {/* Application Fees */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-4">
              <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>Application Fee (आवेदन शुल्क)</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    General / OBC / EWS Fee
                  </label>
                  <input
                    type="text"
                    value={formData.applicationFee?.generalObcEws || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      applicationFee: { ...formData.applicationFee, generalObcEws: e.target.value }
                    })}
                    placeholder="e.g. ₹600/- or ₹0 (Free)"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    SC / ST / PwD Fee
                  </label>
                  <input
                    type="text"
                    value={formData.applicationFee?.scStPwd || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      applicationFee: { ...formData.applicationFee, scStPwd: e.target.value }
                    })}
                    placeholder="e.g. ₹150/-"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    Female (All Categories) Fee
                  </label>
                  <input
                    type="text"
                    value={formData.applicationFee?.female || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      applicationFee: { ...formData.applicationFee, female: e.target.value }
                    })}
                    placeholder="e.g. ₹150/-"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    Payment Mode
                  </label>
                  <input
                    type="text"
                    value={formData.applicationFee?.paymentMode || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      applicationFee: { ...formData.applicationFee, paymentMode: e.target.value }
                    })}
                    placeholder="Online (UPI/Debit/Credit/Net Banking)"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Age Limit & Relaxation */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-4">
              <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-blue-600" />
                <span>Age Limit & Relaxation (आयु सीमा)</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    Minimum Age (न्यूनतम आयु)
                  </label>
                  <input
                    type="text"
                    value={formData.ageLimit?.minAge || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      ageLimit: { ...formData.ageLimit, minAge: e.target.value }
                    })}
                    placeholder="e.g. 18 Years"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    Maximum Age (अधिकतम आयु)
                  </label>
                  <input
                    type="text"
                    value={formData.ageLimit?.maxAge || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      ageLimit: { ...formData.ageLimit, maxAge: e.target.value }
                    })}
                    placeholder="e.g. 37 Years (Male) / 40 Years (Female)"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    Age Calculated As On Date
                  </label>
                  <input
                    type="text"
                    value={formData.ageLimit?.asOnDate || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      ageLimit: { ...formData.ageLimit, asOnDate: e.target.value }
                    })}
                    placeholder="e.g. 01/08/2026"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                  Age Relaxation Rules (आयु सीमा में छूट)
                </label>
                <input
                  type="text"
                  value={formData.ageLimit?.ageRelaxationRule || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    ageLimit: { ...formData.ageLimit, ageRelaxationRule: e.target.value }
                  })}
                  placeholder="e.g. As per Govt Rules (BC/EBC: 3 Years, SC/ST: 5 Years, PwD: 10 Years)"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                />
              </div>
            </div>

            {/* Dynamic Eligibility Breakdown Table Builder */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-purple-600" />
                  <span>Educational Qualification & Post Breakdown</span>
                </h3>
                <button
                  type="button"
                  onClick={handleAddEligibilityRow}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  + Add Post / Eligibility Row
                </button>
              </div>

              <div className="space-y-2.5">
                {formData.eligibility?.map((el, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-purple-600 dark:text-purple-400">
                        Post / Criterion #{idx + 1}
                      </span>
                      {formData.eligibility!.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveEligibilityRow(idx)}
                          className="text-xs text-red-500 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={el.postName}
                        onChange={(e) => {
                          const updated = [...(formData.eligibility || [])];
                          updated[idx].postName = e.target.value;
                          setFormData({ ...formData, eligibility: updated });
                        }}
                        placeholder="Post Name / Stream (e.g. Administrative Officer)"
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      />

                      <input
                        type="text"
                        value={el.qualification}
                        onChange={(e) => {
                          const updated = [...(formData.eligibility || [])];
                          updated[idx].qualification = e.target.value;
                          setFormData({ ...formData, eligibility: updated });
                        }}
                        placeholder="Required Qualification (e.g. Bachelor Degree in any stream)"
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                      />
                    </div>

                    <input
                      type="text"
                      value={el.eligibilityHi || ''}
                      onChange={(e) => {
                        const updated = [...(formData.eligibility || [])];
                        updated[idx].eligibilityHi = e.target.value;
                        setFormData({ ...formData, eligibility: updated });
                      }}
                      placeholder="हिंदी में पात्रता विवरण (उदा. किसी भी मान्यता प्राप्त विश्वविद्यालय से स्नातक उत्तीर्ण)"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* TAB 4: DYNAMIC IMPORTANT LINKS MANAGER */}
        {activeTab === 'links' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs">
              <div className="text-blue-900 dark:text-blue-300">
                🌐 <strong>Important Links Manager:</strong> असीमित महत्वपूर्ण लिंक्स जोड़ें। प्रत्येक लिंक का टाइटल, बटन टेक्स्ट, URL, प्रकार और बटन स्टाइल (रंग/डिज़ाइन) कस्टमाइज़ करें।
              </div>
              <button
                type="button"
                onClick={handleAddDynamicLink}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add Important Link</span>
              </button>
            </div>

            {/* Dynamic Links List */}
            <div className="space-y-3">
              {(formData.dynamicLinks || []).map((link, idx) => (
                <div
                  key={link.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-500">
                      Link Row #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDynamicLink(link.id)}
                      className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950 rounded-lg cursor-pointer"
                      title="Delete link"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Link Title */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Link Title (Table Column 1)
                      </label>
                      <input
                        type="text"
                        value={link.title}
                        onChange={(e) => handleUpdateDynamicLink(link.id, { title: e.target.value })}
                        placeholder="e.g. Apply Online (Registration)"
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      />
                    </div>

                    {/* Button Text */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Button Label
                      </label>
                      <input
                        type="text"
                        value={link.buttonText}
                        onChange={(e) => handleUpdateDynamicLink(link.id, { buttonText: e.target.value })}
                        placeholder="e.g. Click Here / Download PDF"
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                      />
                    </div>

                    {/* Link Type */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Link Type
                      </label>
                      <select
                        value={link.linkType}
                        onChange={(e) => handleUpdateDynamicLink(link.id, { linkType: e.target.value as any })}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      >
                        <option value="apply">📝 Apply Online</option>
                        <option value="notification">📄 Official Notification PDF</option>
                        <option value="admitCard">🎫 Admit Card / Hall Ticket</option>
                        <option value="result">📜 Result / Scorecard</option>
                        <option value="answerKey">🔑 Answer Key</option>
                        <option value="website">🌐 Official Website</option>
                        <option value="login">🔐 Candidate Login</option>
                        <option value="correction">✏️ Correction Form</option>
                        <option value="syllabus">📚 Syllabus PDF</option>
                        <option value="telegram">💬 Telegram Channel</option>
                        <option value="whatsapp">📱 WhatsApp Channel</option>
                        <option value="other">🔗 Other Custom Link</option>
                      </select>
                    </div>
                  </div>

                  {/* URL & Button Style */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Target Destination URL (https://...)
                      </label>
                      <input
                        type="url"
                        value={link.url}
                        onChange={(e) => handleUpdateDynamicLink(link.id, { url: e.target.value })}
                        placeholder="https://..."
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-blue-600 dark:text-blue-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Button Color / Style
                      </label>
                      <div className="flex items-center gap-2">
                        <select
                          value={link.buttonStyle}
                          onChange={(e) => handleUpdateDynamicLink(link.id, { buttonStyle: e.target.value as any })}
                          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                        >
                          <option value="primary">🔵 Primary Blue</option>
                          <option value="success">🟢 Success Green</option>
                          <option value="danger">🔴 Red Action</option>
                          <option value="amber">🟠 Amber Warning</option>
                          <option value="purple">🟣 Purple Accent</option>
                          <option value="outline">⚪ Clean Outline</option>
                        </select>

                        {/* Live Button Preview */}
                        <div className="shrink-0">
                          <span
                            className={`px-3 py-1 rounded-xl text-xs font-black shadow-xs inline-block ${
                              link.buttonStyle === 'primary' ? 'bg-blue-600 text-white' :
                              link.buttonStyle === 'success' ? 'bg-emerald-600 text-white' :
                              link.buttonStyle === 'danger' ? 'bg-red-600 text-white' :
                              link.buttonStyle === 'amber' ? 'bg-amber-500 text-white' :
                              link.buttonStyle === 'purple' ? 'bg-purple-600 text-white' :
                              'border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {link.buttonText || 'Button'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: SEO OPTIMIZER & SOCIAL META */}
        {activeTab === 'seo' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 text-xs">
              <div className="text-purple-900 dark:text-purple-300">
                🚀 <strong>Search Engine Optimization (SEO):</strong> Google सर्च में टॉप रैंकिंग पाने के लिए सटीक SEO Title, Meta Description और Focus Keywords सेट करें।
              </div>
              <button
                type="button"
                onClick={handleAutoGenerateSeo}
                className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
              >
                <Sparkles className="w-4 h-4" />
                <span>Auto Generate SEO Fields</span>
              </button>
            </div>

            {/* SEO Title with Character Counter */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  SEO Title (Meta Title for Google SERP)
                </label>
                <span className={`text-[11px] font-bold ${
                  (formData.seo?.seoTitle || '').length > 60 ? 'text-red-500' : 'text-emerald-600'
                }`}>
                  {(formData.seo?.seoTitle || '').length} / 60 Chars (Optimal: 50-60)
                </span>
              </div>
              <input
                type="text"
                value={formData.seo?.seoTitle || ''}
                onChange={(e) => setFormData({
                  ...formData,
                  seo: { ...formData.seo, seoTitle: e.target.value }
                })}
                placeholder="e.g. BPSC Recruitment 2026: Apply Online for 1500 Posts @ bpsc.bihar.gov.in"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
              />
            </div>

            {/* Meta Description with Character Counter */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Meta Description (SERP Snippet)
                </label>
                <span className={`text-[11px] font-bold ${
                  (formData.seo?.metaDescription || '').length > 160 ? 'text-red-500' : 'text-emerald-600'
                }`}>
                  {(formData.seo?.metaDescription || '').length} / 160 Chars (Optimal: 150-160)
                </span>
              </div>
              <textarea
                rows={3}
                value={formData.seo?.metaDescription || ''}
                onChange={(e) => setFormData({
                  ...formData,
                  seo: { ...formData.seo, metaDescription: e.target.value }
                })}
                placeholder="e.g. BPSC Recruitment 2026 notification released. Check eligibility, age limit, application fee, syllabus, and step-by-step apply online link here."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>

            {/* Focus Keyword & SEO Slug */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Focus Keyword (लक्ष्य कीवर्ड)
                </label>
                <input
                  type="text"
                  value={formData.seo?.focusKeyword || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    seo: { ...formData.seo, focusKeyword: e.target.value }
                  })}
                  placeholder="e.g. BPSC Recruitment 2026"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-purple-600"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  URL Slug (स्थायी लिंक)
                </label>
                <input
                  type="text"
                  value={formData.slug || ''}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="e.g. bpsc-recruitment-2026-apply-online"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold"
                />
              </div>
            </div>

            {/* Schema Type, Meta Robots & Canonical URL */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Structured Schema.org Type
                </label>
                <select
                  value={formData.seo?.schemaType || 'JobPosting'}
                  onChange={(e) => setFormData({
                    ...formData,
                    seo: { ...formData.seo, schemaType: e.target.value as any }
                  })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                >
                  <option value="JobPosting">💼 JobPosting (Google For Jobs)</option>
                  <option value="Article">📰 Article (Standard Education Article)</option>
                  <option value="NewsArticle">⚡ NewsArticle (Breaking News)</option>
                  <option value="Event">📅 Event (Exam & Notification Dates)</option>
                  <option value="EducationEvent">🎓 EducationEvent</option>
                  <option value="FAQPage">❓ FAQPage (Rich Accordion snippet)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Meta Robots
                </label>
                <select
                  value={formData.seo?.metaRobots || 'index, follow'}
                  onChange={(e) => setFormData({
                    ...formData,
                    seo: { ...formData.seo, metaRobots: e.target.value as any }
                  })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                >
                  <option value="index, follow">🟢 index, follow (Recommended)</option>
                  <option value="noindex, follow">🟡 noindex, follow</option>
                  <option value="noindex, nofollow">🔴 noindex, nofollow</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Canonical URL
                </label>
                <input
                  type="text"
                  value={formData.seo?.canonicalUrl || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    seo: { ...formData.seo, canonicalUrl: e.target.value }
                  })}
                  placeholder="https://scheme2u.com/post/slug"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                />
              </div>
            </div>

            {/* Google SERP Live Simulation Box */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-1.5">
              <span className="text-[11px] font-black uppercase text-slate-400">
                Google Search Result Preview
              </span>
              <div className="space-y-1 font-sans">
                <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  https://scheme2u.com/post/{formData.slug || 'post-slug'}
                </div>
                <div className="text-base text-blue-700 dark:text-blue-400 font-bold hover:underline">
                  {formData.seo?.seoTitle || formData.titleEn || 'Post Title - Scheme 2 U'}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {formData.seo?.metaDescription || formData.shortSummaryEn || 'Article meta description appears here for search visitors.'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: RICH CONTENT & CUSTOM BLOCKS */}
        {activeTab === 'content' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-xs">
              <div className="text-indigo-900 dark:text-indigo-300">
                📝 <strong>Rich Content & Special Blocks:</strong> विशेष अलर्ट/नोटिस बॉक्स, YouTube वीडियो एम्बेड, PDF एम्बेड, H2/H3 हेडिंग्स और FAQs जोड़ें।
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAddHeadingBlock('h2')}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer shadow-xs"
                >
                  + Add H2 Heading
                </button>
                <button
                  type="button"
                  onClick={() => handleAddHeadingBlock('h3')}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer shadow-xs"
                >
                  + Add H3 Heading
                </button>
              </div>
            </div>

            {/* Official Notice / Alert Box */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>Notice / Alert Callout Box</span>
                </h3>
                <select
                  value={formData.richContent?.noticeBox?.type || 'important'}
                  onChange={(e) => setFormData({
                    ...formData,
                    richContent: {
                      ...formData.richContent,
                      noticeBox: {
                        ...(formData.richContent?.noticeBox || { titleEn: '', textEn: '' }),
                        type: e.target.value as any
                      }
                    }
                  })}
                  className="px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                >
                  <option value="important">🔴 Red (Important)</option>
                  <option value="warning">🟠 Amber (Warning)</option>
                  <option value="info">🔵 Blue (Information)</option>
                  <option value="success">🟢 Green (Success)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={formData.richContent?.noticeBox?.titleEn || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    richContent: {
                      ...formData.richContent,
                      noticeBox: {
                        ...(formData.richContent?.noticeBox || { textEn: '', type: 'important' }),
                        titleEn: e.target.value
                      }
                    }
                  })}
                  placeholder="Notice Title (e.g. Important Advisory for Applicants)"
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                />

                <input
                  type="text"
                  value={formData.richContent?.noticeBox?.titleHi || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    richContent: {
                      ...formData.richContent,
                      noticeBox: {
                        ...(formData.richContent?.noticeBox || { textEn: '', type: 'important' }),
                        titleHi: e.target.value
                      }
                    }
                  })}
                  placeholder="नोटिस शीर्षक (उदा. उम्मीदवारों के लिए आवश्यक सूचना)"
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                />
              </div>

              <textarea
                rows={2}
                value={formData.richContent?.noticeBox?.textEn || ''}
                onChange={(e) => setFormData({
                  ...formData,
                  richContent: {
                    ...formData.richContent,
                    noticeBox: {
                      ...(formData.richContent?.noticeBox || { titleEn: '', type: 'important' }),
                      textEn: e.target.value
                    }
                  }
                })}
                placeholder="Notice description text in English..."
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            {/* Media & Embeds (YouTube & PDF) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Play className="w-4 h-4 text-red-600" />
                  <span>YouTube Video URL (Optional)</span>
                </label>
                <input
                  type="url"
                  value={formData.richContent?.youtubeVideoUrl || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    richContent: {
                      ...formData.richContent,
                      youtubeVideoUrl: e.target.value
                    }
                  })}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>PDF Document Viewer URL (Optional)</span>
                </label>
                <input
                  type="url"
                  value={formData.richContent?.pdfViewerUrl || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    richContent: {
                      ...formData.richContent,
                      pdfViewerUrl: e.target.value
                    }
                  })}
                  placeholder="https://.../notification.pdf"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
            </div>

            {/* Custom Headings & Paragraph Blocks */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-blue-600" />
                  <span>Custom Headings & Paragraph Blocks</span>
                </h3>
              </div>

              {(formData.richContent?.headings || []).length === 0 ? (
                <div className="p-4 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                  कोई अतिरिक्त हेडिंग ब्लॉक नहीं है। अतिरिक्त अनुच्छेद जोड़ने के लिए '+ Add H2 / H3' पर क्लिक करें।
                </div>
              ) : (
                <div className="space-y-3">
                  {formData.richContent?.headings?.map((h) => (
                    <div
                      key={h.id}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold text-xs">
                          {h.level.toUpperCase()} Heading
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveHeadingBlock(h.id)}
                          className="text-xs text-red-500 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={h.titleEn}
                          onChange={(e) => handleUpdateHeadingBlock(h.id, { titleEn: e.target.value })}
                          placeholder="Heading Title (English)"
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                        />
                        <input
                          type="text"
                          value={h.titleHi || ''}
                          onChange={(e) => handleUpdateHeadingBlock(h.id, { titleHi: e.target.value })}
                          placeholder="हेडिंग शीर्षक (हिंदी)"
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                        />
                      </div>

                      <textarea
                        rows={3}
                        value={h.contentEn}
                        onChange={(e) => handleUpdateHeadingBlock(h.id, { contentEn: e.target.value })}
                        placeholder="Content in English..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* FAQs Builder */}
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-emerald-600" />
                  <span>Frequently Asked Questions (FAQs)</span>
                </h3>
                <button
                  type="button"
                  onClick={handleAddFaq}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  + Add FAQ
                </button>
              </div>

              <div className="space-y-3">
                {formData.faqs?.map((faq, fIdx) => (
                  <div
                    key={fIdx}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-600">
                        FAQ #{fIdx + 1}
                      </span>
                      {formData.faqs!.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveFaq(fIdx)}
                          className="text-xs text-red-500 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={faq.questionEn}
                        onChange={(e) => {
                          const updated = [...(formData.faqs || [])];
                          updated[fIdx].questionEn = e.target.value;
                          setFormData({ ...formData, faqs: updated });
                        }}
                        placeholder="Question in English?"
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      />

                      <input
                        type="text"
                        value={faq.questionHi || ''}
                        onChange={(e) => {
                          const updated = [...(formData.faqs || [])];
                          updated[fIdx].questionHi = e.target.value;
                          setFormData({ ...formData, faqs: updated });
                        }}
                        placeholder="प्रश्न हिंदी में?"
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      />
                    </div>

                    <textarea
                      rows={2}
                      value={faq.answerEn}
                      onChange={(e) => {
                        const updated = [...(formData.faqs || [])];
                        updated[fIdx].answerEn = e.target.value;
                        setFormData({ ...formData, faqs: updated });
                      }}
                      placeholder="Answer in English..."
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />

                    <textarea
                      rows={2}
                      value={faq.answerHi || ''}
                      onChange={(e) => {
                        const updated = [...(formData.faqs || [])];
                        updated[fIdx].answerHi = e.target.value;
                        setFormData({ ...formData, faqs: updated });
                      }}
                      placeholder="उत्तर हिंदी में..."
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* TAB 7: LIVE FRONTEND ARTICLE PREVIEW */}
        {activeTab === 'preview' && (
          <div className="space-y-6 bg-slate-100 dark:bg-slate-950 p-4 sm:p-6 rounded-3xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase text-emerald-600 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Live Article Layout (Standard Education Sequence)</span>
              </span>
              <button
                type="button"
                onClick={() => setIsHindi(!isHindi)}
                className="px-3 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                Toggle Language: {isHindi ? 'हिंदी Active' : 'English Active'}
              </button>
            </div>

            {/* Post Title & Category Header */}
            <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
              <div className="flex items-center gap-2 text-xs text-blue-600 font-bold">
                <span>{formData.category?.toUpperCase()}</span>
                <span>/</span>
                <span>{formData.advertisementNumber || 'Advt 2026'}</span>
                <span className="ml-auto px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                  100% Verified
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                {isHindi ? (formData.titleHi || formData.titleEn) : (formData.titleEn || formData.titleHi)}
              </h1>
              <p className="text-xs text-slate-500">
                Published on {formData.postedDate} by {formData.authorName || 'Scheme 2U Editorial Team'}
              </p>
            </div>

            {/* Banner Thumbnail */}
            <PostBannerThumbnail
              post={formData as PostItem}
              isHindi={isHindi}
            />

            {/* Overview Table */}
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-red-600 uppercase text-center border-b pb-2">
                {(isHindi ? formData.postNameHi : formData.postNameEn) || 'Post'} : Overviews
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <strong>Organization:</strong> {isHindi ? formData.organizationHi : formData.organizationEn}
                </div>
                <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <strong>Total Vacancies:</strong> <span className="text-red-600 font-black">{formData.totalVacanciesOrAmount || 'N/A'}</span>
                </div>
                <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <strong>Application Start:</strong> {formData.importantDates?.applicationStart || 'Active'}
                </div>
                <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <strong>Application Last Date:</strong> <span className="text-red-600 font-bold">{formData.importantDates?.applicationLastDate || 'Not Announced'}</span>
                </div>
              </div>
            </div>

            {/* Important Links Preview */}
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-red-600 uppercase text-center border-b pb-2">
                Important Links (महत्वपूर्ण लिंक्स)
              </h3>
              <div className="space-y-2">
                {(formData.dynamicLinks || []).map(link => (
                  <div key={link.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs">
                    <span className="font-bold">{link.title}</span>
                    <span className="px-3 py-1 rounded-xl bg-blue-600 text-white font-bold text-[11px]">
                      {link.buttonText}
                    </span>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* Bottom Save & Action Bar */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800 flex-wrap gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const tabs: SmartEditorTab[] = ['basic', 'dates', 'details', 'links', 'seo', 'content', 'preview'];
                const currentIdx = tabs.indexOf(activeTab);
                if (currentIdx < tabs.length - 1) {
                  setActiveTab(tabs[currentIdx + 1]);
                }
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              Next Section →
            </button>

            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Save & Publish Post</span>
            </button>
          </div>
        </div>

      </form>
      )}
    </div>
  );
};

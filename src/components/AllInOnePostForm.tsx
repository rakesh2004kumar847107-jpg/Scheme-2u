import React, { useState } from 'react';
import { 
  Sparkles, 
  FileText, 
  Calendar, 
  Award, 
  DollarSign, 
  UserCheck, 
  Link as LinkIcon, 
  CheckCircle2, 
  AlertCircle, 
  Plus, 
  Trash2, 
  Save, 
  Eye, 
  Layers, 
  RotateCcw, 
  HelpCircle, 
  ArrowRight, 
  Upload, 
  Check, 
  Copy, 
  Languages, 
  Zap, 
  FileCheck,
  ExternalLink,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { PostItem, CategoryType, PostType, CustomImportantDate, DynamicLink, EligibilityItem, FaqItem } from '../types';
import { CATEGORIES } from '../data/categories';
import { parseRawPostText } from '../utils/postParser';
import { translateText, autoTranslatePost } from '../utils/translator';

interface AllInOnePostFormProps {
  formData: Partial<PostItem>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<PostItem>>>;
  onSave: (savedPost: PostItem) => void;
  onPreview: () => void;
  onCancel: () => void;
  showToast: (msg: string) => void;
}

// Preset samples for fast 1-click test paste
const SAMPLE_SNIPPETS: Record<string, { label: string; text: string }> = {
  biharJob: {
    label: '💼 Bihar BPSC Job Notice',
    text: `BPSC Assistant Engineer Recruitment 2026 Online Form
Organization: Bihar Public Service Commission (BPSC)
Advt No: 06/2026
Total Vacancies: 1,250 Posts
Salary Pay Scale: Level-7 (₹44,900 - ₹1,42,400)
Important Dates:
- Application Start: Active Now (15/03/2026)
- Last Date to Apply: 30/04/2026
- Fee Payment Last Date: 30/04/2026
- Exam Date: July 2026
- Admit Card Date: June 2026
Application Fee:
- General / OBC / EWS: ₹600/-
- SC / ST / PwD: ₹150/-
- Female Candidates of Bihar: ₹150/-
- Payment Mode: Online (Debit Card, Net Banking, UPI)
Age Limit (As on 01/08/2026):
- Minimum Age: 21 Years
- Maximum Age: 37 Years (Male) / 40 Years (Female)
- Age Relaxation: As per Bihar Government Reservation Rules (OBC: 3 Yrs, SC/ST: 5 Yrs)
Eligibility Criteria:
- B.E. / B.Tech Degree in Civil / Electrical / Mechanical Engineering from recognized University or AICTE approved Institute.
Selection Process:
1. Written Examination (Objective MCQ Test)
2. Document Verification
3. Final Medical Examination
How to Apply:
1. Visit the official BPSC portal (https://onlinebpsc.bihar.gov.in).
2. Register with mobile number and email ID.
3. Fill application form and upload documents.
4. Pay fee online and download confirmation receipt.
Important Links:
- Apply Online: https://onlinebpsc.bihar.gov.in
- Notification PDF: https://bpsc.bih.nic.in/Advt-06-2026.pdf
- Official Website: https://bpsc.bih.nic.in`
  },
  biharScheme: {
    label: '🌾 Bihar Udyami Yojana Notice',
    text: `Mukhyamantri Udyami Yojana 2026 Apply Online Form
Organization: Department of Industries, Govt of Bihar
Advt No: Udyami/2026/01
Total Amount: ₹10 Lakh (50% Subsidy Grant + 50% Interest-free / 1% Loan)
Important Dates:
- Application Start: 01/04/2026
- Last Date: 31/05/2026
- Selection List: June 2026
Application Fee:
- All Categories (General, SC, ST, EBC, Women, Youth): ₹0/- (Free of Cost)
Age Limit (As on 01/04/2026):
- Minimum Age: 18 Years
- Maximum Age: 50 Years
Eligibility Criteria:
- Minimum Intermediate (10+2), Polytechnic Diploma or ITI passed from recognized board.
- Permanent resident of Bihar state with domicile certificate.
Required Documents:
- Aadhaar Card, Residence / Domicile Certificate, Caste Certificate, 10+2 / ITI Marksheet, Bank Passbook, Cancelled Cheque, Passport Photo.
Important Links:
- Apply Online: https://udyami.bihar.gov.in
- Official Guidelines PDF: https://udyami.bihar.gov.in/guidelines.pdf
- Official Website: https://state.bihar.gov.in/industries`
  },
  admitCard: {
    label: '🎫 CSBC Constable Admit Card Notice',
    text: `CSBC Bihar Police Constable Exam Admit Card 2026 Download
Organization: Central Selection Board of Constable (CSBC)
Advt No: 01/2023
Total Posts: 21,391 Posts
Important Dates:
- Admit Card Release Date: Available Now (Download Started)
- Exam Date: 24th May & 31st May 2026
- Exam Shift: Shift 1 (10:00 AM to 12:00 PM) & Shift 2 (02:00 PM to 04:00 PM)
Selection Process:
1. OMR Based Written Test
2. Physical Efficiency Test (PET - Running, High Jump, Shot Put)
3. Document Verification & Medical
Important Links:
- Download Admit Card: https://csbc.bih.nic.in/admit-card
- Download Exam Notice PDF: https://csbc.bih.nic.in/notice.pdf
- Official CSBC Website: https://csbc.bih.nic.in`
  },
  result: {
    label: '📜 BSSC Inter Level Result Notice',
    text: `BSSC 2nd Inter Level Combined Exam Result 2026 Cut Off Marks
Organization: Bihar Staff Selection Commission (BSSC)
Advt No: 02/2023
Total Posts: 12,199 Posts
Important Dates:
- Result Declared Date: 15th April 2026 (Live Now)
- Mains Exam Date: August 2026
Important Links:
- Download Result PDF: https://bssc.bihar.gov.in/Result-Inter-Level.pdf
- Download Cut-off Marks: https://bssc.bihar.gov.in/cutoff.pdf
- Official Website: https://bssc.bihar.gov.in`
  }
};

export const AllInOnePostForm: React.FC<AllInOnePostFormProps> = ({
  formData,
  setFormData,
  onSave,
  onPreview,
  onCancel,
  showToast
}) => {
  const [rawTextInput, setRawTextInput] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [isBulkTranslating, setIsBulkTranslating] = useState(false);
  const [extractSuccessSummary, setExtractSuccessSummary] = useState<string | null>(null);

  // Section collapse toggle states
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({
    quickParser: false,
    basic: false,
    dates: false,
    feesAge: false,
    eligibility: false,
    selectionApply: false,
    links: false,
    faqsNotice: false,
    seo: false
  });

  const toggleSection = (section: string) => {
    setCollapsedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  // Handle Smart Parser Extraction
  const handleAutoExtract = () => {
    if (!rawTextInput.trim()) {
      showToast('⚠️ कृपया पहले ऊपर बॉक्स में जानकारी या टेक्स्ट पेस्ट करें!');
      return;
    }

    setIsExtracting(true);
    setExtractSuccessSummary(null);

    setTimeout(() => {
      try {
        const parsed = parseRawPostText(rawTextInput);

        setFormData(prev => ({
          ...prev,
          ...parsed,
          id: prev.id || `post-smart-${Date.now()}`,
          category: parsed.category || prev.category || 'jobs',
          postType: parsed.postType || prev.postType || 'job',
          importantDates: {
            ...prev.importantDates,
            ...parsed.importantDates
          },
          applicationFee: {
            ...prev.applicationFee,
            ...parsed.applicationFee
          },
          ageLimit: {
            ...prev.ageLimit,
            ...parsed.ageLimit
          },
          officialLinks: {
            ...prev.officialLinks,
            ...parsed.officialLinks
          },
          dynamicLinks: parsed.dynamicLinks && parsed.dynamicLinks.length > 0 
            ? parsed.dynamicLinks 
            : prev.dynamicLinks,
          eligibility: parsed.eligibility && parsed.eligibility.length > 0 
            ? parsed.eligibility 
            : prev.eligibility,
          selectionProcess: parsed.selectionProcess || prev.selectionProcess,
          requiredDocuments: parsed.requiredDocuments || prev.requiredDocuments,
          howToApply: parsed.howToApply || prev.howToApply,
          faqs: parsed.faqs && parsed.faqs.length > 0 ? parsed.faqs : prev.faqs,
          seo: parsed.seo || prev.seo
        }));

        setExtractSuccessSummary(
          `✅ सफलतापूर्वक निकाला गया: शीर्षक (${parsed.titleEn?.slice(0, 30)}...), संस्था (${parsed.organizationEn}), श्रेणी (${parsed.category}), कुल पद (${parsed.totalVacanciesOrAmount || 'N/A'}), अंतिम तिथि (${parsed.importantDates?.applicationLastDate || 'N/A'}), शुल्क, योग्यता व ${parsed.dynamicLinks?.length || 0} लिंक्स!`
        );

        showToast('✨ सभी जानकारी सफलतापूर्वक निकाल कर फॉर्म में भर दी गई!');
      } catch (err) {
        console.error('Error parsing text:', err);
        showToast('❌ पार्सिंग में त्रुटि हुई। कृपया नीचे दिए गए फॉर्म में सीधे भरें।');
      } finally {
        setIsExtracting(false);
      }
    }, 300);
  };

  // 1-Click Complete Bilingual Hindi Translator
  const handleAutoTranslateAll = async () => {
    setIsBulkTranslating(true);
    showToast('🌐 सभी फ़ील्ड का हिंदी में अनुवाद किया जा रहा है...');
    try {
      const translated = await autoTranslatePost(formData, 'hi');
      setFormData(prev => ({
        ...prev,
        ...translated
      }));
      showToast('✅ सभी विवरण हिंदी में सफलतापूर्वक अनुवादित!');
    } catch {
      showToast('अनुवाद में समस्या आई, कृपया पुनः प्रयास करें।');
    } finally {
      setIsBulkTranslating(false);
    }
  };

  // Add Dynamic Custom Date
  const handleAddCustomDate = () => {
    const newDate: CustomImportantDate = {
      id: `date-${Date.now()}`,
      label: 'New Important Date Event',
      labelHi: 'नई महत्वपूर्ण तिथि',
      value: 'To be announced',
      isHighlight: false,
      category: 'other'
    };
    setFormData(prev => ({
      ...prev,
      customImportantDates: [...(prev.customImportantDates || []), newDate]
    }));
    showToast('+ नई कस्टम तिथि जोड़ी गई');
  };

  // Add Dynamic Link
  const handleAddLink = () => {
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
    showToast('+ नया लिंक जोड़ा गया');
  };

  // Add Eligibility Row
  const handleAddEligibility = () => {
    const newRow: EligibilityItem = {
      postName: 'Post Name / पद का नाम',
      totalPosts: 'Various',
      qualification: 'Educational qualification details here...',
      eligibilityEn: 'Passed requisite degree/diploma from recognized board.',
      eligibilityHi: 'मान्यता प्राप्त संस्थान से उत्तीर्ण।'
    };
    setFormData(prev => ({
      ...prev,
      eligibility: [...(prev.eligibility || []), newRow]
    }));
  };

  // Add FAQ Row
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

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      
      {/* --------------------------------------------------------------------------------- */}
      {/* SECTION 0: SMART PASTE & AUTO EXTRACT DUMP BOX */}
      {/* --------------------------------------------------------------------------------- */}
      <div className="bg-gradient-to-br from-blue-900 via-indigo-900 to-slate-900 text-white rounded-3xl p-5 sm:p-6 shadow-xl border border-blue-700/50 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/30 border border-blue-400/40 flex items-center justify-center text-blue-300 shadow-inner">
              <Zap className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-1.5">
                  <span>⚡ एक साथ पूरी जानकारी दें (Smart Paste & Auto-Fill)</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                  All-In-One AI Parser
                </span>
              </div>
              <p className="text-xs text-blue-200">
                यहाँ आधिकारिक नोटिस, व्हाट्सएप मैसेज, या बुलेट पॉइंट्स पेस्ट करें — सिस्टम शीर्षक, तिथियां, शुल्क, आयु, लिंक्स स्वतः निकाल लेगा!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAutoTranslateAll}
              disabled={isBulkTranslating}
              className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md cursor-pointer border border-purple-400/30"
              title="Translate all English fields to Hindi automatically"
            >
              <Languages className="w-4 h-4" />
              <span>{isBulkTranslating ? 'अनुवाद हो रहा है...' : '🌐 सब हिंदी में बदलें'}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleSection('quickParser')}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              {collapsedSections.quickParser ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {!collapsedSections.quickParser && (
          <div className="space-y-3.5 pt-2 border-t border-blue-800/60">
            {/* Quick Demo Templates */}
            <div className="flex items-center gap-2 overflow-x-auto text-xs pb-1">
              <span className="text-[11px] font-bold text-blue-300 shrink-0">
                त्वरित उदाहरण से टेस्ट करें:
              </span>
              {Object.entries(SAMPLE_SNIPPETS).map(([key, item]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setRawTextInput(item.text);
                    showToast(`${item.label} लोड हो गया! अब नीचे 'ऑटो एक्सट्रैक्ट' पर क्लिक करें।`);
                  }}
                  className="px-3 py-1 rounded-xl bg-blue-950/80 hover:bg-blue-800 text-blue-100 border border-blue-600/40 text-[11px] font-bold transition-all cursor-pointer shrink-0"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Big Paste Textarea */}
            <div className="relative">
              <textarea
                rows={7}
                value={rawTextInput}
                onChange={(e) => setRawTextInput(e.target.value)}
                placeholder="यहाँ पूरा टेक्स्ट पेस्ट करें (उदा: BPSC Assistant Engineer 2026 Recruitment... Start Date: 15/03/2026, Last Date: 30/04/2026, Fees: ₹600, Age: 21-37 Yrs, Apply Link: https://..., Notification: https://...)"
                className="w-full p-4 rounded-2xl bg-slate-950/80 border border-blue-500/40 text-white text-xs font-mono placeholder:text-slate-500 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 leading-relaxed shadow-inner"
              />
              {rawTextInput && (
                <button
                  type="button"
                  onClick={() => setRawTextInput('')}
                  className="absolute right-3 top-3 px-2 py-1 rounded-lg bg-red-600/80 hover:bg-red-600 text-white text-[10px] font-bold transition-colors cursor-pointer"
                >
                  Clear Text
                </button>
              )}
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <button
                type="button"
                onClick={handleAutoExtract}
                disabled={isExtracting}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-lg transition-all transform active:scale-98 cursor-pointer flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>{isExtracting ? 'जानकारी निकाली जा रही है...' : '✨ सभी फ़ील्ड स्वतः निकालें और भरें (Auto-Fill)'}</span>
              </button>

              <span className="text-[11px] text-blue-300">
                💡 सुझाव: पेस्ट करने के बाद नीचे दिए गए सभी फ़ील्ड स्वतः भर जाएंगे। आप नीचे किसी भी फ़ील्ड को तुरंत बदल भी सकते हैं।
              </span>
            </div>

            {extractSuccessSummary && (
              <div className="p-3 bg-emerald-950/80 border border-emerald-500/50 rounded-2xl text-xs text-emerald-200 flex items-start gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{extractSuccessSummary}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* --------------------------------------------------------------------------------- */}
      {/* SECTION 1: BASIC INFO & OVERVIEW */}
      {/* --------------------------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center font-black text-xs">
              1
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                मूल जानकारी, शीर्षक एवं संगठन (Basic Details)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                पोस्ट का शीर्षक, विभाग, पद का नाम, श्रेणी एवं विज्ञापन संख्या
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleSection('basic')}
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            {collapsedSections.basic ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>

        {!collapsedSections.basic && (
          <div className="space-y-4 pt-1">
            {/* Titles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  पोस्ट शीर्षक (English Title) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.titleEn || ''}
                  onChange={(e) => setFormData({ ...formData, titleEn: e.target.value })}
                  placeholder="e.g. BPSC Assistant Engineer Recruitment 2026 Apply Online Form"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  पोस्ट शीर्षक (हिंदी में) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.titleHi || ''}
                  onChange={(e) => setFormData({ ...formData, titleHi: e.target.value })}
                  placeholder="उदा: बीपीएससी सहायक अभियंता भर्ती 2026 ऑनलाइन आवेदन फॉर्म"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-medium"
                />
              </div>
            </div>

            {/* Org & Post Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  श्रेणी (Category)
                </label>
                <select
                  value={formData.category || 'jobs'}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as CategoryType })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200"
                >
                  {CATEGORIES.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.labelHi} ({c.labelEn})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  संगठन / आयोग (Organization)
                </label>
                <input
                  type="text"
                  value={formData.organizationEn || ''}
                  onChange={(e) => setFormData({ ...formData, organizationEn: e.target.value })}
                  placeholder="e.g. BPSC / Bihar Police"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  विज्ञापन संख्या (Advt No.)
                </label>
                <input
                  type="text"
                  value={formData.advertisementNumber || ''}
                  onChange={(e) => setFormData({ ...formData, advertisementNumber: e.target.value })}
                  placeholder="Advt No. 06/2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  राज्य / क्षेत्र (State Scope)
                </label>
                <input
                  type="text"
                  value={formData.stateScope || 'Bihar'}
                  onChange={(e) => setFormData({ ...formData, stateScope: e.target.value })}
                  placeholder="Bihar / All India"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Vacancies & Salary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  कुल पद / सीटें / राशि (Total Vacancies / Amount)
                </label>
                <input
                  type="text"
                  value={formData.totalVacanciesOrAmount || ''}
                  onChange={(e) => setFormData({ ...formData, totalVacanciesOrAmount: e.target.value })}
                  placeholder="e.g. 1,250 Posts / ₹10 Lakh"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-blue-600 dark:text-blue-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  वेतनमान (Salary / Pay Scale)
                </label>
                <input
                  type="text"
                  value={formData.salaryPayScale || ''}
                  onChange={(e) => setFormData({ ...formData, salaryPayScale: e.target.value })}
                  placeholder="e.g. Level-7 (₹44,900 - ₹1,42,400)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Short Overview Summaries */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  संक्षिप्त सारांश (Short Summary English)
                </label>
                <textarea
                  rows={2}
                  value={formData.shortSummaryEn || ''}
                  onChange={(e) => setFormData({ ...formData, shortSummaryEn: e.target.value })}
                  placeholder="Brief overview summary..."
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  संक्षिप्त सारांश (हिंदी में)
                </label>
                <textarea
                  rows={2}
                  value={formData.shortSummaryHi || ''}
                  onChange={(e) => setFormData({ ...formData, shortSummaryHi: e.target.value })}
                  placeholder="भर्ती का मुख्य विवरण और महत्वपूर्ण बिंदु..."
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* --------------------------------------------------------------------------------- */}
      {/* SECTION 2: IMPORTANT DATES */}
      {/* --------------------------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-xs">
              2
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                महत्वपूर्ण तिथियां (Important Dates Schedule)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                आवेदन शुरू, अंतिम तिथि, परीक्षा तिथि, एडमिट कार्ड एवं परिणाम
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleSection('dates')}
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            {collapsedSections.dates ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>

        {!collapsedSections.dates && (
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  आवेदन शुरू तिथि (Application Start)
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.applicationStart || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, applicationStart: e.target.value }
                  })}
                  placeholder="Active Now / 15/03/2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-red-600 dark:text-red-400 mb-1">
                  अंतिम तिथि (Last Date to Apply) *
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.applicationLastDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, applicationLastDate: e.target.value }
                  })}
                  placeholder="30/04/2026"
                  className="w-full px-3 py-2 rounded-xl border border-red-300 dark:border-red-800 bg-red-50/40 dark:bg-red-950/30 text-xs font-bold text-red-900 dark:text-red-200"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  शुल्क भुगतान अंतिम तिथि (Fee Last Date)
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.feePaymentLastDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, feePaymentLastDate: e.target.value }
                  })}
                  placeholder="30/04/2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  परीक्षा तिथि (Exam Date)
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.examDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, examDate: e.target.value }
                  })}
                  placeholder="July 2026 / As per schedule"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  प्रवेश पत्र तिथि (Admit Card Date)
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.admitCardDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, admitCardDate: e.target.value }
                  })}
                  placeholder="Available Before Exam"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  परिणाम तिथि (Result Date)
                </label>
                <input
                  type="text"
                  value={formData.importantDates?.resultDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    importantDates: { ...formData.importantDates, resultDate: e.target.value }
                  })}
                  placeholder="To be notified"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Custom Dates List */}
            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  अतिरिक्त कस्टम तिथियां (Custom Dates)
                </span>
                <button
                  type="button"
                  onClick={handleAddCustomDate}
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ कस्टम तिथि जोड़ें</span>
                </button>
              </div>

              {formData.customImportantDates && formData.customImportantDates.length > 0 && (
                <div className="space-y-2">
                  {formData.customImportantDates.map((cd, index) => (
                    <div key={cd.id || index} className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                      <input
                        type="text"
                        value={cd.label || ''}
                        onChange={(e) => {
                          const updated = [...(formData.customImportantDates || [])];
                          updated[index] = { ...updated[index], label: e.target.value };
                          setFormData({ ...formData, customImportantDates: updated });
                        }}
                        placeholder="Date Event Name (e.g. Answer Key)"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs bg-white dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        value={cd.value || ''}
                        onChange={(e) => {
                          const updated = [...(formData.customImportantDates || [])];
                          updated[index] = { ...updated[index], value: e.target.value };
                          setFormData({ ...formData, customImportantDates: updated });
                        }}
                        placeholder="Date / Status (e.g. 10/05/2026)"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs bg-white dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const updated = [...(formData.customImportantDates || [])];
                          updated.splice(index, 1);
                          setFormData({ ...formData, customImportantDates: updated });
                        }}
                        className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* --------------------------------------------------------------------------------- */}
      {/* SECTION 3: APPLICATION FEES & AGE LIMITS */}
      {/* --------------------------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400 flex items-center justify-center font-black text-xs">
              3
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                आवेदन शुल्क एवं आयु सीमा (Application Fees & Age Limits)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                श्रेणीवार शुल्क, न्यूनतम/अधिकतम आयु एवं छूट नियम
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleSection('feesAge')}
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            {collapsedSections.feesAge ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>

        {!collapsedSections.feesAge && (
          <div className="space-y-4 pt-1">
            {/* Fees */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  सामान्य / ओबीसी / ईडब्ल्यूएस (Gen/OBC/EWS)
                </label>
                <input
                  type="text"
                  value={formData.applicationFee?.generalObcEws || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    applicationFee: { ...formData.applicationFee, generalObcEws: e.target.value }
                  })}
                  placeholder="₹600/-"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  एससी / एसटी / दिव्यांग (SC/ST/PwD)
                </label>
                <input
                  type="text"
                  value={formData.applicationFee?.scStPwd || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    applicationFee: { ...formData.applicationFee, scStPwd: e.target.value }
                  })}
                  placeholder="₹150/-"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  महिला उम्मीदवार (Female Candidates)
                </label>
                <input
                  type="text"
                  value={formData.applicationFee?.female || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    applicationFee: { ...formData.applicationFee, female: e.target.value }
                  })}
                  placeholder="₹150/-"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  भुगतान का माध्यम (Payment Mode)
                </label>
                <input
                  type="text"
                  value={formData.applicationFee?.paymentMode || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    applicationFee: { ...formData.applicationFee, paymentMode: e.target.value }
                  })}
                  placeholder="Online UPI / Net Banking / Debit Card"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Age Limits */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  न्यूनतम आयु (Minimum Age)
                </label>
                <input
                  type="text"
                  value={formData.ageLimit?.minAge || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    ageLimit: { ...formData.ageLimit, minAge: e.target.value }
                  })}
                  placeholder="18 Years / 21 Years"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  अधिकतम आयु (Maximum Age)
                </label>
                <input
                  type="text"
                  value={formData.ageLimit?.maxAge || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    ageLimit: { ...formData.ageLimit, maxAge: e.target.value }
                  })}
                  placeholder="37 Years (Male) / 40 (Female)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  आयु गणना तिथि (As on Date)
                </label>
                <input
                  type="text"
                  value={formData.ageLimit?.asOnDate || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    ageLimit: { ...formData.ageLimit, asOnDate: e.target.value }
                  })}
                  placeholder="01/08/2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  आयु छूट नियम (Age Relaxation)
                </label>
                <input
                  type="text"
                  value={formData.ageLimit?.ageRelaxationRule || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    ageLimit: { ...formData.ageLimit, ageRelaxationRule: e.target.value }
                  })}
                  placeholder="As per Bihar Govt rules (OBC: 3 Yrs, SC/ST: 5 Yrs)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* --------------------------------------------------------------------------------- */}
      {/* SECTION 4: ELIGIBILITY CRITERIA */}
      {/* --------------------------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 flex items-center justify-center font-black text-xs">
              4
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                शैक्षणिक योग्यता एवं पात्रता (Eligibility Criteria)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                पदवार न्यूनतम शैक्षणिक योग्यता, डिग्री, डिप्लोमा या अनुभव
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddEligibility}
              className="text-xs font-bold text-amber-600 hover:text-amber-700 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ पद योग्यता जोड़ें</span>
            </button>
            <button
              type="button"
              onClick={() => toggleSection('eligibility')}
              className="text-slate-400 hover:text-slate-600 p-1"
            >
              {collapsedSections.eligibility ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {!collapsedSections.eligibility && (
          <div className="space-y-3 pt-1">
            {(formData.eligibility || []).map((el, index) => (
              <div key={index} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    पद #{index + 1} विवरण
                  </span>
                  {(formData.eligibility || []).length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const list = [...(formData.eligibility || [])];
                        list.splice(index, 1);
                        setFormData({ ...formData, eligibility: list });
                      }}
                      className="text-red-500 hover:text-red-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>हटाएं</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      पद का नाम (Post Name)
                    </label>
                    <input
                      type="text"
                      value={el.postName || ''}
                      onChange={(e) => {
                        const list = [...(formData.eligibility || [])];
                        list[index] = { ...list[index], postName: e.target.value };
                        setFormData({ ...formData, eligibility: list });
                      }}
                      placeholder="e.g. Assistant Engineer / Constable"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs bg-white dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      पद संख्या (Seats/Vacancies)
                    </label>
                    <input
                      type="text"
                      value={el.totalPosts || ''}
                      onChange={(e) => {
                        const list = [...(formData.eligibility || [])];
                        list[index] = { ...list[index], totalPosts: e.target.value };
                        setFormData({ ...formData, eligibility: list });
                      }}
                      placeholder="e.g. 1,250 Posts"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    शैक्षणिक योग्यता (Qualification & Eligibility Requirements)
                  </label>
                  <textarea
                    rows={2}
                    value={el.qualification || el.eligibilityEn || ''}
                    onChange={(e) => {
                      const list = [...(formData.eligibility || [])];
                      list[index] = { ...list[index], qualification: e.target.value, eligibilityEn: e.target.value };
                      setFormData({ ...formData, eligibility: list });
                    }}
                    placeholder="Bachelor Degree / 10+2 / Matriculation details..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* --------------------------------------------------------------------------------- */}
      {/* SECTION 5: SELECTION PROCESS & HOW TO APPLY */}
      {/* --------------------------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-100 dark:bg-cyan-900/50 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-black text-xs">
              5
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                चयन प्रक्रिया एवं आवेदन निर्देश (Selection & How to Apply)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                चयन के चरण, आवश्यक दस्तावेज एवं आवेदन करने का तरीका
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleSection('selectionApply')}
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            {collapsedSections.selectionApply ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>

        {!collapsedSections.selectionApply && (
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  चयन प्रक्रिया के चरण (Selection Process - प्रति पंक्ति एक चरण)
                </label>
                <textarea
                  rows={4}
                  value={(formData.selectionProcess?.en || []).join('\n')}
                  onChange={(e) => {
                    const lines = e.target.value.split('\n').filter(Boolean);
                    setFormData({
                      ...formData,
                      selectionProcess: {
                        en: lines,
                        hi: formData.selectionProcess?.hi || lines
                      }
                    });
                  }}
                  placeholder={`Written Examination (CBT)\nPhysical Efficiency Test (PET)\nDocument Verification\nMedical Test`}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  आवेदन कैसे करें (How to Apply - प्रति पंक्ति एक चरण)
                </label>
                <textarea
                  rows={4}
                  value={(formData.howToApply?.en || []).join('\n')}
                  onChange={(e) => {
                    const lines = e.target.value.split('\n').filter(Boolean);
                    setFormData({
                      ...formData,
                      howToApply: {
                        en: lines,
                        hi: formData.howToApply?.hi || lines
                      }
                    });
                  }}
                  placeholder={`Visit official portal\nClick on New Registration\nFill application form\nUpload Photo & Signature\nPay application fee and submit`}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* --------------------------------------------------------------------------------- */}
      {/* SECTION 6: IMPORTANT ACTION LINKS */}
      {/* --------------------------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center font-black text-xs">
              6
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                महत्वपूर्ण आधिकारिक लिंक्स (Important Direct Links)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                ऑनलाइन आवेदन, नोटिफिकेशन PDF, आधिकारिक वेबसाइट आदि
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddLink}
              className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ नया लिंक जोड़ें</span>
            </button>
            <button
              type="button"
              onClick={() => toggleSection('links')}
              className="text-slate-400 hover:text-slate-600 p-1"
            >
              {collapsedSections.links ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {!collapsedSections.links && (
          <div className="space-y-3 pt-1">
            {(formData.dynamicLinks || []).map((link, index) => (
              <div key={link.id || index} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between flex-wrap gap-2">
                <div className="flex-1 min-w-[200px] space-y-1">
                  <input
                    type="text"
                    value={link.title || link.titleEn || ''}
                    onChange={(e) => {
                      const updated = [...(formData.dynamicLinks || [])];
                      updated[index] = { ...updated[index], title: e.target.value, titleEn: e.target.value };
                      setFormData({ ...formData, dynamicLinks: updated });
                    }}
                    placeholder="Link Title (e.g. Apply Online / Download Notification PDF)"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold bg-white dark:bg-slate-900"
                  />
                  <input
                    type="url"
                    value={link.url || ''}
                    onChange={(e) => {
                      const updated = [...(formData.dynamicLinks || [])];
                      updated[index] = { ...updated[index], url: e.target.value };
                      setFormData({ ...formData, dynamicLinks: updated });
                    }}
                    placeholder="https://official-website-or-form-link..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-mono text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={link.linkType || 'other'}
                    onChange={(e) => {
                      const updated = [...(formData.dynamicLinks || [])];
                      updated[index] = { ...updated[index], linkType: e.target.value as any };
                      setFormData({ ...formData, dynamicLinks: updated });
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs bg-white dark:bg-slate-900 font-bold"
                  >
                    <option value="apply">Apply Online</option>
                    <option value="notification">Notification PDF</option>
                    <option value="website">Official Website</option>
                    <option value="admitCard">Admit Card</option>
                    <option value="result">Result</option>
                    <option value="answerKey">Answer Key</option>
                    <option value="other">Other Link</option>
                  </select>

                  <input
                    type="text"
                    value={link.buttonText || link.buttonLabelEn || 'Click Here'}
                    onChange={(e) => {
                      const updated = [...(formData.dynamicLinks || [])];
                      updated[index] = { ...updated[index], buttonText: e.target.value, buttonLabelEn: e.target.value };
                      setFormData({ ...formData, dynamicLinks: updated });
                    }}
                    placeholder="Button Text"
                    className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs bg-white dark:bg-slate-900 text-center font-bold"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      const updated = [...(formData.dynamicLinks || [])];
                      updated.splice(index, 1);
                      setFormData({ ...formData, dynamicLinks: updated });
                    }}
                    className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* --------------------------------------------------------------------------------- */}
      {/* SECTION 7: FAQS & IMPORTANT NOTICE */}
      {/* --------------------------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-900/50 text-teal-600 dark:text-teal-400 flex items-center justify-center font-black text-xs">
              7
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                आवश्यक सूचना एवं प्रश्नोत्तरी (Notice & FAQs)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                उम्मीदवारों के लिए चेतावनी/सूचना बॉक्स एवं अक्सर पूछे जाने वाले सवाल
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddFaq}
              className="text-xs font-bold text-teal-600 hover:text-teal-700 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ FAQ जोड़ें</span>
            </button>
            <button
              type="button"
              onClick={() => toggleSection('faqsNotice')}
              className="text-slate-400 hover:text-slate-600 p-1"
            >
              {collapsedSections.faqsNotice ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {!collapsedSections.faqsNotice && (
          <div className="space-y-4 pt-1">
            {/* Notice Box */}
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
              <label className="block text-xs font-bold text-amber-900 dark:text-amber-300">
                विशेष सूचना / अलर्ट बॉक्स (Notice Alert Box)
              </label>
              <input
                type="text"
                value={formData.richContent?.noticeBox?.titleHi || formData.richContent?.noticeBox?.titleEn || ''}
                onChange={(e) => setFormData({
                  ...formData,
                  richContent: {
                    ...formData.richContent,
                    noticeBox: {
                      ...formData.richContent?.noticeBox,
                      titleHi: e.target.value,
                      titleEn: e.target.value
                    }
                  }
                })}
                placeholder="Notice Title (उदा: उम्मीदवारों के लिए आवश्यक सलाह)"
                className="w-full px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 text-xs bg-white dark:bg-slate-900"
              />
              <textarea
                rows={2}
                value={formData.richContent?.noticeBox?.textHi || formData.richContent?.noticeBox?.textEn || ''}
                onChange={(e) => setFormData({
                  ...formData,
                  richContent: {
                    ...formData.richContent,
                    noticeBox: {
                      ...formData.richContent?.noticeBox,
                      textHi: e.target.value,
                      textEn: e.target.value
                    }
                  }
                })}
                placeholder="उम्मीदवारों को सलाह दी जाती है कि अंतिम तिथि का इंतजार किए बिना समय पर ऑनलाइन आवेदन करें..."
                className="w-full p-2.5 rounded-xl border border-amber-300 dark:border-amber-700 text-xs bg-white dark:bg-slate-900"
              />
            </div>

            {/* FAQs List */}
            <div className="space-y-3">
              {(formData.faqs || []).map((faq, index) => (
                <div key={index} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      प्रश्न #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const list = [...(formData.faqs || [])];
                        list.splice(index, 1);
                        setFormData({ ...formData, faqs: list });
                      }}
                      className="text-red-500 hover:text-red-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={faq.questionHi || faq.questionEn || ''}
                    onChange={(e) => {
                      const list = [...(formData.faqs || [])];
                      list[index] = { ...list[index], questionHi: e.target.value, questionEn: e.target.value };
                      setFormData({ ...formData, faqs: list });
                    }}
                    placeholder="प्रश्न (Question)..."
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs bg-white dark:bg-slate-900 font-bold"
                  />

                  <textarea
                    rows={2}
                    value={faq.answerHi || faq.answerEn || ''}
                    onChange={(e) => {
                      const list = [...(formData.faqs || [])];
                      list[index] = { ...list[index], answerHi: e.target.value, answerEn: e.target.value };
                      setFormData({ ...formData, faqs: list });
                    }}
                    placeholder="उत्तर (Answer)..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs bg-white dark:bg-slate-900"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* --------------------------------------------------------------------------------- */}
      {/* SECTION 8: SEO & SLUG */}
      {/* --------------------------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-black text-xs">
              8
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                एसईओ एवं सोशल मेटा (SEO & Custom URL Slug)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                गूगल सर्च रैंकिंग एवं वेब यूआरएल सेटिंग्स
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleSection('seo')}
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            {collapsedSections.seo ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>

        {!collapsedSections.seo && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                कस्टम यूआरएल स्लग (URL Slug)
              </label>
              <div className="flex items-center">
                <span className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-r-0 border-slate-300 dark:border-slate-700 rounded-l-xl text-xs text-slate-500 font-mono">
                  /post/
                </span>
                <input
                  type="text"
                  value={formData.slug || ''}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="bpsc-recruitment-2026-online-form"
                  className="flex-1 px-3 py-2 rounded-r-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                एसईओ टाइटल (SEO Title)
              </label>
              <input
                type="text"
                value={formData.seo?.seoTitle || formData.titleEn || ''}
                onChange={(e) => setFormData({
                  ...formData,
                  seo: { ...formData.seo, seoTitle: e.target.value }
                })}
                placeholder="SEO Title for Google Search..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>
        )}
      </div>

      {/* --------------------------------------------------------------------------------- */}
      {/* BOTTOM ACTION & PUBLISH BAR */}
      {/* --------------------------------------------------------------------------------- */}
      <div className="bg-slate-900 text-white p-5 rounded-3xl shadow-xl flex items-center justify-between flex-wrap gap-4 border border-slate-800 sticky bottom-4 z-20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-black text-white">
              {formData.titleEn ? formData.titleEn : 'नई पोस्ट तैयार करें'}
            </h4>
            <p className="text-xs text-slate-400">
              सभी जानकारी पूरी तरह से व्यवस्थित है। तुरंत पूर्वावलोकन देखें या प्रकाशित करें।
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onPreview}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all border border-slate-700 cursor-pointer flex items-center gap-1.5"
          >
            <Eye className="w-4 h-4" />
            <span>लाइव पूर्वावलोकन देखें</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!formData.titleEn?.trim() && !formData.titleHi?.trim()) {
                showToast('⚠️ कृपया कम से कम पोस्ट का शीर्षक भरें!');
                return;
              }
              onSave(formData as PostItem);
            }}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-lg transition-all transform active:scale-98 cursor-pointer flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>💾 पोस्ट प्रकाशित करें (Save & Publish)</span>
          </button>
        </div>
      </div>
    </div>
  );
};

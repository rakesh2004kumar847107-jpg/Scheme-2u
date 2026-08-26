import { PostItem, EligibilityItem, FaqItem } from '../types';

// Government Portal & Recruitment Terminology Dictionary for instant high-speed fallback
const DICT_EN_TO_HI: Record<string, string> = {
  'recruitment': 'भर्ती',
  'apply online': 'ऑनलाइन आवेदन करें',
  'notification': 'अधिसूचना / विज्ञापन',
  'official website': 'आधिकारिक वेबसाइट',
  'admit card': 'प्रवेश पत्र (एडमिट कार्ड)',
  'result': 'परीक्षा परिणाम',
  'scorecard': 'स्कोरकार्ड',
  'hall ticket': 'हॉल टिकट',
  'answer key': 'उत्तर कुंजी (Answer Key)',
  'syllabus': 'पाठ्यक्रम (Syllabus)',
  'exam date': 'परीक्षा तिथि',
  'important dates': 'महत्वपूर्ण तिथियां',
  'application fee': 'आवेदन शुल्क',
  'age limit': 'आयु सीमा',
  'eligibility': 'शैक्षणिक योग्यता एवं पात्रता',
  'selection process': 'चयन प्रक्रिया',
  'required documents': 'आवश्यक दस्तावेज',
  'how to apply': 'आवेदन कैसे करें',
  'written examination': 'लिखित परीक्षा',
  'document verification': 'दस्तावेज सत्यापन',
  'personal interview': 'साक्षात्कार (Interview)',
  'medical examination': 'चिकित्सा परीक्षण (Medical Test)',
  'physical efficiency test': 'शारीरिक दक्षता परीक्षा (PET)',
  'physical standard test': 'शारीरिक मानक परीक्षण (PST)',
  'aadhaar card': 'आधार कार्ड',
  'photo & signature': 'पासपोर्ट साइज फोटो एवं हस्ताक्षर',
  'educational certificates': 'शैक्षणिक प्रमाण पत्र एवं अंक पत्र',
  'caste certificate': 'जाति प्रमाण पत्र',
  'residential certificate': 'निवास प्रमाण पत्र / डोमिसाइल',
  'income certificate': 'आय प्रमाण पत्र',
  'active now': 'सक्रिय (Active Now)',
  'declared': 'जारी / घोषित',
  'to be notified': 'जल्द घोषित किया जाएगा',
  'not announced': 'घोषित नहीं',
  'online mode': 'ऑनलाइन माध्यम',
  'free': 'निःशुल्क (₹0)',
  'bihar public service commission': 'बिहार लोक सेवा आयोग (बीपीएससी)',
  'central selection board of constable': 'केंद्रीय चयन पर्षद (सिपाही भर्ती)',
  'bihar school examination board': 'बिहार विद्यालय परीक्षा समिति (बीएसईबी)',
  'staff selection commission': 'कर्मचारी चयन आयोग (एसएससी)',
  'railway recruitment board': 'रेलवे भर्ती बोर्ड (आरआरबी)',
  'education department': 'शिक्षा विभाग'
};

/**
 * Fast client/server hybrid text translator
 */
export async function translateText(
  text: string, 
  sourceLang: 'en' | 'hi' = 'en', 
  targetLang: 'en' | 'hi' = 'hi'
): Promise<string> {
  if (!text || typeof text !== 'string' || !text.trim()) return '';

  try {
    const res = await fetch('/api/translate-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, sourceLang, targetLang })
    });

    if (res.ok) {
      const data = await res.json();
      if (data.success && data.translatedText) {
        return data.translatedText;
      }
    }
  } catch (err) {
    console.warn('Network translation fallback triggered:', err);
  }

  // Fallback Rule-Based Translation
  let output = text;
  if (sourceLang === 'en' && targetLang === 'hi') {
    for (const [enKey, hiVal] of Object.entries(DICT_EN_TO_HI)) {
      const regex = new RegExp(`\\b${enKey}\\b`, 'gi');
      output = output.replace(regex, hiVal);
    }
  }
  return output;
}

/**
 * Comprehensive bilingual post translator (translates all reciprocal fields)
 */
export async function autoTranslatePost(
  post: Partial<PostItem>, 
  targetLang: 'en' | 'hi' = 'hi'
): Promise<Partial<PostItem>> {
  const isTargetHindi = targetLang === 'hi';
  const updated: Partial<PostItem> = { ...post };

  try {
    const res = await fetch('/api/translate-post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post, targetLang })
    });

    if (res.ok) {
      const data = await res.json();
      if (data.success && data.translated) {
        const t = data.translated;

        if (isTargetHindi) {
          if (t.title) updated.titleHi = t.title;
          if (t.postName) updated.postNameHi = t.postName;
          if (t.organization) updated.organizationHi = t.organization;
          if (t.shortSummary) updated.shortSummaryHi = t.shortSummary;

          if (Array.isArray(t.selectionProcess) && t.selectionProcess.length > 0) {
            updated.selectionProcess = {
              en: updated.selectionProcess?.en || [],
              hi: t.selectionProcess
            };
          }

          if (Array.isArray(t.requiredDocuments) && t.requiredDocuments.length > 0) {
            updated.requiredDocuments = {
              en: updated.requiredDocuments?.en || [],
              hi: t.requiredDocuments
            };
          }

          if (Array.isArray(t.howToApply) && t.howToApply.length > 0) {
            updated.howToApply = {
              en: updated.howToApply?.en || [],
              hi: t.howToApply
            };
          }

          if (Array.isArray(t.eligibility) && updated.eligibility) {
            updated.eligibility = updated.eligibility.map((item, idx) => ({
              ...item,
              eligibilityHi: t.eligibility[idx] || item.eligibilityHi || item.eligibilityEn || item.qualification
            }));
          }

          if (Array.isArray(t.faqs) && updated.faqs) {
            updated.faqs = updated.faqs.map((f, idx) => ({
              ...f,
              questionHi: t.faqs[idx]?.q || f.questionHi || f.questionEn,
              answerHi: t.faqs[idx]?.a || f.answerHi || f.answerEn
            }));
          }
        } else {
          // Target English
          if (t.title) updated.titleEn = t.title;
          if (t.postName) updated.postNameEn = t.postName;
          if (t.organization) updated.organizationEn = t.organization;
          if (t.shortSummary) updated.shortSummaryEn = t.shortSummary;

          if (Array.isArray(t.selectionProcess) && t.selectionProcess.length > 0) {
            updated.selectionProcess = {
              en: t.selectionProcess,
              hi: updated.selectionProcess?.hi || []
            };
          }

          if (Array.isArray(t.requiredDocuments) && t.requiredDocuments.length > 0) {
            updated.requiredDocuments = {
              en: t.requiredDocuments,
              hi: updated.requiredDocuments?.hi || []
            };
          }

          if (Array.isArray(t.howToApply) && t.howToApply.length > 0) {
            updated.howToApply = {
              en: t.howToApply,
              hi: updated.howToApply?.hi || []
            };
          }

          if (Array.isArray(t.eligibility) && updated.eligibility) {
            updated.eligibility = updated.eligibility.map((item, idx) => ({
              ...item,
              eligibilityEn: t.eligibility[idx] || item.eligibilityEn || item.eligibilityHi || item.qualification
            }));
          }

          if (Array.isArray(t.faqs) && updated.faqs) {
            updated.faqs = updated.faqs.map((f, idx) => ({
              ...f,
              questionEn: t.faqs[idx]?.q || f.questionEn || f.questionHi,
              answerEn: t.faqs[idx]?.a || f.answerEn || f.answerHi
            }));
          }
        }

        return updated;
      }
    }
  } catch (err) {
    console.warn('Post translation API failed, fallback active:', err);
  }

  // Direct client-side smart auto-fill fallback
  if (isTargetHindi) {
    if (!updated.titleHi && updated.titleEn) updated.titleHi = updated.titleEn;
    if (!updated.postNameHi && updated.postNameEn) updated.postNameHi = updated.postNameEn;
    if (!updated.organizationHi && updated.organizationEn) updated.organizationHi = updated.organizationEn;
    if (!updated.shortSummaryHi && updated.shortSummaryEn) updated.shortSummaryHi = updated.shortSummaryEn;
  } else {
    if (!updated.titleEn && updated.titleHi) updated.titleEn = updated.titleHi;
    if (!updated.postNameEn && updated.postNameHi) updated.postNameEn = updated.postNameHi;
    if (!updated.organizationEn && updated.organizationHi) updated.organizationEn = updated.organizationHi;
    if (!updated.shortSummaryEn && updated.shortSummaryHi) updated.shortSummaryEn = updated.shortSummaryHi;
  }

  return updated;
}

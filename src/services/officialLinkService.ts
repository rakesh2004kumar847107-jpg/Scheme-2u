import { auth } from '../firebase';

export type OfficialLinkSlot = 'official_website' | 'application_portal' | 'direct_pdf';

export type LinkDestinationVerificationStatus =
  | 'verified'
  | 'admin_verification_required'
  | 'mismatch'
  | 'blocked_third_party'
  | 'unreachable';

export interface VerifiedLinkSlotResult {
  slot: OfficialLinkSlot;
  url: string;
  finalUrl: string;
  destinationTitle: string;
  domain: string;
  isOfficialDomain: boolean;
  isDirectPdf: boolean;
  httpStatus?: number;
  status: LinkDestinationVerificationStatus;
  verified: boolean;
  reason: string;
  inspectedContentType?: 'html' | 'pdf' | 'unknown';
  matchedSignals: string[];
  checkedAt: string;
}

export interface SmartLinkDiscoveryResult {
  postIdentity: {
    title: string;
    organization: string;
    advertisementNumber: string;
    topicKind: string;
  };
  departmentMatched: {
    name: string;
    url: string;
    domain: string;
  } | null;
  officialWebsite: VerifiedLinkSlotResult;
  applyOnline: VerifiedLinkSlotResult;
  notificationPdf: VerifiedLinkSlotResult;
  candidatesInspected: number;
  groundingAvailable: boolean;
  limitations: string[];
  checkedAt: string;
}

async function getAdminBearerHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Admin login is required to verify or discover official links.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

export async function inspectOfficialLinkDestination(payload: {
  url: string;
  slot: OfficialLinkSlot;
  title?: string;
  slug?: string;
  category?: string;
  subcategory?: string;
  tags?: string[];
  organization?: string;
  postName?: string;
  advertisementNumber?: string;
  sourceArticleUrl?: string;
}): Promise<VerifiedLinkSlotResult> {
  const headers = await getAdminBearerHeaders();
  const resp = await fetch('/api/links/inspect', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(25000)
  });
  const data = (await resp.json().catch(() => ({}))) as {
    success?: boolean;
    result?: VerifiedLinkSlotResult;
    error?: string;
  };
  if (!data.result) {
    throw new Error(data.error || `HTTP ${resp.status}: Could not inspect link destination.`);
  }
  return data.result;
}

export async function discoverPostOfficialLinks(payload: {
  title?: string;
  slug?: string;
  category?: string;
  subcategory?: string;
  tags?: string[];
  organization?: string;
  postName?: string;
  advertisementNumber?: string;
  sourceArticleUrl?: string;
  existingOfficialWebsiteUrl?: string;
  existingApplyUrl?: string;
  existingPdfUrl?: string;
}): Promise<SmartLinkDiscoveryResult> {
  const headers = await getAdminBearerHeaders();
  const resp = await fetch('/api/links/discover', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(65000)
  });
  const data = (await resp.json().catch(() => ({}))) as {
    success?: boolean;
    result?: SmartLinkDiscoveryResult;
    error?: string;
  };
  if (!resp.ok || !data.result) {
    throw new Error(data.error || `HTTP ${resp.status}: Could not discover official links.`);
  }
  return data.result;
}

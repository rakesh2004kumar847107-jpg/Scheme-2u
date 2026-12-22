import dns from 'dns/promises';
import net from 'net';
import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../firebase-applet-config.json';

export const BOOTSTRAP_ADMIN_EMAIL = 'rahulkumarhanumanji@gmail.com';

export interface AuthenticatedRequest extends Request {
  adminUser?: {
    uid: string;
    email: string;
    decoded: DecodedIdToken;
  };
}

// Initialize Firebase Admin SDK with projectId only — verifyIdToken() requires NO IAM roles
// and works across both Starter Tier and user-owned Firebase projects.
function getAdminAuth() {
  const app =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          projectId: firebaseConfig.projectId
        });
  return getAuth(app);
}

async function isUidInAdminUsersCollection(uid: string, callerIdToken: string): Promise<boolean> {
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId;
  if (!projectId || !dbId) return false;

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/adminUsers/${encodeURIComponent(uid)}`;
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${callerIdToken}`
      },
      signal: AbortSignal.timeout(5000)
    });
    if (!resp.ok) return false;
    const data = (await resp.json()) as { fields?: { role?: { stringValue?: string } } };
    return data?.fields?.role?.stringValue === 'master_admin';
  } catch {
    return false;
  }
}

export async function requireMasterAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to the Admin Dashboard.'
    });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({
      success: false,
      error: 'Missing authentication token.'
    });
    return;
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    const isBootstrap = Boolean(decoded.email_verified && email === BOOTSTRAP_ADMIN_EMAIL);

    if (!isBootstrap) {
      const hasAdminRecord = await isUidInAdminUsersCollection(decoded.uid, idToken);
      if (!hasAdminRecord) {
        res.status(403).json({
          success: false,
          error: 'Access denied. Only authorized Master Admin accounts can perform this action.'
        });
        return;
      }
    }

    req.adminUser = {
      uid: decoded.uid,
      email: decoded.email || decoded.uid,
      decoded
    };
    next();
  } catch {
    res.status(401).json({
      success: false,
      error: 'Invalid or expired sign-in session. Please sign in again.'
    });
  }
}

// --- SSRF & Private Network Protection ---

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isBlockedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::' || lower === '::1') return true;
  // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1
  if (lower.startsWith('::ffff:')) {
    const v4 = lower.slice('::ffff:'.length);
    if (net.isIPv4(v4)) return isBlockedIpv4(v4);
    return true;
  }
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // Unique local fc00::/7
  if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
    return true; // Link-local fe80::/10
  }
  if (lower.startsWith('ff')) return true; // Multicast
  return false;
}

export function isBlockedIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isBlockedIpv4(ip);
  if (family === 6) return isBlockedIpv6(ip);
  return true;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '0.0.0.0'
]);

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new Error('URL is required.');
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length > 1000) {
    throw new Error('URL is too long.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid URL format. Please enter a full URL starting with https:// or http://.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// URLs are allowed.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname) {
    throw new Error('URL hostname is missing.');
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Access to local or internal network addresses is blocked.');
  }

  // Direct IP literal check
  if (net.isIP(hostname) !== 0) {
    if (isBlockedIp(hostname)) {
      throw new Error('Access to private, loopback, or reserved IP addresses is blocked.');
    }
    return parsed;
  }

  // Resolve DNS records and verify every resolved IP is public
  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`Could not resolve domain "${hostname}". Please check the official URL and try again.`);
  }

  if (!records || records.length === 0) {
    throw new Error(`Domain "${hostname}" did not resolve to any reachable address.`);
  }

  for (const rec of records) {
    if (isBlockedIp(rec.address)) {
      throw new Error('Target domain resolves to a restricted private or internal network address.');
    }
  }

  return parsed;
}

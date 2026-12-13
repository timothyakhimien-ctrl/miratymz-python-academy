import crypto from 'crypto';

export const STUDENT_COOKIE_NAME = 'miratymz_student_session';

// Dedicated secret for Admin HMAC token signing (never falls back to SUPABASE_SERVICE_ROLE_KEY)
function getAdminSigningSecret(): string {
  const secret = process.env.ADMIN_SECRET_KEY || process.env.ADMIN_JWT_SECRET;
  if (!secret || !secret.trim()) {
    throw new Error('Admin signing secret (ADMIN_SECRET_KEY) is not configured in environment variables.');
  }
  return secret;
}

// Dedicated secret for Student Portal HMAC session signing, strictly separate from Supabase service-role key
// and domain-separated from the admin signing key.
function getStudentSigningSecret(): string {
  const dedicated = process.env.STUDENT_SESSION_SECRET;
  if (dedicated && dedicated.trim()) {
    return dedicated;
  }
  const baseSecret = getAdminSigningSecret();
  return crypto
    .createHmac('sha256', baseSecret)
    .update('miratymz-student-portal-session-v1')
    .digest('hex');
}

export interface AdminTokenPayload {
  user: string;
  role: 'admin';
  exp: number;
}

export interface StudentTokenPayload {
  trackingId: string;
  fullName: string;
  role: 'student';
  exp: number;
}

function signPayload(payloadObj: object, secret: string): string {
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(payloadB64);
  const signature = hmac.digest('base64url');
  return `${payloadB64}.${signature}`;
}

function verifySignedToken<T extends { exp?: number }>(token: string, secret: string): T | null {
  if (!token || typeof token !== 'string') return null;

  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const [payloadB64, signature] = parts;
    if (!payloadB64 || !signature) return null;

    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(payloadB64);
    const expectedSignature = hmac.digest('base64url');

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSignature);

    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const raw = Buffer.from(payloadB64, 'base64url').toString('utf-8');
    const payload = JSON.parse(raw) as T;

    if (!payload || typeof payload.exp !== 'number' || payload.exp <= Date.now()) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

/**
 * Creates a cryptographically signed HMAC-SHA256 admin session token (7 days)
 */
export function createAdminToken(username: string): string {
  const payload: AdminTokenPayload = {
    user: username,
    role: 'admin',
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  return signPayload(payload, getAdminSigningSecret());
}

/**
 * Verifies an HMAC-SHA256 admin token and validates expiration.
 * Unsigned legacy tokens are strictly rejected.
 */
export function verifyAdminToken(token: string): { valid: boolean; user?: string } {
  try {
    const payload = verifySignedToken<AdminTokenPayload>(token, getAdminSigningSecret());
    if (!payload || !payload.user || (payload.role && payload.role !== 'admin')) {
      return { valid: false };
    }
    return { valid: true, user: payload.user };
  } catch {
    return { valid: false };
  }
}

/**
 * Extracts and verifies the Bearer token from an incoming Admin HTTP Request
 */
export function verifyAdminRequest(request: Request): boolean {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;

  const token = authHeader.replace('Bearer ', '').trim();
  const { valid } = verifyAdminToken(token);
  return valid;
}

/**
 * Creates a cryptographically signed HMAC-SHA256 student portal session token (7 days)
 */
export function createStudentToken(trackingId: string, fullName: string): string {
  const payload: StudentTokenPayload = {
    trackingId: trackingId.trim().toUpperCase(),
    fullName,
    role: 'student',
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  return signPayload(payload, getStudentSigningSecret());
}

/**
 * Verifies an HMAC-SHA256 student portal session token
 */
export function verifyStudentToken(token: string): {
  valid: boolean;
  trackingId?: string;
  fullName?: string;
} {
  try {
    const payload = verifySignedToken<StudentTokenPayload>(token, getStudentSigningSecret());
    if (!payload || payload.role !== 'student' || !payload.trackingId) {
      return { valid: false };
    }
    return {
      valid: true,
      trackingId: payload.trackingId.trim().toUpperCase(),
      fullName: payload.fullName || '',
    };
  } catch {
    return { valid: false };
  }
}

function extractCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

/**
 * Extracts and verifies a signed Student Portal session from HttpOnly cookie or Bearer header
 */
export function verifyStudentRequest(request: Request): {
  valid: boolean;
  trackingId?: string;
  fullName?: string;
} {
  const cookieToken = extractCookie(request.headers.get('cookie'), STUDENT_COOKIE_NAME);
  if (cookieToken) {
    const res = verifyStudentToken(cookieToken);
    if (res.valid) return res;
  }

  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.replace('Bearer ', '').trim();
    return verifyStudentToken(bearerToken);
  }

  return { valid: false };
}

// -------------------------------------------------------------
// IN-MEMORY RATE LIMITER & BRUTE-FORCE SHIELD
// -------------------------------------------------------------
interface AttemptRecord {
  count: number;
  lockedUntil: number;
  lastAttempt: number;
}

const loginAttempts = new Map<string, AttemptRecord>();

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes lockout

export function checkRateLimit(ip: string): { isLocked: boolean; remainingMinutes: number } {
  const record = loginAttempts.get(ip);
  if (!record) return { isLocked: false, remainingMinutes: 0 };

  const now = Date.now();
  if (record.lockedUntil > now) {
    const remainingMs = record.lockedUntil - now;
    return { isLocked: true, remainingMinutes: Math.ceil(remainingMs / 60000) };
  }

  if (now - record.lastAttempt > LOCKOUT_DURATION_MS * 2) {
    loginAttempts.delete(ip);
  }

  return { isLocked: false, remainingMinutes: 0 };
}

export function recordFailedAttempt(ip: string): { isLocked: boolean; attemptsLeft: number } {
  const now = Date.now();
  const record = loginAttempts.get(ip) || { count: 0, lockedUntil: 0, lastAttempt: now };

  record.count += 1;
  record.lastAttempt = now;

  if (record.count >= MAX_FAILED_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_DURATION_MS;
    loginAttempts.set(ip, record);
    return { isLocked: true, attemptsLeft: 0 };
  }

  loginAttempts.set(ip, record);
  return { isLocked: false, attemptsLeft: MAX_FAILED_ATTEMPTS - record.count };
}

export function clearFailedAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

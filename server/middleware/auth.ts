import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Role, User } from '../../shared/types.js';
import { getDb } from '../db/database.js';

export interface AuthenticatedRequest extends Request {
  user?: User;
  sessionToken?: string;
}

export const SESSION_COOKIE_NAME = 'cb_session';
const SESSION_TOKEN_PREFIX = 'cb1';
const SESSION_TTL_MS = 12 * 3600_000;

function getSessionSecret(): string {
  // Use configured SESSION_SECRET when present, or a stable prototype secret across serverless instances.
  return process.env.SESSION_SECRET || 'carebridge-prototype-session-hmac-secret-v1';
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

interface SignedSessionPayload {
  sid: string;
  uid: string;
  role: Role;
  exp: number;
}

export function createSignedSessionToken(user: { id: string; role: Role }): {
  token: string;
  expiresAt: string;
} {
  const expMs = Date.now() + SESSION_TTL_MS;
  const payload: SignedSessionPayload = {
    sid: crypto.randomBytes(12).toString('hex'),
    uid: user.id,
    role: user.role,
    exp: expMs,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${SESSION_TOKEN_PREFIX}.${encodedPayload}.${signature}`,
    expiresAt: new Date(expMs).toISOString(),
  };
}

export function verifySignedSessionToken(token: string): SignedSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== SESSION_TOKEN_PREFIX) {
    return null;
  }

  const [, encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as Partial<SignedSessionPayload>;
    if (
      typeof parsed.uid !== 'string' ||
      (parsed.role !== 'kader' && parsed.role !== 'konselor') ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp) ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return {
      sid: typeof parsed.sid === 'string' ? parsed.sid : '',
      uid: parsed.uid,
      role: parsed.role,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

function resolveUserFromToken(token: string): User | undefined {
  const db = getDb();

  // 1. Stateless HMAC-signed token path (works reliably across Vercel serverless cold starts & instances)
  if (token.startsWith(`${SESSION_TOKEN_PREFIX}.`)) {
    const payload = verifySignedSessionToken(token);
    if (!payload) {
      return undefined;
    }

    const revoked = db
      .prepare('SELECT 1 FROM revoked_sessions WHERE token_hash = ? LIMIT 1')
      .get(hashSessionToken(token));
    if (revoked) {
      return undefined;
    }

    const userRow = db
      .prepare(
        `SELECT id, username, name, role, title, location_post
         FROM users WHERE id = ?`,
      )
      .get(payload.uid) as
      | {
          id: string;
          username: string;
          name: string;
          role: Role;
          title: string;
          location_post: string;
        }
      | undefined;

    if (!userRow || userRow.role !== payload.role) {
      return undefined;
    }

    return {
      id: userRow.id,
      username: userRow.username,
      name: userRow.name,
      role: userRow.role,
      title: userRow.title,
      locationPost: userRow.location_post,
    };
  }

  // 2. Fallback for opaque DB-stored session tokens
  const row = db
    .prepare(
      `
      SELECT u.id, u.username, u.name, u.role, u.title, u.location_post, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
    `,
    )
    .get(token) as
    | {
        id: string;
        username: string;
        name: string;
        role: Role;
        title: string;
        location_post: string;
        expires_at: string;
      }
    | undefined;

  if (!row) {
    return undefined;
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return undefined;
  }

  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
    title: row.title,
    locationPost: row.location_post,
  };
}

export function resolveSessionUser(req: Request): { user?: User; token?: string } {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;

  // Prefer the explicit tab Bearer token first so a stale cookie cannot mask an active login.
  const candidates = [bearerToken, cookieToken].filter(
    (item, idx, arr): item is string => Boolean(item) && arr.indexOf(item) === idx,
  );

  for (const token of candidates) {
    const user = resolveUserFromToken(token);
    if (user) {
      return { token, user };
    }
  }

  return {};
}

export function attachOptionalUser(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const { user, token } = resolveSessionUser(req);
  req.user = user;
  req.sessionToken = token;
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const { user, token } = resolveSessionUser(req);
  if (!user) {
    res.status(401).json({
      error: 'Sesi tidak ditemukan atau telah berakhir. Silakan masuk terlebih dahulu.',
    });
    return;
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Autentikasi diperlukan untuk mengakses modul ini.',
      });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Akses ditolak. Modul ini hanya tersedia untuk peran ${roles.join(' atau ')}.`,
      });
      return;
    }
    next();
  };
}

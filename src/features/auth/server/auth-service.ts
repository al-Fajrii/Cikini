import { offlineDb } from '../../../db/offlineDb.ts';
import { getClientEnv } from '../../../shared/lib/env.ts';
import { AppHttpError } from '../../../shared/lib/http.ts';
import { checkRateLimit } from '../../../shared/lib/rate-limit.ts';
import type {
  AuthSessionRecord,
  AuthUser,
  AuthUserRecord,
  LoginInput,
  RegisterInput,
  UserRole,
} from '../types';

const ACTIVE_SESSION_STORAGE_KEY = 'pandu_active_session_id';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24;
const REGISTER_LOGIN_LIMIT = 5;
const RATE_WINDOW_MS = 60_000;

export interface AuthStore {
  findUserByEmail(email: string): Promise<AuthUserRecord | undefined>;
  findUserById(id: string): Promise<AuthUserRecord | undefined>;
  saveUser(user: AuthUserRecord): Promise<void>;
  saveSession(session: AuthSessionRecord): Promise<void>;
  findSessionById(id: string): Promise<AuthSessionRecord | undefined>;
  deleteSession(id: string): Promise<void>;
  getActiveSessionId(): string | null;
  setActiveSessionId(id: string | null): void;
}

const dexieAuthStore: AuthStore = {
  async findUserByEmail(email) {
    return offlineDb.authUsers.where('email').equals(email).first();
  },
  async findUserById(id) {
    return offlineDb.authUsers.get(id);
  },
  async saveUser(user) {
    await offlineDb.authUsers.put(user);
  },
  async saveSession(session) {
    await offlineDb.authSessions.put(session);
  },
  async findSessionById(id) {
    return offlineDb.authSessions.get(id);
  },
  async deleteSession(id) {
    await offlineDb.authSessions.delete(id);
  },
  getActiveSessionId() {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
  },
  setActiveSessionId(id) {
    if (typeof window === 'undefined') return;
    if (id === null) {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, id);
    }
  },
};

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return toHex(digest);
}

export async function hashPassword(password: string): Promise<string> {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = toHex(saltBytes.buffer);
  const hashHex = await sha256Hex(`${saltHex}:${password}`);
  return `${saltHex}:${hashHex}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [saltHex, expectedHash] = parts;
  if (!saltHex || !expectedHash) return false;
  const actualHash = await sha256Hex(`${saltHex}:${password}`);
  return actualHash === expectedHash;
}

function toPublicUser(record: AuthUserRecord): AuthUser {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    createdAt: record.createdAt,
  };
}

function validateEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(normalized)) {
    throw new AppHttpError(400, 'BAD_REQUEST', 'Format email tidak valid.');
  }
  return normalized;
}

export async function registerUser(
  input: RegisterInput,
  options?: {
    now?: Date;
    store?: AuthStore;
    expectedInviteCode?: string;
    rateLimitKey?: string;
  }
): Promise<AuthUser> {
  const now = options?.now ?? new Date();
  const store = options?.store ?? dexieAuthStore;
  const expectedInviteCode = options?.expectedInviteCode ?? getClientEnv().sarInviteCode;

  checkRateLimit(
    options?.rateLimitKey ?? 'auth:register',
    REGISTER_LOGIN_LIMIT,
    RATE_WINDOW_MS,
    now.getTime()
  );

  const name = input.name.trim();
  if (name.length < 1 || name.length > 80) {
    throw new AppHttpError(400, 'BAD_REQUEST', 'Nama wajib diisi (1 sampai 80 karakter).');
  }

  const email = validateEmail(input.email);

  if (input.password.length < 8) {
    throw new AppHttpError(400, 'BAD_REQUEST', 'Kata sandi minimal 8 karakter.');
  }

  const existing = await store.findUserByEmail(email);
  if (existing) {
    throw new AppHttpError(409, 'CONFLICT', 'Email sudah terdaftar.');
  }

  const trimmedInvite = input.sarInviteCode?.trim() ?? '';
  let role: UserRole = 'PUBLIC';
  if (trimmedInvite.length > 0) {
    if (trimmedInvite !== expectedInviteCode) {
      throw new AppHttpError(422, 'UNPROCESSABLE_ENTITY', 'Kode undangan SAR tidak valid.');
    }
    role = 'SAR';
  }

  const passwordHash = await hashPassword(input.password);
  const userRecord: AuthUserRecord = {
    id: generateId(),
    name,
    email,
    passwordHash,
    role,
    createdAt: now.toISOString(),
  };

  await store.saveUser(userRecord);

  const sessionRecord: AuthSessionRecord = {
    id: generateId(),
    userId: userRecord.id,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
  };
  await store.saveSession(sessionRecord);
  store.setActiveSessionId(sessionRecord.id);

  return toPublicUser(userRecord);
}

export async function loginUser(
  input: LoginInput,
  options?: {
    now?: Date;
    store?: AuthStore;
    rateLimitKey?: string;
  }
): Promise<AuthUser> {
  const now = options?.now ?? new Date();
  const store = options?.store ?? dexieAuthStore;

  checkRateLimit(
    options?.rateLimitKey ?? 'auth:login',
    REGISTER_LOGIN_LIMIT,
    RATE_WINDOW_MS,
    now.getTime()
  );

  const email = validateEmail(input.email);
  const userRecord = await store.findUserByEmail(email);
  if (!userRecord) {
    throw new AppHttpError(401, 'UNAUTHORIZED', 'Email atau kata sandi salah.');
  }

  const valid = await verifyPassword(input.password, userRecord.passwordHash);
  if (!valid) {
    throw new AppHttpError(401, 'UNAUTHORIZED', 'Email atau kata sandi salah.');
  }

  const sessionRecord: AuthSessionRecord = {
    id: generateId(),
    userId: userRecord.id,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
  };
  await store.saveSession(sessionRecord);
  store.setActiveSessionId(sessionRecord.id);

  return toPublicUser(userRecord);
}

export async function logoutUser(store: AuthStore = dexieAuthStore): Promise<void> {
  const activeId = store.getActiveSessionId();
  if (activeId) {
    await store.deleteSession(activeId);
    store.setActiveSessionId(null);
  }
}

export async function getCurrentUser(options?: {
  now?: Date;
  store?: AuthStore;
}): Promise<AuthUser | null> {
  const now = options?.now ?? new Date();
  const store = options?.store ?? dexieAuthStore;
  const activeId = store.getActiveSessionId();
  if (!activeId) return null;

  const session = await store.findSessionById(activeId);
  if (!session) {
    store.setActiveSessionId(null);
    return null;
  }

  if (new Date(session.expiresAt).getTime() <= now.getTime()) {
    await store.deleteSession(session.id);
    store.setActiveSessionId(null);
    return null;
  }

  const user = await store.findUserById(session.userId);
  if (!user) {
    await store.deleteSession(session.id);
    store.setActiveSessionId(null);
    return null;
  }

  return toPublicUser(user);
}

export async function requireUser(options?: {
  now?: Date;
  store?: AuthStore;
}): Promise<AuthUser> {
  const user = await getCurrentUser(options);
  if (!user) {
    throw new AppHttpError(401, 'UNAUTHORIZED', 'Silakan masuk terlebih dahulu.');
  }
  return user;
}

export async function requireRole(
  requiredRole: UserRole,
  options?: {
    now?: Date;
    store?: AuthStore;
  }
): Promise<AuthUser> {
  const user = await requireUser(options);
  if (user.role !== requiredRole) {
    throw new AppHttpError(
      403,
      'FORBIDDEN',
      'Aksi ini hanya dapat dilakukan oleh petugas SAR terverifikasi.'
    );
  }
  return user;
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  loginUser,
  logoutUser,
  registerUser,
  requireRole,
  requireUser,
  type AuthStore,
} from '../../../src/features/auth/server/auth-service.ts';
import type {
  AuthSessionRecord,
  AuthUserRecord,
} from '../../../src/features/auth/types.ts';
import { AppHttpError } from '../../../src/shared/lib/http.ts';
import { resetRateLimits } from '../../../src/shared/lib/rate-limit.ts';

function createMemoryStore(): AuthStore {
  const users = new Map<string, AuthUserRecord>();
  const sessions = new Map<string, AuthSessionRecord>();
  let activeSessionId: string | null = null;

  return {
    async findUserByEmail(email) {
      for (const user of users.values()) {
        if (user.email === email) return user;
      }
      return undefined;
    },
    async findUserById(id) {
      return users.get(id);
    },
    async saveUser(user) {
      users.set(user.id, user);
    },
    async saveSession(session) {
      sessions.set(session.id, session);
    },
    async findSessionById(id) {
      return sessions.get(id);
    },
    async deleteSession(id) {
      sessions.delete(id);
    },
    getActiveSessionId() {
      return activeSessionId;
    },
    setActiveSessionId(id) {
      activeSessionId = id;
    },
  };
}

test('I-AUTH-01: registrasi tanpa kode menjadi PUBLIC, kode salah 422, kode benar SAR', async () => {
  resetRateLimits();
  const store = createMemoryStore();
  const now = new Date('2026-12-12T03:00:00Z');

  const publicUser = await registerUser(
    {
      name: 'Warga Merapi',
      email: 'Warga@Example.com',
      password: 'password123',
    },
    { now, store, expectedInviteCode: 'PANDU-SAR-2026' }
  );

  assert.equal(publicUser.role, 'PUBLIC');
  assert.equal(publicUser.email, 'warga@example.com');

  await assert.rejects(
    () =>
      registerUser(
        {
          name: 'Petugas Palsu',
          email: 'palsu@example.com',
          password: 'password123',
          sarInviteCode: 'SALAH-123',
        },
        { now, store, expectedInviteCode: 'PANDU-SAR-2026' }
      ),
    (err: unknown) =>
      err instanceof AppHttpError && err.status === 422 && err.code === 'UNPROCESSABLE_ENTITY'
  );

  const sarUser = await registerUser(
    {
      name: 'Petugas SAR 01',
      email: 'sar01@example.com',
      password: 'password123',
      sarInviteCode: 'PANDU-SAR-2026',
    },
    { now, store, expectedInviteCode: 'PANDU-SAR-2026' }
  );

  assert.equal(sarUser.role, 'SAR');
});

test('I-SEC-01: PUBLIC mendapat 403 pada requireRole SAR dan guest mendapat 401', async () => {
  resetRateLimits();
  const store = createMemoryStore();
  const now = new Date('2026-12-12T03:00:00Z');

  await assert.rejects(
    () => requireUser({ now, store }),
    (err: unknown) => err instanceof AppHttpError && err.status === 401
  );

  await registerUser(
    {
      name: 'Warga Publik',
      email: 'publik@example.com',
      password: 'password123',
    },
    { now, store, expectedInviteCode: 'PANDU-SAR-2026' }
  );

  const current = await requireUser({ now, store });
  assert.equal(current.role, 'PUBLIC');

  await assert.rejects(
    () => requireRole('SAR', { now, store }),
    (err: unknown) => err instanceof AppHttpError && err.status === 403 && err.code === 'FORBIDDEN'
  );

  await logoutUser(store);
  await loginUser(
    { email: 'publik@example.com', password: 'password123' },
    { now, store }
  );
  const relogged = await requireUser({ now, store });
  assert.equal(relogged.email, 'publik@example.com');
});

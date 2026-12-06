import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootstrapAdmin, createSession, digest, SessionService } from '../../src/server/auth.js';
import { seedHousehold, testDatabase } from './fixtures.js';

const base = new Date('2026-01-01T00:00:00Z');
const firstAuth = base.getTime() / 1000 + 1;
const provider = {
  verifyFirebase: async (token: string) => {
    if (token === 'unavailable') throw Object.assign(new Error('Unavailable'), { status: 503 });
    if (token === 'invalid') throw Object.assign(new Error('Invalid'), { status: 401 });
    const [googleSubject, value] = token.split(':');
    return { issuer: 'test-issuer', subject: 'member-firebase', googleSubject, authTime: Number(value), displayName: '테스트' };
  },
  verifyGoogle: async (token: string) => {
    const [subject, nonce] = token.split(':');
    return { subject, nonce, expiresAt: new Date(base.getTime() + 120_000) };
  },
};

let f: Awaited<ReturnType<typeof testDatabase>>;
beforeEach(async () => { f = await testDatabase(); });
afterEach(async () => { await f.close(); });

describe('initial household and browser sessions', () => {
  it('issues exactly thirty days and stores only the digest and bound identity', async () => {
    await seedHousehold(f.db);
    const identity = await provider.verifyFirebase('google:' + firstAuth);
    const issued = await f.db.$transaction(tx => createSession(tx, 'member', identity, base));
    expect(issued.expiresAt.getTime() - base.getTime()).toBe(2_592_000_000);
    expect(await f.db.session.findUnique({ where: { digest: digest(issued.secret) } })).toMatchObject({
      userId: 'member', issuer: identity.issuer, subject: identity.subject, authTime: firstAuth,
      expiresAt: issued.expiresAt, endedAt: null,
    });
    expect(await f.db.session.findUnique({ where: { digest: issued.secret } })).toBeNull();
  });

  it('issues thirty days through the proof pipeline and retains five-minute challenges', async () => {
    await seedHousehold(f.db);
    let now = base;
    const service = new SessionService(f.db, provider, () => now);
    const challenge = await service.start();
    expect(challenge.expiresAt.getTime() - challenge.issuedAt.getTime()).toBe(300_000);
    now = new Date(base.getTime() + 2000);
    const issued = await service.issue(challenge.secret, 'google:' + firstAuth, 'google:' + challenge.nonce);
    expect(issued.expiresAt.getTime() - now.getTime()).toBe(2_592_000_000);
  });

  it.each([12 * 3_600_000, 2_592_000_000])('preserves stored %dms expiry and rejects at its absolute boundary', async lifetime => {
    await seedHousehold(f.db);
    const identity = await provider.verifyFirebase('google:' + firstAuth);
    const issued = await f.db.$transaction(tx => createSession(tx, 'member', identity, base));
    const expiresAt = new Date(base.getTime() + lifetime);
    await f.db.session.update({ where: { digest: digest(issued.secret) }, data: { expiresAt } });
    let now = new Date(expiresAt.getTime() - 1);
    const service = new SessionService(f.db, provider, () => now);
    for (let count = 0; count < 3; count++) await expect(service.principal('google:' + firstAuth, issued.secret)).resolves.toMatchObject({ userId: 'member' });
    expect(await f.db.session.count()).toBe(1);
    expect((await f.db.session.findUniqueOrThrow({ where: { digest: digest(issued.secret) } })).expiresAt).toEqual(expiresAt);
    for (const delta of [0, 1]) {
      now = new Date(expiresAt.getTime() + delta);
      await expect(service.principal('google:' + firstAuth, issued.secret)).rejects.toMatchObject({ status: 401 });
    }
  });

  it('keeps endedAt authoritative despite a future expiry', async () => {
    await seedHousehold(f.db);
    const issued = await f.db.$transaction(async tx => createSession(tx, 'member', await provider.verifyFirebase('google:' + firstAuth), base));
    await f.db.session.update({ where: { digest: digest(issued.secret) }, data: { endedAt: base } });
    await expect(new SessionService(f.db, provider, () => base).principal('google:' + firstAuth, issued.secret)).rejects.toMatchObject({ status: 401 });
    expect((await f.db.session.findUniqueOrThrow({ where: { digest: digest(issued.secret) } })).endedAt).toEqual(base);
  });

  it.each(['issuer', 'subject', 'authTime'] as const)('rejects mismatched restored %s', async field => {
    await seedHousehold(f.db);
    const identity = await provider.verifyFirebase('google:' + firstAuth);
    const issued = await f.db.$transaction(tx => createSession(tx, 'member', identity, base));
    const changed = { ...provider, verifyFirebase: async () => ({ ...identity, [field]: field === 'authTime' ? firstAuth + 1 : 'different' }) };
    await expect(new SessionService(f.db, changed, () => base).principal('google:' + firstAuth, issued.secret)).rejects.toMatchObject({ status: 401 });
  });

  it('rejects disabled users without creating or renewing a session', async () => {
    await seedHousehold(f.db);
    const identity = await provider.verifyFirebase('google:' + firstAuth);
    const issued = await f.db.$transaction(tx => createSession(tx, 'member', identity, base));
    await f.db.user.update({ where: { id: 'member' }, data: { active: false } });
    await expect(new SessionService(f.db, provider, () => base).principal('google:' + firstAuth, issued.secret)).rejects.toMatchObject({ status: 401 });
    expect(await f.db.session.count()).toBe(1);
  });

  it('initializes only one household and rejects a second attempt', async () => {
    const result = await bootstrapAdmin(f.db, provider, 'google:' + firstAuth);
    expect(result.role).toBe('ADMIN');
    await expect(bootstrapAdmin(f.db, provider, 'google:' + firstAuth)).rejects.toMatchObject({ status: 409 });
    expect(await f.db.household.count()).toBe(1);
    expect(await f.db.membership.count()).toBe(1);
  });

  it('fails closed and creates nothing if identity validation fails', async () => {
    await expect(bootstrapAdmin(f.db, provider, 'invalid')).rejects.toMatchObject({ status: 401 });
    expect(await f.db.user.count()).toBe(0);
    expect(await f.db.household.count()).toBe(0);
  });

  it('rejects mismatched nonce, mismatched Google subject and old or invalid evidence', async () => {
    await seedHousehold(f.db);
    let now = base;
    const service = new SessionService(f.db, provider, () => now);
    const request = await service.start();
    now = new Date(base.getTime() + 2000);
    for (const [firebase, google] of [
      ['google:' + firstAuth, 'google:different'],
      ['google:' + firstAuth, 'other:' + request.nonce],
      ['google:' + (firstAuth - 1), 'google:' + request.nonce],
      ['invalid', 'google:' + request.nonce],
    ]) await expect(service.issue(request.secret, firebase, google)).rejects.toMatchObject({ status: 401 });
    expect(await f.db.session.count()).toBe(0);
  });

  it('rejects replay and revokes only the current session', async () => {
    await seedHousehold(f.db);
    let now = base;
    const service = new SessionService(f.db, provider, () => now);
    const startOne = await service.start();
    now = new Date(base.getTime() + 2000);
    const tokenOne = 'google:' + firstAuth;
    const one = await service.issue(startOne.secret, tokenOne, 'google:' + startOne.nonce);
    const startTwo = await service.start();
    now = new Date(base.getTime() + 4000);
    const tokenTwo = 'google:' + (firstAuth + 2);
    const two = await service.issue(startTwo.secret, tokenTwo, 'google:' + startTwo.nonce);
    await expect(service.issue(startTwo.secret, tokenTwo, 'google:' + startTwo.nonce)).rejects.toMatchObject({ status: 401 });
    await service.end(tokenOne, one.secret);
    await expect(service.principal(tokenOne, one.secret)).rejects.toMatchObject({ status: 401 });
    await expect(service.principal(tokenTwo, two.secret)).resolves.toMatchObject({ userId: 'member' });
    const startThree = await service.start();
    await expect(service.issue(startThree.secret, tokenOne, 'google:' + startThree.nonce)).rejects.toMatchObject({ status: 401 });
  });

  it('distinguishes provider unavailability from invalid credentials', async () => {
    await seedHousehold(f.db);
    const service = new SessionService(f.db, provider, () => base);
    const request = await service.start();
    await expect(service.issue(request.secret, 'unavailable', 'g:n')).rejects.toMatchObject({ status: 503 });
  });

  it('rejects an expired challenge', async () => {
    await seedHousehold(f.db);
    let now = base;
    const service = new SessionService(f.db, provider, () => now);
    const request = await service.start();
    now = new Date(base.getTime() + 10 * 60_000);
    await expect(service.issue(request.secret, 'google:' + firstAuth, 'google:' + request.nonce)).rejects.toMatchObject({ status: 401 });
  });
});

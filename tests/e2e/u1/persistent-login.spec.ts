import { test, expect, type Page } from '@playwright/test';
import { build } from 'vite';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import type { Request, Response, NextFunction } from 'express';

const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(yes => { resolve = yes; }); return { promise, resolve }; };
type Gate = { kind: 'HOLD' | 'LOST' | 'BODY'; path: string; seen: ReturnType<typeof deferred>; release: ReturnType<typeof deferred> };
let directory: string, origin: string, app: { close(): Promise<void> }, db: { $disconnect(): Promise<void>; session: { count(): Promise<number> } };
let gate: Gate | undefined;
const requests: string[] = [];
const timings: { path: string; started: number; finished?: number }[] = [];
async function module(name: string) { return import(pathToFileURL(join(process.cwd(), 'dist/server/' + name + '.js')).href); }

test.beforeAll(async () => {
  directory = mkdtempSync(join(process.cwd(), '.persistent-browser-'));
  await build({ configFile: false, root: process.cwd(), logLevel: 'error',
    resolve: { alias: { 'firebase/app': resolve('tests/e2e/fixtures/persistent-firebase-app.ts'),
      'firebase/auth': resolve('tests/e2e/fixtures/persistent-firebase-auth.ts') } },
    build: { outDir: 'dist/persistent-web', emptyOutDir: true } });
  const tls = { key: join(directory, 'key.pem'), cert: join(directory, 'cert.pem') };
  const certificate = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', tls.key,
    '-out', tls.cert, '-days', '1', '-subj', '/CN=localhost'], { encoding: 'utf8' });
  if (certificate.status !== 0) throw new Error('Synthetic certificate preparation failed');
  const socket = createServer();
  await new Promise<void>(yes => socket.listen(0, '127.0.0.1', yes));
  const address = socket.address(); if (!address || typeof address === 'string') throw new Error('Fixture port unavailable');
  origin = 'https://127.0.0.1:' + address.port;
  await new Promise<void>(yes => socket.close(() => yes()));
  const { openStore } = await module('storage');
  const { syntheticProvider } = await module('provider');
  const { bootstrapAdmin } = await module('auth');
  const { createApp } = await module('http');
  db = await openStore(join(directory, 'fixture.sqlite'), { migrate: true });
  const provider = syntheticProvider(randomBytes(32).toString('hex'));
  await bootstrapAdmin(db, provider, provider.mint().firebaseToken);
  const server = await createApp({ db, provider, origin, tls: { key: readFileSync(tls.key), cert: readFileSync(tls.cert) },
    localSignIn: provider.mint, webRoot: resolve('dist/persistent-web') });
  server.use((req: Request, res: Response, next: NextFunction) => {
    requests.push(req.path);
    const timing = { path: req.path, started: Date.now(), finished: undefined as number | undefined };
    timings.push(timing); res.once('finish', () => { timing.finished = Date.now(); });
    const current = gate;
    if (!current || req.path !== current.path) { next(); return; }
    if (current.kind !== 'LOST') gate = undefined;
    const end = res.end.bind(res);
    res.end = ((chunk?: string | Buffer) => {
      current.seen.resolve();
      if (current.kind === 'LOST') { res.destroy(); return res; }
      if (current.kind === 'BODY') { res.removeHeader('Content-Length'); return end('{bad'); }
      void current.release.promise.then(() => { if (!res.destroyed) end(chunk); });
      return res;
    }) as typeof res.end;
    next();
  });
  await server.listen(address.port, '127.0.0.1'); app = server;
});
test.afterAll(async () => { gate?.release.resolve(); await app?.close(); await db?.$disconnect(); if (directory) rmSync(directory, { recursive: true, force: true }); });
test.beforeEach(() => { gate = undefined; });
test.afterEach(() => { gate?.release.resolve(); gate = undefined; });

async function install(page: Page) {
  await page.route('**/api/v1/client-config', route => route.fulfill({ json: { mode: 'google', googleClientId: 'fixture', firebaseConfig: {} } }));
  await page.addInitScript(() => {
    const locks = navigator.locks as unknown as { request(...args: unknown[]): Promise<unknown> };
    const request = locks.request.bind(locks);
    locks.request = (...args) => {
      if (sessionStorage.getItem('fixture:pause-next-lock') !== '1') return request(...args);
      sessionStorage.removeItem('fixture:pause-next-lock');
      return new Promise((resolve, reject) => {
        window.addEventListener('fixture:release-lock', () => { void request(...args).then(resolve, reject); }, { once: true });
      });
    };
    const target = window as Window & { google?: unknown; __fixtureProofs?: Map<string, string> };
    target.__fixtureProofs = new Map();
    let login: { nonce: string; callback: (value: { credential: string }) => void };
    target.google = { accounts: { id: {
      initialize: (config: typeof login) => { login = config; },
      renderButton: (element: HTMLElement) => {
        const button = document.createElement('button'); button.textContent = '가짜 제공자 계속';
        button.onclick = () => { void (async () => {
          await new Promise(resolve => setTimeout(resolve, 1030));
          const response = await fetch('/api/v1/sessions/local-proof', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nonce: login.nonce }) });
          const proof = await response.json(); target.__fixtureProofs!.set(proof.googleToken, proof.firebaseToken);
          login.callback({ credential: proof.googleToken });
        })(); };
        element.append(button);
      },
    } } };
  });
}
async function enter(page: Page) { await install(page); await page.goto(origin); }
async function login(page: Page) {
  await page.getByRole('button', { name: 'Google 로그인 시작', exact: true }).click();
  await page.getByRole('button', { name: '가짜 제공자 계속', exact: true }).click();
  await expect(page.getByRole('navigation')).toBeVisible();
}
function intercept(kind: Gate['kind'], path = '/api/v1/sessions') {
  const value: Gate = { kind, path, seen: deferred(), release: deferred() }; gate = value; return value;
}

test('keeps both active tabs stable across repeated business token calls and still propagates logout', async ({ page }) => {
  await enter(page); await login(page);
  const other = await page.context().newPage(); await enter(other);
  await expect(other.getByRole('navigation')).toBeVisible();
  const profileCount = () => requests.filter(path => path === '/api/v1/me').length;
  const before = profileCount(), sessions = await db.session.count();
  for (let n = 0; n < 3; n++) {
    await page.getByRole('navigation').getByRole('link', { name: '설정', exact: true }).click();
    await page.getByRole('navigation').getByRole('link', { name: '리마인더', exact: true }).click();
  }
  await expect(page.getByRole('navigation')).toBeVisible(); await expect(other.getByRole('navigation')).toBeVisible();
  expect(profileCount()).toBe(before); expect(await db.session.count()).toBe(sessions);
  await page.getByRole('button', { name: '로그아웃', exact: true }).click();
  await expect(other.getByRole('navigation')).toHaveCount(0); await other.close();
});
test('retains a manually issued credential after profile 503 and retries only verification after logout', async ({ page }) => {
  await enter(page); await login(page); await page.getByRole('button', { name: '로그아웃', exact: true }).click();
  const previous = await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('notify-me-logout-v1:')));
  const sessions = await db.session.count();
  await page.route('**/api/v1/me', async route => { await page.unroute('**/api/v1/me'); await route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }); });
  await page.getByRole('button', { name: 'Google 로그인 시작', exact: true }).click();
  await page.getByRole('button', { name: '가짜 제공자 계속', exact: true }).click();
  await expect(page.getByTestId('auth-retry')).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('notify-me-logout-v1:')))).toEqual(previous);
  expect(await db.session.count()).toBe(sessions + 1);
  await page.getByTestId('auth-retry').click(); await expect(page.getByRole('navigation')).toBeVisible();
  expect(await db.session.count()).toBe(sessions + 1);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('notify-me-logout-v1:')))).toEqual([]);
});
test('can terminate a retained pending-profile credential and start another explicit login', async ({ page }) => {
  await enter(page); await login(page); await page.getByRole('button', { name: '로그아웃', exact: true }).click();
  await page.route('**/api/v1/me', async route => { await page.unroute('**/api/v1/me'); await route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }); });
  await page.getByRole('button', { name: 'Google 로그인 시작', exact: true }).click();
  await page.getByRole('button', { name: '가짜 제공자 계속', exact: true }).click();
  await expect(page.getByTestId('auth-retry')).toBeVisible();
  await page.getByTestId('auth-logout').click();
  await expect(page.getByRole('button', { name: 'Google 로그인 시작', exact: true })).toBeEnabled();
  expect(await page.evaluate(() => localStorage.getItem('fixture:firebase-token'))).toBeNull();
  await login(page);
});

test('revisits through persisted fake SDK state and server verification with a real HttpOnly cookie', async ({ page }) => {
  await enter(page); await login(page);
  const cookie = (await page.context().cookies()).find(value => value.name === '__Host-notify-session');
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict' });
  expect(cookie!.expires - Date.now() / 1000).toBeGreaterThan(2_591_900);
  expect(await page.evaluate(() => document.cookie.includes('__Host-notify-session'))).toBe(false);
  const before = await db.session.count(); const index = requests.length;
  await page.reload(); await expect(page.getByRole('navigation')).toBeVisible();
  expect(requests.slice(index)).toContain('/api/v1/me');
  expect(requests.slice(index)).not.toContain('/api/v1/sessions');
  expect(await db.session.count()).toBe(before);
  await page.getByRole('button', { name: '로그아웃', exact: true }).click();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await page.reload(); await expect(page.getByRole('button', { name: 'Google 로그인 시작' })).toBeEnabled();
  await expect(page.getByRole('navigation')).toHaveCount(0);
});
test('waits across two tabs for one complete challenge/proof/session pipeline and closes both on logout', async ({ page }) => {
  await enter(page);
  const other = await page.context().newPage(); await enter(other);
  // Both actors must finish their initial SDK persistence operation before this explicit pipeline scenario starts.
  await expect(other.getByRole('button', { name: 'Google 로그인 시작', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Google 로그인 시작', exact: true })).toBeEnabled();
  const before = requests.filter(path => path === '/api/v1/sessions/challenges').length;
  const beginning = timings.length;
  await page.getByRole('button', { name: 'Google 로그인 시작', exact: true }).click();
  try { await expect(page.getByRole('button', { name: '가짜 제공자 계속' })).toBeVisible(); }
  catch (failure) {
    const boundary = async (actor: Page) => actor.evaluate(async () => {
      const raw = localStorage.getItem('notify-me-auth-operation-v1');
      const record = raw ? JSON.parse(raw) : null;
      const locks = await navigator.locks.query();
      return { journal: record ? { kind: record.kind, phase: record.phase } : null,
        held: locks.held?.map(lock => lock.name), pending: locks.pending?.map(lock => lock.name) };
    });
    await test.info().attach('pipeline-wait-boundary', { contentType: 'application/json', body: JSON.stringify({
      page: await boundary(page), other: await boundary(other),
      requests: timings.slice(beginning).map(value => ({ path: value.path, elapsedMs: (value.finished ?? Date.now()) - value.started, complete: value.finished !== undefined })),
    }) });
    throw failure;
  }
  await expect(other.getByRole('status')).toContainText('로그인');
  expect(requests.filter(path => path === '/api/v1/sessions/challenges')).toHaveLength(before + 1);
  await page.getByRole('button', { name: '가짜 제공자 계속' }).click();
  await expect(page.getByRole('navigation')).toBeVisible(); await expect(other.getByRole('navigation')).toBeVisible();
  await page.getByRole('button', { name: '로그아웃', exact: true }).click();
  await expect(other.getByRole('navigation')).toHaveCount(0);
  await other.close();
});
test('recovers a settled owner closed while waiting for Google input', async ({ page }) => {
  await enter(page); await page.getByRole('button', { name: 'Google 로그인 시작' }).click();
  await expect(page.getByRole('button', { name: '가짜 제공자 계속' })).toBeVisible();
  await page.close();
  const next = await page.context().newPage(); await enter(next); await login(next); await next.close();
});
test('preserves an uncertain owner after tab closure before cookie headers arrive', async ({ page }) => {
  await enter(page); const paused = intercept('HOLD');
  await page.getByRole('button', { name: 'Google 로그인 시작' }).click();
  await page.getByRole('button', { name: '가짜 제공자 계속' }).click(); await paused.seen.promise;
  await page.close();
  const next = await page.context().newPage(); await enter(next);
  const boundary = await next.evaluate(async () => ({ phase: JSON.parse(localStorage.getItem('notify-me-auth-operation-v1')!).phase,
    locks: (await navigator.locks.query()).held?.map(value => value.name) }));
  await test.info().attach('closed-owner-boundary', { body: JSON.stringify(boundary), contentType: 'application/json' });
  expect(boundary.phase).toBe('UNSETTLED');
  await expect(next.getByRole('alert')).toContainText('이전 로그인');
  const before = requests.filter(path => path === '/api/v1/sessions').length;
  await next.getByRole('button', { name: 'Google 로그인 시작' }).click();
  expect(requests.filter(path => path === '/api/v1/sessions')).toHaveLength(before);
  paused.release.resolve(); await next.close();
});
test('keeps real received cookie headers settled when the body is damaged', async ({ page }) => {
  await enter(page); const damaged = intercept('BODY');
  await page.getByRole('button', { name: 'Google 로그인 시작' }).click();
  await page.getByRole('button', { name: '가짜 제공자 계속' }).click(); await damaged.seen.promise;
  await expect(page.getByRole('alert')).toBeVisible();
  expect((await page.context().cookies()).some(value => value.name === '__Host-notify-session' && value.httpOnly)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('notify-me-auth-operation-v1'))).toBeNull();
  await login(page);
});
test('blocks a new issuance after lost cookie headers', async ({ page }) => {
  await enter(page); const lost = intercept('LOST');
  await page.getByRole('button', { name: 'Google 로그인 시작' }).click();
  await page.getByRole('button', { name: '가짜 제공자 계속' }).click(); await lost.seen.promise;
  await expect(page.getByRole('alert')).toBeVisible();
  const record = await page.evaluate(() => JSON.parse(localStorage.getItem('notify-me-auth-operation-v1')!));
  expect(record.phase).toBe('UNSETTLED');
  const before = requests.filter(path => path === '/api/v1/sessions').length;
  await page.getByRole('button', { name: 'Google 로그인 시작' }).click();
  expect(requests.filter(path => path === '/api/v1/sessions')).toHaveLength(before);
});
test('preserves a newly appended logout and releases the settled Google-input lease for a new explicit login', async ({ page }) => {
  await enter(page); const other = await page.context().newPage(); await enter(other);
  await expect(other.getByRole('button', { name: 'Google 로그인 시작', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Google 로그인 시작', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Google 로그인 시작' }).click();
  await expect(page.getByRole('button', { name: '가짜 제공자 계속' })).toBeVisible();
  await other.getByRole('button', { name: '로그아웃', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Google 로그인 시작' })).toBeEnabled();
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('notify-me-logout-v1:')).length)).toBeGreaterThan(0);
  const before = requests.filter(path => path === '/api/v1/sessions/challenges').length;
  await page.getByRole('button', { name: 'Google 로그인 시작' }).click();
  await expect.poll(() => requests.filter(path => path === '/api/v1/sessions/challenges').length).toBe(before + 1);
  await page.getByRole('button', { name: '가짜 제공자 계속' }).click();
  await expect(page.getByRole('navigation')).toBeVisible();
  await other.close();
});
test('adds no auth polling or automatic session writes during sixty seconds of a verified browser session', async ({ page }) => {
  test.setTimeout(75_000);
  await enter(page); await login(page);
  const initial = await db.session.count();
  const before = requests.filter(path => /^\/api\/v1\/(?:me$|sessions)/.test(path)).length;
  await expect(page.getByRole('navigation')).toBeVisible();
  await new Promise(resolve => setTimeout(resolve, 60_000));
  expect(requests.filter(path => /^\/api\/v1\/(?:me$|sessions)/.test(path))).toHaveLength(before);
  expect(await db.session.count()).toBe(initial);
});
test('keeps a pending manual attempt valid during another tab SDK initialization without exposing work', async ({ page }) => {
  await enter(page);
  await expect(page.getByRole('button', { name: 'Google 로그인 시작' })).toBeEnabled();
  await page.evaluate(() => sessionStorage.setItem('fixture:pause-next-lock', '1'));
  const started = Date.now();
  await page.getByRole('button', { name: 'Google 로그인 시작' }).click();
  const other = await page.context().newPage(); await enter(other);
  await expect(other.getByRole('button', { name: 'Google 로그인 시작' })).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('fixture:release-lock')));
  await page.getByRole('button', { name: '가짜 제공자 계속', exact: true }).click();
  await expect(page.getByRole('navigation')).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('notify-me-auth-operation-v1'))).toBeNull();
  expect(Date.now() - started).toBeLessThan(15_000);
  await other.close();
});

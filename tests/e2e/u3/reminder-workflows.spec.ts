import { randomBytes } from 'node:crypto';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { expect, test } from '@playwright/test';

import { words } from '../../../src/web/messages.js';
import { workWords } from '../../../src/web/work-messages.js';

for (const locale of ['en-US', 'ko-KR'] as const) {
  test.describe(locale, () => {
    test.use({ hasTouch: true, locale });

    test('edits, completes, archives and permanently deletes a reminder from responsive web', async ({ page }) => {
      test.setTimeout(90_000);
      const text = words[locale];
      const work = workWords[locale];
      async function savePreview(name: string) {
        const directory = process.env.DS027_PREVIEW_DIR;
        if (!directory) return;
        mkdirSync(directory, { recursive: true });
        await page.screenshot({ path: join(directory, locale + '-' + name + '.png'), fullPage: true });
      }
      async function captureSharedView(name: string) {
        await page.setViewportSize({ width: 320, height: 1000 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
        expect(await page.locator('.work-badge').evaluateAll((badges) => badges.every((badge) =>
          !!badge.textContent?.trim() && !badge.matches('button, a, [tabindex], [role="button"]')))).toBe(true);
        await savePreview(name);
      }
      const dir = mkdtempSync(join(process.cwd(), '.u1-db-'));
      const listener = createServer();
      await new Promise<void>((resolve) => listener.listen(0, '127.0.0.1', resolve));
      const address = listener.address();
      if (address === null || typeof address === 'string') throw new Error('No local port');
      await new Promise<void>((resolve) => listener.close(() => resolve()));
      const origin = 'https://127.0.0.1:' + address.port;
      const db = join(dir, 'app.db');
      const keyFile = join(dir, 'key.pem');
      const certFile = join(dir, 'cert.pem');
      const env = { ...process.env, NOTIFY_MODE: 'local', NOTIFY_SYNTHETIC_AUTH: '1',
        NOTIFY_SYNTHETIC_KEY: randomBytes(32).toString('hex'), NOTIFY_PORT: String(address.port), NOTIFY_ORIGIN: origin,
        NOTIFY_DATABASE_PATH: db, DATABASE_URL: 'file:' + db, NOTIFY_TLS_KEY_FILE: keyFile, NOTIFY_TLS_CERT_FILE: certFile };
      function command(cmd: string, args: string[]) {
        const result = spawnSync(cmd, args, { env, encoding: 'utf8' });
        if (result.status !== 0) throw new Error(cmd + ' failed: ' + result.stderr.slice(0, 400));
      }
      let server: ChildProcess | undefined;
      try {
        command('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', keyFile, '-out', certFile, '-days', '1', '-subj', '/CN=localhost']);
        command(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy']);
        command(process.execPath, ['dist/server/bootstrap-admin.js', '--synthetic']);
        server = spawn(process.execPath, ['dist/server/main.js'], { env, stdio: 'ignore' });
        for (let tries = 0; tries < 30; tries++) {
          if (server.exitCode !== null) throw new Error('App failed to start');
          if (await page.request.get(origin + '/api/v1/client-config', { timeout: 400 }).then((res) => res.ok(), () => false)) break;
          await wait(250);
        }
        await page.setViewportSize({ width: 340, height: 700 });
        await page.goto(origin);
        await page.getByRole('button', { name: text.localLogin }).click();
        await page.getByRole('link', { name: text.add }).click();
        await page.getByLabel(text.title).fill('  원문  ');
        await page.getByLabel(text.scheduledAt).fill('2032-02-01T12:00');
        await page.getByRole('button', { name: text.save }).press('Enter');
        await expect(page.getByRole('link', { name: '원문' })).toBeVisible();
        await captureSharedView('list');
        await page.getByRole('link', { name: '원문' }).tap();
        // DS-027 / NFR-UX-002/003: status symbols remain informational while controls
        // retain touch targets, keyboard focus, and a different silhouette without colour.
        const detail = page.locator('.work-detail');
        await expect(detail.getByText(work.ACTIVE, { exact: true })).toBeVisible();
        await expect(detail.getByText(work.PENDING, { exact: true })).toBeVisible();
        await expect(detail.getByRole('button', { name: work.ACTIVE, exact: true })).toHaveCount(0);
        const complete = detail.getByRole('button', { name: work.COMPLETE, exact: true });
        await complete.focus();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
        await expect(complete).toBeFocused();
        const shape = await detail.evaluate((element) => {
          const badge = element.querySelector('.work-badge')!;
          const button = element.querySelector('button')!;
          const status = getComputedStyle(badge);
          const action = getComputedStyle(button);
          return { badgeHeight: badge.getBoundingClientRect().height,
            buttonHeight: button.getBoundingClientRect().height,
            badgeBorder: parseFloat(status.borderTopWidth), buttonBorder: parseFloat(action.borderTopWidth),
            outline: getComputedStyle(document.activeElement!).outlineStyle,
            focusableBadges: element.querySelectorAll('.work-badge[tabindex], .work-badge[role="button"]').length };
        });
        expect(shape.badgeHeight).toBeLessThan(shape.buttonHeight);
        expect(shape.buttonHeight).toBeGreaterThanOrEqual(44);
        expect(shape.badgeBorder).toBeLessThan(shape.buttonBorder);
        expect(shape.outline).not.toBe('none');
        expect(shape.focusableBadges).toBe(0);
        for (const width of [320, 850]) {
          await page.setViewportSize({ width, height: 1000 });
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          await savePreview(String(width));
        }
        await page.setViewportSize({ width: 340, height: 700 });
        await page.getByRole('link', { name: work.edit }).click();
        await page.getByLabel(text.title).fill('Updated reminder');
        await page.getByRole('button', { name: text.save }).click();
        await page.getByRole('button', { name: work.COMPLETE, exact: true }).click();
        await expect(page.getByText(work.COMPLETED, { exact: true }).first()).toBeVisible();
        await page.getByRole('navigation').getByRole('link', { name: work.history, exact: true }).click();
        await expect(page.locator('.management-list .work-badge').first()).toBeVisible();
        await captureSharedView('history');
        await page.getByRole('link', { name: 'Updated reminder' }).first().click();
        await page.getByRole('button', { name: work.archiveAction, exact: true }).click();
        await page.getByRole('navigation').getByRole('link', { name: work.archive, exact: true }).click();
        await expect(page.getByRole('link', { name: 'Updated reminder' })).toBeVisible();
        await captureSharedView('archive');
        await page.getByRole('link', { name: 'Updated reminder' }).click();
        await page.getByRole('button', { name: work.delete }).click();
        await expect(page.getByText(work.deleteHint)).toBeVisible();
        await page.getByRole('button', { name: work.confirm }).tap();
        await expect(page.getByText('Updated reminder')).toHaveCount(0);
        for (const width of [320, 420, 850]) {
          await page.setViewportSize({ width, height: 730 });
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        }
      } finally {
        if (server && server.exitCode === null) {
          const done = new Promise<void>((resolve) => server!.once('exit', () => resolve()));
          server.kill();
          await done;
        }
        rmSync(dir, { recursive: true, force: true });
      }
    });

  });
}

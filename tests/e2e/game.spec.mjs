import { test, expect } from '@playwright/test';

const SETTINGS_KEY = 'aim-warmup:settings';
const HISTORY_KEY = 'aim-warmup:history';

let errors;

test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const savedHistory = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), HISTORY_KEY);

async function openGame(page) {
  await page.goto('/');
  await page.waitForFunction(() => window.__aim);
  await page.evaluate(() => window.__aim.enableTestMode());
}

test('opens on the menu', async ({ page }) => {
  await openGame(page);
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#load-error')).toBeHidden();
  await expect(page.locator('input[name=level]:checked')).toHaveValue('medium');
});

for (const mode of ['flick', 'tracking', 'headshot', 'reaction']) {
  test(`plays the ${mode} mode and saves the session`, async ({ page }) => {
    await openGame(page);
    await page.locator('input[name=level][value=insane]').check({ force: true });
    await page.locator(`input[name=mode][value=${mode}]`).check();
    await page.locator('#btn-start').click();
    await expect.poll(() => page.evaluate(() => window.__aim.state)).toBe('playing');

    await page.evaluate(() => {
      window.__aim.shoot();
      window.__aim.endStep();
    });
    await expect(page.locator('#results')).toBeVisible();

    const history = await savedHistory(page);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ kind: mode, level: 'insane', steps: [{ key: mode }] });
  });
}

test('hits a flick target', async ({ page }) => {
  await openGame(page);
  await page.locator('input[name=mode][value=flick]').check();
  await page.locator('#btn-start').click();
  await expect.poll(() => page.evaluate(() => window.__aim.state)).toBe('playing');

  const hits = await page.evaluate(() => {
    const aim = window.__aim;
    aim.aimAt(aim.mode.targets[0].position);
    aim.shoot();
    return aim.mode.hits;
  });
  expect(hits).toBe(1);
});

test('the warm-up routine chains the four modes', async ({ page }) => {
  await openGame(page);
  await page.locator('#btn-start').click();
  for (let step = 0; step < 4; step++) {
    await page.evaluate(() => window.__aim.skipInterlude());
    await expect.poll(() => page.evaluate(() => window.__aim.state)).toBe('playing');
    await page.evaluate(() => window.__aim.endStep());
  }
  await expect(page.locator('#results')).toBeVisible();
  const [session] = await savedHistory(page);
  expect(session.kind).toBe('routine');
  expect(session.steps.map((s) => s.key)).toEqual(['flick', 'tracking', 'headshot', 'reaction']);
});

test('keeps settings and progress saved by versions with Portuguese level keys', async ({ page }) => {
  await page.addInitScript(
    ([settingsKey, historyKey]) => {
      const session = (level, hits) => ({
        date: '2026-12-20T12:00:00.000Z',
        game: 'cs2',
        sens: 1.5,
        level,
        kind: 'flick',
        steps: [{ key: 'flick', name: 'Flicks', seconds: 60, metrics: { hits } }],
      });
      localStorage.setItem(settingsKey, JSON.stringify({ game: 'valorant', sens: 0.3, dpi: 1600, level: 'dificil' }));
      localStorage.setItem(historyKey, JSON.stringify([session('dificil', 40), session('dificil', 50)]));
    },
    [SETTINGS_KEY, HISTORY_KEY],
  );
  await openGame(page);
  await expect(page.locator('input[name=level]:checked')).toHaveValue('hard');
  await expect(page.locator('#cfg-sens')).toHaveValue('0.3');

  await page.locator('#btn-progress').click();
  await expect(page.locator('#progress-level')).toHaveValue('hard');
  await expect(page.locator('#progress-count')).toHaveText('2');
  await expect(page.locator('#progress-best')).toHaveText('50.0/min');
});

test('Rainbow Six Siege uses the FOV typed by the player and keeps it', async ({ page }) => {
  await openGame(page);
  await expect(page.locator('#cfg-r6-wrap')).toBeHidden();
  await page.locator('#cfg-game').selectOption('r6');
  await page.locator('#cfg-r6fov').fill('75');
  await page.locator('#btn-start').click();
  expect(await page.evaluate(() => window.__aim.camera.fov)).toBe(75);

  await page.reload();
  await expect(page.locator('#cfg-game')).toHaveValue('r6');
  await expect(page.locator('#cfg-r6fov')).toHaveValue('75');
});

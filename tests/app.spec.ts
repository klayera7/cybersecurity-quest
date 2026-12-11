import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('netsec-test-initialized')) {
      localStorage.clear();
      sessionStorage.setItem('netsec-test-initialized', '1');
    }
  });
  await page.goto('/');
});

test('filters a session, confirms an answer, and records the result', async ({ page }) => {
  await page.getByRole('button', { name: 'Treinar' }).first().click();
  await page.locator('input[type="number"]').first().fill('1');
  await page.getByRole('button', { name: 'CompTIA Network+ V9', exact: true }).click();
  await expect(page.locator('.available-count')).toContainText('10');
  await page.locator('.filter-search input').fill('protocolo web seguro');
  await expect(page.locator('.available-count')).toContainText('1');
  await page.locator('.setup-launch .button.primary').click();
  await expect(page.locator('.question-stem')).toContainText('protocolo web seguro');
  await page.locator('.answer-option').first().click();
  await page.locator('.question-nav .button.primary').click();
  await expect(page.locator('.feedback-box')).toBeVisible();
  await page.locator('.question-nav .button.primary').click();
  await expect(page.locator('.result-hero')).toBeVisible();
  await expect(page.locator('.result-metrics')).toContainText('1/1');
});

test('changes theme and interface language', async ({ page }) => {
  await page.locator('.desktop-nav button').last().click();
  await page.getByRole('button', { name: 'Claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('.topbar .language-trigger').click();
  await page.getByRole('option', { name: /Français/ }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('button', { name: 'Accueil' }).first()).toBeVisible();
});

test('loads a translated question in the selected interface language', async ({ page }) => {
  await page.locator('.topbar .language-trigger').click();
  await page.getByRole('option', { name: /English/ }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('.desktop-nav button').nth(1).click();
  await page.locator('.filter-search input').fill('secure web protocol');
  await expect(page.locator('.available-count')).toContainText('1');
  await page.locator('.setup-launch .button.primary').click();
  await expect(page.locator('.question-stem')).toContainText('secure web protocol');
  await expect(page.locator('.question-fallback')).toHaveCount(0);
});

test('shows a Portuguese fallback notice when a question is not translated', async ({ page }) => {
  await page.locator('.topbar .language-trigger').click();
  await page.getByRole('option', { name: /中文/ }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await page.locator('.desktop-nav button').nth(1).click();
  await page.locator('.filter-search input').fill('Qual alternativa descreve corretamente DNS cache poisoning?');
  await expect(page.locator('.available-count')).toContainText('1');
  await page.locator('.setup-launch .button.primary').click();
  await expect(page.locator('.question-fallback')).toBeVisible();
  await expect(page.locator('.question-stem')).toContainText('DNS cache poisoning');
});

test('supports true/false questions and keyboard selection', async ({ page }) => {
  await page.getByRole('button', { name: 'Treinar' }).first().click();
  await page.locator('input[type="number"]').first().fill('1');
  await page.getByRole('button', { name: 'Certo / Errado', exact: true }).click();
  await expect(page.locator('.available-count')).toContainText('49');
  await page.locator('.setup-launch .button.primary').click();
  await expect(page.locator('.answer-option')).toHaveCount(2);
  await page.keyboard.press('c');
  await expect(page.locator('.answer-option').first()).toHaveAttribute('aria-checked', 'true');
  await page.locator('.question-nav .button.primary').click();
  await expect(page.locator('.feedback-box')).toBeVisible();
});

test('hides low-variety board/year filters and retains official answer links', async ({ page }) => {
  await page.getByRole('button', { name: 'Treinar' }).first().click();
  await page.locator('input[type="number"]').first().fill('1');
  await expect(page.getByRole('heading', { name: 'Banca / certificadora' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Ano' })).toHaveCount(0);
  await page.locator('.filter-search input').fill('Dijkstra');
  await expect(page.locator('.available-count')).toContainText('1');
  await page.locator('.setup-launch .button.primary').click();
  await expect(page.locator('.question-source-link a')).toContainText('Gabarito oficial');
  await expect(page.locator('.source-badge')).toHaveCount(0);
  await expect(page.locator('.question-source-link a')).toHaveAttribute('href', /cebraspe\.org\.br/);
});

test('persists answered progress locally after completing a session', async ({ page }) => {
  await page.getByRole('button', { name: 'Treinar' }).first().click();
  await page.locator('input[type="number"]').first().fill('1');
  await page.locator('.setup-launch .button.primary').click();
  await page.locator('.answer-option').first().click();
  await page.locator('.question-nav .button.primary').click();
  await page.locator('.question-nav .button.primary').click();
  await page.reload();
  const savedAnswers = await page.evaluate(() => JSON.parse(localStorage.getItem('netsec-progress-v1') || '{}').answerLog.length);
  expect(savedAnswers).toBe(1);
});

test('keeps the home layout usable without horizontal overflow across viewports', async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.mobile-nav')).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('.desktop-nav')).toBeVisible();
});

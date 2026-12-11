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
  await page.getByRole('button', { name: 'Web', exact: true }).click();
  await expect(page.locator('.available-count')).toContainText('65');
  await page.getByRole('button', { name: 'CompTIA Network+ V9', exact: true }).click();
  await expect(page.locator('.available-count')).toContainText('10');
  await page.locator('.setup-launch .button.primary').click();
  await expect(page.locator('.question-stem')).toBeVisible();
  await expect(page.locator('.question-language')).toContainText('Inglês (EUA)');
  await page.locator('.answer-option').first().click();
  await page.locator('.question-nav .button.primary').click();
  await expect(page.locator('.feedback-box')).toBeVisible();
  await page.locator('.question-nav .button.primary').click();
  await expect(page.locator('.result-hero')).toBeVisible();
  await expect(page.locator('.result-metrics')).toContainText('1/1');
});

test('changes theme and interface language', async ({ page }) => {
  await page.locator('.theme-control select').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('.top-controls .select-control:not(.theme-control) select').selectOption('fr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('button', { name: 'Accueil' }).first()).toBeVisible();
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

test('filters public exam questions by board and year and exposes source links', async ({ page }) => {
  await page.getByRole('button', { name: 'Treinar' }).first().click();
  await page.locator('input[type="number"]').first().fill('1');
  await page.getByRole('button', { name: 'FGV', exact: true }).click();
  await page.getByRole('button', { name: '2015', exact: true }).click();
  await expect(page.locator('.available-count')).toContainText('16');
  await page.locator('.setup-launch .button.primary').click();
  await expect(page.locator('.question-language a')).toContainText('Gabarito oficial');
  await expect(page.locator('.question-badges a.source-badge')).toHaveAttribute('href', /conhecimento\.fgv\.br/);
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

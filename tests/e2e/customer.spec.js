import { test, expect } from '@playwright/test';

// Local preview only; no real Firebase mutation permitted.
test.beforeEach(async ({page}) => {
  page.on('request', req => {
    if (/firebasedatabase\.app/i.test(req.url()) && !['GET','HEAD','OPTIONS'].includes(req.method())) {
      throw new Error(`Unexpected remote database write: ${req.method()} ${req.url()}`);
    }
  });
  await page.goto('/v3/');
  await expect(page.locator('#main')).toBeVisible();
});

test('home presents visible customer actions and correct V3 version', async ({page},testInfo) => {
  await expect(page.getByRole('heading', {name:/Everything your business needs/i})).toBeVisible();
  await expect(page.locator('footer')).toContainText('V3.15');
  await expect(page.locator('footer')).toContainText('No live transactions');
  await page.screenshot({path: testInfo.outputPath('home.png'),fullPage:true});
});

test('shop, category filtering and product discovery work', async ({page}) => {
  await page.locator('.topbar button[data-view="shop"], .quick-actions button[data-view="shop"]').first().click();
  await expect(page.getByRole('heading',{name:'Find what you need.'})).toBeVisible();
  await expect(page.locator('.result-count')).toHaveText('8 products');
  await page.locator('button[data-category="Rentals"]').click();
  await expect(page.locator('.result-count')).not.toHaveText('8 products');
  await expect(page.locator('.product-card').first()).toBeVisible();
});

test('orders and account routes render', async ({page}) => {
  await page.locator('.quick-actions button[data-view="orders"]').click();
  await expect(page.getByRole('heading',{name:'Every order, in one place.'})).toBeVisible();
  await expect(page.getByText('DEMO-ORD-0001').first()).toBeVisible();
  await page.locator(`nav.${await page.locator('nav.sidebar').isVisible()?'sidebar':'mobile-nav'} button[data-view="account"]`).click();
  await expect(page.getByRole('heading',{name:'Your workspace.'})).toBeVisible();
  await expect(page.getByText('/Versions/Version3_0')).toBeVisible();
});

test('profile contains Firebase email and Google sign-in without submitting credentials', async ({page}) => {
  await page.locator('button.profile-trigger').click();
  const panel=page.locator('#v3-profile-menu');
  await expect(panel).toBeVisible();
  await expect(panel.locator('input[type="email"]')).toBeVisible();
  await expect(panel.locator('input[type="password"]')).toBeVisible();
  await expect(panel.locator('button[data-auth="google"]')).toContainText('Continue with Google');
  await panel.locator('button[data-action="close-profile"]').click();
  await expect(panel).toHaveCount(0);
});

test('mobile and desktop content fits viewport with no horizontal overflow', async ({page},testInfo) => {
  await expect(page.locator('.topbar')).toBeVisible();
  const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth, width:document.documentElement.clientWidth}));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width+2);
  const mobileNav=page.locator('nav.mobile-nav');
  if(testInfo.project.name.startsWith('mobile')) await expect(mobileNav).toBeVisible();
  else if(testInfo.project.name.startsWith('desktop')) await expect(mobileNav).toBeHidden();
  await page.screenshot({path:testInfo.outputPath('responsive.png'),fullPage:true});
});

test('demo-only add to cart never submits a live transaction', async ({page}) => {
  await page.locator('.quick-actions button[data-view="shop"]').click();
  await page.locator('button[data-add]').first().click();
  await expect(page.getByText('Added to your local demo cart.')).toBeVisible();
  await page.locator('button[data-view="cart"]').first().click();
  await expect(page.getByRole('heading',{name:'Ready when you are.'})).toBeVisible();
});

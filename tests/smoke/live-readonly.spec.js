import {test,expect} from '@playwright/test';

test('deployed V3 public interface loads with navigation and profile entry',async ({page})=>{
  // Defense in depth: block all non-GET/HEAD requests to the production origin and Firebase.
  await page.route('**/*',route=>{
    const req=route.request();
    if(!['GET','HEAD','OPTIONS'].includes(req.method())) return route.abort();
    return route.continue();
  });
  await page.goto('/v3/',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#main')).toBeVisible();
  await expect(page.locator('footer')).toContainText('cSupply V3');
  await expect(page.locator('button.profile-trigger')).toBeVisible();
  await page.locator('button.profile-trigger').click();
  await expect(page.locator('#v3-profile-menu')).toBeVisible();
  await expect(page.locator('button[data-auth="google"]')).toBeVisible();
  // Do not click OAuth, submit sign-in, place orders, or touch other customer state.
});

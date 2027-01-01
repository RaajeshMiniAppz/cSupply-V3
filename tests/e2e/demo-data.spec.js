import {test,expect} from '@playwright/test';
test('Super Admin Settings exposes Data controls without granting demo privileges',async({page})=>{
 await page.goto('/v3/');
 await page.locator('select[data-role]').selectOption('admin');
 const nav=await page.locator('nav.sidebar').isVisible()?'sidebar':'mobile-nav';
 await page.locator(`nav.${nav} button[data-view="admin-settings"]`).click();
 await expect(page.getByRole('heading',{name:'Settings',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Demo data'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Populate Dummy Data'})).toBeDisabled(); await expect(page.getByRole('button',{name:'Delete Dummy Data'})).toBeDisabled();
 await expect(page.getByText('The preview cannot change Firebase.')).toBeVisible();
});

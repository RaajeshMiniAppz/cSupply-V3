import {test,expect} from '@playwright/test';
test('guest sees clear V3 identity and login in profile menu',async({page})=>{
 await page.goto('/v3/');await expect(page.getByRole('heading',{name:/Everything your business needs/i})).toBeVisible();
 await page.getByRole('button',{name:'My profile',exact:true}).click();
 await expect(page.getByRole('button',{name:'Continue with Google'})).toBeVisible();
 await expect(page.locator('form#v3-login-form')).toBeVisible();
});
test('desktop and mobile content stay within viewport',async({page})=>{
 await page.goto('/v3/');const dims=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));expect(dims.scroll).toBeLessThanOrEqual(dims.width+2);
});
test('signed-out user cannot access vendor editing actions',async({page})=>{
 await page.goto('/v3/');await expect(page.locator('#v3-product-form')).toHaveCount(0);
 await expect(page.locator('#v3-pricing-form')).toHaveCount(0);
});

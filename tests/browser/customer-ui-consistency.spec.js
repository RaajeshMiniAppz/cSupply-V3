import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../../src/commerce.css',import.meta.url),'utf8');

test('Customer tabs, selected vendor checkbox and form fields follow V3 palette',async({page})=>{
 await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>
 <section class="v3-panel">
 <div class="v3-customer-tabs"><button class="v3-customer-tab selected" aria-pressed="true">New Customer</button>
 <button class="v3-customer-tab" aria-pressed="false">Edit Customer</button></div>
 <form class="v3-form cols"><label>Customer Name<input name="name" value="Example"></label>
 <div class="v3-customer-vendors"><h3>Assign customer to vendors</h3>
 <div class="v3-customer-vendor-grid"><label><input type="checkbox" checked><span>Vendor One</span></label>
 <label><input type="checkbox"><span>Vendor Two</span></label></div></div></form></section></body></html>`);
 await page.addStyleTag({content:css});
 const tabs=page.locator('.v3-customer-tab');
 await expect(tabs).toHaveCount(2);
 const style=await page.locator('.v3-customer-vendor-grid input[type="checkbox"]').first().evaluate(el=>({
  width:getComputedStyle(el).width,height:getComputedStyle(el).height,accent:getComputedStyle(el).accentColor
 }));
 expect(parseFloat(style.width)).toBeGreaterThanOrEqual(16);
 expect(parseFloat(style.height)).toBeGreaterThanOrEqual(16);
 expect(style.accent).not.toBe('auto');
 const active=await tabs.first().evaluate(el=>getComputedStyle(el).backgroundColor);
 const inactive=await tabs.last().evaluate(el=>getComputedStyle(el).backgroundColor);
 expect(active).not.toBe(inactive);
 const dimensions=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
 expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width+2);
});
test('Profile controls and customer error panel maintain responsive hierarchy',async({page})=>{
 await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>
 <div class="v3-top"><button class="v3-profile-toggle"><span class="v3-avatar">RA</span>My profile</button></div>
 <div class="v3-profile-menu"><span>User role: cAdmin</span>
 <button>Account details</button><button>Sign out</button></div>
 <main class="v3-main"><div class="v3-banner warning v3-customer-diagnostics">
 <strong>Customer save error captured</strong><p>Reference: test-001</p>
 <button class="v3-button quiet">Copy error details</button></div></main></body></html>`);
 await page.addStyleTag({content:css});
 await expect(page.locator('.v3-profile-menu button')).toHaveCount(2);
 const profile=await page.locator('.v3-profile-menu').evaluate(el=>({borderRadius:getComputedStyle(el).borderRadius}));
 expect(profile.borderRadius).not.toBe('0px');
 const note=await page.locator('.v3-customer-diagnostics').evaluate(el=>({
  background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color
 }));
 expect(note.background).not.toBe('rgba(0, 0, 0, 0)');
 expect(note.color).not.toBe(note.background);
 const dimensions=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
 expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width+2);
});

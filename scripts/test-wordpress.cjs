const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
const {scanPage}=require('./scan-consent.cjs');
const {verifyConsent}=require('./verify-consent.cjs');
const {manifest}=require('../docs/site/scan-report.js');
async function main(){const browser=await chromium.launch();try{
 const context=await browser.newContext(),page=await context.newPage(),base='http://127.0.0.1:8766';
 await page.goto(base+'/wp-login.php');await page.locator('#user_login').fill('qa-admin');await page.locator('#user_pass').fill('local-qa-admin-only-123!');await page.locator('#wp-submit').click();await page.waitForURL(/wp-admin/);
 await page.goto(base+'/wp-admin/plugin-install.php?tab=upload');await page.locator('#pluginzip').setInputFiles(path.resolve('test-results/with-trackers-chromium.zip'));await page.locator('#install-plugin-submit').click();
 await page.getByRole('link',{name:'Activate Plugin',exact:true}).click();
 const visitor=await browser.newPage();
 const vendors=[];
 await visitor.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin===base)return route.continue();
   if(route.request().resourceType()==='script')vendors.push(url.hostname);
   return route.fulfill({contentType:'text/javascript',body:''});
 });
 const report=await scanPage(visitor,base+'/');
 assert.equal(report.widgetVisible,true);
 assert.equal(await visitor.locator('.cc-root').evaluate(el=>getComputedStyle(el).top),'18px');
 assert.equal(await visitor.locator('.cc-root').evaluate(el=>getComputedStyle(el).left),'18px');
 assert.equal(await visitor.locator('.cc-banner').evaluate(el=>getComputedStyle(el).maxWidth),'600px');
 assert.equal(await visitor.locator('.cc-banner').evaluate(el=>getComputedStyle(el).paddingTop),'28px');
 assert.equal(await visitor.locator('[data-cc=accept]').evaluate(el=>getComputedStyle(el).borderRadius),'26px');
 assert.deepEqual(report.matches,[]);
 assert.equal(await visitor.evaluate(()=>typeof CookieConsent.registerTracker),'function');
 assert.deepEqual(vendors,[]);
 await visitor.locator('[data-cc=accept]').click();
 await visitor.waitForFunction(()=>window.fbq?.queue.length===3 && window.ttq?.some(e=>e[0]==='page') &&
   window.clarity?.q && window.dataLayer?.some(e=>e[0]==='config') && window.dataLayer.some(e=>e.event==='gtm.js'));
 assert.deepEqual(vendors.sort(),['analytics.tiktok.com','connect.facebook.net','www.clarity.ms',
   'www.googletagmanager.com','www.googletagmanager.com']);
 await visitor.locator('#wct-preferences').click();
 await visitor.locator('[data-cc=reject]').click();
 vendors.length=0;
 await visitor.reload({waitUntil:'networkidle'});
 assert.deepEqual(vendors,[]);
 await visitor.close();
 const platform=JSON.parse(require('node:child_process').execFileSync('python',['-c',
   'import zipfile;print(zipfile.ZipFile("test-results/with-trackers-chromium.zip").read("web-compliance/PLATFORM.json").decode())'],{encoding:'utf8'}));
 const verification=await verifyConsent(browser,base+'/',{
   observationMs:500,expected:manifest(platform),
   prepareContext:ctx=>ctx.route('**/*',route=>new URL(route.request().url()).origin===base
     ? route.continue():route.fulfill({contentType:'text/javascript',body:''}))
 });
 assert.equal(verification.result,'no_issues_observed',JSON.stringify(verification));
 assert.equal(verification.steps[3].loaders.length,5);
 console.log('WordPress scanner verified all six phases against the exported PLATFORM.json');
 await page.goto(base+'/');await page.getByRole('button',{name:'דחיית הכול',exact:true}).click();await page.getByRole('button',{name:'הגדרות עוגיות',exact:true}).click();await page.getByRole('button',{name:'דחיית הכול',exact:true}).waitFor();
 const style=await page.locator('.cc-root').evaluate(el=>getComputedStyle(el).getPropertyValue('--cc-bg').trim());assert.equal(style,'#152435');
 await page.screenshot({path:'test-results/wordpress-live.png',fullPage:false});
 await page.goto(base+'/wp-admin/options-general.php?page=wct-setup');assert.ok(await page.getByRole('link',{name:'בדיקה עם עורך דין',exact:true}).isVisible());
 await page.locator('input[type=checkbox][name=wct_banner_enabled]').uncheck();await page.getByRole('button',{name:'שמירת ההגדרה',exact:true}).click();
 await page.goto(base+'/');assert.equal(await page.locator('#wct-preferences').count(),0);assert.equal(await page.locator('script[src*="web-compliance/"]').count(),0);
 const anonymous=await browser.newPage();await anonymous.goto(base+'/wp-admin/options-general.php?page=wct-setup');assert.match(anonymous.url(),/wp-login.php/);
 console.log('WordPress: uploaded generated ZIP, activated, rendered chosen theme, reopened preferences, lawyer link, disabled all plugin assets, anonymous admin access blocked');
 }finally{await browser.close();}}
main().catch(error=>{console.error(error);process.exitCode=1;});

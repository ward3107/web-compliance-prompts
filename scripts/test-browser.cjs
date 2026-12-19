// Real-browser checks with synthetic trackers; no production accounts or requests.
const { chromium, firefox, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { scanPage } = require('./scan-consent.cjs');
const { verifyConsent } = require('./verify-consent.cjs');
const { openStudio } = require('./scan-studio.cjs');
const { scanAccessibility } = require('./scan-accessibility.cjs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const root = path.resolve(__dirname, '..');
const out = path.resolve(process.env.BROWSER_REPORT_DIR || path.join(root, 'test-results'));
fs.mkdirSync(out, { recursive: true });
const assets = {
  '/': ['tests/browser-fixture.html', 'text/html'],
  '/cookie-consent.js': ['widgets/cookie-consent/cookie-consent.js', 'text/javascript'],
  '/cookie-consent.css': ['widgets/cookie-consent/cookie-consent.css', 'text/css'],
  '/site/': ['docs/site/demo.html', 'text/html'],
  '/site/site.css': ['docs/site/site.css', 'text/css'],
  '/site/site.js': ['docs/site/site.js', 'text/javascript'],
  '/site/privacy.html': ['docs/site/privacy.html', 'text/html'],
  '/site/cookie-consent.js': ['widgets/cookie-consent/cookie-consent.js', 'text/javascript'],
  '/site/cookie-consent.css': ['widgets/cookie-consent/cookie-consent.css', 'text/css'],
};
const checkoutWrites = [];
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (pathname === '/audit-test') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<!doctype html><html lang=en><title>Private test</title><style>button{width:16px;height:16px;padding:0}</style><main><h1>Page heading</h1>' +
      '<button class="private"> </button><button></button><img id="secret" src="data:,">' +
      '<script>if (location.search === "?move") setTimeout(() => location.replace("/"), 150)</script></main></html>');
    return;
  }
  if (pathname === '/inventory-example') {
    res.writeHead(200, { 'Content-Type': 'text/html', 'Set-Cookie': '_ga_PRIVATE=COOKIE_VALUE; Path=/; HttpOnly' });
    res.end('<!doctype html><title>Inventory example</title>');
    return;
  }
  if (pathname.startsWith('/checkout-write/')) {
    checkoutWrites.push(pathname);
    res.writeHead(204).end();
    return;
  }
  if (pathname === '/empty-installation' || pathname === '/test-checkout') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    const code = require('../docs/site/install-kit.js').script({ language: 'en', brandColor: '#117733', privacyPolicyUrl: '/privacy' });
    const writes = pathname === '/test-checkout' ? `
      navigator.sendBeacon('/checkout-write/initial', 'test');
      addEventListener('beforeunload', () => navigator.sendBeacon('/checkout-write/leave', 'test'));
      addEventListener('pagehide', () => {
        navigator.sendBeacon('/checkout-write/beacon', 'test');
        fetch('/checkout-write/late', { method: 'POST', keepalive: true, body: 'test' }).catch(() => {});
      });` : '';
    res.end('<!doctype html><body><script src="/cookie-consent.js"></script><script>' + code + '</script><script>' + writes + '</script></body>');
    return;
  }
  if (pathname === '/analytics.js' || pathname === '/marketing.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    res.end(`export function start(signal) {
      const send = () => fetch('${pathname.slice(0, -3)}-event', { signal }).catch(() => {});
      window.addEventListener('test-activity', send, { signal });
      send();
    }`);
    return;
  }
  if (pathname.endsWith('-event')) { res.writeHead(204); res.end(); return; }
  const asset = assets[pathname];
  if (!asset) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': asset[1] + '; charset=utf-8' });
  res.end(fs.readFileSync(path.join(root, asset[0])));
});
const results = [];
async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
      const browser = await engine.launch({ headless: true });
      try {
        async function scenario(label, run, { gpc = false, viewport = { width: 1280, height: 800 } } = {}) {
          const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
          await context.addInitScript(value => Object.defineProperty(navigator, 'globalPrivacyControl', { value, configurable: true }), gpc);
          const page = await context.newPage();
          const events = [], errors = [];
          page.on('request', request => { if (request.url().endsWith('-event')) events.push(request.url().split('/').pop()); });
          page.on('pageerror', error => errors.push(error.message));
          try {
            await run(page, events);
            assert.deepEqual(errors, [], 'no page errors');
            results.push({ engine: name, scenario: label, passed: true });
            console.log(`PASS ${name}: ${label}`);
          } catch (error) {
            results.push({ engine: name, scenario: label, passed: false, error: error.message });
            await page.screenshot({ path: path.join(out, `${name}-${label.replace(/[^a-z0-9]+/gi, '-')}-failure.png`), fullPage: true });
            throw error;
          } finally { await context.close(); }
        }
        await require('./test-integrations.cjs')(scenario, base);
        await require('./test-verification.cjs')(scenario, browser, base);
        await scenario('checkout writes stay blocked during navigation and browser teardown', async () => {
          // Check the real server. Browser shutdown can bypass request interceptors.
          const report = await verifyConsent(browser, base + '/empty-installation', {
            advanced: true, checkout: '/test-checkout', observationMs: 150
          });
          assert.equal(report.stopped, null);
          assert.equal(report.steps.filter(s => s.page === 'checkout').length, 6);
          assert.deepEqual(checkoutWrites, []);
        });
        if (name === 'chromium') {
          await scenario('accessibility checks reject navigation and keep element paths out of saved reports', async () => {
            const count = browser.contexts().length;
            await assert.rejects(scanAccessibility(browser, base + '/audit-test?move'), /Page changed/);
            assert.equal(browser.contexts().length, count);
            const studio = await openStudio(browser);
            try {
              const at = selector => studio.locator(selector);
              await at('#view-accessibility').click();
              await at('#audit-target').fill('file:///private');
              await at('#audit-run').click();
              assert.equal(await at('#audit-status').getAttribute('data-error'), 'true');
              await at('#audit-target').fill(base + '/audit-test?token=secret');
              await at('#audit-run').click();
              await at('#audit-result[data-source=local]').waitFor();
              // Both adjacent buttons lack names and have undersized targets.
              assert.equal(await at('#audit-count').innerText(), '5');
              assert.equal(await at('#audit-types').innerText(), '3');
              assert.match(await at('#audit-scope').innerText(), /1280 × 800/);
              assert.match(await at('#audit-findings').textContent(), /:nth-child/);
              await studio.evaluate(() => {
                window.showSaveFilePicker = async () => ({ createWritable: async () => ({
                  async write(blob) { window.savedAudit = await blob.text(); }, async close() {}
                }) });
              });
              await at('#audit-save').click();
              await studio.waitForFunction(() => window.savedAudit);
              const json = await studio.evaluate(() => window.savedAudit);
              assert.doesNotMatch(json, /secret|private|127\.0\.0\.1|nth-child|"html"|"target"/i);
              assert.equal(JSON.parse(json).violations.find(v => v.id === 'button-name').count, 2);
              assert.equal(JSON.parse(json).violations.find(v => v.id === 'target-size').count, 2);
              await studio.emulateMedia({ media: 'print' });
              assert.equal(await at('#audit-form').isVisible(), false);
              assert.equal(await at('#audit-findings details').first().isVisible(), false);
              await studio.emulateMedia({ media: 'screen' });
              await at('#audit-form [value=narrow]').check();
              assert.equal(await at('#audit-result').isVisible(), false);
              assert.equal(await at('#audit-save').isVisible(), false);
              await at('#audit-target').fill(base + '/missing');
              await at('#audit-run').click();
              await at('#audit-status[data-error=true]').waitFor();
              assert.equal(await at('#audit-result').isVisible(), false);
            } finally { await studio.context().close(); }
          });
          await scenario('desktop scanner validates addresses and isolates visitor pages', async () => {
            const studio = await openStudio(browser);
            try {
              await studio.locator('#target').fill('file:///private');
              await studio.locator('#run').click();
              assert.equal(await studio.locator('#status').getAttribute('data-error'), 'true');
              await studio.locator('#target').fill(base + '/?value=private');
              await studio.locator('#run').click();
              await studio.locator('#report[data-mode=local]').waitFor();
              assert.equal(await studio.locator('#banner').textContent(), 'Visible');
              assert.equal(await studio.locator('#cookies').textContent(), '0');
              assert.equal(await studio.locator('#inventory-current').isVisible(), false);
              assert.doesNotMatch(await studio.locator('#report').innerText(), /private/);
              assert.equal(await studio.evaluate(() => typeof window.showSaveFilePicker), 'function');
              // Capture the exact bytes passed to the OS without opening a native dialog.
              await studio.evaluate(() => {
                window.showSaveFilePicker = async () => ({
                  createWritable: async () => ({
                    async write(blob) { window.savedReport = await blob.text(); },
                    async close() {}
                  })
                });
              });
              await studio.locator('#save').click();
              await studio.waitForFunction(() => window.savedReport);
              const saved = await studio.evaluate(() => window.savedReport);
              assert.equal(JSON.parse(saved).widgetVisible, true);
              assert.doesNotMatch(saved, /private|127\.0\.0\.1/);
              await studio.locator('#client-current').click();
              assert.equal(await studio.locator('#insight-source').innerText(), 'Local scan');
              assert.match(await studio.locator('#insight-scope').innerText(), /First visit/);
              assert.doesNotMatch(await studio.locator('#insights').textContent(), /private|127\.0\.0\.1/);
              await studio.locator('#view-single').click();
              await studio.locator('#run').click();
              await studio.locator('#report[data-mode=local]').waitFor();
              await studio.locator('#compare-current').click();
              assert.match(await studio.locator('#before-info').innerText(), /Previous scan/);
              assert.match(await studio.locator('#after-info').innerText(), /Current report/);
              await studio.locator('#same-site').check();
              await studio.locator('#make-report').click();
              await studio.locator('#client-save').click();
              await studio.waitForFunction(() => window.savedReport.startsWith('<!doctype html>'));
              const comparison = await studio.evaluate(() => window.savedReport);
              assert.match(comparison, /First visit/);
              assert.doesNotMatch(comparison, /private|127\.0\.0\.1|<script/i);
              await studio.evaluate(() => { window.savedReport = '{}'; });
              await studio.locator('#view-single').click();
              await studio.locator('#target').fill(base + '/inventory-example');
              await studio.locator('#collect-cookies').check();
              await studio.locator('#run').click();
              await studio.locator('#inventory-current').waitFor();
              await studio.locator('#save').click();
              await studio.waitForFunction(() => JSON.parse(window.savedReport).totalCookies === 1);
              assert.doesNotMatch(await studio.evaluate(() => window.savedReport), /_ga_PRIVATE|COOKIE_VALUE/);
              await studio.locator('#inventory-current').click();
              await studio.locator('.apply-suggestion').click();
              assert.equal(await studio.locator('#cookie-label').inputValue(), '_ga_*');
              await studio.locator('#inventory-save').click();
              await studio.waitForFunction(() => JSON.parse(window.savedReport).cookies?.length === 1);
              const inventory = await studio.evaluate(() => window.savedReport);
              assert.match(inventory, /_ga_PRIVATE/);
              assert.doesNotMatch(inventory, /COOKIE_VALUE|127\.0\.0\.1/);
              await studio.evaluate(() => { window.savedReport = '{}'; });
              await studio.locator('#view-single').click();
              // The example has no widget. A stopped interactive run must discard the collected names.
              await studio.locator('#verify').check();
              await studio.locator('#run').click();
              await studio.locator('#inventory-current').click();
              assert.equal(await studio.locator('#inventory-warning').isVisible(), true);
              assert.equal(await studio.locator('#inventory-total').innerText(), '0');
              assert.equal(await studio.locator('#inventory-save').isDisabled(), true);
              await studio.locator('#view-single').click();
              await studio.locator('#target').fill(base + '/empty-installation?value=private');
              assert.equal(await studio.locator('#collect-cookies').isChecked(), false);
              await studio.locator('#view-pair').click();
              assert.equal(await studio.locator('#client-save').isVisible(), false);
              assert.equal(await studio.locator('#same-site').isChecked(), false);
              assert.match(await studio.locator('#before-info').innerText(), /No report/);
              await studio.locator('#view-single').click();
              assert.equal(await studio.locator('#verify').isChecked(), false);
              await studio.locator('#verify').check();
              await studio.locator('#advanced').check();
              await studio.locator('#pages').fill('/shop\n/cart');
              await studio.locator('#checkout').fill('https://other.invalid/payment');
              await studio.locator('#run').click();
              await studio.locator('#status[data-error=true]').waitFor();
              assert.match(await studio.locator('#status').innerText(), /distinct paths/);
              await studio.locator('#advanced').uncheck();
              const attach = data => studio.locator('#manifest').setInputFiles({ name: 'PLATFORM.json',
                mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
              await attach({configured_trackers:['bad']});
              await studio.locator('#run').click();
              await studio.locator('#status[data-error=true]').waitFor();
              await attach({format:'web-compliance-platform-route',version:1,delivery:'files',configured_trackers:['meta'],private:'secret'});
              await studio.locator('#run').click();
              await studio.locator('#report[data-mode=local]').waitFor({timeout:45000});
              assert.equal(await studio.locator('.stage').count(), 6);
              assert.match(await studio.locator('.issues').textContent(), /Loader not seen.*Meta Pixel/);
              await studio.locator('[data-ui-language=he]').click();
              assert.match(await studio.locator('#flow').innerText(), /לאחר ביטול הסכמה/);
              await studio.setViewportSize({width:1280,height:900});
              await studio.evaluate(axe);
              const audit = await studio.evaluate(() => axe.run(document, {runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));
              assert.deepEqual(audit.violations.map(v => [v.id,v.nodes.map(n => n.failureSummary)]), []);
              await studio.screenshot({path:path.join(out,'verification-desktop.png'),fullPage:true});
              await studio.setViewportSize({width:340,height:740});
              assert.ok(await studio.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
              await studio.screenshot({path:path.join(out,'verification-mobile.png'),fullPage:true});
              await studio.locator('#save').click();
              await studio.waitForFunction(() => JSON.parse(window.savedReport).schema === 2);
              const full = await studio.evaluate(() => window.savedReport);
              assert.deepEqual(JSON.parse(full).steps[3].issues, ['missing/meta']);
              assert.doesNotMatch(full, /private|secret|127\.0\.0\.1/);
              await studio.locator('#target').fill(base + '/missing');
              assert.equal(await studio.locator('#verify').isChecked(), false);
              assert.equal(await studio.locator('#findings').isVisible(), false);
              await studio.locator('#run').click();
              await studio.locator('#status[data-error=true]').waitFor();
              assert.equal(await studio.locator('#save').isVisible(), false);
            } finally { await studio.context().close(); }
          });
          await scenario('scan reports visible banner and no matching trackers', async page => {
            const report = await scanPage(page, base, 150);
            assert.equal(report.widgetVisible, true);
            assert.deepEqual(report.matches, []);
            await assert.rejects(scanPage(page, base + '/missing', 0), /Page unavailable/);
          });
          await scenario('scan identifies simulated tracking without exposing private data', async page => {
            await page.route('**/*', route => {
              if (route.request().url().startsWith(base + '/')) {
                return route.fulfill({ contentType: 'text/html', body:
                  '<script>document.cookie="_ga_PRIVATE=secret";document.cookie="session=secret"</script>' +
                  '<img src="https://www.facebook.com/tr/?id=secret">' });
              }
              return route.fulfill({ status: 204 });
            });
            const report = await scanPage(page, base + '/private?token=secret', 150);
            assert.equal(report.result, 'review_required');
            assert.equal(report.totalCookies, 2);
            assert.equal(report.widgetVisible, false);
            assert.deepEqual(report.matches, [
              { provider: 'Google Analytics', requests: 0, cookies: 1 },
              { provider: 'Meta Pixel', requests: 1, cookies: 0 }
            ]);
            assert.doesNotMatch(JSON.stringify(report), /private|secret|_ga|session/i);
          });
        }
        await scenario('opt-in tracking, reject, accept and withdrawal', async (page, events) => {
          await page.goto(base);
          await page.waitForTimeout(150);
          assert.deepEqual(events, [], 'no synthetic trackers before consent');
          await page.locator('[data-cc="reject"]').click();
          await page.reload();
          assert.equal(await page.locator('.cc-root').count(), 0);
          assert.deepEqual(events, [], 'saved rejection sends no trackers');
          await page.locator('#settings').click();
          await page.locator('[data-cc="accept"]').click();
          await page.waitForTimeout(150);
          assert.ok(events.includes('analytics-event') && events.includes('marketing-event'));
          await page.locator('#settings').click();
          await page.locator('[data-cc="reject"]').click();
          events.length = 0;
          await page.reload();
          await page.waitForTimeout(150);
          assert.deepEqual(events, [], 'withdrawal blocks trackers on next visit');
        });
        await scenario('category script gating and cross-tab withdrawal', async (page, events) => {
          const scripts = [];
          page.on('request', request => {
            if (/\/(analytics|marketing)\.js$/.test(request.url())) scripts.push(request.url().split('/').pop());
          });
          await page.goto(base);
          const other = await page.context().newPage();
          await other.goto(base);
          assert.deepEqual(scripts, []);
          await other.locator('[data-cc=toggle]').click();
          await other.locator('#cc-analytics').check();
          await Promise.all([page.waitForRequest('**/analytics-event'), other.locator('[data-cc=save]').click()]);
          assert.deepEqual(scripts, ['analytics.js']);
          assert.deepEqual(events, ['analytics-event']);
          assert.equal(await page.locator('.cc-root').count(), 0);
          await page.locator('#settings').click();
          await other.locator('#settings').click();
          await other.locator('[data-cc=reject]').click();
          await page.waitForFunction(() => changes.length === 3 && !changes.at(-1).analytics);
          assert.equal(await page.locator('.cc-root').count(), 0, 'close stale settings');
          await page.evaluate(() => window.dispatchEvent(new Event('test-activity')));
          await page.waitForTimeout(150);
          assert.deepEqual(events, ['analytics-event'], 'no events after withdrawal without reloading');
          await other.evaluate(() => localStorage.clear());
          await page.locator('[data-cc=accept]').waitFor();
          await Promise.all([page.waitForRequest('**/analytics-event'), page.waitForRequest('**/marketing-event'),
            page.locator('[data-cc=accept]').click()]);
          assert.deepEqual(scripts, ['analytics.js', 'marketing.js']);
          assert.deepEqual(events.sort(), ['analytics-event', 'analytics-event', 'marketing-event']);
        });
        await scenario('grant expires in an open tab', async (page, events) => {
          await page.goto(base);
          await Promise.all([page.waitForRequest('**/analytics-event'), page.evaluate(() => {
            localStorage.setItem('cc_consent_v1', JSON.stringify({
              version: '1.0', region: 'eu', expires: Date.now() + 1000, analytics: true, marketing: false
            }));
            CookieConsent.init({ region: 'eu' });
          })]);
          await page.locator('[data-cc=accept]').waitFor({ timeout: 5000 });
          await page.evaluate(() => window.dispatchEvent(new Event('test-activity')));
          await page.waitForTimeout(150);
          assert.deepEqual(events, ['analytics-event']);
        });
        await scenario('GPC overrides saved marketing and persists opt-out', async (page, events) => {
          await page.goto(`${base}/?region=us-ca`);
          assert.ok(!events.includes('marketing-event'));
          await page.evaluate(() => localStorage.setItem('cc_consent_v1', JSON.stringify({ version: '1.0', region: 'us-ca', expires: Date.now() + 60000, analytics: true, marketing: true })));
          events.length = 0;
          await page.reload();
          await page.waitForTimeout(150);
          assert.ok(!events.includes('marketing-event'), 'saved grant cannot override GPC');
          await page.locator('#settings').click();
          assert.equal(await page.locator('#cc-marketing').isDisabled(), true);
          await page.locator('[data-cc="optout"]').click();
          assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('cc_consent_v1')).marketing), false);
        }, { gpc: true });
        await scenario('region change requires a new opt-in choice', async (page, events) => {
          // Wait for both dynamic imports on the opt-out page. Late requests
          // from that page must not get counted against the next EU visit.
          await Promise.all([
            page.waitForRequest('**/analytics-event'),
            page.waitForRequest('**/marketing-event'),
            page.goto(`${base}/?region=us-ca`)
          ]);
          await page.evaluate(() => localStorage.setItem('cc_consent_v1', JSON.stringify({ version: '1.0', region: 'us-ca', expires: Date.now() + 60000, analytics: true, marketing: true })));
          events.length = 0;
          await page.goto(`${base}/?region=eu`);
          await page.waitForTimeout(150);
          assert.deepEqual(events, []);
          assert.equal(await page.locator('[data-cc="reject"]').count(), 1);
        });
        await scenario('UK analytics exemption is explicit', async (page, events) => {
          await page.goto(`${base}/?region=uk`);
          await page.waitForTimeout(150);
          assert.deepEqual(events, []);
          await page.goto(`${base}/?region=uk&ukExempt=true`);
          await page.waitForTimeout(150);
          assert.deepEqual(events, ['analytics-event']);
        });
        await scenario('page language and custom tool descriptions', async page => {
          await page.goto(base);
          await page.evaluate(() => {
            document.documentElement.lang = 'he';
            CookieConsent.init({ region: 'eu', language: 'auto', categoryDescriptions: { he: { analytics: 'Example provider - no Google Analytics assumption' } } });
          });
          assert.equal(await page.locator('.cc-root').getAttribute('lang'), 'he');
          await page.locator('[data-cc="toggle"]').click();
          assert.ok((await page.locator('#cc-panel').innerText()).includes('Example provider'));
        });
        await scenario('public demo mobile and desktop', async page => {
          await page.goto(`${base}/site/`);
          await page.evaluate(axe);
          let audit = await page.evaluate(() => axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } }));
          assert.deepEqual(audit.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.failureSummary) })), []);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
          await page.screenshot({ path: path.join(out, `${name}-demo-mobile.png`), fullPage: true });
          await page.locator('#language').selectOption('he');
          await page.locator('#try').click();
          assert.equal(await page.locator('.cc-root').getAttribute('dir'), 'rtl');
          await page.locator('[data-cc="reject"]').click();
          await page.locator('#reset').click();
          assert.equal(await page.evaluate(() => localStorage.getItem('cc_consent_v1')), null);
          await page.setViewportSize({ width: 1280, height: 900 });
          await page.screenshot({ path: path.join(out, `${name}-demo-desktop.png`), fullPage: true });
        }, { viewport: { width: 320, height: 700 } });
        for (const language of ['en', 'he', 'ar', 'ru']) {
          await scenario(`${language} mobile keyboard and accessibility`, async page => {
            await page.goto(`${base}/?language=${language}`);
            assert.equal(await page.locator('.cc-root').getAttribute('dir'), ['he', 'ar'].includes(language) ? 'rtl' : 'ltr');
            assert.equal(await page.locator('.cc-root').getAttribute('lang'), language);
            await page.locator('[data-cc="toggle"]').focus();
            await page.keyboard.press('Enter');
            assert.equal(await page.locator('#cc-analytics').evaluate(el => el === document.activeElement), true);
            await page.keyboard.press('Space');
            assert.equal(await page.locator('#cc-analytics').isChecked(), true);
            await page.keyboard.press('Escape');
            assert.equal(await page.locator('#cc-panel').isVisible(), false);
            assert.equal(await page.locator('[data-cc="toggle"]').evaluate(el => el === document.activeElement), true);
            await page.keyboard.press('Enter');
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
            await page.evaluate(axe);
            const audit = await page.evaluate(() => axe.run('.cc-root', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } }));
            assert.deepEqual(audit.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.failureSummary) })), [], 'automated accessibility checks');
            const save = page.locator('.cc-save');
            await save.focus();
            // Firefox may paint the focus-triggered scroll on the next frame.
            await page.waitForFunction(() => {
              const box = document.querySelector('.cc-save').getBoundingClientRect();
              return box.top >= 0 && box.bottom <= innerHeight + 1;
            }, null, { timeout: 2000 });
            const box = await save.boundingBox();
            assert.ok(box.y >= 0 && box.y + box.height <= 568 + 1, 'save button remains reachable in short viewport');
            await page.screenshot({ path: path.join(out, `${name}-${language}-mobile.png`) });
          }, { viewport: { width: 320, height: 568 } });
        }
      } finally { await browser.close(); }
    }
  } finally {
    server.close();
    fs.writeFileSync(path.join(out, 'browser-report.json'), JSON.stringify({ syntheticTrackers: true, results }, null, 2));
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });

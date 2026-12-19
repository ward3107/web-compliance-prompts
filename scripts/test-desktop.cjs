// Run inside the extracted package using only its bundled runtime.
'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const { startDesktop } = require('./app/scripts/desktop-scanner.cjs');

async function test() {
  const server = http.createServer((req, res) => {
    if (req.url.startsWith('/accessibility')) {
      res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Security-Policy': "script-src 'none'" });
      res.end('<!doctype html><html lang="en"><title>Private page</title><main><h1>Example</h1>' +
        '<button id="sensitive-id"></button><img src="data:,"></main></html>');
      return;
    }
    if (req.url === '/cookie-consent.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      res.end(fs.readFileSync('widget.js'));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html', 'Set-Cookie': 'shop_session=PRIVATE_VALUE; Path=/; HttpOnly' });
    res.end('<!doctype html><body><script src="/cookie-consent.js"></script>' +
      '<button type="button" class="wct-preferences" id="wct-preferences">Preferences</button>' +
      '<script>CookieConsent.init({language:"en",privacyPolicyUrl:"/privacy"});' +
      'document.querySelector("#wct-preferences").onclick=()=>CookieConsent.show()</script>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const { browser, page } = await startDesktop(true);
    try {
      await page.locator('#target').fill('http://127.0.0.1:' + server.address().port + '/');
      await page.locator('#verify').check();
      await page.locator('#advanced').check();
      await page.locator('#pages').fill('/shop');
      await page.locator('#checkout').fill('/test-checkout');
      assert.equal(await page.locator('#collect-cookies').isChecked(), false);
      await page.locator('#collect-cookies').check();
      await page.locator('#run').click();
      await page.locator('#progress').waitFor();
      await page.locator('#report[data-mode=local]').waitFor({ timeout: 145000 });
      assert.equal(await page.locator('.stage').count(), 25);
      assert.equal(await page.locator('.warning, .issues').count(), 0);
      assert.match(await page.locator('#result').innerText(), /No issues observed/);
      await page.locator('[data-ui-language=he]').click();
      assert.match(await page.locator('#flow').innerText(), /תשלום · אישור הכול עם GPC/);
      assert.doesNotMatch(await page.locator('#report').innerText(), /127\.0\.0\.1|test-checkout|shop_session|PRIVATE_VALUE/);
      await page.locator('#inventory-current').click();
      await page.locator('#library-count:not(:empty)').waitFor({ state: 'attached' });
      assert.equal(await page.locator('#inventory-total').innerText(), '1');
      assert.equal(await page.locator('#inventory-selected').innerText(), 'shop_session');
      assert.equal(await page.locator('#inventory-remove').isVisible(), false);
      assert.doesNotMatch(await page.locator('#inventory-view').textContent(), /127\.0\.0\.1|test-checkout|PRIVATE_VALUE/);
      await page.locator('#view-accessibility').click();
      await page.locator('#audit-target').fill('http://127.0.0.1:' + server.address().port + '/accessibility?token=secret');
      await page.locator('#audit-form [value=narrow]').check();
      await page.locator('#audit-run').click();
      await page.locator('#audit-result[data-source=local]').waitFor();
      assert.match(await page.locator('#audit-scope').innerText(), /390 × 844/);
      assert.match(await page.locator('#audit-findings').textContent(), /button-name/);
      assert.match(await page.locator('#audit-findings').textContent(), /image-alt/);
      assert.doesNotMatch(await page.locator('#audit-result').textContent(), /secret|sensitive-id|127\.0\.0\.1|Private page/);
      await page.locator('#audit-findings summary').first().click();
      assert.match(await page.locator('#audit-findings code').first().innerText(), /^:root > :nth-child/);
      await page.locator('#view-inventory').click();
      assert.equal(await page.locator('#inventory-selected').innerText(), 'shop_session');
      await page.locator('#view-single').click();
      await page.locator('#client-current').click();
      assert.equal(await page.locator('#insight-source').innerText(), 'סריקה מקומית');
      assert.equal(await page.locator('#insight-steps .step').count(), 25);
      assert.equal(await page.locator('#insight-bars .column').count(), 6);
      assert.doesNotMatch(await page.locator('#insights').textContent(), /127\.0\.0\.1|test-checkout|shop_session|PRIVATE_VALUE/);
      await page.locator('#insight-compare').click();
      const before = await page.evaluate(() => ScanReport.flowReport({ schema: 3, phase: 'consent_flow',
        pages: 1, checkout: true, expected: null, stopped: null, observationMs: 3000,
        steps: ScanReport.plan(1, true).map((s, i) => ({ ...s, loaders: [], totalCookies: 0, widgetVisible: false,
          matches: i === 1 ? [{ provider: 'Meta Pixel', requests: 1, cookies: 0, retained: 0 }] : [] })) }));
      await page.locator('#before-file').setInputFiles({ name: 'before.json', mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(before)) });
      await page.locator('#same-site').check();
      await page.locator('#make-report').click();
      await page.locator('#client-save').waitFor();
      assert.equal(await page.locator('.absent dd').innerText(), '1');
      assert.equal(await page.locator('.sheet table').last().locator('tbody tr').count(), 25);
      assert.doesNotMatch(await page.locator('.sheet').innerText(), /127\.0\.0\.1|test-checkout|before\.json|shop_session|PRIVATE_VALUE/);
      console.log('PASS portable scanner, private inventory, accessibility check, 25 steps and Hebrew client comparison');
    } finally {
      await browser.close();
    }
  } finally {
    server.close();
  }
}
test().catch(error => { console.error(error); process.exitCode = 1; });

// Run inside the extracted package using only its bundled runtime.
'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const { startDesktop } = require('./app/scripts/desktop-scanner.cjs');

async function test() {
  const server = http.createServer((req, res) => {
    if (req.url === '/cookie-consent.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      res.end(fs.readFileSync('widget.js'));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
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
      await page.locator('#run').click();
      await page.locator('#progress').waitFor();
      await page.locator('#report[data-mode=local]').waitFor({ timeout: 145000 });
      assert.equal(await page.locator('.stage').count(), 25);
      assert.equal(await page.locator('.warning, .issues').count(), 0);
      assert.match(await page.locator('#result').innerText(), /No issues observed/);
      await page.locator('[data-ui-language=he]').click();
      assert.match(await page.locator('#flow').innerText(), /תשלום · אישור הכול עם GPC/);
      assert.doesNotMatch(await page.locator('#report').innerText(), /127\.0\.0\.1|test-checkout/);
      console.log('PASS portable scanner, isolated visitor, 25 steps and Hebrew report');
    } finally {
      await browser.close();
    }
  } finally {
    server.close();
  }
}
test().catch(error => { console.error(error); process.exitCode = 1; });

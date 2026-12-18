// Shared by the hosted scanner and the extracted offline kit.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

module.exports = async function testComparison(page, sample, advanced, axe) {
  const at = selector => page.locator(selector);
  const click = selector => at(selector).click();
  const upload = async (side, data) => {
    await at('#' + side + '-file').setInputFiles({ name: 'private-filename.json', mimeType: 'application/json',
      buffer: Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data)) });
    await page.waitForFunction(() => !document.querySelector('#make-report').disabled);
  };
  const verify = async () => {
    await at('#same-site').check();
    await click('#make-report');
  };
  const blocked = async pattern => {
    assert.equal(await at('#client-exports').isVisible(), false);
    assert.match(await at('#compare-status').innerText(), pattern);
  };

  // The current imported six-step report is preselected as the second scan.
  await click('#compare-current');
  assert.match(await at('#after-info').innerText(), /דוח נוכחי/);
  await click('#make-report');
  await blocked(/בחרו דוח/);
  await upload('before', advanced);
  await verify();
  await blocked(/מצב בדיקה/);
  const before = structuredClone(sample);
  before.target = 'https://private.invalid/account';
  before.steps[1].matches[0].requests = 3;
  before.steps[4].matches = [{ provider: 'Microsoft Clarity', requests: 1, cookies: 0, retained: 0 }];
  before.steps[4].issues = ['secret'];
  await upload('before', before);
  assert.equal(await at('#same-site').isChecked(), false);
  await click('#make-report');
  await blocked(/אשרו/);
  await click('#client-details summary');
  const project = 'Demo <img src=x onerror=alert(1)> & מבחן';
  await at('#project-name').fill(project);
  await at('#before-date').fill('2026-03-02');
  await at('#after-date').fill('2026-03-01');
  await verify();
  await blocked(/תאריכים/);
  await at('#before-date').fill('2026-02-01');
  await verify();
  assert.deepEqual(await at('.tally dd').allTextContents(), ['0', '1', '1']);
  assert.deepEqual(await at('.sheet table').first().locator('td').allTextContents(), ['3', '1', '1', '0']);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.evaluate(axe);
  const audit = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag',
    values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } }));
  assert.deepEqual(audit.violations.map(v => [v.id, v.nodes.map(n => n.failureSummary)]), []);

  await page.emulateMedia({ media: 'print' });
  assert.equal(await at('#compare-controls, #client-exports, #single-view, .views').filter({ visible: true }).count(), 0);
  assert.equal(await at('.sheet').isVisible(), true);
  await page.emulateMedia({ media: 'screen' });
  const download = page.waitForEvent('download');
  await click('#client-save');
  const file = await download;
  assert.equal(file.suggestedFilename(), 'consent-comparison.html');
  const html = fs.readFileSync(await file.path(), 'utf8');
  assert.doesNotMatch(html, /private|secret|<script|<img|<form|<iframe|https?:|consent_flow/i);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /2026-02-01/);
  assert.match(html, /כבר לא נצפו/);
  assert.deepEqual(await page.evaluate(text => {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    return [doc.documentElement.lang, doc.dir, doc.querySelector('.project').textContent,
      doc.querySelectorAll('script,img,iframe,form,a,link').length];
  }, html), ['he', 'rtl', project, 0]);

  await click('[data-ui-language=en]');
  assert.match(await at('.sheet').innerText(), /Still observed/);
  assert.equal(await at('.project').innerText(), project);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await click('#swap');
  assert.equal(await at('#client-save').isVisible(), false);
  assert.equal(await at('#same-site').isChecked(), false);
  assert.equal(await at('#after-date').inputValue(), '2026-02-01');
  await at('#before-date').fill('');
  await verify();
  assert.deepEqual(await at('.tally dd').allTextContents(), ['1', '1', '0']);
  await at('#same-site').uncheck();
  assert.equal(await at('#client-save').isVisible(), false);
  await verify();
  // The JSON itself is valid. Only the size limit should reject this upload.
  await upload('after', Buffer.from(JSON.stringify(sample).padEnd(262145)));
  await blocked(/valid scanner JSON/);
  assert.equal(await at('.sheet').count(), 0);
  await click('#clear-pair');
  assert.equal(await at('#project-name').inputValue(), '');
  assert.equal(await at('#client-save').isVisible(), false);
  assert.match(await at('.sample').innerText(), /Example comparison/);
  await upload('before', advanced);
  await upload('after', advanced);
  await verify();
  assert.deepEqual(await at('.tally dd').allTextContents(), ['0', '0', '0']);
  assert.equal(await at('.sheet tbody tr').count(), 25);
  assert.match(await at('.sheet').innerText(), /Checkout/);
  await click('#view-single');
  await click('[data-ui-language=he]');
};

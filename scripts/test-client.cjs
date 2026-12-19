// Exercise the same client view in the hosted studio and the offline download.
'use strict';
const assert = require('node:assert/strict');

module.exports = async function testClient(page, url, first, sample, advanced, axe) {
  const at = selector => page.locator(selector);
  const click = selector => at(selector).click();
  const upload = async data => {
    const chooser = page.waitForEvent('filechooser');
    await click('#insight-open');
    await (await chooser).setFiles({
      name: 'private-filename.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data))
    });
    await page.waitForFunction(() => !document.getElementById('view-client').disabled);
  };
  const audit = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const violations = await page.evaluate(async () => (await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }
    })).violations.map(v => [v.id, v.nodes.map(n => n.target)]));
    assert.deepEqual(violations, []);
  };

  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(url);
  await page.evaluate(axe);
  assert.equal(await at('html').getAttribute('dir'), 'rtl');
  assert.equal(await at('#view-client').getAttribute('aria-pressed'), 'true');
  assert.equal(await at('#insight-source').innerText(), 'דוח לדוגמה');
  assert.equal(await at('#insight-compare').isVisible(), false);
  assert.equal(await at('#insight-bars .alert').count(), 1);
  await audit();

  // The same provider can recur. Sum requests, keep peak cookies, and ignore untrusted metadata.
  await upload({ ...sample, url: 'private-address', steps: sample.steps.map(s => ({ ...s, raw: 'secret' })) });
  assert.equal(await at('#insight-source').innerText(), 'סריקה מקובץ');
  assert.deepEqual(await at('#insights .figures b').allTextContents(), ['4', '13', '4']);
  assert.equal(await at('#insight-providers details').count(), 4);
  assert.equal(await at('[data-name="Meta Pixel"] .when').count(), 2);
  assert.equal(await at('#insight-steps .step').count(), 6);
  assert.doesNotMatch(await at('#insights').textContent(), /private|secret/);
  const project = 'Acme <img src=x> & שותפים';
  await at('#insight-project').fill(project);
  await at('#insight-tasks input').first().check();
  await click('#view-single');
  await click('#client-current');
  await click('[data-ui-language=en]');
  assert.equal(await at('#insight-tasks input').first().isChecked(), true);
  assert.match(await at('#insight-progress').innerText(), /^1 of /);
  assert.equal(await at('#insight-project').inputValue(), project);
  assert.doesNotMatch(page.url(), /Acme|private/);
  await audit();
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await page.emulateMedia({ media: 'print' });
  assert.equal(await at('#insight-printed-name').innerText(), project);
  assert.equal(await at('#insights img').count(), 0);
  assert.equal(await at('#insight-steps .step').last().isVisible(), true);
  assert.equal(await at('#insight-bars').isVisible(), true);
  assert.equal(await at('#insight-open').isVisible(), false);
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  assert.equal(await at('#insight-evidence').evaluate(el => el.open), false);
  await click('#insight-compare');
  assert.match(await at('#after-info').innerText(), /Current report/);
  await click('#view-client');

  await upload(advanced);
  assert.equal(await at('#insight-project').inputValue(), '');
  assert.equal(await at('#insight-tasks :checked').count(), 0);
  assert.equal(await at('#insight-bars .column').count(), 6);
  assert.equal(await at('#insight-steps .step').count(), 25);
  assert.match(await at('#insight-chart-note').innerText(), /Six busiest/);
  assert.match(await at('#insight-warning').innerText(), /Checkout/);
  assert.equal(await at('#insight-providers details').count(), 0);
  await upload({ ...first, totalCookies: 3 });
  assert.equal(await at('#insight-warning').isVisible(), true);
  assert.match(await at('#insight-tasks').innerText(), /unmatched cookies/);
  assert.equal(await at('#insight-steps .step').count(), 1);
  await upload({ ...sample, result: 'incomplete', stopped: 'widget_missing', steps: [] });
  assert.match(await at('#insight-warning').innerText(), /Incomplete scan/);
  assert.match(await at('#insight-verdict').innerText(), /No completed steps/);

  const missing = structuredClone(sample);
  missing.steps[3].loaders = [];
  await upload(missing);
  assert.match(await at('#insight-tasks').innerText(), /Loader not seen/);
  assert.equal(await at('#insight-bars .alert').count(), 2);
  await at('#insight-project').fill(project);
  await upload({ invalid: true });
  await at('#status[data-error=true]').waitFor();
  assert.equal(await at('#insights').isVisible(), false);
  assert.equal(await at('#insight-printed-name').textContent(), '');
  assert.equal(await at('#insight-providers').textContent(), '');
  await click('#view-client');
  await upload(first);
  await click('#insight-clear');
  assert.equal(await at('#empty').isVisible(), true);
  assert.equal(await at('#insight-steps').textContent(), '');
};

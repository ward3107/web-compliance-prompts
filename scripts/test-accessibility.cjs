'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const model = require('../docs/site/accessibility-report.js');

module.exports = async function testAccessibility(page, url, axe) {
  const at = selector => page.locator(selector);
  const upload = async data => {
    await at('#audit-file').setInputFiles({ name: 'secret.json', mimeType: 'application/json',
      buffer: Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data)) });
  };
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(url);
  await page.evaluate(axe);
  const checks = await page.evaluate(tags => window.axe.getRules(tags), model.tags);
  assert.equal(checks.length, Object.keys(model.rules).length);
  for (const rule of checks) {
    const expected = rule.tags.filter(tag => /^wcag\d{3,}$/.test(tag))
      .map(tag => [tag[4], tag[5], tag.slice(6)].join('.'));
    assert.equal(model.rules[rule.ruleId][0], expected.join(', '), rule.ruleId);
  }
  assert.equal(await at('#view-accessibility').getAttribute('aria-pressed'), 'true');
  assert.equal(await at('#audit-form').isVisible(), false);
  assert.equal(await at('#audit-source').innerText(), 'דוח לדוגמה');
  assert.equal(await at('#audit-save').isVisible(), false);
  assert.equal(await at('#audit-count').innerText(), '11');
  assert.equal(await at('#audit-findings .audit-rule').count(), 3);
  assert.equal(await at('#audit-review .audit-rule').count(), 1);
  await at('#audit-setup summary').first().click();
  assert.equal(await at('#audit-downloads a[download]').first().isVisible(), true);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const violations = await page.evaluate(async () => (await axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }
  })).violations.map(v => [v.id, v.nodes.map(n => n.target)]));
  assert.deepEqual(violations, []);
  const report = {
    format: model.format, engine: model.engine, version: 1, passed: 10, viewport: 'narrow',
    violations: [{ id: 'image-alt', count: 5, impact: 'critical', html: 'private', paths: ['secret'] }],
    incomplete: [{ id: 'label', count: 1 }], url: 'secret'
  };
  await upload(report);
  await at('#audit-result[data-source=imported]').waitFor();
  assert.equal(await at('#audit-count').innerText(), '5');
  assert.match(await at('#audit-scope').innerText(), /390 × 844/);
  assert.match(await at('#audit-findings').innerText(), /טקסט חלופי/);
  assert.doesNotMatch(await at('#audit-result').textContent(), /private|secret/);
  await at('#view-single').click();
  await at('#view-accessibility').click();
  await at('[data-ui-language=en]').click();
  assert.equal(await at('#audit-source').innerText(), 'Imported report');
  assert.match(await at('#audit-findings').innerText(), /meaningful images/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const saved = page.waitForEvent('download');
  await at('#audit-save').click();
  const json = await fs.readFile(await (await saved).path(), 'utf8');
  assert.deepEqual(JSON.parse(json), model.validate(report));
  await page.emulateMedia({ media: 'print' });
  assert.equal(await at('#audit-open').isVisible(), false);
  assert.equal(await at('#audit-setup').isVisible(), false);
  assert.equal(await at('#audit-review').isVisible(), true);
  assert.equal(await at('#audit-findings').isVisible(), true);
  await page.emulateMedia({ media: 'screen' });
  await upload({ ...report, violations: [] });
  await page.waitForFunction(() => document.getElementById('audit-verdict').textContent === 'Manual review needed');
  await upload({ ...report, violations: [], incomplete: [] });
  await page.waitForFunction(() => document.getElementById('audit-verdict').textContent === 'No automated findings');
  for (const invalid of [{ phase: 'before_choice' }, Buffer.alloc(65537)]) {
    await upload(invalid);
    await at('#audit-status[data-error=true]').waitFor();
    assert.equal(await at('#audit-result').isVisible(), false);
    assert.equal(await at('#audit-save').isVisible(), false);
    await at('#audit-example').click();
    assert.equal(await at('#audit-source').innerText(), 'Example report');
  }
  await at('#audit-clear').click();
  assert.equal(await at('#audit-result').isVisible(), false);
  assert.equal(await at('#audit-findings').textContent(), '');
};

// Exercise the same local workflow from the hosted studio and its offline ZIP.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');

module.exports = async function testInventory(page, url, axe) {
  const at = selector => page.locator(selector);
  const click = selector => at(selector).click();
  const download = async selector => {
    const [file] = await Promise.all([page.waitForEvent('download'), click(selector)]);
    return fs.readFile(await file.path(), 'utf8');
  };
  const open = buffer => at('#inventory-file').setInputFiles({
    name: 'private-inventory.json', mimeType: 'application/json', buffer
  });
  const audit = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const issues = await page.evaluate(async () => (await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }
    })).violations.map(v => [v.id, v.nodes.map(n => n.target)]));
    assert.deepEqual(issues, []);
  };
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(url);
  await page.evaluate(axe);
  await at('#library-results .reference-entry').first().waitFor();
  assert.equal(await at('#view-inventory').getAttribute('aria-pressed'), 'true');
  assert.equal(await at('html').getAttribute('dir'), 'rtl');
  assert.equal(await at('#library-count').innerText(), '2,302');
  await audit();
  await click('#library-more');
  assert.equal(await at('#library-results .reference-entry').count(), 15);
  await at('#cookie-search').fill('_ga_PRIVATE123');
  assert.match(await at('#library-results').textContent(), /Google Analytics/);
  await at('#inventory-names').fill('session=PRIVATE_VALUE');
  await click('#inventory-add button[type=submit]');
  assert.equal(await at('#inventory-status').getAttribute('data-error'), 'true');
  assert.equal(await at('#inventory-total').textContent(), '0');
  await at('#inventory-names').fill('_ga_PRIVATE123\n_fbp\n_fbp');
  await click('#inventory-add button[type=submit]');
  assert.equal(await at('#inventory-total').textContent(), '2');
  assert.equal(await at('#cookie-label').inputValue(), '_ga_*');
  assert.equal(await at('#cookie-provider').inputValue(), '');
  await click('.apply-suggestion');
  assert.equal(await at('#cookie-category').inputValue(), 'Analytics');
  assert.match(await at('#cookie-retention').inputValue(), /שנ/);
  assert.equal(await at('#inventory-verified').innerText(), '0');
  await click('#cookie-confirm');
  assert.equal(await at('#inventory-selected').innerText(), '_fbp');
  await click('.apply-suggestion');
  const purpose = 'בדיקה <img src=x> & <script>example()</script>';
  await at('#cookie-purpose').fill(purpose);
  await click('#cookie-confirm');
  assert.equal(await at('#inventory-verified').innerText(), '2');
  assert.equal(await at('#policy-create').isDisabled(), true);
  await at('#policy-site').fill('דוגמה');
  await at('#policy-contact').fill('hello@example.org');
  await at('#policy-choices').fill('בחרו בהגדרות בתחתית האתר.');
  await click('#policy-create');
  assert.doesNotMatch(page.url(), /PRIVATE|example\.org/);
  assert.equal(await at('#policy-paper section').count(), 2);
  assert.equal(await at('#policy-paper img, #policy-paper script').count(), 0);
  await audit();
  await page.emulateMedia({ media: 'print' });
  assert.equal(await at('#policy-paper').isVisible(), true);
  assert.equal(await at('#inventory-selected').isVisible(), false);
  assert.doesNotMatch(await at('body').innerText(), /PRIVATE/);
  await page.emulateMedia({ media: 'screen' });
  const draft = await download('#policy-save');
  assert.match(draft, /<h1>מדיניות עוגיות<\/h1>/);
  assert.match(draft, /_ga_\*/);
  assert.match(draft, /&lt;img/);
  assert.match(draft, /Open Cookie Database/);
  assert.doesNotMatch(draft, /PRIVATE|<script|<img/i);
  await click('[data-ui-language=en]');
  assert.equal(await at('#policy-paper h2').innerText(), 'Cookie policy');
  assert.equal(await at('#cookie-purpose').inputValue(), purpose);
  await audit();
  const project = JSON.parse(await download('#inventory-save'));
  assert.equal(project.cookies[0].name, '_ga_PRIVATE123');
  assert.ok(!('confirmed' in project.cookies[0]));
  assert.doesNotMatch(JSON.stringify(project), /PRIVATE_VALUE/);
  await at('#cookie-retention').fill('1 month');
  assert.equal(await at('#policy-preview').isVisible(), false);
  assert.equal(await at('#inventory-verified').innerText(), '1');
  assert.equal(await at('#policy-create').isDisabled(), true);
  await open(Buffer.alloc(1024 * 1024 + 1));
  await at('#inventory-status[data-error=true]').waitFor();
  assert.equal(await at('#cookie-retention').inputValue(), '1 month');
  project.cookies[0].confirmed = true;
  await open(Buffer.from(JSON.stringify(project)));
  await page.waitForFunction(() => document.getElementById('inventory-verified').textContent === '0');
  assert.equal(await at('#policy-contact').inputValue(), 'hello@example.org');
  assert.equal(await at('#policy-create').isDisabled(), true);
  await click('#inventory-clear');
  assert.equal(await at('#inventory-total').innerText(), '0');
  assert.equal(await at('#policy-contact').inputValue(), '');
  assert.doesNotMatch(await at('#inventory-view').textContent(), /PRIVATE/);
};

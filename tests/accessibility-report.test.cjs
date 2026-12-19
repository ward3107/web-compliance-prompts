'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const lock = require('../package-lock.json');
const model = require('../docs/site/accessibility-report.js');
const { scanAccessibility } = require('../scripts/scan-accessibility.cjs');

const report = {
  format: model.format, version: 1, engine: model.engine, viewport: 'desktop', passed: 12,
  violations: [{ id: 'button-name', impact: 'critical', count: 3 }],
  incomplete: [{ id: 'color-contrast', count: 1 }]
};

test('the report model matches the locked engine and provides bilingual guidance', () => {
  assert.equal(lock.packages['node_modules/axe-core'].version, model.engine);
  assert.equal(Object.keys(model.rules).length, 70);
  for (const [criteria, en, he] of Object.values(model.rules)) {
    assert.match(criteria, /^\d\.\d\.\d+/);
    assert.match(en, /[a-z]/);
    assert.match(he, /[א-ת]/);
  }
});

test('only allowlisted aggregates survive import and export', () => {
  const row = { ...report.violations[0], paths: ['secret'], nodes: [{ html: 'private' }], help: 'untrusted' };
  const data = model.validate({ ...report, url: 'secret', violations: [row], incomplete: [
    { ...report.incomplete[0], impact: 'critical', target: 'private' }
  ] });
  assert.deepEqual(data, report);
  assert.doesNotMatch(JSON.stringify(data), /secret|private|untrusted/);
  const sorted = model.validate({ ...report, violations: [
    { id: 'link-name', impact: 'serious', count: 7 }, row, { id: 'image-alt', impact: 'critical', count: 5 }
  ] });
  assert.deepEqual(sorted.violations.map(v => v.id), ['image-alt', 'button-name', 'link-name']);
});

test('malformed, empty, inconsistent and unrecognized reports fail closed', () => {
  const row = report.violations[0];
  for (const changes of [
    { format: 'consent_flow' }, { version: 2 }, { engine: 'other' }, { viewport: '__proto__' },
    { passed: 71 }, { passed: -1 }, { passed: 0, violations: [], incomplete: [] },
    { incomplete: {} }, { violations: [row, row] }, { incomplete: [{ id: 'label', count: -1 }] },
    ...[{ id: 'unknown' }, { id: 'constructor' }, { id: ['label'] }, { impact: 'urgent' },
      { count: -1 }, { count: 1.5 }, { count: 1000001 }, { count: 0 }]
      .map(edit => ({ violations: [{ ...row, ...edit }] }))
  ]) assert.throws(() => model.validate({ ...report, ...changes }));
  const manual = model.validate({ ...report, passed: 0, violations: [], incomplete: [{ id: 'label', count: 0 }] });
  assert.equal(manual.incomplete.length, 1);
});

test('unsafe URLs and unsupported viewports are rejected before opening a browser context', async () => {
  const browser = { newContext() { throw new Error('Unexpected browser visit'); } };
  for (const address of ['file:///private', 'https://user:pass@example.org/', 'data:text/html,hello']) {
    await assert.rejects(scanAccessibility(browser, address), /Expected HTTP/);
  }
  await assert.rejects(scanAccessibility(browser, 'https://example.org/', 'constructor'), /Invalid viewport/);
});

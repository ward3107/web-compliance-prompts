'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../docs/site/cookie-inventory.js');
const { scanPage } = require('../scripts/scan-consent.cjs');
require('../docs/site/cookie-database.js');
const catalog = globalThis.CookieDatabase;
const facts = { site: 'Shop', choices: 'Choose Preferences in the footer.', contact: 'privacy@example.org' };
const reviewed = () => ({ ...model.entry('_ga_PRIVATE'), label: '_ga_*', provider: 'Google Analytics',
  category: 'Analytics', purpose: 'Measure visits', retention: '2 years', confirmed: true });

test('passive name collection discards a cross-origin redirect even when the browser returns', async () => {
  const site = 'https://example.org/';
  const request = (url, previous) => ({ url: () => url, redirectedFrom: () => previous });
  const context = { on() {}, off() {}, cookies: async () => [{ name: 'private', value: 'secret' }] };
  const page = {
    on() {}, off() {}, context: () => context, url: () => site, waitForTimeout() {},
    goto: async () => ({ ok: () => true, request: () => request(site, request('https://other.invalid/', request(site))) }),
    locator: () => ({ first: () => ({ isVisible: () => false }) })
  };
  const scan = model.capture();
  const report = await scanPage(page, site, 0, scan.observe);
  assert.equal(report.changedOrigin, true);
  assert.deepEqual(scan.result().names, []);
  assert.doesNotMatch(JSON.stringify(report), /private|secret/);
});

test('the pinned offline reference includes source, modifications and Apache 2.0 terms', () => {
  assert.equal(catalog.rows.length, 2302);
  assert.match(catalog.notice, /jkwakman\/Open-Cookie-Database\/tree\/f4c74cb948703ec7392f541c75812b6ed97a3512/);
  assert.match(catalog.notice, /Modified/);
  assert.match(catalog.license, /Version 2\.0, January 2004/);
  assert.match(catalog.license, /END OF TERMS AND CONDITIONS/);
  for (const [name, provider, category, purpose, retention, prefix] of catalog.rows) {
    assert.ok(name);
    assert.ok(model.categories.includes(category));
    assert.equal(typeof prefix, 'boolean');
    for (const value of [provider, purpose, retention]) assert.equal(typeof value, 'string');
  }
});

test('suggestions preserve ambiguity, case and the most specific match', () => {
  const lookup = name => model.candidates(catalog.rows, name);
  assert.equal(lookup('_ga')[0][1], 'Google Analytics');
  assert.equal(lookup('_ga_PRIVATE')[0][0], '_ga_');
  assert.equal(lookup('_ga_PRIVATE')[0][5], true);
  assert.deepEqual(lookup('_GA'), []);
  assert.deepEqual(lookup('unknown_shop_cookie'), []);
  assert.equal(new Set(lookup('u').map(row => row[1])).size, 3);
  const rows = [['a', '', '', '', '', true], ['abc', '', '', '', '', true], ['abcd', '', '', '', '', false]];
  assert.deepEqual(model.candidates(rows, 'abcde'), [rows[1]]);
  assert.deepEqual(model.candidates(rows, 'abcd'), [rows[2]]);
});

test('manual entries accept HTTP token names and reject headers and values as a batch', () => {
  assert.deepEqual(model.parseNames('  __Host-cart\r\n_ga\n__Host-cart\n\n'), ['__Host-cart', '_ga']);
  for (const text of ['', 'a\nb=v', 'Cookie: session', 'a b', 'a; Path=/', 'x'.repeat(129),
    Array.from({ length: 101 }, (_, i) => 'key' + i).join('\n')]) {
    assert.throws(() => model.parseNames(text));
  }
});

test('desktop collection deduplicates across observations and flags invalid and over-limit batches', () => {
  const scan = model.capture();
  scan.observe(['one', 'one']);
  scan.observe(['two', 'one']);
  assert.deepEqual(scan.result(), { names: ['one', 'two'], incomplete: false });
  scan.observe(['three=VALUE', { name: 'bad', value: 'VALUE' }]);
  assert.deepEqual(scan.result(), { names: ['one', 'two'], incomplete: true });
  const many = model.capture();
  many.observe(Array.from({ length: 100 }, (_, i) => 'cookie' + i));
  many.observe(['cookie1']);
  assert.equal(many.result().incomplete, false);
  many.observe(['one_more']);
  assert.equal(many.result().names.length, 100);
  assert.equal(many.result().incomplete, true);
});

test('drafts require verified rows, matching public names and all site details', () => {
  assert.equal(model.canDraft([reviewed()], facts), true);
  assert.equal(model.canDraft([], facts), false);
  for (const invalid of [{ label: '*' }, { label: 'another' }, { label: 'other*' }, { category: 'unknown' },
    { provider: '   ' }, { retention: '' }, { purpose: 'x'.repeat(801) }, { confirmed: false }]) {
    assert.equal(model.canDraft([{ ...reviewed(), ...invalid }], facts), false);
  }
  for (const field of Object.keys(facts)) assert.equal(model.canDraft([reviewed()], { ...facts, [field]: ' ' }), false);
});

test('private files allowlist fields, require re-confirmation and cannot carry a scan or cookie value', () => {
  const json = model.serialize([{ ...reviewed(), value: 'SECRET', observed: true }], { ...facts, url: 'SECRET' }, catalog.notice);
  assert.doesNotMatch(json, /SECRET|confirmed|observed/);
  assert.match(json, /_ga_PRIVATE/);
  const file = JSON.parse(json);
  file.cookies[0].confirmed = true;
  file.cookies[0].value = 'SECRET';
  const data = model.validate(file);
  assert.deepEqual(data, { rows: [{ ...reviewed(), confirmed: false }], facts });
  assert.equal(model.canDraft(data.rows, data.facts), false);
  for (const bad of [{}, { ...file, version: 2 }, { ...file, cookies: [] }, { ...file, cookies: [reviewed(), reviewed()] },
    { ...file, facts: { ...facts, contact: 'a\u202eb' } }, { ...file, facts: { ...facts, site: 'a\nb' } }]) {
    assert.throws(() => model.validate(bad));
  }
  for (const bad of [{ name: 'cart=SECRET' }, { category: 'unknown' }, { purpose: {} }, { retention: 'x'.repeat(121) }]) {
    assert.throws(() => model.validate({ ...file, cookies: [{ ...reviewed(), ...bad }] }));
  }
  assert.throws(() => model.serialize([reviewed()], facts, 'a'.repeat(model.maxBytes)));
});

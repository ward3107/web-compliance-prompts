const { test } = require('node:test');
const assert = require('node:assert/strict');
const { targetUrl, requestProvider, cookieProvider } = require('../scripts/scan-consent.cjs');
const { validate } = require('../docs/site/scan-report.js');

test('consent scan accepts HTTP(S) pages without credentials', () => {
  assert.equal(targetUrl('https://example.org/test').pathname, '/test');
  for (const url of ['file:///private', 'https://user:secret@example.org', 'data:text/html,hi', '//example.org']) {
    assert.throws(() => targetUrl(url));
  }
});

test('tracker signatures match exact domains and subdomains, not URL text or social links', () => {
  assert.equal(requestProvider('https://region1.google-analytics.com/g/collect'), 'Google Analytics');
  assert.equal(requestProvider('https://WWW.GOOGLETAGMANAGER.COM./gtag/js'), 'Google tag / Tag Manager');
  assert.equal(requestProvider('https://connect.facebook.net/en_US/fbevents.js'), 'Meta Pixel');
  assert.equal(requestProvider('https://www.facebook.com/tr/?id=123'), 'Meta Pixel');
  for (const url of ['https://notgoogle-analytics.com/', 'https://doubleclick.net.example.org',
    'https://example.org/?to=google-analytics.com', 'https://www.facebook.com/trips', 'https://connect.facebook.net/sdk.js']) {
    assert.equal(requestProvider(url), undefined);
  }
});

test('cookie matches use known families only', () => {
  assert.equal(cookieProvider('_ga_123'), 'Google Analytics');
  assert.equal(cookieProvider('_fbp'), 'Meta Pixel');
  assert.equal(cookieProvider('_clck'), 'Microsoft Clarity');
  assert.equal(cookieProvider('_gateway'), undefined);
});

const report = {
  phase: 'before_choice', widgetVisible: true, changedOrigin: false,
  observationMsAfterDOMContentLoaded: 3000, totalCookies: 2, result: 'review_required',
  matches: [{ provider: 'Meta Pixel', requests: 1, cookies: 1 }]
};

test('imported reports preserve aggregate fields only', () => {
  const input = { ...report, url: 'private', matches: [{ ...report.matches[0], value: 'secret' }] };
  assert.deepEqual(validate(input), report);
  const empty = { ...report, result: 'no_known_signatures_observed', matches: [] };
  assert.deepEqual(validate(empty), empty);
});

test('report imports reject malformed data, unknown providers, duplicate rows and inconsistent counts', () => {
  const row = report.matches[0];
  for (const update of [
    { phase: 'after_choice' }, { totalCookies: 0 }, { widgetVisible: 'true' }, { changedOrigin: 0 },
    { matches: [] }, { matches: [row, row] }, { result: 'pass' }, { observationMsAfterDOMContentLoaded: Infinity },
    ...[{ cookies: -1 }, { requests: 2.5 }, { requests: '1' }, { provider: '<script>' }, { provider: 'constructor' }]
      .map(change => ({ matches: [{ ...row, ...change }] }))
  ]) assert.throws(() => validate({ ...report, ...update }));
});

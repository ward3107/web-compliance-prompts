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

const { parseArgs } = require('../scripts/scan-consent.cjs');
const { loader, verifyConsent } = require('../scripts/verify-consent.cjs');
const { manifest, phases, flowReport } = require('../docs/site/scan-report.js');
const fs = require('node:fs');
const path = require('node:path');

test('a redirect during observation discards the interrupted step and preserves the stop reason', async () => {
  const start = 'https://example.org/';
  async function scan(redirect, fail) {
    let url = start;
    const page = {
      setDefaultTimeout() {}, addInitScript() {}, on() {}, waitForTimeout() {},
      url: () => url, goto: async () => ({ ok: () => true, request: () => ({ url: () => start, redirectedFrom: () => null }) }),
      locator: () => ({
        evaluateAll() {
          if (redirect) url = 'https://other.invalid/';
          if (fail) throw new Error('Observation interrupted');
          return [];
        },
        first: () => ({ isVisible: () => false })
      }),
      evaluate: () => []
    };
    const context = { on() {}, close() {}, cookies: () => [], newPage: () => page };
    return verifyConsent({ newContext: () => context }, start);
  }
  for (const fail of [true, false]) {
    const result = await scan(true, fail);
    assert.equal(result.stopped, 'origin_changed');
    assert.deepEqual(result.steps, []);
  }
  assert.equal((await scan(false, true)).stopped, 'action_failed');
});

test('interactive actions and comparisons require explicit opt-in and a guided manifest', t => {
  const folder = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'wct-manifest-'));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  const file = path.join(folder, 'PLATFORM.json');
  const url = 'https://example.org/';
  const data = { format: 'web-compliance-platform-route', delivery: 'plugin', version: 1,
    configured_trackers: ['ga4', 'meta'], secret: 'never forward' };
  fs.writeFileSync(file, JSON.stringify(data));
  assert.equal(parseArgs([url]).verify, false);
  assert.equal(parseArgs(['--verify', url]).expected, null);
  assert.deepEqual(parseArgs(['--verify', url, '--manifest', file]), {
    verify: true, target: new URL(url), expected: ['ga4', 'meta']
  });
  for (const args of [[url, '--manifest', file], ['--verify'], ['--verify', 'file:///secret'],
    ['--verify', url, '--manifest'], ['--verify', url, '--other', file]]) assert.throws(() => parseArgs(args));
  assert.deepEqual(manifest({ ...data, configured_trackers: [] }), []);
  for (const edit of [{ version: 2 }, { delivery: 'conditional' }, { format: 'web-compliance-project' },
    { configured_trackers: ['meta', 'meta'] }, { configured_trackers: ['constructor'] }, { configured_trackers: null }]) {
    assert.throws(() => manifest({ ...data, ...edit }));
  }
  assert.throws(() => parseArgs(['--verify', url, '--manifest', folder]));
  fs.writeFileSync(file, JSON.stringify(data).padEnd(65536));
  assert.deepEqual(parseArgs(['--verify', url, '--manifest', file]).expected, ['ga4', 'meta']);
  fs.appendFileSync(file, ' ');
  assert.throws(() => parseArgs(['--verify', url, '--manifest', file]));
});

test('manifest reads reject size changes and release the file on failure', t => {
  const folder = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'wct-resize-'));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  const file = path.join(folder, 'PLATFORM.json');
  fs.writeFileSync(file, JSON.stringify({ format: 'web-compliance-platform-route',
    version: 1, delivery: 'files', configured_trackers: [] }));
  const stat = fs.fstatSync;
  let descriptor;
  t.mock.method(fs, 'fstatSync', fd => {
    descriptor = fd;
    const before = stat(fd);
    fs.appendFileSync(file, ' ');
    return before;
  }, { times: 1 });
  assert.throws(() => parseArgs(['--verify', 'https://example.org/', '--manifest', file]), /size changed/);
  assert.throws(() => stat(descriptor), { code: 'EBADF' });
});

test('loader detection separates GA4 from GTM, excludes event calls and unrelated script paths', () => {
  const google = 'https://www.googletagmanager.com/';
  assert.deepEqual(loader(google + 'gtag/js?id=G-ABCD1234'), ['ga4', 'G-ABCD1234']);
  assert.deepEqual(loader(google + 'gtm.js?cache=x&id=GTM-123456'), ['gtm', 'GTM-123456']);
  for (const url of [google + 'gtag/js?id=AW-123456', google + 'gtm.js?other=GTM-123456',
    'https://www.facebook.com/tr/?id=123', 'https://analytics.tiktok.com/api/v2/pixel',
    'https://evil.example/gtag/js?id=G-ABCD1234', 'https://www.clarity.ms/collect']) {
    assert.equal(loader(url), undefined);
  }
});

function flow() {
  const steps = phases.map(phase => ({ phase, widgetVisible: phase.startsWith('before_'),
    totalCookies: 0, matches: [], loaders: [] }));
  steps[3].matches.push({ provider: 'Meta Pixel', requests: 4, cookies: 0, retained: 0 });
  steps[3].loaders.push({ tool: 'meta', requests: 1, failures: 0, duplicate: false, error: false });
  return flowReport({ schema: 2, phase: 'consent_flow', observationMs: 3000, expected: ['meta'], steps, stopped: null });
}

test('interactive reports derive findings from evidence and leave out sensitive fields', () => {
  const data = flow();
  assert.equal(data.result, 'no_issues_observed');
  const unsafe = structuredClone(data);
  unsafe.target = 'private';
  unsafe.steps[3].matches[0].cookie = 'secret';
  unsafe.steps[3].loaders[0].id = 'private';
  unsafe.steps[3].issues.push('<script>alert(1)</script>');
  assert.deepEqual(validate(unsafe), data);
  assert.deepEqual(flowReport({ ...data, expected: ['ga4'] }).steps[3].issues, ['extra/meta', 'missing/ga4']);
  assert.deepEqual(flowReport({ ...data, expected: [] }).steps[3].issues, ['extra/meta']);
  assert.deepEqual(flowReport({ ...data, expected: null }).steps[3].issues, []);
  const partial = flowReport({ ...data, stopped: 'preferences_missing', steps: data.steps.slice(0, 4) });
  assert.equal(validate(partial).result, 'incomplete');
});

test('inconsistent phases, unknown tools and invented clean verdicts cannot be imported', () => {
  for (const tamper of [
    data => data.steps.pop(),
    data => data.steps.reverse(),
    data => { data.steps[3].loaders[0].failures = 2; },
    data => { data.steps[3].loaders[0].error = true; },
    data => { data.steps[3].loaders.push(data.steps[3].loaders[0]); },
    data => { data.steps[3].loaders[0].tool = '<script>'; },
    data => { data.steps[3].matches[0].requests = 0; },
    data => { data.steps[3].matches[0].retained = 1; },
    data => { data.steps[3].totalCookies = 1; data.steps[3].matches[0].cookies = data.steps[3].matches[0].retained = 1; },
    data => { data.expected = ['__proto__']; },
    data => { data.stopped = 'private'; },
    data => { data.observationMs = -1; }
  ]) {
    const data = flow();
    tamper(data);
    assert.throws(() => validate(data));
  }
});

const { plan } = require('../docs/site/scan-report.js');
test('advanced scans accept only distinct named destinations on the original origin', () => {
  const base = 'https://example.org/';
  const args = ['--advanced', base];
  const parsed = parseArgs([...args, '--page', '/shop', '--page', base + 'cart', '--checkout', '/checkout']);
  assert.deepEqual(parsed.pages, ['/shop', base + 'cart']);
  assert.equal(parsed.checkout, '/checkout');
  assert.equal(parsed.advanced, true);
  for (const destination of ['https://example.org.invalid/', '//other.test', 'http://example.org/cart',
    'https://a@examPLE.org/shop', '/', '/shop?user=x', '/checkout#user', 'javascript:alert(1)', '/a\\b']) {
    assert.throws(() => parseArgs([...args, '--page', destination]));
  }
  assert.throws(() => parseArgs(['--verify', base, '--checkout', '/pay']));
  assert.throws(() => parseArgs([...args, '--checkout', '/pay', '--page', '/pay/']));
  assert.throws(() => parseArgs([...args, '--page', '/1', '--page', '/2', '--page', '/3', '--page', '/4']));
});

test('advanced reports enforce step order and recompute category findings on import', () => {
  const order = plan(1, true);
  const steps = order.map(step => ({ ...step, widgetVisible: step.phase.startsWith('before_'),
    totalCookies: 0, matches: [], loaders: [] }));
  const report = { schema: 3, phase: 'consent_flow', expected: null, pages: 1, checkout: true,
    observationMs: 100, steps, stopped: null };
  assert.equal(flowReport(report).result, 'no_issues_observed');
  const analytics = steps.find(s => s.phase === 'analytics' && s.page === 'checkout');
  analytics.matches = [{ provider: 'Google tag / Tag Manager', requests: 2, cookies: 0, retained: 0 }];
  analytics.loaders = ['ga4', 'gtm'].map(tool => ({ tool, requests: 1, failures: 0, duplicate: false, error: false }));
  const result = flowReport(report);
  assert.deepEqual(result.steps.find(s => s.phase === 'analytics' && s.page === 'checkout').issues, ['disallowed/gtm']);
  assert.deepEqual(validate({ ...result, checkoutUrl: 'secret' }), result);
  assert.throws(() => validate({ ...result, result: 'no_issues_observed' }));
  for (const change of [{ checkout: false }, { pages: 8 }, { steps: steps.slice(1) }, { schema: 2 }]) {
    assert.throws(() => flowReport({ ...report, ...change }));
  }
  analytics.page = 'https://example.org/';
  assert.throws(() => flowReport(report));
});

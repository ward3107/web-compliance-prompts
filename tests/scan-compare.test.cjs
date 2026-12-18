const { test } = require('node:test');
const assert = require('node:assert/strict');
const { compare, phases, plan, flowReport } = require('../docs/site/scan-report.js');

function visit(matches = []) {
  return { phase: 'before_choice', widgetVisible: true, changedOrigin: false,
    totalCookies: matches.reduce((n, m) => n + m.cookies, 0), matches, observationMsAfterDOMContentLoaded: 3000,
    result: matches.length ? 'review_required' : 'no_known_signatures_observed' };
}
function flow(expected = null, pages, checkout = false) {
  const advanced = pages !== undefined;
  const layout = advanced ? plan(pages, checkout) : phases.map(phase => ({ phase }));
  return flowReport({ schema: advanced ? 3 : 2, phase: 'consent_flow', pages, checkout, expected,
    observationMs: 3000, stopped: null, steps: layout.map(step => ({ ...step, matches: [],
      loaders: [], totalCookies: 0, widgetVisible: step.phase.startsWith('before_') })) });
}
const meta = { provider: 'Meta Pixel', requests: 3, cookies: 1 };
const clarity = { provider: 'Microsoft Clarity', requests: 1, cookies: 0 };
const loader = { tool: 'meta', requests: 1, failures: 0, duplicate: false, error: false };

test('first visits compare each provider and signal, including volume changes', () => {
  const before = visit([meta]);
  const after = { ...visit([clarity, { ...meta, requests: 1, cookies: 0 }]), widgetVisible: false };
  const result = compare(before, after);
  assert.deepEqual(result.counts, { added: 1, ongoing: 1, absent: 1 });
  assert.deepEqual(result.steps[0].findings, [
    { kind: 'requests', subject: 'Meta Pixel', status: 'ongoing', before: 3, after: 1 },
    { kind: 'cookies', subject: 'Meta Pixel', status: 'absent', before: 1, after: 0 },
    { kind: 'requests', subject: 'Microsoft Clarity', status: 'added', before: 0, after: 1 }
  ]);
  assert.deepEqual(result.steps[0].after, { banner: false, cookies: 0, requests: 2 });
  assert.deepEqual(compare(visit(), visit()).counts, { added: 0, ongoing: 0, absent: 0 });
  assert.deepEqual(compare(visit(), before).counts, { added: 2, ongoing: 0, absent: 0 });
});

test('comparison refuses mismatched scope, changed origins and incomplete scans', () => {
  const partial = { ...flow(), stopped: 'widget_missing', steps: [], result: 'incomplete' };
  for (const [a, b, reason] of [
    [visit(), { ...visit(), changedOrigin: true }, 'redirect'],
    [visit(), flow(), 'mode'], [flow(), flow(null, 0), 'mode'],
    [flow(null, 1), flow(null, 2), 'pages'], [flow(null, 0, true), flow(null, 1), 'pages'],
    [flow(), { ...flow(), observationMs: 1000 }, 'duration'],
    [{ ...visit(), observationMsAfterDOMContentLoaded: 0 }, { ...visit(), observationMsAfterDOMContentLoaded: 0 }, 'duration'],
    [visit(), { ...visit(), observationMsAfterDOMContentLoaded: 4000 }, 'duration'],
    [flow(), flow([]), 'tools'], [flow(['ga4']), flow(['meta']), 'tools'],
    [partial, flow(), 'incomplete'], [partial, partial, 'incomplete']
  ]) {
    assert.deepEqual(compare(a, b), { reason });
    assert.deepEqual(compare(b, a), { reason });
  }
});

test('same expected set in another order matches, loader flags and failed counts stay distinct', () => {
  const first = flow(['ga4', 'meta']);
  const second = flow(['meta', 'ga4']);
  const accepted = first.steps[3];
  accepted.matches.push({ ...meta, cookies: 0, retained: 0 });
  accepted.loaders.push({ ...loader, requests: 3, failures: 2, duplicate: true, error: true });
  const result = compare(flowReport(first), second);
  assert.deepEqual(result.counts, { added: 1, ongoing: 1, absent: 3 });
  const rows = result.steps[3].findings;
  assert.equal(rows.find(row => row.kind === 'failed').before, 2);
  assert.equal(rows.find(row => row.kind === 'duplicate').after, false);
  assert.equal(rows.find(row => row.kind === 'missing' && row.status === 'added').subject, 'Meta Pixel');
  assert.equal(rows.find(row => row.status === 'ongoing').subject, 'Google Analytics 4');
});

test('new and retained cookies are different findings even with equal totals', () => {
  const before = flow();
  for (const s of before.steps.slice(3, 5)) {
    s.totalCookies = 1;
    s.matches = [{ ...meta, requests: 0, retained: 0 }];
  }
  const after = structuredClone(before);
  after.steps[4].matches[0].retained = 1;
  const result = compare(flowReport(before), flowReport(after));
  assert.deepEqual(result.steps[4].findings.map(x => [x.kind, x.status]),
    [['cookies', 'absent'], ['retained', 'added']]);
  assert.equal(result.steps[3].findings.length, 0);
});

test('advanced findings keep the consent phase and page, including checkout and GPC', () => {
  const before = flow(null, 3, true), after = flow(null, 3, true);
  for (const [report, page] of [[before, 2], [after, 'checkout']]) {
    for (const s of report.steps.filter(s => s.page === page && ['analytics', 'marketing', 'gpc'].includes(s.phase))) {
      s.matches = [{ ...meta, cookies: 0, retained: 0 }];
      s.loaders = [loader];
    }
  }
  const result = compare(flowReport(before), flowReport(after));
  assert.deepEqual(result.counts, { added: 4, ongoing: 0, absent: 4 });
  const changes = result.steps.filter(s => s.findings.length);
  assert.deepEqual(changes.map(s => [s.phase, s.page]),
    [['analytics', 2], ['analytics', 'checkout'], ['gpc', 2], ['gpc', 'checkout']]);
  assert.deepEqual(changes[3].findings.map(f => f.kind), ['requests', 'disallowed']);
});

test('revalidates both reports, drops untrusted fields and ignores forged per-step advice', () => {
  const input = flow();
  input.steps[0].issues = ['duplicate/secret'];
  input.target = 'https://private.invalid/';
  input.steps[0].matches = [{ ...clarity, retained: 0, id: 'secret' }];
  input.result = 'review_required';
  const result = compare(input, flow());
  assert.doesNotMatch(JSON.stringify(result), /secret|private|duplicate/);
  assert.equal(result.counts.absent, 1);
  assert.throws(() => compare({ ...input, result: 'no_issues_observed' }, flow()));
  assert.throws(() => compare(flow(), { ...input, steps: input.steps.reverse() }));
  assert.throws(() => compare(visit(), visit([{ ...meta, provider: '<script>' }])));
});

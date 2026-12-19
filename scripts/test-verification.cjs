// Exercise the exported installer. Intercept every external request, including
// unknown hosts. Do not send consent events to real provider accounts.
'use strict';
const assert = require('node:assert/strict');
const { verifyConsent } = require('./verify-consent.cjs');
const { validate, phases } = require('../docs/site/scan-report.js');
const tags = require('../docs/site/tracker-kit.js');
const kit = require('../docs/site/install-kit.js');
const config = { language: 'en', brandColor: '#117733', privacyPolicyUrl: '/privacy' };
const all = { ga4: 'G-ABC1234567', gtm: 'GTM-ABCDEFG', meta: '123456789012345',
  clarity: 'abc12def34', tiktok: 'XYZ01234567890ABC123' };

module.exports = async function testVerification(scenario, browser, base) {
  async function run(opts = {}) {
    const installer = tags.build(kit, config, opts.ids || all);
    const host = '<!doctype html><html lang="en"><body><script src="/cookie-consent.js"></script>' +
      '<script src="/install.js"></script><script>' + (opts.after || '') + '</script></body></html>';
    const report = await verifyConsent(browser, base + '/private?query=secret', {
      expected: opts.expected, observationMs: opts.observationMs ?? 180,
      advanced: opts.advanced, pages: opts.pages, checkout: opts.checkout,
      async prepareContext(context) {
        await context.route('**/*', route => {
          const url = new URL(route.request().url());
          if (opts.requests) opts.requests.push({ path: url.pathname, gpc: route.request().headers()['sec-gpc'] });
          if (url.origin === 'http://other.invalid') return route.fulfill({ contentType: 'text/html', body: '<p>Other origin</p>' });
          if (url.origin === base) {
            if (url.pathname === '/cookie-consent.js') return route.continue();
            if (url.pathname === '/install.js') return route.fulfill({ contentType: 'text/javascript', body: installer });
            return route.fulfill({ contentType: 'text/html', body: opts.body || host });
          }
          if (url.host === opts.fail) return route.fulfill({ status: 503, body: '' });
          return route.fulfill({ contentType: 'text/javascript', body: '' });
        });
      }
    });
    assert.deepEqual(validate(JSON.parse(JSON.stringify(report))), report);
    assert.doesNotMatch(JSON.stringify(report), /private|secret|_fbp|127\.0\.0\.1|GTM-ABC|G-ABC|123456789|abc12def34/i);
    return report;
  }

  await scenario('advanced scan preserves partial choices and GPC across pages and checkout', async () => {
    const requests = [];
    const report = await run({ advanced: true, expected: Object.keys(all), pages: ['/products'], checkout: '/pay', requests,
      after: 'if(location.pathname==="/pay")fetch("/submit",{method:"POST"}).catch(()=>{});' });
    assert.equal(report.stopped, null, JSON.stringify(report.steps.at(-1)));
    assert.equal(report.result, 'no_issues_observed', JSON.stringify(report.steps.filter(s => s.issues.length)));
    assert.equal(report.steps.length, 25);
    for (const phase of ['analytics', 'marketing', 'gpc']) {
      const steps = report.steps.filter(s => s.phase === phase);
      assert.deepEqual(steps.map(s => s.page), [0, 1, 'checkout']);
      for (const step of steps) assert.deepEqual(step.loaders.map(l => l.tool),
        phase === 'marketing' ? ['meta', 'tiktok'] : ['clarity', 'ga4']);
    }
    assert.ok(requests.some(r => r.path === '/pay' && r.gpc === '1'));
    assert.ok(!requests.some(r => r.path === '/submit'));
    assert.doesNotMatch(JSON.stringify(report), /products|\/pay/);
  });

  await scenario('advanced checks report ad traffic during analytics-only consent and GPC', async () => {
    const report = await run({ advanced: true, ids: {}, after:
      'window.addEventListener("compliance:consent",e=>{if(e.detail.analytics&&!e.detail.marketing){' +
      'document.cookie="_fbp=secret";fetch("https://www.facebook.com/tr/",{mode:"no-cors"})}});' });
    assert.equal(report.stopped, null);
    assert.equal(report.result, 'review_required');
    for (const phase of ['analytics', 'gpc']) {
      assert.deepEqual(report.steps.find(s => s.phase === phase).issues, ['requests', 'cookies']);
    }
    assert.deepEqual(report.steps.find(s => s.phase === 'marketing').issues, []);
  });

  await scenario('scanner verifies two fresh visits and five distinct consent-gated loaders', async () => {
    const before = browser.contexts().length;
    const report = await run({ expected: Object.keys(all) });
    assert.equal(browser.contexts().length, before);
    assert.equal(report.stopped, null, JSON.stringify(report));
    assert.equal(report.result, 'no_issues_observed', JSON.stringify(report));
    assert.deepEqual(report.steps.map(s => s.phase), phases);
    assert.deepEqual(report.steps.map(s => s.widgetVisible), [true, false, true, false, false, false]);
    assert.deepEqual(report.steps.map(s => s.loaders.length), [0, 0, 0, 5, 0, 0]);
    assert.deepEqual(report.steps[3].loaders.map(item => item.tool), Object.keys(all).sort());
  });

  await scenario('scanner distinguishes rejection, withdrawal traffic and unchanged cookies', async () => {
    const report = await run({ ids: {}, after: [
      'window.addEventListener("compliance:consent", event => {',
      ' if (event.detail.analytics) {document.cookie="_fbp=secret"; return;}',
      ' fetch("https://www.facebook.com/tr/?id=secret",{mode:"no-cors"});',
      '});'
    ].join('\n') });
    assert.equal(report.result, 'review_required', JSON.stringify(report));
    const [, rejected, second, accepted, withdrawn, reloaded] = report.steps;
    assert.deepEqual(rejected.issues, ['requests']);
    assert.deepEqual(second.matches, []);
    assert.deepEqual(accepted.issues, []);
    assert.deepEqual(withdrawn.issues, ['requests', 'retained']);
    assert.deepEqual(reloaded.issues, ['retained']);
    assert.equal(reloaded.matches[0].requests, 0);
  });

  await scenario('scanner detects duplicate loaders, failed integrations and manifest differences', async () => {
    const report = await run({ expected: ['ga4', 'meta'], ids: { ga4: all.ga4, clarity: all.clarity },
      fail: 'www.clarity.ms', after: [
        'window.addEventListener("compliance:consent", event => {',
        ' if (!event.detail.analytics) return;',
        ' const copy=document.createElement("script");',
        ' copy.src="https://www.googletagmanager.com/gtag/js?extra=test&id=G-ABC1234567";',
        ' document.head.appendChild(copy);',
        '});'
      ].join('\n') });
    assert.equal(report.stopped, null);
    const issues = report.steps[3].issues;
    for (const issue of ['duplicate/ga4', 'failed/clarity', 'integration/clarity', 'missing/meta', 'extra/clarity']) {
      assert.ok(issues.includes(issue), JSON.stringify(report));
    }
  });

  await scenario('scanner counts early scripts and catches identical script elements without counting reload as a duplicate', async () => {
    const report = await run({ ids: {}, after: [
      'document.cookie="_fbp=secret";',
      'for(let i=0;i<2;i++){',
      ' const script=document.createElement("script");',
      ' script.src="https://connect.facebook.net/en_US/fbevents.js";',
      ' document.head.appendChild(script);',
      '}'
    ].join('\n') });
    assert.equal(report.result, 'review_required');
    for (const step of [report.steps[0], report.steps[2], report.steps[5]]) {
      assert.ok(step.issues.includes('duplicate/meta'));
      assert.ok(step.issues.includes('requests'));
    }
    assert.ok(report.steps[0].issues.includes('cookies'));
    assert.deepEqual(report.steps[1].issues, ['retained']);
    assert.deepEqual(report.steps[3].issues, []);
  });

  await scenario('scanner refuses lookalike controls and changed origins and reports missing settings', async () => {
    const fake = await run({ body: '<div class="cc-root" role="dialog"><button type="button" class="cc-btn" data-cc="reject">No</button></div>' });
    assert.equal(fake.stopped, 'widget_missing');
    assert.equal(fake.result, 'incomplete');
    assert.equal(fake.steps.length, 1);
    const redirect = '<script>setTimeout(()=>location.replace("http://other.invalid/"), 20)</script>';
    // Allow time for a different browser process to commit the new document.
    const moved = await run({ body: redirect, observationMs: 750 });
    assert.equal(moved.stopped, 'origin_changed');
    assert.deepEqual(moved.steps, []);
    const missing = await run({ ids: {}, after: 'document.querySelector("#wct-preferences").remove()' });
    assert.equal(missing.stopped, 'preferences_missing');
    assert.equal(missing.steps.length, 4);
  });
};

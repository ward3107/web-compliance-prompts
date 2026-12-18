'use strict';
const assert = require('node:assert/strict');
const kit = require('../docs/site/install-kit.js');
const tags = require('../docs/site/tracker-kit.js');
const ids = { ga4:'G-ABC1234567', gtm:'GTM-ABCD123', meta:'123456789012345', clarity:'abc12def34', tiktok:'XYZ01234567890ABC123' };
const config = { language:'en', brandColor:'#112233', privacyPolicyUrl:'/privacy' };
const expected = {
  ga4: 'https://www.googletagmanager.com/gtag/js?id=' + ids.ga4,
  gtm: 'https://www.googletagmanager.com/gtm.js?id=' + ids.gtm,
  clarity: 'https://www.clarity.ms/tag/' + ids.clarity,
  meta: 'https://connect.facebook.net/en_US/fbevents.js',
  tiktok: 'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=' + ids.tiktok + '&lib=ttq'
};

module.exports = async function testIntegrations(scenario, base) {
  async function fixture(page, options = {}) {
    const requests = [];
    const installer = tags.build(kit, config, options.ids || ids);
    await page.addInitScript(() => {
      window.loaded = [];
      window.errors = [];
      window.reloads = [];
      window.addEventListener('compliance:tracker-error', e => errors.push(e.detail));
      window.addEventListener('compliance:reload-required', e => reloads.push(e.detail.vendor));
    });
    await page.route('**/*', async route => {
      const url = route.request().url();
      if (url === base + '/install.js') return route.fulfill({ contentType:'text/javascript', body:installer });
      if (url === base + '/preview.html') return route.fulfill({ contentType:'text/html', body:kit.preview('en') });
      if (url === base + '/host') return route.fulfill({ contentType:'text/html', body:
        '<!doctype html><html lang="en"><body><script src="/cookie-consent.js"></script>' +
        '<script src="/install.js"></script><script src="/install.js"></script></body></html>' });
      if (url.startsWith(base + '/')) return route.continue();
      const key = Object.keys(expected).find(k => expected[k] === url);
      requests.push(key || url);
      // All third-party requests are intercepted, including unknown hosts.
      if (!key || key === options.fail) return route.abort();
      if (options.wait) await options.wait;
      return route.fulfill({ contentType:'text/javascript', body:
        'window.loaded.push({key:' + JSON.stringify(key) + ',first:window.dataLayer?.[0]?.[1]});' });
    });
    return requests;
  }

  await scenario('generated integrations follow categories, withdrawals and re-grants', async page => {
    const requests = await fixture(page);
    await page.goto(base + '/host');
    const defaults = await page.evaluate(() => window.dataLayer[0][2]);
    for (const key of ['ad_storage','ad_user_data','ad_personalization','analytics_storage']) {
      assert.equal(defaults[key], 'denied');
    }
    await page.locator('[data-cc=reject]').click();
    await page.reload();
    assert.deepEqual(requests, []);
    await page.locator('#wct-preferences').click();
    await page.locator('[data-cc=toggle]').click();
    await page.locator('#cc-analytics').check();
    await page.locator('[data-cc=save]').click();
    await page.waitForFunction(() => loaded.length >= 2 && window.clarity?.q);
    assert.deepEqual(requests.slice().sort(), ['clarity','ga4']);
    assert.equal(await page.evaluate(() => window.fbq || window.ttq), undefined);
    assert.equal(await page.evaluate(() => clarity.q[0][1].ad_Storage), 'denied');
    await page.locator('#wct-preferences').click();
    await page.locator('[data-cc=accept]').click();
    await page.waitForFunction(() => loaded.length >= 5 && window.fbq?.queue.length >= 3);
    assert.deepEqual(requests.slice().sort(), Object.keys(ids).sort());
    assert.ok(await page.evaluate(() => loaded.every(r => r.first === 'default')));
    assert.equal(await page.evaluate(() => dataLayer.filter(e => e[0] === 'config').length), 1);
    assert.ok(await page.evaluate(() => dataLayer.findIndex(e => e[1] === 'update' && e[2].ad_storage === 'granted') <
      dataLayer.findIndex(e => e.event === 'gtm.js')));
    assert.equal(await page.evaluate(() => fbq.queue[2][2]), 'PageView');
    assert.equal(await page.evaluate(() => ttq.filter(e => e[0] === 'page').length), 1);
    await page.locator('#wct-preferences').click();
    await page.locator('[data-cc=reject]').click();
    const stopped = await page.evaluate(id => ({
      analytics: window['ga-disable-' + id], clarity: clarity.q.at(-1)[0], meta: fbq.queue.at(-1)[1],
      tiktok: ttq.slice(-2).map(e => e[0]), reloads: reloads.slice().sort(),
      consent: dataLayer.filter(e => e[1] === 'update').at(-1)[2]
    }), ids.ga4);
    assert.equal(stopped.analytics, true);
    assert.equal(stopped.clarity, 'stop');
    assert.equal(stopped.meta, 'revoke');
    assert.deepEqual(stopped.tiktok, ['revokeConsent','disableCookie']);
    assert.deepEqual(stopped.reloads, ['clarity','gtm']);
    assert.equal(await page.locator('.wct-reload').count(), 1);
    assert.ok(Object.values(stopped.consent).every(value => value === 'denied'));
    await page.locator('#wct-preferences').click();
    await page.locator('[data-cc=accept]').click();
    assert.equal(await page.evaluate(id => window['ga-disable-' + id], ids.ga4), false);
    assert.equal(await page.locator('.wct-reload').count(), 0);
    assert.equal(await page.evaluate(() => fbq.queue.at(-1)[1]), 'grant');
    assert.equal(await page.evaluate(() => ttq.filter(e => e[0] === 'page').length), 1);
    assert.equal(requests.length, 5);
    assert.deepEqual(await page.evaluate(() => errors), []);
    requests.length = 0;
    await page.reload();
    await page.waitForFunction(() => loaded.length >= 5);
    assert.deepEqual(requests.slice().sort(), Object.keys(ids).sort());
    await page.locator('#wct-preferences').click();
    await page.locator('[data-cc=reject]').click();
    requests.length = 0;
    await Promise.all([page.waitForEvent('load'), page.locator('.wct-reload').click()]);
    assert.deepEqual(requests, []);
  });

  await scenario('marketing alone excludes GTM, GA4 and Clarity', async page => {
    const requests = await fixture(page);
    await page.goto(base + '/host');
    await page.locator('[data-cc=toggle]').click();
    await page.locator('#cc-marketing').check();
    await page.locator('[data-cc=save]').click();
    await page.waitForFunction(() => loaded.length >= 2);
    assert.deepEqual(requests.sort(), ['meta','tiktok']);
  });

  await scenario('GPC suppresses both ad pixels and the container', async page => {
    const requests = await fixture(page);
    await page.goto(base + '/host');
    await page.locator('[data-cc=accept]').click();
    await page.waitForFunction(() => loaded.length >= 2);
    assert.deepEqual(requests.sort(), ['clarity','ga4']);
  }, { gpc:true });

  await scenario('HTTP preview never loads vendors or grants live consent', async page => {
    const requests = await fixture(page);
    await page.goto(base + '/preview.html');
    await page.locator('[data-cc=accept]').click();
    await page.goto(base + '/host');
    assert.equal(await page.locator('.cc-root').count(), 1);
    assert.deepEqual(requests, []);
  });

  await scenario('consent syncs only between tabs using the same provider IDs', async page => {
    const requests = await fixture(page, { ids: { meta: ids.meta } });
    await page.goto(base + '/host');
    await page.locator('[data-cc=accept]').click();
    await page.waitForFunction(() => window.fbq?.queue.length === 3);
    const same = await page.context().newPage();
    const changed = await page.context().newPage();
    const sameRequests = await fixture(same, { ids: { meta: ids.meta } });
    const changedRequests = await fixture(changed, { ids: { meta: '222222222222222' } });
    await same.goto(base + '/host');
    await same.waitForFunction(() => window.fbq?.queue.length === 3);
    await changed.goto(base + '/host');
    await changed.locator('[data-cc=accept]').waitFor();
    assert.deepEqual(changedRequests, []);
    await same.locator('#wct-preferences').click();
    await same.locator('[data-cc=reject]').click();
    await page.waitForFunction(() => fbq.queue.at(-1)[1] === 'revoke');
    assert.deepEqual(requests, ['meta']);
    assert.deepEqual(sameRequests, ['meta']);
    assert.equal(await changed.locator('[data-cc=accept]').isVisible(), true);
    assert.deepEqual(changedRequests, []);
  });

  await scenario('late pixel load cannot queue a page view after withdrawal', async page => {
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    await fixture(page, { ids: { meta:ids.meta }, wait });
    await page.goto(base + '/host');
    await Promise.all([page.waitForRequest(expected.meta), page.locator('[data-cc=accept]').click()]);
    await page.locator('#wct-preferences').click();
    await page.locator('[data-cc=reject]').click();
    release();
    await page.waitForFunction(() => loaded.length === 1);
    assert.deepEqual(await page.evaluate(() => fbq.queue.map(e => Array.from(e))), [['consent','revoke']]);
  });

  await scenario('failed vendor does not disable other tags or the banner', async page => {
    await fixture(page, { fail:'tiktok' });
    await page.goto(base + '/host');
    await page.locator('[data-cc=accept]').click();
    await page.waitForFunction(() => errors.length && loaded.length >= 4);
    assert.equal(await page.evaluate(() => errors[0].vendor), 'tiktok');
    await page.locator('#wct-preferences').click();
    await page.locator('[data-cc=reject]').click();
  });
};

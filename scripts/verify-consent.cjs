// Opt-in local QA. Test only the Web Compliance controls in isolated visits.
'use strict';
const { requestProvider, cookieProvider, tools, toolList, flowReport } = require('../docs/site/scan-report.js');

// Group repeated loader requests by tool and destination. Ignore event traffic,
// cache busters and query ordering. The identifier never leaves this process.
function loader(value) {
  const url = new URL(value);
  const path = url.pathname;
  const id = url.searchParams.get('id') || '';
  switch (requestProvider(value)) {
    case 'Google tag / Tag Manager':
      if (path === '/gtag/js' && /^G-/.test(id)) return ['ga4', id];
      if (path === '/gtm.js' && /^GTM-/.test(id)) return ['gtm', id];
      break;
    case 'Meta Pixel':
      if (path.endsWith('/fbevents.js')) return ['meta', ''];
      break;
    case 'Microsoft Clarity':
      if (/^\/tag\/[^/]+\/?$/.test(path)) return ['clarity', path.split('/')[2]];
      break;
    case 'TikTok Pixel':
      if (path === '/i18n/pixel/events.js') return ['tiktok', url.searchParams.get('sdkid') || ''];
  }
}

function newLoader(tool) {
  return { tool, requests: 0, failures: 0, duplicate: false, error: false };
}

// Count the start of each request in exactly one interval. Later failures
// belong to that same row, even when the consent state has since changed.
function recorder(context) {
  const inflight = new WeakMap();
  const seen = new Set();
  const repeatedTags = new Set();
  let current, jar = new Map();
  function match(provider) {
    if (!current.matches.has(provider)) current.matches.set(provider, { provider, requests: 0, cookies: 0, retained: 0 });
    return current.matches.get(provider);
  }
  function entry(tool) {
    if (!current.loaders.has(tool)) current.loaders.set(tool, newLoader(tool));
    return current.loaders.get(tool);
  }
  context.on('request', request => {
    if (!current) return;
    const provider = requestProvider(request.url());
    if (!provider) return;
    match(provider).requests++;
    if (request.resourceType() !== 'script') return;
    const script = loader(request.url());
    if (!script) return;
    const item = entry(script[0]);
    item.requests++;
    inflight.set(request, item);
    const key = JSON.stringify(script);
    if (seen.has(key)) item.duplicate = true;
    seen.add(key);
  });
  function failed(request) {
    const item = inflight.get(request);
    if (item) item.failures++;
    inflight.delete(request);
  }
  context.on('requestfailed', failed);
  context.on('response', response => {
    if (response.status() >= 400) failed(response.request());
  });

  return {
    start(phase) {
      if (phase === 'reloaded') {
        seen.clear();
        repeatedTags.clear();
      }
      current = { phase, matches: new Map(), loaders: new Map() };
    },
    async finish(page) {
      const cookies = await context.cookies();
      const next = new Map();
      for (const c of cookies) {
        const provider = cookieProvider(c.name);
        if (!provider) continue;
        const key = JSON.stringify([c.domain, c.path, c.name, c.partitionKey]);
        const row = match(provider);
        row.cookies++;
        if (jar.get(key) === c.value) row.retained++;
        next.set(key, c.value);
      }
      jar = next;
      // A browser may coalesce identical script requests. Check the actual
      // script elements too and flag a repeated pair only once per document.
      const scripts = await page.locator('script[src]').evaluateAll(nodes => nodes
        .filter(el => !el.type || /^(module|(?:text|application)\/(?:java|ecma)script)$/i.test(el.type.trim()))
        .map(el => el.src));
      const addresses = new Set();
      for (const src of scripts) {
        if (typeof src !== 'string' || !URL.canParse(src)) continue;
        const script = loader(src);
        if (!script) continue;
        const key = JSON.stringify(script);
        if (addresses.has(key) && !repeatedTags.has(key)) {
          entry(script[0]).duplicate = true;
          repeatedTags.add(key);
        }
        addresses.add(key);
      }
      const errors = await page.evaluate(() => Array.isArray(window.__wctScanErrors)
        ? window.__wctScanErrors.splice(0, 20) : []);
      if (Array.isArray(errors)) {
        for (const key of errors) {
          if (typeof key === 'string' && Object.hasOwn(tools, key)) entry(key).error = true;
        }
      }
      const widgetVisible = await page.locator('.cc-root[role="dialog"] [data-cc="toggle"]').first().isVisible();
      return {
        phase: current.phase, widgetVisible, totalCookies: cookies.length,
        matches: [...current.matches.values()].sort((a, b) => a.provider.localeCompare(b.provider)),
        loaders: [...current.loaders.values()].sort((a, b) => a.tool.localeCompare(b.tool))
      };
    }
  };
}

class Stop extends Error {}

async function verifyConsent(browser, target, options = {}) {
  const { observationMs = 3000, prepareContext } = options;
  const expected = options.expected == null ? null : toolList(options.expected);
  const url = new URL(target);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      !Number.isSafeInteger(observationMs) || observationMs < 1 || observationMs > 60000) throw new Error('Invalid scan settings');
  const steps = [];
  async function visit(accept) {
    const context = await browser.newContext({ acceptDownloads: false, reducedMotion: 'reduce' });
    try {
      if (prepareContext) await prepareContext(context);
      const page = await context.newPage();
      page.setDefaultTimeout(3500);
      await page.addInitScript(() => {
        const errors = window.__wctScanErrors = [];
        window.addEventListener('compliance:tracker-error', event => {
          const key = event.detail?.vendor;
          if (typeof key === 'string' && key.length < 12 && errors.length < 20) errors.push(key);
        });
      });
      const record = recorder(context);
      let moved = false, navigating = false;
      page.on('framenavigated', frame => {
        if (frame === page.mainFrame() && !navigating) moved = true;
      });
      function guard() {
        if (new URL(page.url()).origin !== url.origin) throw new Stop('origin_changed');
        if (moved) throw new Stop('navigation');
      }
      async function observe() {
        await page.waitForTimeout(observationMs);
        guard();
        steps.push(await record.finish(page));
        guard();
      }
      async function load(phase) {
        record.start(phase);
        navigating = true;
        const config = { waitUntil: 'domcontentloaded', timeout: 30000 };
        const response = await (phase === 'reloaded' ? page.reload(config) : page.goto(url.href, config))
          .catch(() => { throw new Stop('page_unavailable'); });
        navigating = false;
        guard();
        if (!response?.ok()) throw new Stop('page_unavailable');
        await observe();
      }
      async function control(action) {
        guard();
        const preferences = action === 'preferences';
        const selector = preferences ? 'button#wct-preferences.wct-preferences[type="button"]'
          : '.cc-root[role="dialog"] button.cc-btn[type="button"][data-cc="' + action + '"]';
        const locator = page.locator(selector);
        const reason = preferences ? 'preferences_missing' : 'widget_missing';
        if (await locator.count() !== 1 || !await locator.isVisible()) throw new Stop(reason);
        // Bind to the verified element so navigation cannot retarget the click.
        const handle = await locator.elementHandle();
        const recognized = await handle.evaluate((el, prefs) => {
          const cc = window.CookieConsent;
          return !!cc && cc._model === 'opt_in' && typeof cc.show === 'function' &&
            (prefs ? !cc._root : cc._root === el.closest('.cc-root'));
        }, preferences);
        if (!recognized) throw new Stop(reason);
        guard();
        return handle;
      }
      async function confirmed(allowed) {
        guard();
        return page.evaluate(value => {
          const cc = window.CookieConsent;
          return !!cc && !cc._root && cc._consent?.analytics === value && cc._consent.marketing === value;
        }, allowed);
      }
      async function choose(phase) {
        const allowed = phase === 'accepted';
        const button = await control(allowed ? 'accept' : 'reject');
        record.start(phase);
        await button.click();
        await observe();
        if (!await confirmed(allowed)) throw new Stop('choice_unconfirmed');
      }

      await load(accept ? 'before_accept' : 'before_reject');
      await choose(accept ? 'accepted' : 'rejected');
      if (accept) {
        await (await control('preferences')).click();
        await choose('withdrawn');
        await load('reloaded');
        if (!await confirmed(false)) throw new Stop('choice_not_saved');
      }
    } finally {
      await context.close();
    }
  }

  let stopped = null;
  try {
    await visit(false);
    await visit(true);
  } catch (error) {
    stopped = error instanceof Stop ? error.message : 'action_failed';
  }
  return flowReport({ phase: 'consent_flow', schema: 2, observationMs, expected, steps, stopped });
}

module.exports = { verifyConsent, loader };

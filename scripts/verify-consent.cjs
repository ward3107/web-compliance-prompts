// Opt-in local QA. Test only the Web Compliance controls in isolated visits.
'use strict';
const { requestProvider, cookieProvider, tools, toolList, flowReport, phases, destinations, plan } = require('../docs/site/scan-report.js');

// A redirect can set cookies on another origin and return to the starting URL.
function crossedOrigin(response, origin) {
  for (let request = response.request(); request; request = request.redirectedFrom()) {
    if (new URL(request.url()).origin !== origin) return true;
  }
  return false;
}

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
    start(phase, newDocument = false) {
      if (newDocument) {
        seen.clear();
        repeatedTags.clear();
      }
      current = { phase, matches: new Map(), loaders: new Map() };
    },
    async finish(page, collectNames) {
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
      const observation = {
        phase: current.phase, widgetVisible, totalCookies: cookies.length,
        matches: [...current.matches.values()].sort((a, b) => a.provider.localeCompare(b.provider)),
        loaders: [...current.loaders.values()].sort((a, b) => a.tool.localeCompare(b.tool))
      };
      return { observation, names: collectNames ? cookies.map(c => c.name) : null };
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
  const { advanced = false, pages = [], checkout = '' } = options;
  const targets = destinations(url, pages, checkout);
  if (typeof advanced !== 'boolean' || (!advanced && targets.length)) throw new Error('Advanced mode required');
  const layout = advanced ? { schema: 3, pages: pages.length, checkout: Boolean(checkout) } : { schema: 2 };
  const order = advanced ? plan(layout.pages, layout.checkout) : phases.map(phase => ({ phase }));
  const steps = [];

  async function visit(group) {
    const gpc = group[0].phase === 'before_gpc';
    const context = await browser.newContext({
      acceptDownloads: false, reducedMotion: 'reduce',
      ...(checkout ? { serviceWorkers: 'block' } : {}),
      ...(gpc ? { extraHTTPHeaders: { 'Sec-GPC': '1' } } : {})
    });
    try {
      if (prepareContext) await prepareContext(context);
      if (gpc) await context.addInitScript(() => {
        Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
      });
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
      if (checkout) {
        // Keep the guard active across navigations. A departing checkout can
        // still send beacons after the next page has started loading.
        await context.route('**/*', route => {
          if (!['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())) return route.abort();
          return route.fallback();
        });
        // During teardown the browser can outlive Playwright's request route.
        // Stop beacons and keepalive fetches before pagehide handlers run.
        await context.addInitScript(() => {
          window.addEventListener('pagehide', () => {
            const policy = document.createElement('meta');
            policy.httpEquiv = 'Content-Security-Policy';
            policy.content = "connect-src 'none'; form-action 'none'";
            document.head?.append(policy);
          }, { capture: true });
        });
      }
      page.on('framenavigated', frame => {
        if (frame === page.mainFrame() && !navigating) moved = true;
      });
      function guard() {
        if (new URL(page.url()).origin !== url.origin) throw new Stop('origin_changed');
        if (moved) throw new Stop('navigation');
      }
      async function load(phase, destination) {
        navigating = true;
        const config = { waitUntil: 'domcontentloaded', timeout: 30000 };
        const response = await (phase === 'reloaded' && destination === url ? page.reload(config) : page.goto(destination.href, config))
          .catch(() => { throw new Stop('page_unavailable'); });
        navigating = false;
        guard();
        if (!response?.ok()) throw new Stop('page_unavailable');
        if (crossedOrigin(response, url.origin)) throw new Stop('origin_changed');
        if (advanced && new URL(page.url()).pathname.replace(/\/$/, '') !== destination.pathname.replace(/\/$/, '')) {
          throw new Stop('page_changed');
        }
      }
      async function control(action) {
        guard();
        const preferences = action === 'preferences';
        const checkbox = action === 'analytics' || action === 'marketing';
        const selector = preferences ? 'button#wct-preferences.wct-preferences[type="button"]'
          : '.cc-root[role="dialog"] ' + (checkbox ? 'input[type="checkbox"]#cc-' + action
            : 'button.cc-btn[type="button"][data-cc="' + action + '"]');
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

      async function choose(phase) {
        if (phase === 'withdrawn') await (await control('preferences')).click();
        if (phase === 'analytics' || phase === 'marketing') {
          await (await control('toggle')).click();
          for (const category of ['analytics', 'marketing']) {
            await (await control(category)).setChecked(phase === category);
          }
          await (await control('save')).click();
        } else {
          await (await control(['accepted', 'gpc'].includes(phase) ? 'accept' : 'reject')).click();
        }
      }

      for (const step of group) {
        const { phase, page: index } = step;
        const initial = phase.startsWith('before_');
        const destination = index === 'checkout' ? targets.at(-1) : index ? targets[index - 1] : url;
        const navigate = initial || Boolean(index) || phase === 'reloaded' || phase === 'return_accepted';
        if (options.onProgress) await options.onProgress(steps.length + 1, order.length);
        record.start(phase, navigate);
        if (navigate) await load(phase, destination);
        else await choose(phase);
        await page.waitForTimeout(observationMs);
        guard();
        // A redirect can destroy the document while we read it. Recheck the
        // origin on both success and failure before adding any observations.
        const { observation, names } = await record.finish(page, !!options.onCookieNames).finally(guard);
        steps.push({ ...observation, ...step });
        if (names) options.onCookieNames(names);
        if (gpc && !await page.evaluate(() =>
          navigator.globalPrivacyControl === true && window.CookieConsent?._gpc === true)) throw new Stop('gpc_unconfirmed');
        if (!initial) {
          const both = phase === 'accepted' || phase === 'return_accepted';
          const confirmed = await page.evaluate(({ analytics, marketing }) => {
            const cc = window.CookieConsent;
            return !!cc && !cc._root && cc._consent?.analytics === analytics && cc._consent.marketing === marketing;
          }, { analytics: both || phase === 'analytics' || phase === 'gpc', marketing: both || phase === 'marketing' });
          if (!confirmed) throw new Stop(navigate ? 'choice_not_saved' : 'choice_unconfirmed');
        }
      }
    } finally {
      await context.close();
    }
  }

  let stopped = null;
  try {
    const visits = [];
    for (const step of order) {
      if (step.phase.startsWith('before_')) visits.push([]);
      visits.at(-1).push(step);
    }
    for (const group of visits) await visit(group);
  } catch (error) {
    stopped = error instanceof Stop ? error.message : 'action_failed';
  }
  return flowReport({ phase: 'consent_flow', ...layout, observationMs, expected, steps, stopped });
}

module.exports = { verifyConsent, loader, crossedOrigin };

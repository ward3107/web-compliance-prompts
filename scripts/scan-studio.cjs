'use strict';

// A desktop-only control window. The remote page runs in a separate browser
// process and never receives the binding or a route to a local HTTP service.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { scanPage, targetUrl } = require('./scan-consent.cjs');
const { verifyConsent } = require('./verify-consent.cjs');
const { capture } = require('../docs/site/cookie-inventory.js');
const { scanAccessibility } = require('./scan-accessibility.cjs');

const origin = 'https://scan-studio.invalid';
const assets = new Map([
  ['/scan.html', 'text/html'], ['/scan.css', 'text/css'], ['/scan.js', 'text/javascript'],
  ['/studio-shell.css', 'text/css'], ['/scan-client.css', 'text/css'], ['/scan-client.js', 'text/javascript'],
  ['/cookie-database.js', 'text/javascript'], ['/cookie-inventory.js', 'text/javascript'],
  ['/scan-inventory.css', 'text/css'], ['/scan-inventory.js', 'text/javascript'],
  ['/accessibility-report.js', 'text/javascript'], ['/scan-accessibility.js', 'text/javascript'],
  ['/scan-accessibility.css', 'text/css'],
  ['/scan-report.js', 'text/javascript'], ['/scan-flow.js', 'text/javascript'],
  ['/scan-compare.js', 'text/javascript'], ['/ui-language.js', 'text/javascript']
]);

async function openStudio(browser, visitorOptions = {}) {
  const context = await browser.newContext({ viewport: null, serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || !assets.has(url.pathname)) return route.abort();
    return route.fulfill({
      contentType: assets.get(url.pathname) + '; charset=utf-8',
      headers: {
        'Content-Security-Policy': "default-src 'none'; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        'Cache-Control': 'no-store'
      },
      body: fs.readFileSync(path.join(__dirname, '../docs/site', url.pathname))
    });
  });
  const page = await context.newPage();
  let busy = false;
  let worker;
  page.on('close', () => { if (worker) void worker.close(); });
  async function visit(frame, value, run) {
    const source = new URL(frame.url());
    if (frame !== page.mainFrame() || source.origin !== origin || source.pathname !== '/scan.html' ||
        busy || typeof value !== 'string' || value.length > 2048) return null;
    busy = true;
    try {
      const target = targetUrl(value);
      worker = await chromium.launch(visitorOptions);
      if (page.isClosed()) return null;
      return await run(worker, target);
    } catch {
      // Never expose URLs, tokens or browser diagnostics in the controller.
      return null;
    } finally {
      if (worker) await worker.close();
      worker = null;
      busy = false;
    }
  }
  await page.exposeBinding('runAccessibilityScan', ({ frame }, value, viewport) =>
    visit(frame, value, async (visitor, target) => {
      let locations;
      const report = await scanAccessibility(visitor, target, viewport, data => { locations = data; });
      return { report, locations };
    }));
  await page.exposeBinding('runConsentScan', ({ frame }, value, verify = false, expected = null, extra = null, collect = false) => {
    if (typeof verify !== 'boolean' || typeof collect !== 'boolean') return null;
    return visit(frame, value, async (worker, target) => {
      const inventory = collect ? capture() : null;
      let report;
      if (verify) {
        report = await verifyConsent(worker, target, {
          expected, advanced: extra !== null, pages: extra?.pages, checkout: extra?.checkout,
          onCookieNames: inventory?.observe,
          onProgress: (step, total) => page.evaluate(([step, total]) => {
            window.dispatchEvent(new CustomEvent('scan:progress', { detail: { step, total } }));
          }, [step, total])
        });
      } else {
        const visitor = await worker.newPage({ acceptDownloads: false });
        report = await scanPage(visitor, target, undefined, inventory?.observe);
      }
      if (!inventory) return report;
      // Never carry a partial or redirected inventory into a policy draft.
      return { report, inventory: report.stopped || report.changedOrigin ? null : inventory.result() };
    });
  });
  await page.goto(origin + '/scan.html');
  return page;
}

async function main() {
  const browser = await chromium.launch({ headless: false });
  try {
    const page = await openStudio(browser);
    await new Promise(resolve => page.once('close', resolve));
  } finally {
    await browser.close();
  }
}
if (require.main === module) {
  main().catch(() => {
    console.error('Scanner could not open. Check the desktop display and run npx playwright install chromium.');
    process.exitCode = 1;
  });
}
module.exports = { openStudio };

'use strict';

// A desktop-only control window. The remote page runs in a separate browser
// process and never receives the binding or a route to a local HTTP service.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { scanPage, targetUrl } = require('./scan-consent.cjs');
const { verifyConsent } = require('./verify-consent.cjs');

const origin = 'https://scan-studio.invalid';
const assets = new Map([
  ['/scan.html', 'text/html'], ['/scan.css', 'text/css'], ['/scan.js', 'text/javascript'],
  ['/studio-shell.css', 'text/css'], ['/scan-client.css', 'text/css'], ['/scan-client.js', 'text/javascript'],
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
  await page.exposeBinding('runConsentScan', async ({ frame }, value, verify = false, expected = null, extra = null) => {
    const source = new URL(frame.url());
    if (frame !== page.mainFrame() || source.origin !== origin || source.pathname !== '/scan.html' ||
        busy || typeof value !== 'string' || value.length > 2048 || typeof verify !== 'boolean') return null;
    busy = true;
    try {
      const target = targetUrl(value);
      worker = await chromium.launch(visitorOptions);
      if (page.isClosed()) return null;
      if (verify) return await verifyConsent(worker, target, {
        expected, advanced: extra !== null, pages: extra?.pages, checkout: extra?.checkout,
        onProgress: (step, total) => page.evaluate(([step, total]) => {
          window.dispatchEvent(new CustomEvent('scan:progress', { detail: { step, total } }));
        }, [step, total])
      });
      const visitor = await worker.newPage({ acceptDownloads: false });
      return await scanPage(visitor, target);
    } catch {
      // Do not pass a URL, a redirect token or browser diagnostics to the page.
      return null;
    } finally {
      if (worker) await worker.close();
      worker = null;
      busy = false;
    }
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

// Local QA only. Passive by default. --verify opts into two interactive visits.
'use strict';

const fs = require('node:fs');
const { requestProvider, cookieProvider, manifest, destinations } = require('../docs/site/scan-report.js');
const { verifyConsent, crossedOrigin } = require('./verify-consent.cjs');

function targetUrl(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Expected HTTP(S) without credentials');
  }
  return url;
}

async function scanPage(page, value, observationMs = 3000, onCookieNames) {
  const url = targetUrl(value);
  const context = page.context();
  const counts = new Map();
  function count(provider, type) {
    if (!provider) return;
    if (!counts.has(provider)) counts.set(provider, { provider, requests: 0, cookies: 0 });
    counts.get(provider)[type]++;
  }
  const onRequest = request => count(requestProvider(request.url()), 'requests');
  let leftOrigin = false;
  const onNavigation = frame => {
    if (frame === page.mainFrame() && new URL(frame.url()).origin !== url.origin) leftOrigin = true;
  };
  context.on('request', onRequest);
  page.on('framenavigated', onNavigation);
  try {
    const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!response?.ok()) throw new Error('Page unavailable');
    await page.waitForTimeout(observationMs);
    const jar = await context.cookies();
    for (const cookie of jar) count(cookieProvider(cookie.name), 'cookies');
    const widgetVisible = await page.locator('.cc-root[role="dialog"] [data-cc="toggle"]').first().isVisible();
    const changedOrigin = leftOrigin || crossedOrigin(response, url.origin) || new URL(page.url()).origin !== url.origin;
    if (onCookieNames && !changedOrigin) onCookieNames(jar.map(cookie => cookie.name));
    return {
      phase: 'before_choice',
      observationMsAfterDOMContentLoaded: observationMs,
      changedOrigin, widgetVisible,
      totalCookies: jar.length,
      matches: [...counts.values()].sort((a, b) => a.provider.localeCompare(b.provider)),
      result: counts.size ? 'review_required' : 'no_known_signatures_observed'
    };
  } finally {
    page.off('framenavigated', onNavigation);
    context.off('request', onRequest);
  }
}

function readManifest(file) {
  const limit = 64 * 1024;
  // Inspect and read the same open file. Bound the read even if it grows
  // after inspection, and avoid waiting on pipes passed by mistake.
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > limit) throw new Error('Invalid manifest');
    const bytes = Buffer.alloc(stat.size + 1);
    let used = 0;
    while (used < bytes.length) {
      const n = fs.readSync(fd, bytes, used, bytes.length - used, null);
      if (!n) break;
      used += n;
    }
    if (used !== stat.size) throw new Error('Manifest size changed');
    return manifest(JSON.parse(bytes.toString('utf8', 0, used)));
  } finally {
    fs.closeSync(fd);
  }
}

function parseArgs(args) {
  const advanced = args[0] === '--advanced';
  const verify = advanced || args[0] === '--verify';
  if (!verify && args.length === 1) return { target: targetUrl(args[0]), verify };
  if (!verify || args.length < 2 || args.length % 2) throw new Error('Usage');
  const target = targetUrl(args[1]);
  let file, checkout = '';
  const pages = [];
  for (let i = 2; i < args.length; i += 2) {
    const value = args[i + 1];
    if (!value) throw new Error('Missing value');
    if (args[i] === '--manifest' && !file) file = value;
    else if (advanced && args[i] === '--page') pages.push(value);
    else if (advanced && args[i] === '--checkout' && !checkout) checkout = value;
    else throw new Error('Usage');
  }
  destinations(target, pages, checkout);
  const expected = file ? readManifest(file) : null;
  return { target, verify, expected, ...(advanced ? { advanced, pages, checkout } : {}) };
}

async function main(args) {
  let settings;
  try {
    settings = parseArgs(args);
  } catch {
    console.error('Usage: node scripts/scan-consent.cjs [--verify | --advanced] https://authorized.example/ [--manifest PLATFORM.json] [--page /shop] [--checkout /checkout]\n' +
      'Interactive checks make real consent choices. Extra pages require --advanced. Use up to three distinct same-origin pages and one test checkout without queries or fragments.');
    return 2;
  }
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  try {
    if (settings.verify) {
      const report = await verifyConsent(browser, settings.target, settings);
      console.log(JSON.stringify(report, null, 2));
      return report.stopped ? 2 : report.result === 'review_required' ? 1 : 0;
    }
    const page = await browser.newPage({ acceptDownloads: false });
    const report = await scanPage(page, settings.target);
    console.log(JSON.stringify(report, null, 2));
    return report.matches.length ? 1 : 0;
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(() => {
    // Browser diagnostics may contain the page URL or a token in a redirect.
    console.error('Scan incomplete. Check Playwright Chromium installation and page availability.');
    process.exitCode = 2;
  });
}
module.exports = { scanPage, targetUrl, requestProvider, cookieProvider, parseArgs };

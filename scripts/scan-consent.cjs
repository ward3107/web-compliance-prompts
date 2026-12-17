// Local QA only. Open one authorized page in a fresh browser, without clicking.
'use strict';

const domains = [
  ['Google Analytics', 'google-analytics.com', 'analytics.google.com'],
  ['Google tag / Tag Manager', 'googletagmanager.com'],
  ['Google Ads', 'doubleclick.net', 'googleadservices.com', 'googlesyndication.com'],
  ['Microsoft Clarity', 'clarity.ms'],
  ['Microsoft Advertising', 'bat.bing.com'],
  ['Hotjar', 'hotjar.com', 'hotjar.io'],
  ['LinkedIn Insight', 'snap.licdn.com', 'px.ads.linkedin.com'],
  ['TikTok Pixel', 'analytics.tiktok.com']
];
const cookies = [
  ['Google Analytics', /^(_ga(_.*)?|_gid|_gat(_.*)?|__utm[abcz])$/],
  ['Google Ads', /^_gcl_/],
  ['Meta Pixel', /^_fb[pc]$/],
  ['Microsoft Clarity', /^_cl(ck|sk)$/],
  ['Microsoft Advertising', /^_uet(vid|sid)$/],
  ['Hotjar', /^_hj(Session|AbsoluteSession|FirstSeen)/],
  ['TikTok Pixel', /^(_ttp|_tt_enable_cookie)$/]
];

function targetUrl(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Expected HTTP(S) without credentials');
  }
  return url;
}

function requestProvider(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol)) return;
  const host = url.hostname.replace(/\.$/, '');
  if ((host === 'connect.facebook.net' && url.pathname.endsWith('/fbevents.js')) ||
      (['www.facebook.com', 'facebook.com'].includes(host) && /^\/tr\/?$/.test(url.pathname))) {
    return 'Meta Pixel';
  }
  return domains.find(([, ...suffixes]) =>
    suffixes.some(domain => host === domain || host.endsWith('.' + domain)))?.[0];
}

function cookieProvider(name) {
  return cookies.find(([, pattern]) => pattern.test(name))?.[0];
}

async function scanPage(page, value, observationMs = 3000) {
  const url = targetUrl(value);
  const context = page.context();
  const counts = new Map();
  function count(provider, type) {
    if (!provider) return;
    if (!counts.has(provider)) counts.set(provider, { provider, requests: 0, cookies: 0 });
    counts.get(provider)[type]++;
  }
  const onRequest = request => count(requestProvider(request.url()), 'requests');
  context.on('request', onRequest);
  try {
    const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!response?.ok()) throw new Error('Page unavailable');
    await page.waitForTimeout(observationMs);
    const jar = await context.cookies();
    for (const cookie of jar) count(cookieProvider(cookie.name), 'cookies');
    return {
      phase: 'before_choice',
      observationMsAfterDOMContentLoaded: observationMs,
      changedOrigin: new URL(page.url()).origin !== url.origin,
      widgetVisible: await page.locator('.cc-root[role="dialog"] [data-cc="toggle"]').first().isVisible(),
      totalCookies: jar.length,
      matches: [...counts.values()].sort((a, b) => a.provider.localeCompare(b.provider)),
      result: counts.size ? 'review_required' : 'no_known_signatures_observed'
    };
  } finally {
    context.off('request', onRequest);
  }
}

async function main(args) {
  let target;
  try {
    if (args.length !== 1) throw new Error();
    target = targetUrl(args[0]);
  } catch {
    console.error('Usage: node scripts/scan-consent.cjs https://your-authorized-site.example/ (no credentials)');
    return 2;
  }
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ acceptDownloads: false });
    const report = await scanPage(page, target);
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
module.exports = { scanPage, targetUrl, requestProvider, cookieProvider };

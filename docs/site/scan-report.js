// Share provider signatures and the import format with both scanner clients.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ScanReport = factory();
})(globalThis, function () {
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

  const providers = new Set([...domains, ...cookies].map(([name]) => name));

  // Reconstruct an aggregate-only report. Never render or export unknown fields.
  function validate(data) {
    const count = n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000;
    const invalid = () => { throw new Error('Invalid consent report'); };
    if (!data || data.phase !== 'before_choice' || !count(data.observationMsAfterDOMContentLoaded) ||
        typeof data.changedOrigin !== 'boolean' || typeof data.widgetVisible !== 'boolean' ||
        !count(data.totalCookies) || !Array.isArray(data.matches) || data.matches.length > providers.size) invalid();
    const seen = new Set();
    let matchedCookies = 0;
    const matches = data.matches.map(({ provider, requests, cookies }) => {
      if (!providers.has(provider) || seen.has(provider) || !count(requests) || !count(cookies) ||
          !(requests + cookies)) invalid();
      seen.add(provider);
      matchedCookies += cookies;
      return { provider, requests, cookies };
    });
    const result = matches.length ? 'review_required' : 'no_known_signatures_observed';
    if (matchedCookies > data.totalCookies || result !== data.result) invalid();
    return {
      phase: 'before_choice', observationMsAfterDOMContentLoaded: data.observationMsAfterDOMContentLoaded,
      changedOrigin: data.changedOrigin, widgetVisible: data.widgetVisible,
      totalCookies: data.totalCookies, matches, result
    };
  }
  return { requestProvider, cookieProvider, validate };
});

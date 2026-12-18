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
  const tools = { ga4: 'Google Analytics 4', gtm: 'Google Tag Manager', meta: 'Meta Pixel',
    clarity: 'Microsoft Clarity', tiktok: 'TikTok Pixel' };
  const phases = ['before_reject', 'rejected', 'before_accept', 'accepted', 'withdrawn', 'reloaded'];
  const stops = ['origin_changed', 'page_unavailable', 'widget_missing', 'preferences_missing',
    'choice_unconfirmed', 'navigation', 'choice_not_saved', 'action_failed'];
  const count = n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000;
  const invalid = () => { throw new Error('Invalid consent report'); };

  function toolList(keys) {
    if (!Array.isArray(keys) || keys.length > Object.keys(tools).length ||
        keys.some(k => typeof k !== 'string' || !Object.hasOwn(tools, k)) ||
        new Set(keys).size !== keys.length) invalid();
    return [...keys];
  }

  // The installation manifest contains public tool keys. Never import project
  // answers, executable settings or a destination URL into the scanner.
  function manifest(data) {
    if (data?.format !== 'web-compliance-platform-route' || data.version !== 1 ||
        !['plugin', 'files', 'framework'].includes(data.delivery)) invalid();
    return toolList(data.configured_trackers);
  }

  function cleanMatches(data, flow) {
    if (!count(data.totalCookies) || !Array.isArray(data.matches) || data.matches.length > providers.size) invalid();
    const seen = new Set();
    let matchedCookies = 0;
    const matches = data.matches.map(({ provider, requests, cookies, retained }) => {
      if (!providers.has(provider) || seen.has(provider) || !count(requests) || !count(cookies) ||
          !(requests + cookies)) invalid();
      seen.add(provider);
      matchedCookies += cookies;
      if (!flow) return { provider, requests, cookies };
      if (!count(retained) || retained > cookies) invalid();
      return { provider, requests, cookies, retained };
    });
    if (matchedCookies > data.totalCookies) invalid();
    return matches;
  }

  // Derive the findings locally even on import. A saved verdict or text from
  // a third party must never replace the evidence captured for each step.
  function assess(step, expected) {
    const issues = [];
    const accepted = step.phase === 'accepted';
    if (!accepted) {
      if (step.matches.some(m => m.requests)) issues.push('requests');
      if (step.matches.some(m => m.cookies > m.retained)) issues.push('cookies');
      if (step.matches.some(m => m.retained)) issues.push('retained');
    }
    for (const item of step.loaders) {
      if (item.duplicate) issues.push('duplicate/' + item.tool);
      if (item.failures) issues.push('failed/' + item.tool);
      if (item.error) issues.push('integration/' + item.tool);
      if (accepted && expected && !expected.includes(item.tool) && item.requests) issues.push('extra/' + item.tool);
    }
    if (accepted && expected) {
      for (const key of expected) {
        if (!step.loaders.some(item => item.tool === key && item.requests)) issues.push('missing/' + key);
      }
    }
    return issues;
  }

  function flowReport(data) {
    const { observationMs, stopped } = data;
    if (data.schema !== 2 || data.phase !== 'consent_flow' || !count(observationMs) || !observationMs ||
        !Array.isArray(data.steps) || data.steps.length > phases.length ||
        (stopped === null ? data.steps.length !== phases.length : !stops.includes(stopped))) invalid();
    const expected = data.expected === null ? null : toolList(data.expected);
    const steps = data.steps.map((step, index) => {
      if (step.phase !== phases[index] || typeof step.widgetVisible !== 'boolean' ||
          !Array.isArray(step.loaders) || step.loaders.length > Object.keys(tools).length) invalid();
      toolList(step.loaders.map(item => item.tool));
      const loaders = step.loaders.map(({ tool, requests, failures, duplicate, error }) => {
        if (!count(requests) || !count(failures) || failures > requests ||
            typeof duplicate !== 'boolean' || typeof error !== 'boolean' ||
            !(requests || error || duplicate)) invalid();
        return { tool, requests, failures, duplicate, error };
      });
      const matches = cleanMatches(step, true);
      if (loaders.reduce((n, item) => n + item.requests, 0) > matches.reduce((n, m) => n + m.requests, 0)) invalid();
      for (const m of matches) {
        const previous = step.phase.startsWith('before_') ? null : data.steps[index - 1].matches.find(p => p.provider === m.provider);
        if (m.retained > (previous?.cookies || 0)) invalid();
      }
      const clean = { phase: step.phase, widgetVisible: step.widgetVisible, totalCookies: step.totalCookies, matches, loaders };
      return { ...clean, issues: assess(clean, expected) };
    });
    const result = stopped ? 'incomplete' : steps.some(s => s.issues.length) ? 'review_required' : 'no_issues_observed';
    return { schema: 2, phase: 'consent_flow', observationMs, expected, steps, stopped, result };
  }

  // Reconstruct an aggregate-only report. Never render or export unknown fields.
  function validate(data) {
    if (data?.phase === 'consent_flow') {
      const clean = flowReport(data);
      if (data.result !== clean.result) invalid();
      return clean;
    }
    if (!data || data.phase !== 'before_choice' || !count(data.observationMsAfterDOMContentLoaded) ||
        typeof data.changedOrigin !== 'boolean' || typeof data.widgetVisible !== 'boolean') invalid();
    const matches = cleanMatches(data, false);
    const result = matches.length ? 'review_required' : 'no_known_signatures_observed';
    if (result !== data.result) invalid();
    return {
      phase: 'before_choice', observationMsAfterDOMContentLoaded: data.observationMsAfterDOMContentLoaded,
      changedOrigin: data.changedOrigin, widgetVisible: data.widgetVisible,
      totalCookies: data.totalCookies, matches, result
    };
  }
  return { requestProvider, cookieProvider, validate, manifest, tools, phases, toolList, flowReport };
});

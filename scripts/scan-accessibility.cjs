// Local, single-page check. Keep the DOM, URLs and raw axe results inside the
// temporary visitor. Only fixed rule ids, impacts and counts reach the report.
'use strict';
const { targetUrl } = require('./scan-consent.cjs');
const { crossedOrigin } = require('./verify-consent.cjs');
const model = require('../docs/site/accessibility-report.js');

async function scanAccessibility(browser, value, viewport = 'desktop', onLocations) {
  const url = targetUrl(value);
  if (typeof viewport !== 'string' || !Object.hasOwn(model.viewports, viewport)) throw new Error('Invalid viewport');
  const axe = require('axe-core');
  if (axe.version !== model.engine) throw new Error('Unexpected engine version');
  const context = await browser.newContext({
    acceptDownloads: false, serviceWorkers: 'block', viewport: model.viewports[viewport]
  });
  let timer;
  try {
    const page = await context.newPage();
    let loaded = false, moved = false;
    page.on('framenavigated', frame => {
      if (frame === page.mainFrame() && (loaded || new URL(frame.url()).origin !== url.origin)) moved = true;
    });
    const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!response?.ok() || crossedOrigin(response, url.origin) || new URL(page.url()).origin !== url.origin) {
      throw new Error('Page unavailable');
    }
    loaded = true;
    const initial = page.url();
    const guard = () => {
      if (moved || page.url() !== initial) throw new Error('Page changed during check');
    };
    await page.waitForTimeout(1500);
    guard();
    await page.evaluate(axe.source);
    guard();
    const raw = await Promise.race([
      page.evaluate(async ({ tags, locate }) => {
        const result = await window.axe.run(document, {
          runOnly: { type: 'tag', values: tags }, iframes: false, selectors: false, elementRef: locate
        });
        // Build numeric paths inside the visitor. Never read id, class, text
        // or attributes into the report. Skip disconnected and shadow nodes.
        function position({ element }) {
          const path = [];
          while (element && element !== document.documentElement && path.length < 24) {
            const parent = element.parentElement;
            if (!parent) return null;
            path.unshift(Array.prototype.indexOf.call(parent.children, element) + 1);
            element = parent;
          }
          return element === document.documentElement ? path : null;
        }
        const summary = ({ id, impact, nodes }) => ({
          id, impact, count: nodes.length, paths: locate ? nodes.slice(0, 3).map(position).filter(Boolean) : []
        });
        return {
          engine: result.testEngine.version, passed: result.passes.length,
          violations: result.violations.map(summary), incomplete: result.incomplete.map(summary)
        };
      }, { tags: model.tags, locate: Boolean(onLocations) }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Check timed out')), 30000); })
    ]);
    guard();
    const report = model.validate({ ...raw, format: model.format, version: 1, viewport });
    if (onLocations) {
      const locations = {};
      for (const group of ['violations', 'incomplete']) {
        locations[group] = {};
        for (const { id, paths } of raw[group]) {
          if (!Array.isArray(paths)) continue;
          locations[group][id] = paths.slice(0, 3).filter(path => Array.isArray(path) &&
            path.length <= 24 && path.every(index => Number.isInteger(index) && index > 0 && index <= 1000000))
            .map(path => ':root' + path.map(index => ' > :nth-child(' + index + ')').join(''));
        }
      }
      onLocations(locations);
    }
    return report;
  } finally {
    clearTimeout(timer);
    await context.close();
  }
}

async function main(args) {
  const narrow = args[0] === '--narrow';
  if (args.length !== (narrow ? 2 : 1)) throw new Error('Invalid arguments');
  const target = targetUrl(args.at(-1));
  const browser = await require('playwright').chromium.launch();
  try {
    const report = await scanAccessibility(browser, target, narrow ? 'narrow' : 'desktop');
    console.log(JSON.stringify(report, null, 2));
    return report.violations.length || report.incomplete.length ? 1 : 0;
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(() => {
    console.error('Accessibility check incomplete. Use [--narrow] https://authorized.example/ with Chromium installed.');
    process.exitCode = 2;
  });
}
module.exports = { scanAccessibility };

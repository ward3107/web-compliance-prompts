'use strict';
// Portable builds use the bundled Node and Playwright with a locally
// installed browser. Never attach to a user's running session or profile.
const { chromium } = require('playwright');
const { openStudio } = require('./scan-studio.cjs');

async function startDesktop(headless = false) {
  const choices = process.platform === 'win32' ? ['msedge', 'chrome'] : ['chrome', 'msedge'];
  const candidates = choices.map(channel => ({ channel }));
  if (process.platform === 'linux') {
    for (const executablePath of ['/usr/bin/chromium', '/usr/bin/chromium-browser']) {
      candidates.push({ executablePath });
    }
  }
  for (const options of candidates) {
    let browser;
    try {
      browser = await chromium.launch({ ...options, headless });
    } catch {
      continue;
    }
    try {
      return { browser, page: await openStudio(browser, options) };
    } catch (error) {
      await browser.close();
      throw error;
    }
  }
  throw new Error('Supported browser unavailable');
}

async function main() {
  const { browser, page } = await startDesktop();
  try {
    if (!page.isClosed()) await new Promise(resolve => page.once('close', resolve));
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  main().catch(() => {
    console.error('Could not open the scanner. Extract the whole ZIP and check that Chrome or Edge is installed. Linux also supports Chromium.');
    console.error('פתיחת הסורק נכשלה. חלצו את כל הקבצים ובדקו אם Chrome או Edge מותקן במחשב.');
    process.exitCode = 1;
  });
}
module.exports = { startDesktop };

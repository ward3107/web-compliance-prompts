// Build the client view from the same validated aggregates as the technical report.
(() => {
  'use strict';
  const $ = id => document.getElementById('insight-' + id);
  const t = ToolkitUI.pick;
  const fmt = n => n.toLocaleString('en-US');
  const node = (parent, tag, value, cls) => {
    const child = document.createElement(tag);
    if (value != null) child.textContent = value;
    if (cls) child.className = cls;
    parent.append(child);
    return child;
  };
  const put = (id, value) => { $(id).textContent = value; };
  const requestsLabel = n => n === 1 ? t('1 request', 'בקשה אחת') : t(fmt(n) + ' requests', fmt(n) + ' בקשות');
  const cookiesLabel = n => n === 1 ? t('1 cookie', 'עוגייה אחת') : t(fmt(n) + ' cookies', fmt(n) + ' עוגיות');
  const totals = (requests, cookies) => requestsLabel(requests) + ' · ' + cookiesLabel(cookies);
  const symbols = { 'Meta Pixel': 'M', 'Google Analytics': 'GA', 'Microsoft Clarity': 'C',
    'Google Ads': 'A', 'Google tag / Tag Manager': 'GT', 'TikTok Pixel': 'T',
    'LinkedIn Insight': 'in', 'Microsoft Advertising': 'MA', 'Hotjar': 'H' };
  const done = new Set();

  function analyze(data) {
    const providers = new Map(), issues = new Set();
    const steps = (data.steps || [data]).map((step, index) => {
      const checks = [...ScanReport.evidence(step).values()];
      const flagged = new Set();
      const details = [];
      for (const { kind, subject, value } of checks) {
        issues.add(kind);
        const amount = typeof value === 'number' ? ' (' + fmt(value) + ')' : '';
        details.push(subject + ' · ' + t(...ScanFlow.hints[kind]) + amount);
        // Missing tools still need attention, but have no observed loader to flag.
        if (kind === 'missing') continue;
        const sharedLoader = subject === ScanReport.tools.ga4 || subject === ScanReport.tools.gtm;
        flagged.add(sharedLoader ? 'Google tag / Tag Manager' : subject);
      }
      let requests = 0, unknown = step.totalCookies;
      const title = ScanFlow.stepName(step);
      for (const m of step.matches) {
        const p = providers.get(m.provider) || { name: m.provider, requests: 0, peak: 0, entries: [], flags: 0 };
        requests += m.requests;
        unknown -= m.cookies;
        p.requests += m.requests;
        p.peak = Math.max(p.peak, m.cookies);
        if (flagged.has(m.provider)) p.flags++;
        p.entries.push({ title, requests: m.requests, cookies: m.cookies, flagged: flagged.has(m.provider) });
        providers.set(m.provider, p);
      }
      return { title, number: index + 1, requests, unknown, cookies: step.totalCookies, details, checks };
    });
    const sorted = [...providers.values()].sort((a, b) => b.flags - a.flags || b.requests - a.requests);
    return { steps, sorted, issues, flagged: steps.filter(s => s.details.length) };
  }

  function chart(steps) {
    const bars = $('bars');
    bars.replaceChildren();
    const wide = steps.length > 6;
    // For long runs keep the full table below and label the reduced chart.
    const shown = wide ? [...steps].sort((a, b) => b.requests - a.requests).slice(0, 6).sort((a, b) => a.number - b.number) : steps;
    const max = Math.max(1, ...shown.map(s => s.requests));
    $('chart-note').hidden = !wide;
    put('chart-note', t('Six busiest steps shown by step number. See all steps below.',
      'מוצגים מספרי ששת השלבים עם הכי הרבה בקשות. הפירוט המלא בהמשך.'));
    if (!shown.length) node(bars, 'p', t('No completed steps', 'אין שלבים שהושלמו'));
    for (const s of shown) {
      const point = node(bars, 'div', null, 'column' + (s.details.length ? ' alert' : ''));
      const stem = node(point, 'div', null, 'stem');
      node(stem, 'b', fmt(s.requests));
      if (s.requests) node(stem, 'i').style.height = (s.requests / max * 78) + '%';
      node(point, 'span', wide ? '#' + s.number : s.title);
    }
  }

  function providerCards(providers) {
    const root = $('providers'), open = new Set([...root.querySelectorAll('details[open]')].map(s => s.dataset.name));
    const first = !root.childElementCount;
    root.replaceChildren();
    put('provider-count', fmt(providers.length));
    if (!providers.length) node(root, 'p', t('No provider signatures matched.', 'לא זוהו חתימות של ספקים.'), 'empty');
    for (const [index, p] of providers.entries()) {
      const box = node(root, 'details', null, 'provider');
      box.dataset.name = p.name;
      box.open = first ? index === 0 : open.has(p.name);
      const row = node(box, 'summary');
      const monogram = node(row, 'b', symbols[p.name] || '·', 'monogram');
      monogram.dir = 'ltr';
      monogram.setAttribute('aria-hidden', 'true');
      const label = node(row, 'span', null, 'provider-title');
      node(label, 'bdi', p.name);
      node(label, 'small', requestsLabel(p.requests) + ' · ' + t('Peak cookies ', 'מספר עוגיות מרבי ') + fmt(p.peak));
      node(row, 'span', p.flags ? t('Review', 'לבדיקה') : t('Observed', 'נצפה'), p.flags ? 'pill review' : 'pill');
      const chevron = $('evidence').querySelector('.chevron').cloneNode(true);
      row.append(chevron);
      const body = node(box, 'div', null, 'provider-body');
      for (const s of p.entries) {
        const item = node(body, 'p', null, 'when');
        node(item, 'span', s.title + (s.flagged ? t(' · Review', ' · לבדיקה') : ''), s.flagged ? 'marked' : '');
        node(item, 'span', totals(s.requests, s.cookies));
      }
    }
  }

  function progress() {
    const total = $('tasks').childElementCount;
    put('progress', t(done.size + ' of ' + total + ' checked', done.size + ' מתוך ' + total + ' סומנו'));
    document.querySelector('#insights .track i').style.width = (100 * done.size / total) + '%';
  }

  function tasks(report, kinds, unknown) {
    const list = $('tasks');
    list.replaceChildren();
    function add(key, title, text) {
      const label = node(list, 'label');
      const check = node(label, 'input');
      check.type = 'checkbox';
      check.checked = done.has(key);
      check.addEventListener('change', () => {
        if (check.checked) done.add(key);
        else done.delete(key);
        progress();
      });
      const copy = node(label, 'span');
      node(copy, 'b', title);
      node(copy, 'small', text);
    }
    if (report.stopped || report.changedOrigin) add('retry', t('Repeat the scan', 'סרקו שוב'),
      t('Check the final address and complete every step before sharing conclusions.',
        'בדקו את הכתובת הסופית והשלימו את הסריקה לפני הסקת מסקנות.'));
    if (report.phase === 'before_choice' && !report.widgetVisible) add('widget', t('Check the banner', 'בדקו את הבאנר'),
      t('The Web Compliance banner was not visible. Check the installation.', 'הבאנר של Web Compliance לא נראה בסריקה. בדקו את ההתקנה.'));
    const titles = {
      requests: t('Review tracking triggers', 'בדקו מה מפעיל את המעקב'),
      cookies: t('Check cookie permissions', 'בדקו הרשאות לעוגיות'),
      retained: t('Review remaining cookies', 'בדקו עוגיות שנשארו')
    };
    for (const kind of kinds) add(kind, titles[kind] || t(...ScanFlow.hints[kind]), t(...ScanFlow.fixes[kind]));
    if (unknown) add('unknown', t('Identify unmatched cookies', 'זהו עוגיות שלא שויכו לספק'),
      t('Check the purpose and expiry of cookies without a provider match.', 'בדקו את המטרה ואת התוקף של עוגיות ללא זיהוי ספק.'));
    if (report.phase === 'before_choice') add('consent', t('Test changes in consent', 'בדקו שינויי הסכמה'),
      t('Run separate rejection and withdrawal checks.', 'סרקו בנפרד לאחר דחייה ולאחר ביטול הסכמה.'));
    if (!report.stopped) add('verify', t('Verify with the providers', 'אמתו את קליטת האירועים'),
      t('Check the provider dashboards. Attempted requests alone cannot confirm delivery.',
        'בדקו את הדוחות אצל הספקים. ניסיון שליחה לבדו אינו מאמת שהאירוע נקלט.'));
    progress();
  }

  function reset() {
    done.clear();
    $('project').value = '';
    $('evidence').open = false;
    for (const id of ['tasks', 'bars', 'providers', 'steps', 'scope', 'summary', 'count', 'requests', 'peak',
      'verdict', 'warning', 'progress', 'source', 'provider-count', 'printed-name']) $(id).replaceChildren();
  }

  function render(report, source) {
    const sample = source === 'sample';
    const { steps, sorted, issues, flagged } = analyze(report);
    const seconds = (report.observationMs ?? report.observationMsAfterDOMContentLoaded) / 1000;
    const first = report.phase === 'before_choice';
    const mode = first ? t('First visit', 'ביקור ראשון') : report.schema === 3 ? t('Advanced checks', 'בדיקה מתקדמת') : t('Consent changes', 'שינויי הסכמה');
    put('scope', mode + ' · ' + (first ? t(seconds + ' s after DOM ready', seconds + ' שניות לאחר טעינת מבנה העמוד') :
      t(steps.length + ' steps · ' + seconds + ' s per step', steps.length + ' שלבים · ' + seconds + ' שניות לשלב')));
    put('source', sample ? t('Example report', 'דוח לדוגמה') :
      source === 'local' ? t('Local scan', 'סריקה מקומית') : t('Imported scan', 'סריקה מקובץ'));
    $('source').classList.toggle('real', !sample);
    $('manage').hidden = sample;
    const notes = [];
    if (report.stopped) notes.push(t('Incomplete scan. Only completed steps are shown.', 'סריקה חלקית. מוצגים רק השלבים שהסתיימו.'), t(...ScanFlow.reasons[report.stopped]));
    if (report.changedOrigin) notes.push(t('The site changed origin. Check the final URL.', 'העמוד עבר למקור אחר. בדקו את הכתובת הסופית.'));
    if (report.checkout) notes.push(t('Checkout mode restricted writes on every page. This may affect tracking.', 'בדיקת התשלום הגבילה בקשות כתיבה בכל הדפים. ההגבלה עשויה להשפיע על המדידה.'));
    $('warning').hidden = !notes.length;
    put('warning', notes.join(' '));
    const n = flagged.length;
    put('verdict', !steps.length ? t('No completed steps', 'אין שלבים שהושלמו') :
      report.stopped ? t('Incomplete scan', 'סריקה חלקית') :
      n === 0 ? t('No flagged steps', 'אין שלבים שסומנו') :
      n === 1 ? t('1 step to review', 'שלב אחד לבדיקה') : t(n + ' steps to review', n === 2 ? 'שני שלבים לבדיקה' : n + ' שלבים לבדיקה'));
    const firstFlag = flagged[0];
    const trigger = firstFlag?.checks.find(c => c.kind === 'requests');
    if (trigger) {
      const places = flagged.filter(s => s.checks.some(c => c.kind === 'requests' && c.subject === trigger.subject));
      const names = places.slice(0, 2).map(s => s.title).join(' / ');
      put('summary', t('Requests to ', 'בקשות אל ') + trigger.subject + ' · ' + names + (places.length > 2 ? ' …' : ''));
    } else put('summary', firstFlag ? firstFlag.title + ' · ' + firstFlag.details[0] :
      t('These results cover known signatures during the observation window.', 'התוצאות מתייחסות לחתימות מוכרות בזמן התצפית בלבד.'));
    put('count', steps.length ? fmt(sorted.length) : '—');
    put('requests', steps.length ? fmt(steps.reduce((total, s) => total + s.requests, 0)) : '—');
    put('peak', steps.length ? fmt(Math.max(...steps.map(s => s.cookies))) : '—');
    chart(steps);
    providerCards(sorted);
    tasks(report, issues, steps.some(s => s.unknown));
    const table = $('steps');
    table.replaceChildren();
    for (const item of steps) {
      const row = node(table, 'div', null, 'step');
      node(row, 'b', item.number + ' · ' + item.title);
      node(row, 'span', totals(item.requests, item.cookies));
      if (item.unknown) node(row, 'p', t('Cookies without a provider match · ', 'עוגיות ללא זיהוי ספק · ') + fmt(item.unknown));
      if (item.details.length) node(row, 'p', item.details.join('  /  '), 'marked');
    }
    if (!steps.length) node(table, 'p', t('No observations', 'אין תצפיות'));
  }

  $('project').addEventListener('input', () => put('printed-name', $('project').value.trim()));
  $('print').addEventListener('click', () => window.print());
  let wasOpen;
  window.addEventListener('beforeprint', () => {
    if (document.getElementById('insights').hidden || wasOpen !== undefined) return;
    wasOpen = $('evidence').open;
    $('evidence').open = true;
  });
  window.addEventListener('afterprint', () => {
    if (wasOpen !== undefined) $('evidence').open = wasOpen;
    wasOpen = undefined;
  });
  window.ScanClient = { render, reset };
})();

// Accessibility reports are independent of consent scans. Neither workflow
// replaces the other's data or sends it to a hosted service.
(() => {
  'use strict';
  const $ = key => document.getElementById('audit-' + key);
  const model = AccessibilityReport;
  const t = ToolkitUI.pick;
  const desktop = typeof window.runAccessibilityScan === 'function';
  const sample = model.validate({
    format: model.format, version: 1, engine: model.engine, viewport: 'desktop', passed: 18,
    violations: [
      { id: 'button-name', impact: 'critical', count: 3 },
      { id: 'image-alt', impact: 'critical', count: 2 },
      { id: 'color-contrast', impact: 'serious', count: 6 }
    ],
    incomplete: [{ id: 'link-in-text-block', count: 2 }]
  });
  const labels = {
    critical: ['Critical', 'קריטית'], serious: ['Serious', 'גבוהה'],
    moderate: ['Moderate', 'בינונית'], minor: ['Minor', 'נמוכה'],
    review: ['Verify', 'לבדיקה'],
    sample: ['Example report', 'דוח לדוגמה'], local: ['Local scan', 'סריקה מקומית'],
    imported: ['Imported report', 'דוח מקובץ']
  };
  const statuses = {
    running: ['Checking the page in an isolated browser…', 'בודקים את העמוד בדפדפן מבודד…'],
    failed: ['Check the address and connection. Use the final page URL and keep the page stable.',
      'בדקו את הכתובת ואת החיבור. השתמשו בכתובת הסופית של עמוד יציב.'],
    invalid: ['Use an HTTP or HTTPS URL without credentials.', 'הזינו כתובת HTTP או HTTPS ללא פרטי התחברות.'],
    badFile: ['Choose an accessibility JSON report from this scanner, up to 64 KiB.',
      'בחרו דוח נגישות של הסורק בקובץ JSON בגודל עד 64 ק״ב.'],
    saved: ['Report saved.', 'הדוח נשמר.'],
    saveError: ['Could not save this report.', 'שמירת הדוח נכשלה.']
  };

  function group(root, items, manual, locations) {
    root.replaceChildren();
    if (!items.length) {
      const note = document.createElement('p');
      note.textContent = manual ? t('No additional rules flagged for review.', 'אין כללים נוספים שסומנו לבדיקה ידנית.') :
        t('No violations detected by these automated checks.', 'בבדיקות האוטומטיות האלה לא זוהו הפרות.');
      root.append(note);
      return;
    }
    for (const item of items) {
      const [criteria, en, he] = model.rules[item.id];
      const row = document.createElement('article');
      const impact = manual ? 'review' : item.impact;
      row.className = 'audit-rule';
      const badge = document.createElement('span');
      badge.dataset.impact = impact;
      badge.textContent = t(...labels[impact]);
      const count = document.createElement('b');
      count.textContent = item.count ? t(item.count + (item.count === 1 ? ' occurrence' : ' occurrences'),
        item.count === 1 ? 'מופע אחד' : item.count + ' מופעים') : t('Page check', 'בדיקת עמוד');
      const text = document.createElement('p');
      text.textContent = t(en, he);
      const code = document.createElement('small');
      code.dir = 'ltr';
      code.textContent = 'WCAG ' + criteria + ' · ' + item.id;
      row.append(badge, count, text, code);
      if (locations?.[item.id]?.length) {
        const details = document.createElement('details');
        const toggle = document.createElement('summary');
        toggle.textContent = t('Find on page', 'איתור בעמוד');
        const hint = document.createElement('p');
        hint.textContent = t('Search for these CSS selectors in the Elements panel. Up to three examples from this scan. Positions may change.',
          'חפשו את בוררי ה־CSS בלשונית Elements בכלי המפתחים. מוצגות עד שלוש דוגמאות מהסריקה. המיקומים עשויים להשתנות.');
        details.append(toggle, hint);
        for (const selector of locations[item.id]) {
          const itemCode = document.createElement('code');
          itemCode.dir = 'ltr';
          itemCode.textContent = selector;
          details.append(itemCode);
        }
        row.append(details);
      }
      root.append(row);
    }
  }

  function setup(saveFile) {
    let report = desktop ? null : sample;
    let locations;
    let source = desktop ? '' : 'sample';
    let status = '';
    const controls = ['open', 'example', 'clear', 'target', 'run', 'file'];
    const tabs = document.querySelectorAll('.views button:not(#view-accessibility)');
    $('form').hidden = !desktop;
    $('setup').hidden = desktop;
    if (!desktop) {
      const downloads = document.querySelectorAll('#setup > .portable, #setup > a, #setup > details');
      for (const element of downloads) $('downloads').append(element.cloneNode(true));
    }

    function message(key = '') {
      status = key;
      $('status').textContent = key ? t(...statuses[key]) : '';
      $('status').dataset.error = String(['badFile', 'invalid', 'failed', 'saveError'].includes(key));
    }
    function render() {
      $('result').hidden = $('print').hidden = !report;
      $('save').hidden = !report || source === 'sample';
      $('example').hidden = source === 'sample';
      $('clear').hidden = !report && !$('target').value;
      $('result').dataset.source = source;
      $('findings').replaceChildren();
      $('review').replaceChildren();
      if (!report) {
        for (const key of ['verdict', 'types', 'count', 'manual', 'source', 'scope']) $(key).textContent = '';
        return;
      }
      const { violations, incomplete, viewport, engine } = report;
      const size = model.viewports[viewport];
      $('source').textContent = t(...labels[source]);
      $('verdict').textContent = violations.length ? t('Accessibility issues found', 'נמצאו בעיות נגישות') :
        incomplete.length ? t('Manual review needed', 'נדרשת בדיקה ידנית') :
          t('No automated findings', 'אין ממצאים אוטומטיים');
      $('scope').textContent = 'axe-core ' + engine + ' · WCAG 2.2 A/AA · ' + size.width + ' × ' + size.height;
      $('types').textContent = violations.length;
      $('count').textContent = violations.reduce((total, item) => total + item.count, 0).toLocaleString('en-US');
      $('manual').textContent = incomplete.length;
      group($('findings'), violations, false, locations?.violations);
      group($('review'), incomplete, true, locations?.incomplete);
    }
    function busy(value) {
      for (const id of controls) $(id).disabled = value;
      for (const radio of $('form').elements.viewport) radio.disabled = value;
      for (const tab of tabs) tab.disabled = value;
      $('result').setAttribute('aria-busy', String(value));
    }
    function reset(clearForm = true) {
      if (clearForm) $('form').reset();
      report = null;
      locations = undefined;
      source = '';
      message();
      render();
    }
    function display(data, mode) {
      report = data;
      source = mode;
      message();
      render();
      $('result').focus();
    }
    $('form').addEventListener('input', () => reset(false));
    $('form').addEventListener('submit', async event => {
      event.preventDefault();
      if (!desktop || $('run').disabled) return;
      reset(false);
      const value = $('target').value.trim();
      try {
        const url = new URL(value);
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error();
      } catch {
        message('invalid');
        $('target').focus();
        return;
      }
      busy(true);
      message('running');
      try {
        const response = await window.runAccessibilityScan(value, $('form').elements.viewport.value);
        const data = model.validate(response.report);
        locations = response.locations;
        display(data, 'local');
      } catch { message('failed'); }
      finally { busy(false); }
    });
    $('open').addEventListener('click', () => $('file').click());
    $('file').addEventListener('change', async () => {
      const file = $('file').files[0];
      if (!file) return;
      $('file').value = '';
      reset();
      busy(true);
      try {
        if (file.size > 65536) throw new Error();
        display(model.validate(JSON.parse(await file.text())), 'imported');
      } catch { message('badFile'); }
      finally { busy(false); }
    });
    $('save').addEventListener('click', () => {
      if (!report || source === 'sample') return;
      const json = new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' });
      saveFile(json, 'accessibility-report.json', 'JSON', '.json', message);
    });
    $('print').addEventListener('click', () => { if (report) window.print(); });
    $('example').addEventListener('click', () => { reset(); display(sample, 'sample'); });
    $('clear').addEventListener('click', () => {
      reset();
      $(desktop ? 'target' : 'open').focus();
    });
    window.addEventListener('toolkit:language', () => { render(); message(status); });
    render();
  }
  window.ScanAccessibility = { setup };
})();

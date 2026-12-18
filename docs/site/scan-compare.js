// Two local reports in, one aggregate-only client handoff out.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const { pick } = ToolkitUI;
  const { stepName, hints, fixes } = ScanFlow;
  const sides = ['before', 'after'];
  const findingStatus = { added: 'חדש', ongoing: 'עדיין נצפה', absent: 'כבר לא נצפה' };
  const labels = {
    first: ['First visit', 'ביקור ראשון'],
    verify: ['Consent changes', 'שינויי הסכמה'],
    advanced: ['Advanced checks', 'בדיקה מתקדמת'],
    before: ['Before', 'לפני'],
    after: ['After', 'אחרי'],
    added: ['New', 'חדשים'],
    ongoing: ['Still observed', 'עדיין נצפו'],
    absent: ['No longer seen', 'כבר לא נצפו']
  };
  const messages = {
    reading: ['Reading report…', 'קוראים את הדוח…'],
    invalid: ['Choose a valid scanner JSON report up to 256 KB.', 'בחרו דוח JSON תקין של הסורק בגודל עד 256 ק״ב.'],
    missing: ['Choose a report for each scan.', 'בחרו דוח לכל אחת מהסריקות.'],
    confirm: ['Confirm the site and page order before comparing.', 'אשרו שהאתר וסדר העמודים זהים לפני ההשוואה.'],
    dates: ['Check the scan dates. The second date cannot precede the first.', 'בדקו את התאריכים. הסריקה השנייה לא יכולה להיות מוקדמת מהראשונה.'],
    incomplete: ['A scan stopped early. Complete both scans before comparing.', 'סריקה נעצרה לפני הסיום. השלימו את שתי הסריקות לפני ההשוואה.'],
    redirect: ['A scan changed origin. Scan the final address directly both times.', 'סריקה עברה למקור אחר. בשתי הסריקות בדקו ישירות את הכתובת הסופית.'],
    mode: ['Choose two reports from the same scan mode.', 'בחרו שני דוחות מאותו מצב בדיקה.'],
    pages: ['Use the same number of pages and the same checkout setting.', 'השתמשו באותו מספר עמודים ובאותה הגדרת בדיקת תשלום.'],
    duration: ['Repeat both scans with the same observation time.', 'חזרו על שתי הסריקות עם אותו משך תצפית.'],
    tools: ['Expected tools differ. Use the same installation manifest for both scans or omit it from both.', 'רשימת הכלים הצפויים שונה. השתמשו באותו קובץ התקנה בשתי הסריקות או סרקו את שתיהן בלעדיו.'],
    saved: ['Client report saved.', 'הדוח ללקוח נשמר.'],
    saveError: ['Could not save the report. Try another location.', 'שמירת הדוח נכשלה. נסו מיקום אחר.']
  };

  function example() {
    const before = ScanFlow.example(), after = ScanFlow.example();
    after.steps[1].matches = [];
    const signal = requests => ({ provider: 'Google Analytics', requests, cookies: 0, retained: 0 });
    before.steps[4].matches = [signal(3)];
    after.steps[4].matches = [signal(1)];
    after.steps[5].matches = [{ ...signal(2), provider: 'Microsoft Clarity' }];
    return ScanReport.compare(ScanReport.flowReport(before), ScanReport.flowReport(after));
  }

  function add(parent, tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  function table(parent, title) {
    const el = add(parent, 'table');
    add(el, 'caption', title);
    const row = el.createTHead().insertRow();
    for (const text of [pick('Check', 'בדיקה'), pick(...labels.before), pick(...labels.after)]) {
      add(row, 'th', text).scope = 'col';
    }
    return el;
  }

  function renderSheet(diff, details, sample = false, standalone = false) {
    const sheet = document.createElement('article');
    sheet.className = 'sheet';
    const heading = add(sheet, 'div', undefined, 'sheet-head');
    add(heading, 'bdi', 'Web Compliance');
    add(heading, 'strong', sample ? pick('Example comparison', 'השוואה לדוגמה') :
      pick('Client report', 'דוח ללקוח'), sample ? 'sample' : '');
    add(sheet, standalone ? 'h1' : 'h2', pick('Consent check · Before and after', 'בדיקת הסכמה · לפני ואחרי'));
    if (details.project) add(sheet, 'p', details.project, 'project').dir = 'auto';
    const dates = sides.filter(side => details[side]).map(side => pick(...labels[side]) + ' ' + details[side]);
    if (dates.length) add(sheet, 'p', dates.join('  ·  '));
    const seconds = diff.observationMs / 1000;
    const scope = [pick(...labels[diff.mode])];
    if (diff.mode === 'first') scope.push(pick(seconds + ' s after DOM ready', seconds + ' שניות לאחר טעינת מבנה העמוד'));
    else scope.push(pick(diff.steps.length + ' steps', diff.steps.length + ' שלבים'), pick(seconds + ' s per step', seconds + ' שניות לשלב'));
    add(sheet, 'p', scope.join(' · '), 'scope');
    if (diff.expected !== null) {
      add(sheet, 'p', pick('Expected tools — ', 'כלים צפויים — ') +
        (diff.expected.map(key => ScanReport.tools[key]).join(', ') || pick('None selected', 'לא נבחרו כלים')));
    }
    const summary = add(sheet, 'dl', undefined, 'tally');
    for (const key of ['added', 'ongoing', 'absent']) {
      const group = add(summary, 'div', undefined, key);
      add(group, 'dt', pick(...labels[key]));
      add(group, 'dd', diff.counts[key]);
    }
    const actions = new Set();
    const subheading = standalone ? 'h2' : 'h3';
    const { added, ongoing, absent } = diff.counts;
    if (added || ongoing || absent) {
      const summaryText = added ? pick('The second scan flagged new findings. Review those first.',
        'בסריקה השנייה הופיעו ממצאים חדשים. כדאי לבדוק אותם תחילה.') :
        ongoing ? pick('Some findings from the first scan remain. Check the affected steps again.',
          'חלק מהממצאים מהסריקה הראשונה עדיין מופיעים. בדקו שוב את השלבים שסומנו.') :
          pick('The second scan did not reproduce any earlier findings. Repeat the checks to confirm the change.',
            'הממצאים מהסריקה הראשונה לא נצפו שוב. חזרו על הבדיקה כדי לאמת את השינוי.');
      add(sheet, 'strong', summaryText);
      add(sheet, 'p', pick('Each finding counts once per step, provider and issue. A lower count can still require review.',
        'כל ממצא נספר פעם אחת לכל שלב, ספק וסוג בעיה. גם כמות נמוכה יותר עשויה לדרוש בדיקה.'), 'note');
      const findings = table(sheet, pick('Findings by step', 'ממצאים לפי שלב'));
      for (const [i, step] of diff.steps.entries()) {
        if (!step.findings.length) continue;
        const body = findings.createTBody();
        const title = add(body.insertRow(), 'th', (i + 1) + ' · ' + stepName(step), 'group-title');
        title.colSpan = 3;
        title.scope = 'rowgroup';
        for (const finding of step.findings) {
          const { kind, subject, status } = finding;
          const row = body.insertRow();
          const header = add(row, 'th');
          header.scope = 'row';
          add(header, 'bdi', subject);
          const hint = diff.mode === 'first' && kind === 'cookies' ? pick('Matched cookies', 'עוגיות שזוהו') : pick(...hints[kind]);
          add(header, 'span', hint, 'finding-kind');
          add(header, 'span', pick(labels[status][0], findingStatus[status]), 'change ' + status);
          for (const side of sides) {
            const value = finding[side];
            row.insertCell().textContent = typeof value === 'boolean' ?
              (value ? pick('Flagged', 'סומן') : '—') : value;
          }
          if (status !== 'absent') actions.add(kind);
        }
      }
    } else {
      add(sheet, 'p', pick('Neither scan flagged a known tracking issue.', 'לא זוהו בעיות מעקב מוכרות בשתי הסריקות.'));
    }
    add(sheet, subheading, pick('What to check next', 'מה כדאי לבדוק'));
    const list = add(sheet, 'ul');
    if (diff.mode === 'first' && !diff.steps[0].after.banner) {
      add(list, 'li', pick('The Web Compliance banner was not visible in the second scan. Check the installation.',
        'הבאנר של Web Compliance לא נראה בסריקה השנייה. בדקו את ההתקנה.'));
    }
    for (const kind of actions) add(list, 'li', pick(...fixes[kind]));
    if (diff.mode === 'first') add(list, 'li', pick('Also check rejection and withdrawal. First visits test neither action.',
      'בדקו בנפרד דחייה וביטול הסכמה. בביקור ראשון הפעולות האלה אינן נבדקות.'));
    if (absent) add(list, 'li', pick('Check for delayed activity and blocked requests. Both can explain why a signal disappeared.',
      'בדקו אם היו עיכובים או חסימת בקשות. שניהם יכולים להסביר מדוע פעילות לא נצפתה שוב.'));
    add(list, 'li', pick('Confirm actual event delivery and account settings with each provider.',
      'אמתו את קליטת האירועים ואת הגדרות החשבון אצל כל ספק.'));

    const evidence = table(sheet, pick('Observed activity', 'פעילות שנצפתה')).createTBody();
    for (const [i, step] of diff.steps.entries()) {
      const row = evidence.insertRow();
      add(row, 'th', (i + 1) + ' · ' + stepName(step)).scope = 'row';
      for (const side of sides) {
        const { requests, cookies, banner } = step[side];
        const cell = row.insertCell();
        add(cell, 'bdi', requests + ' / ' + cookies).dir = 'ltr';
        add(cell, 'small', banner ? pick('Visible', 'גלוי') : pick('Not seen', 'לא נראה'));
      }
    }
    add(sheet, 'p', pick('Each cell shows matched requests / all cookies and the visibility of the Web Compliance banner. Counts include attempted requests.',
      'כל תא מציג את מספר הבקשות שזוהו, את מספר העוגיות הכולל ואת מצב התצוגה של הבאנר של Web Compliance. הספירה כוללת ניסיונות שליחה.'), 'note');
    if (diff.checkout) add(sheet, 'p', pick('Checkout mode restricted write requests on all pages. This can change what loads.',
      'בדיקת עמוד התשלום הגבילה בקשות כתיבה בכל העמודים ועלולה להשפיע על הטעינה.'), 'note');
    add(sheet, 'p', pick('This comparison uses two reports without URLs. Matching the site and page order is a manual check. Delayed or server-side activity may be missed. These observations do not certify legal compliance.',
      'ההשוואה מבוססת על שני דוחות ללא כתובות. התאמת האתר וסדר העמודים נבדקת ידנית. ייתכן שמעקב מאוחר או דרך שרת לא זוהה. הממצאים אינם אישור לעמידה בדרישות החוק.'), 'limits');
    return sheet;
  }

  // Rebuild from validated data, never from the live DOM, file names or raw JSON.
  function standaloneReport(diff, details) {
    const he = ToolkitUI.language === 'he';
    const title = pick('Consent comparison', 'השוואת סריקות הסכמה');
    const sheet = renderSheet(diff, details, false, true);
    return '<!doctype html><html lang="' + (he ? 'he' : 'en') + '" dir="' + (he ? 'rtl' : 'ltr') + '">' +
      '<head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' + title + ' | Web Compliance</title>' +
      '<style>' + printStyle + '</style></head><body><main>' + sheet.outerHTML + '</main></body></html>';
  }

  // The downloadable HTML works without the studio stylesheet or any scripts.
  const printStyle = `
    body{font:16px/1.5 system-ui,sans-serif;color:#1d2143;margin:auto;padding:4%;max-width:800px;overflow-wrap:anywhere}
    h1,h2,caption{line-height:1.2;text-wrap:balance}h1{font-size:1.7rem;margin-bottom:.4em}h2,caption{font-size:1.2rem}
    p{margin:.5em 0}.sheet-head,.tally{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between}
    .sheet-head{border-bottom:2px solid #4934d9;color:#4934d9;padding-bottom:12px}.project{font-size:1.2em;font-weight:bold}
    .tally div{flex:1 1 90px;border:1px solid;border-radius:10px;padding:10px}dd{font-size:1.5em;font-weight:bold;margin:0}
    .added{color:#923705}.ongoing{color:#614210}.absent{color:#0b6051}
    table{border-collapse:collapse;width:100%;table-layout:fixed;font-variant-numeric:tabular-nums}
    caption{text-align:start;font-weight:bold;margin:1.4em 0 .5em}th,td{text-align:end;padding:8px 3px;border-bottom:1px solid #d8d2eb}
    th:first-child{text-align:start;width:48%}.group-title{text-align:start;background:#f1eeff}
    small,.finding-kind,.change{display:block;font-size:.9em}.finding-kind{font-weight:400}.limits,.note{font-size:.9em;color:#535574}
    .limits{margin-top:1.5em;border-top:1px solid #d8d2eb;padding-top:1em}li{margin:.4em 0}ul{padding-inline-start:1.25em}
    @media(max-width:460px){body{font-size:14px}.tally div{flex-basis:22%;padding:6px}}
    @media print{
      body{font-size:10pt;line-height:1.35;padding:0}tr,li,.tally,.limits,.note{break-inside:avoid}
      h1,h2,caption,tr:has(.group-title){break-after:avoid}h1{font-size:16pt;margin:10px 0 4px}
      h2,caption{margin:12px 0 4px;font-size:12pt}.sheet-head{padding-bottom:6px}
      .tally{margin-block:10px}.tally div{padding:6px 10px}ul{margin:0}
      th,td{padding-block:4px}th bdi{display:block}.finding-kind,.change{display:inline}.change{margin-inline-start:8px}
      .limits{margin-top:12px;padding-top:8px}
    }
  `;

  function setup(readReport, saveFile) {
    const form = $('compare-controls');
    const paper = $('client-report');
    const confirm = $('same-site');
    const pair = { before: null, after: null };
    let diff = null;
    let message = '';
    let showExample = true;

    function status(key) {
      message = key;
      $('compare-status').textContent = key ? pick(...messages[key]) : '';
      $('compare-status').dataset.error = String(!!key && !['saved', 'reading'].includes(key));
    }

    function details() {
      return { project: $('project-name').value.trim(), before: $('before-date').value, after: $('after-date').value };
    }

    function render() {
      for (const side of sides) {
        const info = $(side + '-info');
        const slot = pair[side];
        info.replaceChildren();
        if (slot) {
          const source = slot.previous ? pick('Previous scan', 'סריקה קודמת') : pick('Current report', 'דוח נוכחי');
          add(info, 'bdi', slot.name || source);
          const mode = slot.data.schema === 3 ? 'advanced' : slot.data.schema === 2 ? 'verify' : 'first';
          info.append(' · ' + pick(...labels[mode]));
        } else {
          info.textContent = pick('No report selected', 'לא נבחר דוח');
        }
      }
      const reading = message === 'reading';
      confirm.disabled = reading;
      for (const input of $('client-details').querySelectorAll('input')) input.disabled = reading;
      for (const id of ['choose-before', 'choose-after', 'make-report', 'clear-pair', 'view-single']) {
        $(id).disabled = reading;
      }
      $('swap').disabled = reading || (!pair.before && !pair.after);
      $('client-exports').hidden = !diff;
      paper.replaceChildren();
      if (diff) paper.append(renderSheet(diff, details()));
      else if (showExample && !$('compare-view').hidden) paper.append(renderSheet(example(), {}, true));
      else {
        add(paper, 'h2', pick('Client report', 'דוח ללקוח'));
        add(paper, 'p', pick('Select both reports, confirm the site and create the comparison to see the results here.',
          'בחרו שני דוחות, אשרו את התאמת האתר והכינו דוח כדי לראות כאן את התוצאות.'), 'note');
      }
      status(message);
    }

    function invalidate(key = '') {
      diff = null;
      message = key;
      render();
    }

    function reset(data = null, previous = null) {
      form.reset();
      $('client-details').open = false;
      pair.before = previous ? { data: previous, previous: true } : null;
      pair.after = data ? { data } : null;
      showExample = !data;
      invalidate();
    }

    function show(comparing) {
      $('single-view').hidden = $('single-intro').hidden = comparing;
      $('compare-view').hidden = $('compare-intro').hidden = !comparing;
      $('view-single').setAttribute('aria-pressed', String(!comparing));
      $('view-pair').setAttribute('aria-pressed', String(comparing));
      if (comparing) render();
    }
    $('view-single').addEventListener('click', () => show(false));
    $('view-pair').addEventListener('click', () => show(true));
    $('clear-pair').addEventListener('click', () => {
      reset();
      $('choose-before').focus();
    });
    $('swap').addEventListener('click', () => {
      [pair.before, pair.after] = [pair.after, pair.before];
      const { before, after } = details();
      $('before-date').value = after;
      $('after-date').value = before;
      confirm.checked = false;
      invalidate();
    });

    for (const side of sides) {
      const input = $(side + '-file');
      $('choose-' + side).addEventListener('click', () => input.click());
      input.addEventListener('change', async () => {
        const file = input.files[0];
        input.value = '';
        if (!file) return;
        if (pair[side]) $(side + '-date').value = '';
        pair[side] = null;
        confirm.checked = false;
        showExample = false;
        invalidate('reading');
        try {
          pair[side] = { data: await readReport(file), name: file.name };
          invalidate();
        } catch {
          invalidate('invalid');
          $('compare-status').scrollIntoView({ block: 'nearest' });
        }
      });
    }
    confirm.addEventListener('change', () => invalidate());
    $('client-details').addEventListener('input', () => invalidate());
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (message === 'reading') return;
      if (!pair.before || !pair.after) return invalidate('missing');
      const result = ScanReport.compare(pair.before.data, pair.after.data);
      if (result.reason) return invalidate(result.reason);
      if (!confirm.checked) return invalidate('confirm');
      const { before, after } = details();
      if (sides.some(side => !$(side + '-date').validity.valid) || (before && after && before > after)) {
        $('client-details').open = true;
        return invalidate('dates');
      }
      diff = result;
      message = '';
      render();
      $('client-view').focus();
    });
    $('client-print').addEventListener('click', () => window.print());
    $('client-save').addEventListener('click', async () => {
      if (!diff) return;
      const html = standaloneReport(diff, details());
      await saveFile(new Blob([html], { type: 'text/html' }), 'consent-comparison.html', 'HTML', '.html', status);
    });
    window.addEventListener('toolkit:language', render);
    return {
      reset,
      open(data) {
        if (pair.after?.data !== data) reset(data);
        show(true);
        (pair.before ? confirm : $('choose-before')).focus();
      }
    };
  }

  window.ScanCompare = { setup };
})();

(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const pick = ToolkitUI.pick;
  const desktop = typeof window.runConsentScan === 'function';
  let report = desktop ? null : ScanFlow.example();
  let mode = desktop ? 'empty' : 'sample';
  let busy = false;
  let message = '';
  const comparison = ScanCompare.setup(readReport, saveFile);
  const inventory = ScanInventory.setup(saveFile);
  ScanAccessibility.setup(saveFile);
  let view = 'single';
  const fragments = { single: '', client: '#client', pair: '#compare', inventory: '#inventory', accessibility: '#accessibility' };

  function show(next) {
    view = next;
    $('single-view').hidden = $('single-intro').hidden = view !== 'single';
    $('compare-view').hidden = $('compare-intro').hidden = view !== 'pair';
    $('insights').hidden = view !== 'client';
    $('inventory-view').hidden = view !== 'inventory';
    $('accessibility-view').hidden = view !== 'accessibility';
    for (const name of Object.keys(fragments)) {
      $('view-' + name).setAttribute('aria-pressed', String(name === view));
    }
    if (view === 'pair') comparison.render();
    if (view === 'client') renderClient();
    if (view === 'inventory') inventory.show();
    // Only the view name goes in the URL. Some file: viewers block replaceState.
    const url = new URL(location.href);
    url.hash = fragments[view];
    try { history.replaceState(null, '', url.href); } catch {}
  }

  function renderClient() {
    ScanClient.render(report || ScanFlow.example(), report ? mode : 'sample');
  }

  function showFromUrl() {
    const name = Object.keys(fragments).find(key => fragments[key] === location.hash) || 'single';
    show($('view-' + name).disabled ? view : name);
  }

  for (const name of Object.keys(fragments)) {
    $('view-' + name).addEventListener('click', () => show(name));
  }
  const messages = {
    invalid: ['Enter an HTTP or HTTPS address without credentials.', 'הזינו כתובת HTTP או HTTPS ללא פרטי התחברות.'],
    running: ['Checking the page in a fresh browser…', 'העמוד נבדק בדפדפן נקי…'],
    verifying: ['Opening a fresh browser for the consent checks…', 'פותחים דפדפן נקי לבדיקת ההסכמה…'],
    manifest: ['Use PLATFORM.json from a guided installation, up to 64 KB, or remove the file.', 'בחרו את PLATFORM.json מחבילת התקנה של האשף, עד 64 ק״ב, או הסירו את הקובץ.'],
    failed: ['Could not complete the scan. Check the URL and your connection.', 'הבדיקה לא הושלמה. בדקו את הכתובת ואת החיבור לרשת.'],
    paths: ['Use distinct paths from this site with no queries or fragments. Add up to three pages and one checkout.', 'הזינו עד שלושה נתיבים שונים ועמוד תשלום באותו אתר, ללא פרמטרים או מקטעים.'],
    badFile: ['Choose a valid scanner JSON report up to 256 KB.', 'בחרו דוח JSON תקין של הסורק בגודל עד 256 ק״ב.'],
    saveError: ['Could not save this file. Try another location.', 'שמירת הקובץ נכשלה. נסו מיקום אחר.'],
    saved: ['Report saved.', 'הדוח נשמר.']
  };

  function status(key) {
    message = key;
    $('status').textContent = key ? pick(...messages[key]) : '';
    $('status').dataset.error = String(['invalid', 'paths', 'badFile', 'manifest', 'failed', 'saveError'].includes(key));
    if (key === 'verifying' && !$('progress').hidden) {
      const { value, max } = $('progress');
      $('status').textContent = pick('Checking step ' + value + ' of ' + max + '…', 'בודקים שלב ' + value + ' מתוך ' + max + '…');
    }
  }

  function extraPages() {
    return { pages: $('pages').value.split('\n').map(value => value.trim()).filter(Boolean), checkout: $('checkout').value.trim() };
  }

  function render() {
    const labels = {
      empty: ['Before consent', 'לפני הסכמה'], sample: ['Example report', 'דוח לדוגמה'],
      local: ['Local scan', 'סריקה מקומית'], imported: ['Imported report', 'דוח מקובץ']
    };
    $('report').dataset.mode = mode;
    $('source').textContent = pick(...labels[mode]);
    $('empty').hidden = Boolean(report);
    $('findings').hidden = !report;
    $('exports').hidden = !report || mode === 'sample';
    $('duration').textContent = '';
    $('rows').replaceChildren();
    $('actions').replaceChildren();
    $('flow').replaceChildren();
    const full = report?.phase === 'consent_flow';
    $('flow').hidden = !full;
    $('first-visit').hidden = full;
    $('comparison').hidden = !$('verify').checked;
    $('destinations').hidden = !$('advanced').checked;
    const extra = extraPages();
    const estimate = extra.pages.length <= 3 ? 3 * ScanReport.plan(extra.pages.length, !!extra.checkout).length : 0;
    $('estimate').textContent = estimate ? pick(estimate + ' seconds plus page loads', estimate + ' שניות בתוספת זמני טעינה') : pick(...messages.paths);
    $('remove-manifest').hidden = !$('manifest').files.length;
    $('run').textContent = mode === 'local' ? pick('Scan again', 'בדיקה חוזרת') :
      $('verify').checked ? pick('Test consent changes', 'בדיקת שינויים בהסכמה') : pick('Scan page', 'בדיקת העמוד');
    if (!report) {
      $('result').textContent = busy ? pick('Checking the page…', 'בודקים את העמוד…') :
        pick('Ready for a report', 'מוכנים לבדיקה');
      return;
    }
    if (full) {
      const seconds = report.observationMs / 1000;
      $('duration').textContent = pick(seconds + ' s per step', seconds + ' שניות לכל שלב');
      $('result').textContent = report.stopped ? pick('Check incomplete', 'הבדיקה לא הושלמה') :
        report.result === 'review_required' ? pick('Activity to review', 'פעילות שדורשת בדיקה') :
        pick('No issues observed in these checks', 'לא נמצאו בעיות בבדיקות שבוצעו');
      ScanFlow.render(report, $('flow'), $('actions'));
      return;
    }
    const seconds = report.observationMsAfterDOMContentLoaded / 1000;
    $('duration').textContent = pick(seconds + ' s after DOM ready', seconds + ' שניות לאחר טעינת מבנה העמוד');
    $('result').textContent = report.matches.length ?
      pick('Tracking signals to review', 'סימני מעקב לבדיקה') :
      pick('No known signatures detected', 'לא זוהו חתימות מוכרות');
    $('banner').textContent = report.widgetVisible ? pick('Visible', 'גלוי') : pick('Not seen', 'לא נראה');
    $('cookies').textContent = report.totalCookies;
    $('requests').textContent = report.matches.reduce((sum, item) => sum + item.requests, 0);
    $('providers').hidden = !report.matches.length;
    let matched = 0;
    for (const item of report.matches) {
      matched += item.cookies;
      const row = $('rows').insertRow();
      const header = document.createElement('th');
      header.scope = 'row';
      header.textContent = item.provider;
      row.appendChild(header);
      row.insertCell().textContent = item.requests;
      row.insertCell().textContent = item.cookies;
    }
    function action(en, he) {
      const item = document.createElement('li');
      item.textContent = pick(en, he);
      $('actions').appendChild(item);
    }
    if (report.changedOrigin) action('The page changed origin. Verify the destination and check the final page directly.',
      'העמוד עבר למקור אחר. ודאו שהיעד נכון ובדקו את העמוד הסופי ישירות.');
    if (!report.widgetVisible) action('Check the Web Compliance installation. Other consent banners are not detected.',
      'בדקו את התקנת Web Compliance. הבדיקה אינה מזהה באנרים של מערכות אחרות.');
    if (report.matches.length) action('Check what triggered each provider. Move nonessential loads behind the matching consent category.',
      'בדקו מה הפעיל כל ספק. טענו כלים שאינם חיוניים רק לאחר אישור הקטגוריה המתאימה.');
    const unknown = report.totalCookies - matched;
    if (unknown) action('Cookies without a provider match: ' + unknown + '. Check their purpose and expiry.',
      'עוגיות ללא זיהוי ספק: ' + unknown + '. בדקו את מטרתן ואת מועד פקיעתן.');
    action('Test rejecting and withdrawing consent in a separate session. Check for requests that continue.',
      'בדקו בנפרד דחייה וביטול הסכמה וחפשו בקשות שממשיכות להישלח.');
  }

  function display(data, source, previous = null) {
    ScanClient.reset();
    inventory.reset();
    comparison.reset(data, previous);
    report = data;
    mode = source;
    status('');
    render();
    if (report && window.matchMedia('(max-width: 850px)').matches) $('report').focus();
  }

  function setBusy(value) {
    busy = value;
    $('view-accessibility').disabled = $('view-inventory').disabled = $('collect-cookies').disabled = value;
    for (const id of ['target', 'run', 'open', 'reset', 'file', 'verify', 'advanced', 'pages', 'checkout', 'manifest', 'remove-manifest', 'view-pair', 'view-client']) $(id).disabled = value;
    if (!value) $('progress').hidden = true;
    $('report').setAttribute('aria-busy', String(value));
  }

  $('setup').hidden = desktop;
  $('home').hidden = desktop;
  $('scan').hidden = !desktop;
  function clearOptions() {
    $('verify').checked = false;
    $('advanced').checked = false;
    $('pages').value = $('checkout').value = '';
    $('manifest').value = '';
    display(null, 'empty');
  }
  $('target').addEventListener('input', () => {
    $('collect-cookies').checked = false;
    clearOptions();
  });
  $('collect-cookies').addEventListener('change', () => display(null, 'empty'));
  $('verify').addEventListener('change', () => {
    if (!$('verify').checked) clearOptions();
    else display(null, 'empty');
  });
  for (const id of ['advanced', 'pages', 'checkout']) {
    $(id).addEventListener('input', () => display(null, 'empty'));
  }
  window.addEventListener('scan:progress', event => {
    if (!busy) return;
    const meter = $('progress');
    meter.max = event.detail.total;
    meter.value = event.detail.step;
    meter.hidden = false;
    status('verifying');
  });
  $('manifest').addEventListener('change', () => display(null, 'empty'));
  $('remove-manifest').addEventListener('click', () => {
    $('manifest').value = '';
    display(null, 'empty');
    $('manifest').focus();
  });
  $('scan').addEventListener('submit', async event => {
    event.preventDefault();
    if (!desktop || busy) return;
    const address = $('target').value.trim();
    // Changing the address or any option clears the active report. Only a
    // direct rescan can supply a previous observation automatically.
    const previous = mode === 'local' && !report.stopped && !report.changedOrigin ? report : null;
    display(null, 'empty');
    try {
      const url = new URL(address);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || address.length > 2048) throw new Error();
    } catch {
      status('invalid');
      $('target').focus();
      return;
    }
    setBusy(true);
    render();
    const verify = $('verify').checked;
    status(verify ? 'verifying' : 'running');
    try {
      let expected = null;
      const file = $('manifest').files[0];
      if (verify && file) {
        try {
          if (file.size > 65536) throw new Error();
          expected = ScanReport.manifest(JSON.parse(await file.text()));
        } catch {
          status('manifest');
          return;
        }
      }
      const extra = verify && $('advanced').checked ? extraPages() : null;
      if (extra) {
        try { ScanReport.destinations(address, extra.pages, extra.checkout); }
        catch { status('paths'); return; }
      }
      const collect = $('collect-cookies').checked;
      const response = await window.runConsentScan(address, verify, expected, extra, collect);
      const result = ScanReport.validate(collect ? response.report : response);
      display(result, 'local', previous);
      if (collect) inventory.receive(response.inventory);
      $('report').focus();
    } catch {
      status('failed');
    } finally {
      setBusy(false);
      render();
    }
  });

  async function readReport(file) {
    if (file.size > 262144) throw new Error('Report too large');
    return ScanReport.validate(JSON.parse(await file.text()));
  }

  $('open').addEventListener('click', () => $('file').click());
  $('insight-open').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', async () => {
    const file = $('file').files[0];
    if (!file || busy) return;
    const toClient = view === 'client';
    if (toClient) show('single');
    $('target').value = $('file').value = '';
    $('collect-cookies').checked = false;
    clearOptions();
    setBusy(true);
    try {
      display(await readReport(file), 'imported');
      if (toClient) show('client');
      $(toClient ? 'insight-title' : 'report').focus();
    } catch {
      status('badFile');
      $('open').focus();
    } finally {
      setBusy(false);
    }
  });
  function clearScan() {
    show('single');
    $('collect-cookies').checked = false;
    $('target').value = $('file').value = '';
    clearOptions();
    $(desktop ? 'target' : 'open').focus();
  }
  $('reset').addEventListener('click', clearScan);
  $('insight-clear').addEventListener('click', clearScan);
  for (const id of ['inventory-current', 'insight-inventory']) {
    $(id).addEventListener('click', () => {
      show('inventory');
      $('inventory-title').focus();
    });
  }
  $('print').addEventListener('click', () => window.print());
  $('client-current').addEventListener('click', () => {
    show('client');
    $('insight-title').focus();
  });
  function compareCurrent() {
    show('pair');
    comparison.open(report);
  }
  $('compare-current').addEventListener('click', compareCurrent);
  $('insight-compare').addEventListener('click', compareCurrent);
  $('save').addEventListener('click', async () => {
    if (!report || mode === 'sample') return;
    const data = new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' });
    await saveFile(data, 'consent-report.json', 'JSON', '.json', status);
  });
  async function saveFile(data, name, description, extension, notify) {
    try {
      if (desktop) {
        // Playwright downloads otherwise live only until the control window closes.
        const handle = await window.showSaveFilePicker({
          suggestedName: name, types: [{ description, accept: { [data.type]: [extension] } }]
        });
        const file = await handle.createWritable();
        await file.write(data);
        await file.close();
        notify('saved');
      } else {
        const link = document.createElement('a');
        link.download = name;
        link.href = URL.createObjectURL(data);
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      }
    } catch (error) {
      if (error.name !== 'AbortError') notify('saveError');
    }
  }
  window.addEventListener('toolkit:language', () => {
    render();
    if (view === 'client') renderClient();
    status(message);
  });
  render();
  window.addEventListener('hashchange', showFromUrl);
  showFromUrl();
})();

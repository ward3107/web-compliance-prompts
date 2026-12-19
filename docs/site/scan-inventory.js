// Cookie review is a separate local workspace. Never derive names from aggregate counts.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = ToolkitUI.pick;
  const model = CookieInventory;
  const resource = new URL('cookie-database.js', document.currentScript.src);
  resource.search = new URL(document.currentScript.src).search;
  const categories = { Necessary: 'הכרחי', Functional: 'תפקוד', Analytics: 'מדידה',
    Marketing: 'שיווק', Security: 'אבטחה', Personalization: 'התאמה אישית' };
  const category = value => t(value, categories[value]);
  const messages = {
    badNames: ['Enter one name per line without values, spaces or cookie headers. Up to 100 names, 128 characters each.',
      'הזינו שם אחד בכל שורה, בלי ערכים, רווחים או כותרות עוגייה. עד 100 שמות ועד 128 תווים לשם.'],
    duplicate: ['These names are already in the list.', 'השמות האלה כבר ברשימה.'],
    invalid: ['Check all fields. Use the original name or replace a suffix with *.', 'בדקו את כל השדות. השתמשו בשם המקורי או החליפו את הסיומת בכוכבית.'],
    confirmed: ['Details confirmed.', 'הפרטים אושרו.'],
    saved: ['File saved.', 'הקובץ נשמר.'],
    saveError: ['Could not save the file. Check the details and try again.', 'שמירת הקובץ נכשלה. בדקו את הפרטים ונסו שוב.'],
    badFile: ['Choose a private inventory JSON file up to 1 MiB. Your current list was kept.',
      'בחרו קובץ מיפוי פרטי מסוג JSON בגודל עד 1 מ״ב. הרשימה הקיימת נשמרה.'],
    loaded: ['Inventory opened. Review and reconfirm each entry.', 'המיפוי נפתח. בדקו ואשרו מחדש כל רשומה.']
  };
  // Short Hebrew explanations of selected database entries. Include the
  // platform in the key as cookie names can have several meanings.
  const explanations = new Map();
  function explain(platform,names,value) {
    for (const name of names.split(' ')) explanations.set(platform+'/'+name,value);
  }
  explain('Google Analytics','_ga _ga_ _gid','מסייעת להבחין בין מבקרים באתר כדי למדוד שימוש וביקורים חוזרים.');
  explain('Google Analytics','_gali','מסייעת לזהות על אילו קישורים בעמוד לחצו המבקרים.');
  explain('Google Analytics','_gat _dc_gtm_','משמשת לניטור מספר הבקשות שנשלחות לשירות המדידה.');
  explain('Google Analytics','_gac_','שומרת מידע על קמפיין שיווקי כדי לקשר בין ביקור באתר למודעה.');
  explain('Google Ads','_gcl_aw','משמשת למדידת פרסום ולהערכת התוצאות של קמפיין.');
  explain('Google','_gcl_au','מסייעת לבחון את יעילות הפרסום באתרים המשתמשים בשירותי Google.');
  explain('Facebook','_fbp _fbc','מסייעת לפייסבוק לספק שירותי פרסום ולעקוב אחר פעילות הקשורה למודעות.');
  explain('Bing / Microsoft','_uetsid _uetvid','מסייעת להתאים פרסומות למבקרים לפי פעילותם באתר.');
  explain('Microsoft','_clck _clsk','מסייעת ל־Microsoft Clarity לנתח את השימוש באתר ולהפיק דוחות על ביקורים.');
  explain('TikTok','_ttp _tt_enable_cookie','משמשת את TikTok לזיהוי מבקר לצורכי מעקב.');
  explain('LinkedIn','bcookie lidc','משמשת את LinkedIn למעקב אחר שימוש בשירותים המוטמעים באתר.');
  explain('Hotjar','_hjSession_','משייכת בקשות מהאתר לאותו ביקור ב־Hotjar.');
  explain('Hotjar','_hjSessionUser_','מאפשרת לזהות מבקר חוזר באתר המשתמש ב־Hotjar.');
  explain('Wordpress','wordpress_test_cookie','בודקת אם הדפדפן מאפשר שימוש בעוגיות.');
  explain('WooCommerce','woocommerce_cart_hash','עוזרת לזהות שינויים בתוכן סל הקניות.');

  function node(parent, tag, text, cls) {
    const child = document.createElement(tag);
    if (text) child.textContent = text;
    if (cls) child.className = cls;
    parent.append(child);
    return child;
  }

  function description(row) {
    return t(row[3], explanations.get(row[1] + '/' + row[0]) || row[3]);
  }

  function duration(value) {
    if (!value || /^unknown$/i.test(value)) return '';
    if (ToolkitUI.language !== 'he') return value;
    if (/^(session|end of session \(browser\))$/i.test(value)) return 'עד לסיום הגלישה בדפדפן';
    const match = /^(\d+) (second|minute|hour|day|week|month|year)s?$/i.exec(value);
    if (!match) return value;
    return new Intl.NumberFormat('he', {
      style: 'unit', unit: match[2].toLowerCase(), unitDisplay: 'long'
    }).format(Number(match[1]));
  }

  function setup(saveFile) {
    let rows = [], selected, origin = 'manual', message = '', incomplete = false;
    let catalog, loading = false, failed = false, visible = 5, revision = 0;
    const fields = Object.keys(model.fields);
    const facts = () => Object.fromEntries(Object.keys(model.settings).map(key => [key, $('policy-' + key).value.trim()]));
    const attribution = () => catalog ? catalog.notice + '\n\n' + catalog.license : '';
    const view = $('inventory-view');
    const canDraft = () => !incomplete && model.canDraft(rows, facts());

    function status(key = '') {
      message = key;
      const el = $('inventory-status');
      el.textContent = key ? t(...messages[key]) : '';
      el.dataset.error = String(['badNames', 'badFile', 'invalid', 'saveError'].includes(key));
    }

    function loadReference() {
      if (loading || catalog) return;
      loading = true;
      const script = document.createElement('script');
      script.src = resource.href;
      script.onload = script.onerror = () => {
        loading = false;
        catalog = window.CookieDatabase;
        failed = !catalog;
        if (!view.hidden) {
          library();
          suggestions();
          progress();
        }
      };
      document.head.append(script);
    }

    function reference(parent, row, action) {
      const [name, provider, type, , period, wildcard] = row;
      const retention = duration(period);
      const item = node(parent, 'div', '', 'reference-entry');
      const title = node(item, 'div', '', 'inv-row');
      node(title, 'bdi', name + (wildcard ? '*' : ''), 'inv-name').dir = 'ltr';
      node(title, 'span', category(type), 'inv-tag');
      const label = node(item, 'p', '', 'inv-provider');
      node(label, 'bdi', provider);
      if (retention) {
        label.append(' · ');
        node(label, 'bdi', retention);
      }
      const desc = node(item, 'p', description(row), 'small');
      desc.dir = 'auto';
      if (description(row) === row[3]) desc.lang = 'en';
      if (action) {
        const use = node(item, 'button', t('Use as a starting point', 'מילוי לפי ההצעה'), 'apply-suggestion');
        use.type = 'button';
        use.addEventListener('click', () => {
          Object.assign(selected, {
            label: wildcard && selected.name.length > name.length ? name + '*' : selected.name,
            provider, category: type, purpose: description(row), retention, confirmed: false
          });
          invalidate();
          list();
          fill();
          progress();
          $('cookie-label').focus();
        });
      }
    }

    function library() {
      const root = $('library-results');
      root.replaceChildren();
      $('library-more').hidden = $('library-license').hidden = !catalog;
      $('library-count').textContent = '';
      if (!catalog) {
        node(root, 'p', failed ? t('Reference unavailable. You can enter details manually.', 'המילון אינו זמין. אפשר למלא את הפרטים ידנית.') :
          t('Loading the local reference…', 'המילון המקומי נטען…'));
        return;
      }
      const term = $('cookie-search').value.trim();
      const query = term.toLowerCase();
      const featured = row => ['_ga', '_fbp', '_clck'].includes(row[0]);
      const results = query ? catalog.rows.filter(row => (row[5] && term.startsWith(row[0])) ||
        [row[0] + (row[5] ? '*' : ''), row[1], row[2], category(row[2])].some(value => value.toLowerCase().includes(query))) :
        [...catalog.rows.filter(featured), ...catalog.rows.filter(row => !featured(row))];
      $('library-count').textContent = query ? results.length + ' / ' + catalog.rows.length : catalog.rows.length.toLocaleString('en-US');
      if (!results.length) node(root, 'p', t('No matching entries.', 'לא נמצאו רשומות מתאימות.'));
      for (const row of results.slice(0, visible)) reference(root, row, false);
      $('library-more').hidden = visible >= results.length;
      $('library-license').querySelector('pre').textContent = attribution();
    }

    function suggestions() {
      const root = $('inventory-matches');
      root.replaceChildren();
      if (!selected || !catalog) return;
      const possible = model.candidates(catalog.rows, selected.name);
      // Offer a masked public name even if the reviewer skips the suggested provider.
      if (possible[0]?.[5] && possible[0][0].length < selected.name.length && !selected.edited &&
          !selected.confirmed && origin !== 'file') {
        selected.label = $('cookie-label').value = possible[0][0] + '*';
      }
      const note = !possible.length ? t('No match. Check the owner, purpose and lifetime manually.',
        'לא נמצאה התאמה. בדקו ידנית את הספק, המטרה ומשך השמירה.') :
        possible.length > 1 ? t('Several providers use this name. Check which one applies.',
          'כמה ספקים משתמשים בשם הזה. בדקו מי מהם רלוונטי לאתר.') :
        possible[0][5] ? t('Suggested prefix match. Verify before use.', 'התאמה לפי תחילית. יש לבדוק לפני שימוש.') :
          t('Suggested name match. Verify before use.', 'התאמה לפי שם. יש לבדוק לפני שימוש.');
      node(root, 'p', note, 'inv-match');
      for (const row of possible) reference(root, row, true);
    }

    function invalidate() {
      revision++;
      $('policy-preview').hidden = true;
      $('policy-paper').replaceChildren();
      status();
    }

    function progress() {
      const verified = rows.filter(row => row.confirmed).length;
      const pending = rows.length - verified;
      $('inventory-total').textContent = rows.length;
      $('inventory-verified').textContent = verified;
      $('inventory-pending').textContent = pending;
      $('inventory-ring').setAttribute('stroke-dasharray', (rows.length ? verified * 100 / rows.length : 0) + ' 100');
      $('inventory-stage').textContent = !rows.length ? t('Start with the names', 'מתחילים בשמות העוגיות') :
        pending ? t('Check the suggested details', 'בדיקת הפרטים') : t('All entries confirmed', 'כל הרשומות אושרו');
      $('inventory-origin').textContent = origin === 'local' ? t('Local scan · names only', 'סריקה מקומית · שמות בלבד') :
        origin === 'file' ? t('Private inventory · local file', 'מיפוי פרטי · קובץ מקומי') :
          t('Manual entry · on this device', 'הזנה ידנית · במכשיר הזה');
      $('inventory-save').disabled = !rows.length || incomplete;
      $('policy-create').disabled = !canDraft();
      $('policy-guidance').textContent = incomplete ? t('Collect a complete inventory first.', 'יש להשלים את המיפוי תחילה.') :
        !rows.length || pending ? t('Add and confirm every cookie first.', 'הוסיפו ואשרו את פרטי כל העוגיות.') :
        !canDraft() ? t('Complete the three site details.', 'מלאו את שלושת פרטי האתר.') :
          t('Ready for a draft', 'אפשר להכין טיוטה');
      $('inventory-warning').hidden = !incomplete;
      $('inventory-warning').textContent = incomplete ? t(
        'The scan was interrupted, redirected or exceeded the name limits. No policy can be made from partial data. Run a new scan or clear the inventory and enter the full list manually.',
        'הסריקה נקטעה, הופנתה לאתר אחר או חרגה ממגבלת השמות. אי אפשר להכין טיוטה מנתונים חלקיים. סרקו שוב או נקו את המיפוי והזינו רשימה מלאה ידנית.') : '';
    }

    function list() {
      const root = $('inventory-list');
      root.replaceChildren();
      for (const row of rows) {
        const button = node(root, 'button');
        button.type = 'button';
        button.setAttribute('aria-pressed', String(row === selected));
        node(button, 'bdi', row.name, 'inv-name').dir = 'ltr';
        node(button, 'span', row.confirmed ? t('Confirmed', 'אושרה') : t('Review', 'לבדיקה'), row.confirmed ? 'inv-tag' : 'inv-tag pending');
        button.addEventListener('click', () => select(row, true));
      }
      const active = root.querySelector('[aria-pressed=true]')?.getBoundingClientRect();
      if (active) {
        const bounds = root.getBoundingClientRect();
        if (active.top < bounds.top) root.scrollTop += active.top - bounds.top;
        if (active.bottom > bounds.bottom) root.scrollTop += active.bottom - bounds.bottom;
      }
    }

    function fill() {
      $('inventory-editor').hidden = !selected;
      $('inventory-remove').hidden = !!selected?.observed;
      $('inventory-selected').textContent = selected?.name || '';
      const select = $('cookie-category');
      select.replaceChildren(new Option(t('Choose category', 'בחירת קטגוריה'), ''));
      for (const key of model.categories) select.add(new Option(category(key), key));
      for (const field of fields) $('cookie-' + field).value = selected?.[field] || '';
      $('cookie-confirm').disabled = !!selected?.confirmed;
      suggestions();
    }

    function select(row, focus = false) {
      selected = row;
      $('cookie-library').open = !row;
      list();
      fill();
      progress();
      if (focus) $(row ? 'inventory-selected' : 'inventory-names').focus();
    }

    function reset() {
      invalidate();
      rows = [];
      origin = 'manual';
      incomplete = false;
      $('inventory-current').hidden = true;
      $('inventory-names').value = $('inventory-file').value = $('cookie-search').value = '';
      visible = 5;
      $('cookie-policy').reset();
      select(null);
      $('library-results').replaceChildren();
    }

    function receive(data) {
      origin = 'local';
      incomplete = !data || data.incomplete;
      rows = (data?.names || []).map(name => ({ ...model.entry(name), observed: true }));
      $('inventory-current').hidden = false;
      select(rows[0]);
    }

    function show() {
      loadReference();
      status(message);
      list();
      fill();
      progress();
      library();
    }

    $('cookie-search').addEventListener('input', () => { visible = 5; library(); });
    $('library-more').addEventListener('click', () => { visible += 10; library(); });
    $('inventory-add').addEventListener('submit', event => {
      event.preventDefault();
      let names;
      try {
        names = model.parseNames($('inventory-names').value).filter(name => !rows.some(r => r.name === name));
        if (names.length + rows.length > model.limit) throw new Error();
      } catch {
        status('badNames');
        $('inventory-names').focus();
        return;
      }
      if (!names.length) return status('duplicate');
      const added = names.map(model.entry);
      rows.push(...added);
      $('inventory-names').value = '';
      invalidate();
      select(added[0], true);
    });
    $('inventory-clear').addEventListener('click', () => {
      reset();
      show();
      $('inventory-names').focus();
    });
    $('inventory-remove').addEventListener('click', () => {
      if (!selected || selected.observed) return;
      rows = rows.filter(row => row !== selected);
      invalidate();
      select(rows.find(row => !row.confirmed) || rows[0], true);
    });
    function edit() {
      const wasConfirmed = selected.confirmed;
      for (const field of fields) selected[field] = $('cookie-' + field).value;
      selected.edited = true;
      selected.confirmed = false;
      $('cookie-confirm').disabled = false;
      invalidate();
      if (wasConfirmed) list();
      progress();
    }
    $('cookie-review').addEventListener('input', edit);
    $('cookie-review').addEventListener('submit', event => {
      event.preventDefault();
      edit();
      if (!model.ready(selected)) {
        status('invalid');
        $('cookie-label').focus();
        return;
      }
      selected.confirmed = true;
      status('confirmed');
      const next = rows.find(row => !row.confirmed);
      select(next || selected, !!next);
      if (!next) $('policy-site').focus();
    });

    $('inventory-open').addEventListener('click', () => $('inventory-file').click());
    $('inventory-file').addEventListener('change', async () => {
      const file = $('inventory-file').files[0];
      if (!file) return;
      $('inventory-file').value = '';
      const current = ++revision;
      try {
        if (file.size > model.maxBytes) throw new Error();
        const data = model.validate(JSON.parse(await file.text()));
        if (current !== revision || view.hidden) return;
        reset();
        origin = 'file';
        rows = data.rows;
        for (const [key, value] of Object.entries(data.facts)) $('policy-' + key).value = value;
        select(rows[0], true);
        library();
        status('loaded');
      } catch {
        if (current === revision) status('badFile');
      }
    });
    $('inventory-save').addEventListener('click', async () => {
      try {
        const data = model.serialize(rows, facts(), attribution());
        await saveFile(new Blob([data], { type: 'application/json' }), 'private-cookie-inventory.json', 'JSON', '.json', status);
      } catch { status('saveError'); }
    });

    function draft() {
      if (!canDraft()) return;
      const { site, choices, contact } = facts();
      const paper = $('policy-paper');
      paper.replaceChildren();
      node(paper, 'strong', t('Draft for legal review · Do not publish yet', 'טיוטה לבדיקה משפטית · טרם אושרה לפרסום'));
      node(paper, 'h2', t('Cookie policy', 'מדיניות עוגיות'));
      node(paper, 'p', site, 'policy-site-name').dir = 'auto';
      node(paper, 'p', t('Cookies are small text files stored in your browser. The following list describes how this site uses them. An asterisk represents a variable part of a name.',
        'עוגיות הן קובצי טקסט קטנים הנשמרים בדפדפן. הרשימה מפרטת כיצד האתר משתמש בהן. כוכבית מסמנת חלק משתנה בשם העוגייה.'));
      const disclosed = new Set();
      for (const row of rows) {
        const key = JSON.stringify(fields.map(field => row[field]));
        if (disclosed.has(key)) continue;
        disclosed.add(key);
        const section = node(paper, 'section');
        node(section, 'h3', row.label).dir = 'ltr';
        for (const [key, value] of [[t('Provider', 'ספק'), row.provider], [t('Category', 'קטגוריה'), category(row.category)],
          [t('Purpose', 'מטרה'), row.purpose], [t('Retention period', 'משך השמירה'), row.retention]]) {
          const line = node(section, 'p');
          node(line, 'b', key);
          line.append(' · ');
          node(line, 'bdi', value);
        }
      }
      node(paper, 'h3', t('Changing or withdrawing consent', 'שינוי או ביטול הסכמה'));
      node(paper, 'p', choices).dir = 'auto';
      node(paper, 'h3', t('Privacy contact', 'יצירת קשר בנושאי פרטיות'));
      node(paper, 'p', contact).dir = 'auto';
      if (catalog) {
        const details = node(paper, 'details');
        node(details, 'summary', t('Reference and license', 'מקור ורישיון'));
        node(details, 'pre', attribution()).dir = 'ltr';
      }
      $('policy-preview').hidden = false;
    }

    $('cookie-policy').addEventListener('input', () => { invalidate(); progress(); });
    $('cookie-policy').addEventListener('submit', event => {
      event.preventDefault();
      if (!canDraft()) return;
      draft();
      $('policy-paper').focus();
    });
    $('policy-print').addEventListener('click', () => {
      if (canDraft() && !$('policy-preview').hidden) window.print();
    });
    $('policy-save').addEventListener('click', async () => {
      if (!canDraft() || $('policy-preview').hidden) return;
      // Only include the reviewed disclosure, never the editable private name list.
      const paper = $('policy-paper').cloneNode(true);
      for (const heading of paper.querySelectorAll('h2, h3')) {
        const title = document.createElement(heading.tagName === 'H2' ? 'h1' : 'h2');
        if (heading.dir) title.dir = heading.dir;
        title.textContent = heading.textContent;
        heading.replaceWith(title);
      }
      const html = '<!doctype html><html lang="' + ToolkitUI.language + '" dir="' + document.documentElement.dir + '">' +
        '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
        '<title>' + t('Cookie policy draft', 'טיוטת מדיניות עוגיות') + '</title>' +
        '<style>body{font:1rem/1.6 system-ui,sans-serif;color:#102e35;max-width:48rem;margin:auto;padding:5%;overflow-wrap:anywhere}' +
        'strong,h2{color:#006952}h1{font-size:2rem}p{margin:.45em 0;white-space:pre-line}' +
        'section{border-top:1px solid #b5ccc5;margin-top:1rem;break-inside:avoid}pre{white-space:pre-wrap}details{margin-top:2rem}' +
        '@media print{details{display:none}h2{break-after:avoid}}</style><body><main>' +
        paper.innerHTML + '</main></body></html>';
      await saveFile(new Blob([html], { type: 'text/html' }), 'cookie-policy-draft.html', 'HTML', '.html', status);
    });
    window.addEventListener('toolkit:language', () => {
      if (!view.hidden) show();
      if (!$('policy-preview').hidden) draft();
    });
    return { show, reset, receive };
  }

  window.ScanInventory = { setup };
})();

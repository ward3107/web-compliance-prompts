// Render only canonical scan data. All findings and advice are local copy.
(function () {
  'use strict';
  const pick = ToolkitUI.pick;
  const { tools, phases, flowReport } = ScanReport;
  const labels = {
    before_choice: ['First visit', 'ביקור ראשון'],
    before_reject: ['First visit', 'ביקור ראשון'],
    rejected: ['After rejection', 'לאחר דחייה'],
    before_accept: ['New visit', 'ביקור נפרד'],
    accepted: ['After acceptance', 'לאחר אישור'],
    return_accepted: ['Return with consent', 'חזרה עם הסכמה'],
    before_analytics: ['Before analytics choice', 'לפני בחירה במדידה'],
    analytics: ['Analytics only', 'מדידה בלבד'],
    before_marketing: ['Before marketing choice', 'לפני בחירה בשיווק'],
    marketing: ['Marketing only', 'שיווק בלבד'],
    before_gpc: ['First visit with GPC', 'ביקור ראשון עם GPC'],
    gpc: ['Accept all with GPC', 'אישור הכול עם GPC'],
    withdrawn: ['After withdrawal', 'לאחר ביטול הסכמה'],
    reloaded: ['Reload after withdrawal', 'רענון לאחר ביטול']
  };
  const reasons = {
    origin_changed: ['The destination changed. Check the final address and scan it directly.', 'מקור העמוד השתנה. ודאו שהכתובת הסופית נכונה ובדקו אותה ישירות.'],
    page_unavailable: ['The page did not load. Check the address and page availability.', 'טעינת העמוד נכשלה. בדקו את הכתובת ואת זמינות האתר.'],
    widget_missing: ['No unique Web Compliance opt-in control found. Verify the installed banner and its buttons.', 'לא זוהה לחצן יחיד בבאנר ההסכמה של Web Compliance. בדקו את ההתקנה ואת הלחצנים.'],
    preferences_missing: ['The preferences button was unavailable. Restore the installer’s visible settings button to allow withdrawal.', 'לחצן ההעדפות אינו זמין. החזירו את לחצן ההגדרות של חבילת ההתקנה כדי לאפשר ביטול הסכמה.'],
    choice_unconfirmed: ['The banner did not confirm this choice. Check privacy signals and script errors.', 'הבחירה לא אושרה בבאנר. בדקו הגדרות פרטיות ושגיאות סקריפט.'],
    navigation: ['The page navigated during the check. Test a stable page.', 'העמוד עבר לכתובת אחרת במהלך הבדיקה. נסו עמוד ללא הפניות.'],
    choice_not_saved: ['The saved choice did not carry over. Check consent storage and initialization on this page.', 'הבחירה לא נשמרה במעבר לעמוד הזה. בדקו את שמירת ההעדפות ואת אתחול הבאנר.'],
    page_changed: ['The page redirected. Verify its final path and any cart requirements.', 'העמוד הפנה לנתיב אחר. בדקו את הנתיב הסופי ואת דרישות סל הקניות.'],
    gpc_unconfirmed: ['The banner did not confirm the GPC signal. Check browser support and the installed widget.', 'הבאנר לא זיהה את אות הפרטיות GPC. בדקו את התמיכה בדפדפן ואת התקנת הבאנר.'],
    action_failed: ['Could not operate the banner. Check for overlays or script errors and retry.', 'הפעלת הבאנר נכשלה. בדקו אם רכיב מסתיר אותו או אם יש שגיאות סקריפט ונסו שוב.']
  };
  const hints = {
    requests: ['Requests to review', 'בקשות לבדיקה'],
    cookies: ['New or changed cookies', 'עוגיות חדשות או שהשתנו'],
    retained: ['Unchanged cookies', 'עוגיות שנשארו ללא שינוי'],
    duplicate: ['Repeated loader', 'טעינה כפולה'],
    failed: ['Load failed', 'טעינה נכשלה'],
    integration: ['Integration error', 'שגיאת חיבור'],
    disallowed: ['Outside consent', 'ללא הסכמה מתאימה'],
    extra: ['Outside package', 'מחוץ לחבילה'],
    missing: ['Loader not seen', 'טעינה שלא זוהתה']
  };
  const fixes = {
    requests: ['Check the triggers for marked requests. Remove direct loads, verify GTM conditions and stop ongoing activity on withdrawal.', 'בדקו מה מפעיל את הבקשות המסומנות. הסירו טעינות ישירות, בדקו את התנאים ב־GTM ועצרו פעילות מתמשכת בעת ביטול.'],
    cookies: ['Find what sets or changes cookies without permission. Delay nonessential storage until the matching choice.', 'בדקו מה יוצר או משנה עוגיות ללא הסכמה. דחו אחסון שאינו חיוני עד לאישור המתאים.'],
    retained: ['Review expiry and cleanup of unchanged cookies. Their presence alone does not show ongoing requests.', 'בדקו את התוקף והמחיקה של עוגיות שנשארו. עצם קיומן אינו מעיד על שליחת בקשות חדשות.'],
    duplicate: ['Look for repeated setup in a plugin, template or GTM. Keep one loader per destination and check for retries.', 'בדקו אם תוסף, תבנית או GTM מפעילים אותו כלי. השאירו טעינה אחת ליעד ובדקו גם ניסיונות חוזרים.'],
    failed: ['Check blocked scripts, response codes and the content security policy for the affected tools.', 'בדקו חסימת סקריפטים, קודי תגובה ומדיניות אבטחת תוכן עבור הכלים שסומנו.'],
    integration: ['Check for an existing installation or a provider initialization or shutdown error.', 'בדקו אם יש התקנה קיימת או שגיאה בהפעלה או בעצירה של הספק.'],
    disallowed: ['Check category rules and direct loads. GTM needs both choices. GPC should keep marketing off.', 'בדקו את שיוך הקטגוריות והטעינות הישירות. GTM דורש אישור לשתי הקטגוריות. עם GPC השיווק אמור להישאר כבוי.'],
    extra: ['Check whether a plugin or GTM adds tools outside the package. Verify that visitors are informed.', 'בדקו אם תוסף או GTM מוסיפים כלים מחוץ לחבילה, וודאו שהמידע מוצג למבקרים.'],
    missing: ['Verify the active package, public IDs and consent triggers. A proxied loader can escape detection.', 'בדקו את החבילה הפעילה, המזהים ותנאי ההפעלה. טעינה דרך שרת מתווך עלולה לחמוק מזיהוי.']
  };
  function node(parent, tag, text, className) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function stepName(step) {
    const phase = pick(...labels[step.phase]);
    if (!step.page) return phase;
    const place = step.page === 'checkout' ? pick('Checkout', 'תשלום') : pick('Page ', 'עמוד ') + step.page;
    return place + ' · ' + phase;
  }

  function render(report, container, actions) {
    container.replaceChildren();
    const { stopped, steps, expected } = report;
    const advice = new Set();
    if (report.schema === 3) {
      const order = ScanReport.plan(report.pages, report.checkout);
      const flagged = steps.filter(s => s.issues.length).length;
      const summary = node(container, 'div', '', 'expected');
      node(summary, 'strong', pick('Advanced checks', 'בדיקה מתקדמת'));
      node(summary, 'p', pick(steps.length + ' of ' + order.length + ' steps observed · ' + flagged + ' to review',
        'נצפו ' + steps.length + ' מתוך ' + order.length + ' שלבים · ' + flagged + ' לבדיקה'));
      if (report.checkout) node(summary, 'p', pick('Checkout mode blocked write requests across all pages. This can affect loading and analytics.',
        'במצב בדיקת תשלום נחסמו בקשות כתיבה בכל העמודים. הדבר עלול להשפיע על הטעינה והמדידה.'));
    }
    if (stopped) node(container, 'p', pick(...reasons[stopped]), 'warning');
    if (expected !== null) {
      const box = node(container, 'div', '', 'expected');
      node(box, 'strong', pick('Expected tools', 'כלים בחבילת ההתקנה'));
      node(box, 'p', expected.map(k => tools[k]).join(' · ') || pick('None selected', 'לא נבחרו כלים'));
    }
    const list = node(container, 'ol', '', 'timeline');
    for (const [index, step] of steps.entries()) {
      const line = node(list, 'li', '', 'stage');
      const title = node(line, 'div', '', 'stage-title');
      node(title, 'span', String(index + 1), 'step-no');
      node(title, 'h3', stepName(step));
      const requests = step.matches.reduce((n, m) => n + m.requests, 0);
      node(title, 'span', pick(requests + ' requests · ' + step.totalCookies + ' cookies',
        requests + ' בקשות · ' + step.totalCookies + ' עוגיות'), 'totals');
      if (step.matches.length) {
        const text = step.matches.map(m => m.provider + ' (' + m.requests + '/' + m.cookies + ')').join(' · ');
        node(line, 'p', text, 'matched').dir = 'ltr';
      }
      const observed = step.loaders.filter(l => l.requests).map(l => tools[l.tool]);
      if (observed.length) node(line, 'p', pick('Loader attempts — ', 'ניסיונות טעינה — ') + observed.join(', '));
      if (step.issues.length) {
        const warnings = node(line, 'div', '', 'issues');
        const activity = ScanReport.activity(step);
        for (const issue of step.issues) {
          const [kind, tool] = issue.split('/');
          advice.add(kind);
          const providers = activity.filter(m => m.kind === kind).map(m => m.subject);
          const subject = tool ? tools[tool] : providers.join(', ');
          node(warnings, 'span', pick(...hints[kind]) + ' — ' + subject);
        }
      }
    }
    if (steps.length) node(container, 'p', pick(
      'Totals show matched requests and all cookies. Provider counts show requests / cookies. Each visit starts with an empty profile.',
      'הסיכום מציג בקשות שזוהו ואת כל העוגיות. לכל ספק מוצגים מספר הבקשות ומספר העוגיות, לפי הסדר. כל ביקור מתחיל בפרופיל ריק.'), 'legend');
    for (const kind of advice) node(actions, 'li', pick(...fixes[kind]));
    if (expected === null && !stopped) node(actions, 'li', pick('Attach PLATFORM.json on a new scan to check for missing or additional tools.',
      'צרפו את PLATFORM.json בסריקה חדשה כדי לחפש כלים חסרים או נוספים.'));
    node(actions, 'li', pick('Verify actual delivery and account IDs in the provider dashboards. Repeat the check after changes.',
      'אמתו קליטת אירועים ומזהים בחשבונות הספקים. חזרו על הבדיקה לאחר שינויים.'));
  }

  function example() {
    const steps = phases.map(phase => ({ phase, widgetVisible: phase.startsWith('before_'), totalCookies: 0, matches: [], loaders: [] }));
    steps[1].matches.push({ provider: 'Meta Pixel', requests: 1, cookies: 0, retained: 0 });
    steps[3].matches.push({ provider: 'Google tag / Tag Manager', requests: 1, cookies: 0, retained: 0 });
    steps[3].matches.push(
      { provider: 'Google Analytics', requests: 6, cookies: 2, retained: 0 },
      { provider: 'Microsoft Clarity', requests: 3, cookies: 1, retained: 0 },
      { provider: 'Meta Pixel', requests: 2, cookies: 1, retained: 0 }
    );
    steps[3].totalCookies = 4;
    steps[3].loaders.push({ tool: 'ga4', requests: 1, failures: 0, duplicate: false, error: false });
    return flowReport({ schema: 2, phase: 'consent_flow', observationMs: 3000, expected: ['ga4'], steps, stopped: null });
  }
  window.ScanFlow = { render, example, stepName, hints, fixes, reasons };
})();

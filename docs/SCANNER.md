# Web Compliance Scanner

## English

**Use a trusted test page you own or have permission to test.** The scanner executes page scripts, follows redirects and makes real requests. An interactive scan can send analytics or advertising events. Use a test installation and provider test accounts. Keep credentials, private links and sensitive query strings out of the URL.

### Portable scanner

On the [hosted scanner page](https://ward3107.github.io/web-compliance-prompts/scan.html), choose a portable ZIP for your computer when available. Extract the entire folder before opening the launcher. Keep the `app` directory in place. Each build includes Node.js and Playwright. It uses an installed Chrome or Edge browser with temporary profiles. Linux also supports Chromium. No npm commands or administrator installation are needed.

| Platform | Launcher |
|---|---|
| Windows x64 | Open Scanner.cmd |
| Mac with Apple Silicon or Intel | Open Scanner.command |
| Linux x64 | Open Scanner.sh |

The archives are unsigned. Verify the published SHA-256 hash and follow your organization's application policies. Some systems block unsigned files or ask whether to run a script. Use a compatible archive utility that preserves executable permissions. Close the scanner window to exit. The browser and scanner run locally. Scanning contacts the site and its providers.

### Run from the source ZIP

Extract the full ZIP. Install Node.js 22 or later. Run these commands in the extracted folder. The first two download dependencies and Chromium. Linux may also require system libraries listed by Playwright. Subsequent launches need only the last command.

~~~sh
npm ci --ignore-scripts
npx playwright install chromium
npm run scan:studio
~~~

1. Enter an authorized page address. Choose **Scan page** for a fresh visit without clicks. This is the default and works even without this toolkit.
2. To exercise an installed Web Compliance opt-in banner, check **Test consent changes**. Optionally select the **PLATFORM.json** file from the guided installation ZIP, under `web-compliance/` for WordPress. Use the file from the version you installed. Leave it blank to skip comparison. A manifest with no tools selected expects no direct loaders.
3. Run the test. The scanner checks a first visit and rejection. In a separate clean profile it checks the page before acceptance, after acceptance, after reopening preferences and withdrawing, and after a reload. It observes each step for three seconds plus navigation time. Keep the window open.
4. Review the marked steps and recommended fixes. Choose **Scan again** after changes. Updating the address resets interactive mode and the selected file. Closing the control window stops the scan.

The desktop window runs from local assets, opens no listening server and uses a separate browser process for the site. The hosted and offline studio viewers open saved reports without visiting the target URL.

### Accessibility check

1. On desktop, choose **Accessibility** and enter an authorized page URL. Choose **Desktop** (1280 × 800) or **Narrow** (390 × 844) and select **Check page**. Repeat at both sizes. The narrow setting changes the viewport only. Test on real devices too.
2. A fresh browser opens the main document, waits 1.5 seconds after DOM readiness and runs axe-core with WCAG 2.0, 2.1 and 2.2 A and AA tags. The check makes no consent choices. An origin change or a navigation during measurement interrupts the check. Use the final address directly.
3. **Fix priorities** sorts the rules by impact, then frequency. One element can trigger multiple rules. **Find on page** shows up to three structural CSS selectors per rule when available. In the browser's Elements panel, search for each selector at the same viewport size. The layout may have changed since the scan.
4. **Manual review** lists rules that need human judgment. Test keyboard navigation, screen reader announcements, zoom, embedded content and later steps separately. A clean result cannot establish conformance.
5. Save **accessibility JSON** before another check. Open it in the Accessibility tab in either studio, up to 64 KiB. The file contains the engine version, viewport preset, rule identifiers, impacts and counts. Record the page and date privately. Local selectors disappear when you clear or replace the result. **Print / PDF** omits the URL field and selectors. Disable browser headers and footers before sharing.

The local scanner uses [axe-core 4.14.1](https://github.com/dequelabs/axe-core/tree/v4.14.1) under MPL 2.0. The portable ZIP includes the package, license and third-party notices under `app/node_modules/axe-core/`.

### Advanced checks

Enable **Test consent changes** and **Advanced checks**. Use the primary page for the banner choices. The scanner adds three clean visits for analytics only, marketing only and accepting with Global Privacy Control. It sends the `Sec-GPC: 1` header and sets the browser privacy signal for the GPC visit. The toolkit should keep marketing off. Only GA4 and Clarity are expected with analytics alone or GPC. Only Meta and TikTok are expected with marketing alone. GTM requires both categories.

Optionally enter up to three additional paths such as `/shop` and `/cart`, one per line, plus a dedicated test checkout. Each must be a different page on the same origin. Omit queries, fragments and personal details. The scanner visits them in order after each saved choice to check whether it carries over. It returns to the primary page to withdraw consent. The report uses page numbers in input order and a checkout label. Keep your own record of the paths.

Use a public staging checkout that works without an authenticated session or real order. The scanner does not add items, fill forms or submit orders. When you include checkout, the scanner allows only GET, HEAD and OPTIONS and disables service workers on every page in the scan. It also restricts outgoing connections when pages close. These controls can affect rendering and analytics. To compare ordinary tracking behavior, repeat the scan without checkout. Redirects to a cart or login can leave a scan incomplete. Site scripts still execute.

### Share a single scan with a client

1. Choose **Client report** after running a scan, or use **Open scan JSON** to open a report of up to 256 KiB on your device. Check the badge before sharing. An example appears when no scan is loaded.
2. The chart counts matched requests, including attempts the browser blocked. For scans longer than six steps, it shows the six busiest steps in scan order. **All scan steps** includes every completed step. Peak cookie count is the largest total in any one step, including unmatched cookies.
3. Open a provider to see when it appeared. Tick suggested actions to record work in this tab. A check mark does not verify a fix. Repeat the scan to confirm the result.
4. Add an optional project name without sensitive details. **Print / PDF** includes that name, the checklist and all completed steps. Changing language preserves your edits. Clearing or replacing the scan, reloading or closing the tab discards them. The JSON contains only the original scan data.

### Review cookies and draft a policy

1. Open **Cookie inventory** in either studio or the desktop scanner. Enter one name per line, up to 100 unique names of 128 characters each. Omit values, headers and attributes. On desktop you can instead enable **Collect cookie names for local review** before the scan and then choose **Review collected cookies**. Regular scan JSON and the CLI retain aggregate counts only.
2. Review every entry. Desktop collection combines names observed at the end of each step, including third-party cookies. Identical names across domains and paths count once. Verify any different uses separately. An interrupted scan, origin change or name limit blocks a draft from that scan. Clear it and supply a complete manual inventory or scan again.
3. The local [Open Cookie Database](https://github.com/jkwakman/Open-Cookie-Database/tree/f4c74cb948703ec7392f541c75812b6ed97a3512) suggests exact, case-sensitive matches first, then the longest matching prefix. Check all candidate providers. **Use as a starting point** fills editable fields. Verify the actual provider, category, purpose and lifetime against the implementation and provider documentation. Some descriptions are in English. Review the public name and mask any identifying suffix, for example `_ga_*`. Confirm each entry.
4. **Save private inventory** stores original names and edits locally in a separate unencrypted JSON file. Keep it private. **Open inventory** accepts up to 1 MiB and requires fresh confirmations. Save your work before replacing the inventory, changing scan settings, scanning again or leaving the page.
5. Enter the site name, contact and instructions for changing or withdrawing consent. Choose **Prepare draft** and review the public names and wording. Changing a cookie revokes its confirmation. Changing site details clears the draft. Save standalone HTML or print to PDF with browser headers and footers off. Check missed cookies, other storage and server activity separately. Obtain legal review before publishing.

The reference includes selected fields and wildcard flags from Open Cookie Database under Apache 2.0. The source, changes and license are available in **Cookie reference** and in the bundled `cookie-database.js`.

### Compare scans after a fix

1. Choose **Save JSON** before changing the installation. Record the date, URL and page order separately. Repeat the scan after the fix. Keep the same mode, observation time, pages, checkout setting and expected tools. Both scans must finish without an origin change.
2. Open **Compare scans** on desktop or in either studio. Select the two JSON reports in order, up to 256 KiB each. **Compare with earlier scan** fills the second slot with the current report. A direct desktop **Scan again** also fills the first slot with the previous complete scan. Save the originals if you want to keep them beyond this session.
3. Check the site and page order against your records. Reports omit addresses, so this step is manual. Use **Swap order** if needed. You can add a project name and scan dates for the client. Confirm the match and choose **Create client report**.
4. Compare findings by page, step, provider and issue type. Three requests dropping to one still count as one ongoing finding. A finding that disappears from one page and appears on another counts once in each location. A signal no longer seen can reflect timing or blocking. Repeat the scan and check provider dashboards before signing off.
5. Switch to English or Hebrew. Choose **Save HTML report** for a standalone file that works offline, or **Print or save PDF**. Only the optional details you entered and the summarized comparison appear in the report. Review the report and disable print headers and footers to avoid sharing a local file path. **Clear comparison** removes the pair and optional details from the comparison view.

### Interpret the report

- **Incomplete** means a step could not be verified. Check the final origin, the visible Web Compliance banner, its preferences button and stored choices. The interactive check stops on an origin change or missing control. Other banners and opt-out-only setups need manual testing.
- Counts include attempted requests, even if blocked. Check the network and provider dashboards. A repeated loader for the same destination can indicate a duplicate tag or a retry. Multiple event calls alone do not establish duplicate installation.
- Unchanged cookies can remain after withdrawal. Review cleanup and retention separately from new requests. The comparison uses cookie names, domains, paths, partitions and values in memory. The report exports only counts.
- Manifest comparison checks for the five supported loader types after acceptance. It cannot verify account IDs, delivery, downstream GTM behavior or legal compliance. Failed requests and integration errors are flagged separately. Verify category choices, Global Privacy Control, delayed activity, proxy endpoints and server-side tracking independently.
- **Save JSON** exports a summary without page URLs, account IDs, cookie names or values. Open it in **Check tracking and consent** in either studio. First-visit reports are still supported. Choose **Print or save PDF** and review browser print headers before sharing. Record the tested page and date separately.

### CLI

Replace the example URL with an authorized test page. The second command makes real consent choices. Omit `--manifest PLATFORM.json` to skip comparison.

~~~sh
npm run --silent scan:consent -- https://example.org/ > first-visit.json
npm run --silent scan:consent -- --verify https://example.org/ --manifest PLATFORM.json > verification.json
npm run --silent scan:consent -- --advanced https://example.org/ --page /shop --page /cart --checkout /checkout --manifest PLATFORM.json > advanced.json
npm run --silent scan:accessibility -- https://example.org/ > accessibility-desktop.json
npm run --silent scan:accessibility -- --narrow https://example.org/ > accessibility-narrow.json
~~~

Exit code 0 means no issues observed in the selected checks, 1 means review findings, and 2 means incomplete or invalid input. An incomplete interactive report retains completed steps. Never expose the CLI as a public service.

## עברית

**בדקו רק עמוד מהימן שבבעלותכם או שיש לכם הרשאה לבדוק.** הסורק מריץ את קוד האתר, עוקב אחר הפניות ושולח בקשות אמיתיות. בדיקת הסכמה יכולה לשלוח אירועי מדידה ופרסום. מומלץ להשתמש באתר ניסוי ובחשבונות בדיקה. הימנעו מקישורים פרטיים ומכתובות עם פרטי התחברות או מידע רגיש.

### הפעלה ללא התקנת Node.js

בחרו את הקובץ למערכת שלכם ב[עמוד הסורק](https://ward3107.github.io/web-compliance-prompts/scan.html?ui=he) כאשר החבילות זמינות. חלצו את כל התיקייה ופתחו את **Open Scanner**. השאירו את תיקיית `app` ליד קובץ ההפעלה. נדרש Chrome או Edge מותקן. בלינוקס אפשר להשתמש גם ב־Chromium. אין צורך להריץ פקודות התקנה.

בחרו Windows x64, מחשב Mac עם Apple Silicon או Intel, או Linux x64. החבילות אינן חתומות וייתכן שמערכת ההפעלה תחסום את ההפעלה. בדקו את ערך SHA-256 ופעלו לפי הנחיות האבטחה של הארגון. הסורק משתמש בפרופילים זמניים ונפרדים בדפדפן. סגרו את חלון הסורק כדי לצאת.

### הפעלה מחבילת המקור

חלצו את חבילת הסורק והתקינו Node.js בגרסה 22 ומעלה. הריצו בתיקייה את שלוש פקודות ההתקנה שמופיעות למעלה. בהפעלות הבאות מספיק להריץ את `npm run scan:studio`.

1. בחרו עברית והזינו את כתובת העמוד. לחיצה על **בדיקת העמוד** תבדוק ביקור ראשון בדפדפן נקי ללא לחיצות בבאנר. זו ברירת המחדל והיא זמינה גם באתרים ללא הבאנר שלנו.
2. באתר שבו מותקן באנר ההסכמה של Web Compliance סמנו **בדיקת שינויים בהסכמה**. להשוואה עם האשף בחרו את **PLATFORM.json** מתוך חבילת ההתקנה שהעליתם. בחבילת WordPress הקובץ נמצא בתיקייה `web-compliance/`. אפשר לדלג על ההשוואה.
3. הפעילו את הבדיקה. בביקור הראשון הסורק בודק מה נטען לפני הבחירה ואחרי דחייה. בביקור נפרד ונקי הוא בודק מה קורה לפני האישור, אחרי אישור, לאחר פתיחת ההעדפות וביטול ההסכמה ושוב לאחר רענון. כל שלב נמשך שלוש שניות בתוספת זמני טעינה.
4. קראו את ההמלצות ולחצו על **בדיקה חוזרת** לאחר התיקון. שינוי הכתובת מאפס את בחירת הבדיקה והקובץ. סגירת החלון עוצרת את הבדיקה.

### בדיקת נגישות

1. בסורק למחשב פתחו **בדיקת נגישות** והזינו כתובת של עמוד מורשה. בחרו **מחשב** (1280 × 800) או **מסך צר** (390 × 844) ולחצו על **בדיקת העמוד**. חזרו על הבדיקה בשני הגדלים. שינוי גודל החלון אינו מדמה מכשיר נייד שלם.
2. הסורק פותח דפדפן זמני ומפעיל את axe-core על המסמך הראשי שנייה וחצי אחרי טעינת מבנה העמוד. הוא בודק כללים ברמות A ו־AA של WCAG עד גרסה 2.2, בלי ללחוץ על הבאנר. אם העמוד עובר למקור אחר או הניווט משתנה במהלך הבדיקה, נסו את הכתובת הסופית ישירות.
3. **סדר עדיפויות לתיקון** מציג את הממצאים לפי חומרה ומספר מופעים. רכיב אחד עשוי להופיע בכמה כללים. **איתור בעמוד** מציג עד שלושה בוררי CSS לכל כלל כשניתן לאתר את הרכיבים. חפשו אותם בלשונית Elements בכלי המפתחים באותו גודל מסך. מיקום הרכיב עשוי להשתנות.
4. **בדיקה ידנית** מפרטת כללים שהמנוע לא הצליח להכריע בהם. בדקו בנפרד ניווט במקלדת, קורא מסך, הגדלה, מסגרות מוטמעות ושלבים נוספים באתר. גם דוח ללא ממצאים אינו אישור עמידה בתקן.
5. לפני בדיקה נוספת בחרו **שמירת דוח נגישות JSON**. אפשר לפתוח אותו בלשונית הנגישות בשתי גרסאות הסטודיו, עד 64 ק״ב. בדוח נשמרים גרסת המנוע, גודל המסך, מזהי הכללים, החומרה והספירות. רשמו את הכתובת והתאריך בנפרד. בוררי הרכיבים נמחקים בניקוי או בהחלפת התוצאה. **הדפסה / PDF** משמיטה את שדה הכתובת ואת הבוררים. כבו את כותרות הדפדפן לפני שיתוף.

### בדיקה מתקדמת

סמנו **בדיקת שינויים בהסכמה** ואחריה **בדיקה מתקדמת**. הסורק מוסיף ביקורים נפרדים למדידה בלבד, לשיווק בלבד ולאישור עם אות הפרטיות GPC בדפדפן ובכותרת הבקשה. במדידה בלבד או עם GPC צפויים לפעול רק GA4 ו־Clarity. בשיווק בלבד צפויים רק Meta ו־TikTok. הפעלת GTM דורשת את שתי הקטגוריות.

אפשר להוסיף עד שלושה נתיבים נפרדים באותו אתר, למשל `/shop` ו־`/cart`, ועמוד תשלום לניסוי. הזינו נתיב אחד בשורה ללא פרמטרים או מידע אישי. לאחר כל בחירה הסורק עובר בין העמודים ובודק שההסכמה נשמרה. הדוח מציג מספרי עמודים לפי סדר ההזנה ותווית לעמוד התשלום. רשמו את הנתיבים בנפרד.

השתמשו בעמוד תשלום לבדיקות שאפשר לפתוח ללא התחברות או הזמנה. הסורק אינו מוסיף מוצרים, ממלא טפסים או מבצע הזמנה. בדיקה שכוללת עמוד תשלום מאפשרת רק בקשות GET, HEAD ו־OPTIONS ומשביתה את שירותי הרקע של האתר בכל עמודי הבדיקה. הסורק מגביל גם חיבורים יוצאים בסגירת העמודים. מגבלות אלה עשויות להשפיע על הטעינה ועל המדידה. להשוואה, חזרו על הבדיקה בלי עמוד התשלום. הפניה לסל או למסך התחברות עלולה לעצור את הבדיקה.

### שיתוף דוח סריקה עם לקוח

1. אחרי סריקה בחרו **דוח ללקוח**. אפשר גם לבחור **פתיחת דוח JSON** ולפתוח במכשיר קובץ בגודל של עד 256 ק״ב. בדקו את התווית לפני השיתוף. כשאין סריקה טעונה מוצג דוח לדוגמה.
2. הגרף סופר בקשות שזוהו, כולל ניסיונות שהדפדפן חסם. בסריקות ארוכות מוצגים ששת השלבים עם מספר הבקשות הגבוה ביותר, לפי סדר הסריקה. בחרו **כל שלבי הסריקה** כדי לראות את כל השלבים שהושלמו. מספר העוגיות המרבי הוא הכמות הגדולה ביותר בשלב אחד, כולל עוגיות שלא שויכו לספק.
3. פתחו כרטיס ספק כדי לראות מתי הופיע. אפשר לסמן פעולות שביצעתם בלשונית הנוכחית. כדי לאמת תיקון יש לסרוק שוב.
4. אפשר להזין שם פרויקט ללא פרטים רגישים. **הדפסה / PDF** כוללת את השם, רשימת הפעולות וכל השלבים שהושלמו. השם והסימונים נשמרים במעבר בין שפות ונמחקים בניקוי הסריקה, בהחלפתה, ברענון הדף או בסגירת הלשונית. קובץ JSON כולל רק את נתוני הסריקה.

### מיפוי עוגיות והכנת מדיניות

1. בחרו **מיפוי עוגיות** בסטודיו או בסורק למחשב. הזינו שם אחד בכל שורה, עד 100 שמות שונים ועד 128 תווים לשם, ללא ערכים או כותרות. בסורק למחשב אפשר לסמן **איסוף שמות עוגיות למיפוי מקומי** לפני הסריקה ואז לבחור **בדיקת העוגיות שנאספו**. דוח הסריקה הרגיל ופלט שורת הפקודה כוללים ספירות בלבד.
2. בסריקה מקומית הרשימה מאחדת שמות שנצפו בסוף כל שלב, כולל עוגיות צד שלישי. שמות זהים בדומיינים או בנתיבים שונים נספרים פעם אחת. בדקו אם הם משמשים למטרות שונות. אם הסריקה נקטעה, עברה למקור אחר או חרגה מהמגבלות, הכנת הטיוטה חסומה. סרקו שוב או נקו את המיפוי והזינו רשימה מלאה ידנית.
3. המילון המקומי מחפש התאמה מדויקת לפי שם, כולל אותיות גדולות וקטנות, ואחר כך את התחילית הארוכה ביותר. אם מופיעים כמה ספקים, בדקו למי שייכת העוגייה. **מילוי לפי ההצעה** מעתיק פרטים לעריכה. בדקו את הספק, הקטגוריה, המטרה ומשך השמירה בפועל מול ההתקנה ותיעוד הספק. חלק מהתיאורים באנגלית. הסתירו מזהים בשם לפרסום בעזרת כוכבית, למשל `_ga_*`, ואשרו כל רשומה.
4. **שמירת מיפוי פרטי** יוצרת קובץ JSON מקומי עם השמות המקוריים והעריכות. הקובץ אינו מוצפן. שמרו עליו לפני החלפת מיפוי, שינוי הגדרות סריקה, סריקה חוזרת או עזיבת הדף. **פתיחת מיפוי** מקבלת קובץ עד 1 מ״ב ומחייבת אישור מחדש.
5. הזינו שם אתר או עסק, פרטי קשר והנחיות לשינוי או ביטול הסכמה. בחרו **הכנת טיוטה** ובדקו את השמות והניסוח. שינוי בפרטי עוגייה מבטל את אישורה. שינוי בפרטי האתר מוחק את הטיוטה. שמרו קובץ HTML עצמאי או הדפיסו ל־PDF ללא כותרות הדפדפן. בדקו בנפרד עוגיות שהסריקה החמיצה, אחסון אחר ופעילות בצד השרת. נדרשת בדיקה משפטית לפני פרסום.

המקור, תיאור השינויים ורישיון Apache 2.0 של Open Cookie Database מופיעים ב**מילון העוגיות** ובקובץ `cookie-database.js` המצורף.

### השוואת סריקות אחרי תיקון

1. לפני השינוי בחרו **שמירת JSON**. רשמו בנפרד את התאריך, הכתובת וסדר העמודים. אחרי התיקון סרקו שוב באותו מצב בדיקה, באותו משך תצפית ועם אותם עמודים, הגדרת תשלום וכלים צפויים. שתי הסריקות צריכות להסתיים ללא מעבר למקור אחר.
2. פתחו את **השוואת סריקות** בסורק השולחני או בסטודיו המקוון או המקומי. בחרו את שני קובצי ה־JSON לפי הסדר, עד 256 ק״ב לכל קובץ. לחיצה על **השוואה לסריקה קודמת** מציבה את הדוח הנוכחי במקום השני. לחיצה על **בדיקה חוזרת** במחשב ללא שינוי הגדרות מציבה גם את הסריקה הקודמת שהושלמה במקום הראשון. שמרו את קובצי המקור אם תצטרכו אותם בהמשך.
3. ודאו לפי הרישום שלכם שמדובר באותו אתר ובאותם עמודים לפי הסדר. הדוחות אינם כוללים כתובות ולכן האימות ידני. במידת הצורך בחרו **החלפת סדר**. אפשר להוסיף שם פרויקט ותאריכי סריקה. אשרו את ההתאמה ובחרו **הכנת דוח ללקוח**.
4. בדקו את הממצאים לפי עמוד, שלב, ספק וסוג בעיה. ירידה משלוש בקשות לאחת עדיין נספרת כממצא אחד שנשאר. אם פעילות נעלמה מעמוד אחד והופיעה בעמוד אחר, הדוח מציג את השינוי בכל עמוד בנפרד. תזמון או חסימת בקשות יכולים להסביר היעלמות של ממצא. חזרו על הסריקה ובדקו את קליטת האירועים אצל הספקים.
5. בחרו עברית או אנגלית ולחצו על **שמירת דוח HTML** לקובץ עצמאי שעובד גם ללא חיבור לאינטרנט, או על **הדפסה או שמירה כ־PDF**. הדוח כולל את סיכום ההשוואה ואת הפרטים שהזנתם מרצונכם. עברו עליו וכבו כותרות עליונות ותחתונות בהדפסה כדי למנוע חשיפה של נתיב מקומי. לחיצה על **ניקוי ההשוואה** מסירה את שני הדוחות ואת הפרטים שהוספתם ממסך ההשוואה.

### קריאת התוצאות

- **הבדיקה לא הושלמה** מציינת שאחד השלבים לא אומת. בדקו את הכתובת הסופית, את הבאנר, את לחצן ההעדפות ואת שמירת הבחירה. הבדיקה נעצרת במעבר למקור אחר או כשחסר לחצן מתאים. באנרים של מערכות אחרות דורשים בדיקה ידנית.
- נספרות גם בקשות שנחסמו. טעינה חוזרת של אותו כלי לאותו יעד עשויה להעיד על התקנה כפולה או על ניסיון חוזר. כמה אירועים מאותו ספק אינם מספיקים לזיהוי כפילות.
- עוגיות שלא השתנו אחרי הביטול מוצגות בנפרד מבקשות חדשות. בדקו את משך השמירה והמחיקה שלהן.
- ההשוואה בודקת אילו מחמשת הכלים הנתמכים ניסו להיטען אחרי אישור. יש לאמת בנפרד את מזהי החשבונות, קליטת האירועים, התגים בתוך GTM, הסכמה חלקית, GPC ומעקב מאוחר או דרך שרת. הדוח אינו אישור משפטי.
- **שמירת JSON** שומרת סיכום ללא כתובות, מזהי חשבונות, שמות עוגיות או ערכים. פתחו אותו דרך **בדיקת מעקב והסכמה** בסטודיו המקוון או המקומי. אפשר לפתוח גם דוחות ישנים. בחרו **הדפסה או שמירה כ־PDF** ובדקו את כותרות ההדפסה לפני שיתוף. רשמו את כתובת העמוד ומועד הסריקה בנפרד.

פקודות הסריקה מופיעות בסעיף CLI למעלה. קוד יציאה 0 מציין שלא נצפו בעיות בבדיקות שנערכו, 1 מציין ממצאים לבדיקה ו־2 מציין קלט שגוי או בדיקה שלא הושלמה.

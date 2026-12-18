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

### Advanced checks

Enable **Test consent changes** and **Advanced checks**. Use the primary page for the banner choices. The scanner adds three clean visits for analytics only, marketing only and accepting with Global Privacy Control. It sends the `Sec-GPC: 1` header and sets the browser privacy signal for the GPC visit. The toolkit should keep marketing off. Only GA4 and Clarity are expected with analytics alone or GPC. Only Meta and TikTok are expected with marketing alone. GTM requires both categories.

Optionally enter up to three additional paths such as `/shop` and `/cart`, one per line, plus a dedicated test checkout. Each must be a different page on the same origin. Omit queries, fragments and personal details. The scanner visits them in order after each saved choice to check whether it carries over. It returns to the primary page to withdraw consent. The report uses page numbers in input order and a checkout label. Keep your own record of the paths.

Use a public staging checkout that works without an authenticated session or real order. The scanner does not add items, fill forms or submit orders. When you include checkout, the scanner allows only GET, HEAD and OPTIONS and disables service workers on every page in the scan. It also restricts outgoing connections when pages close. These controls can affect rendering and analytics. To compare ordinary tracking behavior, repeat the scan without checkout. Redirects to a cart or login can leave a scan incomplete. Site scripts still execute.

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

### בדיקה מתקדמת

סמנו **בדיקת שינויים בהסכמה** ואחריה **בדיקה מתקדמת**. הסורק מוסיף ביקורים נפרדים למדידה בלבד, לשיווק בלבד ולאישור עם אות הפרטיות GPC בדפדפן ובכותרת הבקשה. במדידה בלבד או עם GPC צפויים לפעול רק GA4 ו־Clarity. בשיווק בלבד צפויים רק Meta ו־TikTok. הפעלת GTM דורשת את שתי הקטגוריות.

אפשר להוסיף עד שלושה נתיבים נפרדים באותו אתר, למשל `/shop` ו־`/cart`, ועמוד תשלום לניסוי. הזינו נתיב אחד בשורה ללא פרמטרים או מידע אישי. לאחר כל בחירה הסורק עובר בין העמודים ובודק שההסכמה נשמרה. הדוח מציג מספרי עמודים לפי סדר ההזנה ותווית לעמוד התשלום. רשמו את הנתיבים בנפרד.

השתמשו בעמוד תשלום לבדיקות שאפשר לפתוח ללא התחברות או הזמנה. הסורק אינו מוסיף מוצרים, ממלא טפסים או מבצע הזמנה. בדיקה שכוללת עמוד תשלום מאפשרת רק בקשות GET, HEAD ו־OPTIONS ומשביתה את שירותי הרקע של האתר בכל עמודי הבדיקה. הסורק מגביל גם חיבורים יוצאים בסגירת העמודים. מגבלות אלה עשויות להשפיע על הטעינה ועל המדידה. להשוואה, חזרו על הבדיקה בלי עמוד התשלום. הפניה לסל או למסך התחברות עלולה לעצור את הבדיקה.

### קריאת התוצאות

- **הבדיקה לא הושלמה** מציינת שאחד השלבים לא אומת. בדקו את הכתובת הסופית, את הבאנר, את לחצן ההעדפות ואת שמירת הבחירה. הבדיקה נעצרת במעבר למקור אחר או כשחסר לחצן מתאים. באנרים של מערכות אחרות דורשים בדיקה ידנית.
- נספרות גם בקשות שנחסמו. טעינה חוזרת של אותו כלי לאותו יעד עשויה להעיד על התקנה כפולה או על ניסיון חוזר. כמה אירועים מאותו ספק אינם מספיקים לזיהוי כפילות.
- עוגיות שלא השתנו אחרי הביטול מוצגות בנפרד מבקשות חדשות. בדקו את משך השמירה והמחיקה שלהן.
- ההשוואה בודקת אילו מחמשת הכלים הנתמכים ניסו להיטען אחרי אישור. יש לאמת בנפרד את מזהי החשבונות, קליטת האירועים, התגים בתוך GTM, הסכמה חלקית, GPC ומעקב מאוחר או דרך שרת. הדוח אינו אישור משפטי.
- **שמירת JSON** שומרת סיכום ללא כתובות, מזהי חשבונות, שמות עוגיות או ערכים. פתחו אותו דרך **בדיקת מעקב והסכמה** בסטודיו המקוון או המקומי. אפשר לפתוח גם דוחות ישנים. בחרו **הדפסה או שמירה כ־PDF** ובדקו את כותרות ההדפסה לפני שיתוף. רשמו את כתובת העמוד ומועד הסריקה בנפרד.

פקודות הסריקה מופיעות בסעיף CLI למעלה. קוד יציאה 0 מציין שלא נצפו בעיות בבדיקות שנערכו, 1 מציין ממצאים לבדיקה ו־2 מציין קלט שגוי או בדיקה שלא הושלמה.

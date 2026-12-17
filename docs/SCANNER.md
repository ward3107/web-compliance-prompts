# Web Compliance Scanner

## English

**Use only trusted pages you own or have permission to test.** The scanner executes the page's code, follows redirects and sends normal browser requests to the site and its providers. Avoid private links, credentials and sensitive query strings. Run in an isolated test environment.

1. Extract the entire scanner ZIP. Install Node.js 22 or later on a desktop computer.
2. In a terminal in the extracted directory, run the commands below. Initial setup downloads the locked packages and Chromium. Linux users may also need the system dependencies listed by Playwright.
3. In the local window, enter the page URL and select **Scan page**. Use the language buttons for Hebrew or English. Close the window to exit. Subsequent launches need only the last command.

~~~sh
npm ci --ignore-scripts
npx playwright install chromium
npm run scan:studio
~~~

The control window uses a virtual address served entirely from local files. No listening server or shared profile is required. Each scan uses a fresh browser process, waits three seconds after DOMContentLoaded and never accepts or rejects consent. Closing the window stops the scan.

**Save JSON** exports a summary without raw URLs or cookie names and values. Record the page and time separately if needed. Open saved reports from **Check tracking before consent** in the online or offline studio. Files stay on the device. Use the print dialog to save a PDF if available. Check print headers before sharing. Only print or share reports you trust.

Known provider matches are clues. A loader request may be harmless or blocked. Some cookies and server-side, delayed or proxied tracking may go undetected. The banner check recognizes only the Web Compliance widget. Inspect actual requests after consent, rejection and withdrawal separately. This tool does not provide legal certification.

## עברית

**בדקו רק עמודים מהימנים שבבעלותכם או שיש לכם הרשאה לבדוק.** הסורק מריץ את קוד האתר, עוקב אחר הפניות ושולח בקשות רגילות לאתר ולספקיו. הימנעו מקישורים פרטיים ומכתובות הכוללות מידע רגיש. השתמשו בסביבת בדיקה מבודדת.

1. חלצו את כל קובצי הסורק. התקינו במחשב Node.js בגרסה 22 ומעלה.
2. פתחו מסוף בתיקייה שחילצתם והריצו את שלוש הפקודות שמופיעות למעלה. ההתקנה הראשונית מורידה את התלויות ואת Chromium.
3. בחרו עברית בחלון המקומי, הזינו כתובת ולחצו על **בדיקת העמוד**. סגרו את החלון כדי לצאת. בהפעלות הבאות מספיק להריץ את הפקודה האחרונה.

כל סריקה נפתחת בדפדפן נקי וממתינה שלוש שניות לאחר טעינת מבנה העמוד בלי ללחוץ על הבאנר. אין שרת שמאזין לבקשות. סגירת החלון עוצרת את הבדיקה.

**שמירת JSON** שומרת סיכום ללא כתובות, שמות עוגיות או ערכיהן. רשמו את כתובת העמוד ואת מועד הסריקה בנפרד במידת הצורך. לפתיחת דוח שמור בסטודיו המקוון או המקומי, בחרו **בדיקת מעקב לפני הסכמה**. הדוח נקרא במכשיר בלבד. אפשר לשמור PDF דרך חלון ההדפסה אם האפשרות זמינה. בדקו את כותרות ההדפסה לפני השיתוף.

הממצאים דורשים בדיקה. בקשה עשויה להיחסם, וכלים מסוימים עלולים לחמוק מזיהוי. בדיקת הבאנר מזהה רק את Web Compliance. בדקו בנפרד מה קורה לאחר קבלה, דחייה וביטול הסכמה. אין כאן אישור משפטי.

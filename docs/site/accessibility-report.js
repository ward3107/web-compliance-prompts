// Shared by the local runner and both viewers. Treat the inspected page and
// imported reports as untrusted. All advice and identifiers come from here.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AccessibilityReport = factory();
})(globalThis, function () {
  'use strict';
  const format = 'web-compliance-accessibility';
  const engine = '4.14.1';
  const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
  const viewports = { desktop: { width: 1280, height: 800 }, narrow: { width: 390, height: 844 } };
  const impacts = ['critical', 'serious', 'moderate', 'minor'];
  // WCAG success criteria and original instructions. Keep this list in sync
  // with the locked axe-core release, including rules disabled by default.
  const rules = {
    'area-alt': ['2.4.4, 4.1.2', 'Name each linked area in the image map.', 'תנו שם לכל אזור מקושר במפת התמונה.'],
    'aria-allowed-attr': ['4.1.2', 'Use only ARIA attributes supported by the role.', 'השתמשו במאפייני ARIA שמתאימים לתפקיד הרכיב.'],
    'aria-braille-equivalent': ['4.1.2', 'Provide a text equivalent for the braille label.', 'הוסיפו חלופת טקסט לתווית הברייל.'],
    'aria-command-name': ['4.1.2', 'Give each command a name that describes its action.', 'תנו לכל פקודה שם שמתאר את הפעולה.'],
    'aria-conditional-attr': ['4.1.2', 'Match ARIA attributes to the actual control state.', 'התאימו את מאפייני ARIA למצב הפקד בפועל.'],
    'aria-deprecated-role': ['4.1.2', 'Replace deprecated ARIA roles with supported ones.', 'החליפו תפקידי ARIA מיושנים בתפקידים נתמכים.'],
    'aria-hidden-body': ['1.3.1, 4.1.2', 'Expose the page body to assistive technology.', 'ודאו שגוף העמוד חשוף לטכנולוגיות מסייעות.'],
    'aria-hidden-focus': ['4.1.2', 'Keep keyboard focus out of content hidden from screen readers.', 'מנעו מעבר מיקוד לתוכן שמוסתר מקוראי מסך.'],
    'aria-input-field-name': ['4.1.2', 'Label each custom input for screen readers.', 'הוסיפו תווית נגישה לכל שדה קלט מותאם.'],
    'aria-meter-name': ['1.1.1', 'Label the quantity shown by the meter.', 'תנו למד שם שמתאר את הכמות המוצגת.'],
    'aria-progressbar-name': ['1.1.1', 'Describe what the progress bar measures.', 'תארו את הפעולה שמד ההתקדמות מציג.'],
    'aria-prohibited-attr': ['4.1.2', 'Remove prohibited ARIA attributes.', 'הסירו מאפייני ARIA אסורים מהרכיב.'],
    'aria-required-attr': ['4.1.2', 'Supply the required ARIA states and properties.', 'הוסיפו לרכיב את מצבי ומאפייני ARIA הדרושים.'],
    'aria-required-children': ['1.3.1', 'Include the child roles required by this container.', 'הוסיפו למכל את תפקידי המשנה הנדרשים.'],
    'aria-required-parent': ['1.3.1', 'Place the control inside its required parent role.', 'מקמו את הפקד בתוך רכיב האב המתאים.'],
    'aria-roledescription': ['4.1.2', 'Use role descriptions only on meaningful roles.', 'הוסיפו תיאור תפקיד רק לרכיב בעל תפקיד מוגדר.'],
    'aria-roles': ['4.1.2', 'Use a recognized ARIA role.', 'בחרו תפקיד ARIA תקין.'],
    'aria-tab-name': ['4.1.2', 'Give each tab a name that identifies its panel.', 'תנו לכל לשונית שם שמזהה את התוכן שלה.'],
    'aria-toggle-field-name': ['4.1.2', 'Label each toggle or choice control.', 'תנו שם נגיש לכל מתג ורכיב בחירה.'],
    'aria-tooltip-name': ['4.1.2', 'Give tooltips a readable text alternative.', 'הוסיפו חלופת טקסט לרמזי עזרה.'],
    'aria-valid-attr-value': ['4.1.2', 'Correct invalid ARIA attribute values.', 'תקנו ערכים שגויים במאפייני ARIA.'],
    'aria-valid-attr': ['4.1.2', 'Check the spelling of ARIA attributes.', 'בדקו את איות שמות מאפייני ARIA.'],
    'audio-caption': ['1.2.1', 'Provide an equivalent transcript for prerecorded audio.', 'ספקו תמלול להקלטות שמע.'],
    'autocomplete-valid': ['1.3.5', 'Use the correct autocomplete token for each personal field.', 'התאימו את ערך ההשלמה האוטומטית לסוג המידע האישי.'],
    'avoid-inline-spacing': ['1.4.12', 'Allow readers to adjust text and line spacing.', 'אפשרו לקוראים לשנות את הריווח בין אותיות ושורות.'],
    'blink': ['2.2.2', 'Remove blinking text or let readers stop it.', 'הסירו טקסט מהבהב או אפשרו לעצור אותו.'],
    'button-name': ['4.1.2', 'Name each button by its action, including icon buttons.', 'תנו לכל כפתור שם שמתאר את הפעולה, גם כשמוצג רק סמל.'],
    'bypass': ['2.4.1', 'Add a way to skip repeated navigation and reach the main content.', 'הוסיפו דרך לדלג על ניווט חוזר ולהגיע לתוכן הראשי.'],
    'color-contrast': ['1.4.3', 'Check the background and text colors. Aim for 4.5 to 1 for regular text and 3 to 1 for large text.', 'בדקו את צבעי הטקסט והרקע. כוונו ליחס של 4.5 ל־1 בטקסט רגיל ו־3 ל־1 בטקסט גדול.'],
    'css-orientation-lock': ['1.3.4', 'Allow both portrait and landscape orientation.', 'אפשרו שימוש לאורך ולרוחב.'],
    'definition-list': ['1.3.1', 'Group terms and descriptions correctly in definition lists.', 'קבצו מונחים ותיאורים במבנה תקין ברשימת הגדרות.'],
    'dlitem': ['1.3.1', 'Place terms and descriptions inside a definition list.', 'מקמו מונחים ותיאורים בתוך רשימת הגדרות.'],
    'document-title': ['2.4.2', 'Give the browser tab a title that identifies this page.', 'הוסיפו ללשונית הדפדפן כותרת שמזהה את העמוד.'],
    'duplicate-id-aria': ['4.1.2', 'Use unique identifiers for referenced labels and controls.', 'הקצו מזהים ייחודיים לתוויות ולפקדים שאליהם מפנים.'],
    'form-field-multiple-labels': ['3.3.2', 'Resolve competing labels for the same field.', 'אחדו תוויות סותרות של אותו שדה.'],
    'frame-focusable-content': ['2.1.1', 'Allow keyboard access to interactive frame content.', 'אפשרו להגיע במקלדת לפקדים בתוך המסגרת.'],
    'frame-title-unique': ['4.1.2', 'Use distinct titles for frames with different purposes.', 'בחרו כותרות שונות למסגרות עם מטרות שונות.'],
    'frame-title': ['4.1.2', 'Describe each embedded frame with a title.', 'הוסיפו כותרת שמתארת כל מסגרת מוטמעת.'],
    'html-has-lang': ['3.1.1', 'Set the main language on the HTML element.', 'הגדירו את שפת העמוד ברכיב HTML.'],
    'html-lang-valid': ['3.1.1', 'Use a valid language code for the page.', 'הגדירו קוד שפה תקין לעמוד.'],
    'html-xml-lang-mismatch': ['3.1.1', 'Use consistent HTML and XML language declarations.', 'התאימו בין הגדרות השפה של HTML ושל XML.'],
    'image-alt': ['1.1.1', 'Describe meaningful images. Use empty alt text for decoration.', 'הוסיפו טקסט חלופי לתמונות בעלות משמעות. לתמונה דקורטיבית הגדירו טקסט חלופי ריק.'],
    'input-button-name': ['4.1.2', 'Give each input button a meaningful label.', 'הוסיפו תווית ברורה לכפתורי טופס.'],
    'input-image-alt': ['1.1.1, 4.1.2', 'Describe the action of image buttons in their alt text.', 'תארו בטקסט חלופי את פעולת כפתור התמונה.'],
    'label-content-name-mismatch': ['2.5.3', 'Include the visible label in the accessible name.', 'כללו את התווית המוצגת בשם הנגיש.'],
    'label': ['4.1.2', 'Associate a clear label with each input field.', 'חברו לכל שדה קלט תווית ברורה.'],
    'link-in-text-block': ['1.4.1', 'Underline links or distinguish them beyond color.', 'הדגישו קישורים בקו תחתון או בסימן נוסף לצבע.'],
    'link-name': ['2.4.4, 4.1.2', 'Describe the destination in the link text.', 'כתבו טקסט קישור שמתאר את היעד.'],
    'list': ['1.3.1', 'Use list items for entries in a list.', 'השתמשו ברכיבי פריט תקינים בתוך רשימות.'],
    'listitem': ['1.3.1', 'Place list items inside a list.', 'עטפו פריטי רשימה ברכיב רשימה.'],
    'marquee': ['2.2.2', 'Remove scrolling text or provide a pause control.', 'הסירו טקסט נע או הוסיפו אפשרות לעצור אותו.'],
    'meta-refresh': ['2.2.1', 'Give users control over timed refreshes and redirects.', 'אפשרו למשתמשים לשלוט ברענון ובהפניות מתוזמנות.'],
    'meta-viewport': ['1.4.4', 'Allow visitors to zoom in on the page.', 'אפשרו למבקרים להגדיל את תצוגת העמוד.'],
    'nested-interactive': ['4.1.2', 'Separate interactive controls nested inside each other.', 'הפרידו פקדים פעילים שמקוננים זה בתוך זה.'],
    'no-autoplay-audio': ['1.4.2', 'Let visitors stop or mute automatically playing audio.', 'אפשרו לעצור או להשתיק שמע שמתנגן אוטומטית.'],
    'object-alt': ['1.1.1', 'Provide text alternatives for embedded objects.', 'הוסיפו חלופת טקסט לאובייקטים מוטמעים.'],
    'p-as-heading': ['1.3.1', 'Mark section headings with heading elements.', 'סמנו כותרות באמצעות רכיבי כותרת.'],
    'role-img-alt': ['1.1.1', 'Provide a name for elements acting as images.', 'תנו שם נגיש לרכיבים שמוצגים כתמונה.'],
    'scrollable-region-focusable': ['2.1.1, 2.1.3', 'Make scrollable content reachable by keyboard.', 'אפשרו להגיע במקלדת לאזורי גלילה ולגלול בהם.'],
    'select-name': ['4.1.2', 'Label each selection list.', 'תנו תווית נגישה לכל רשימת בחירה.'],
    'server-side-image-map': ['2.1.1', 'Offer keyboard-accessible links for image map actions.', 'הוסיפו קישורים נגישים במקלדת לפעולות במפת התמונה.'],
    'summary-name': ['4.1.2', 'Name each expandable section in its summary.', 'תנו שם לכל אזור נפתח בכותרת שלו.'],
    'svg-img-alt': ['1.1.1', 'Provide a text alternative for meaningful SVG graphics.', 'הוסיפו חלופת טקסט לגרפיקת SVG בעלת משמעות.'],
    'table-fake-caption': ['1.3.1', 'Use a caption element for the table title.', 'השתמשו ברכיב כותרת טבלה ייעודי.'],
    'target-size': ['2.5.8', 'Increase target size or space controls farther apart.', 'הגדילו את שטח הלחיצה או הרחיקו פקדים סמוכים.'],
    'td-has-header': ['1.3.1', 'Link data cells to table headers.', 'קשרו את תאי הנתונים לכותרות הטבלה.'],
    'td-headers-attr': ['1.3.1', 'Reference the correct header cells in this table.', 'הפנו לכותרות המתאימות באותה טבלה.'],
    'th-has-data-cells': ['1.3.1', 'Associate headers with their data cells.', 'שייכו כותרות טבלה לתאי הנתונים המתאימים.'],
    'valid-lang': ['3.1.2', 'Mark language changes with a valid language code.', 'סמנו שינויי שפה בקוד שפה תקין.'],
    'video-caption': ['1.2.2', 'Provide accurate captions for prerecorded video with sound.', 'הוסיפו כתוביות מדויקות לסרטונים מוקלטים עם קול.']
  };

  function validate(input) {
    const maxRules = Object.keys(rules).length;
    if (input?.format !== format || input.version !== 1 || input.engine !== engine ||
        typeof input.viewport !== 'string' || !Object.hasOwn(viewports, input.viewport) ||
        !Number.isInteger(input.passed) || input.passed < 0 || input.passed > maxRules) {
      throw new Error('Invalid accessibility report');
    }
    function group(list, manual) {
      if (!Array.isArray(list) || list.length > maxRules) throw new Error('Invalid group');
      const seen = new Set();
      return list.map(({ id, impact, count }) => {
        if (typeof id !== 'string' || !Object.hasOwn(rules, id) || seen.has(id) ||
            !Number.isInteger(count) || count < (manual ? 0 : 1) || count > 1000000 ||
            (!manual && !impacts.includes(impact))) throw new Error('Invalid finding');
        seen.add(id);
        return manual ? { id, count } : { id, impact, count };
      });
    }
    const violations = group(input.violations, false).sort((a, b) => impacts.indexOf(a.impact) - impacts.indexOf(b.impact) || b.count - a.count);
    const incomplete = group(input.incomplete, true);
    if (!input.passed && !violations.length && !incomplete.length) throw new Error('Empty audit');
    return { format, version: 1, engine, viewport: input.viewport, passed: input.passed, violations, incomplete };
  }

  return { format, engine, tags, rules, viewports, validate };
});

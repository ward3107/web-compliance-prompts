(function(root,factory){var engine=factory();if(typeof module==='object'&&module.exports)module.exports=engine;else root.ToolkitDocuments=engine;})(typeof window!=='undefined'?window:this,function(){
  'use strict';
  var version='1.0',titles={privacy:'מדיניות פרטיות',terms:'תנאי שימוש',refunds:'מדיניות ביטולים והחזרים'};
  var fields={owner:'שם בעל העסק / החברה',address:'כתובת העסק',activity:'מה העסק מציע?',data:'איזה מידע נאסף ובאילו דרכים?',purposes:'לשם מה משתמשים בכל סוג מידע?',recipients:'מי מקבל מידע, לאיזו מטרה ובאילו מדינות?',retention:'לכמה זמן נשמר כל סוג מידע ומתי הוא נמחק?',transfers:'העברת מידע לחו״ל וההסדר שנבדק (או: אין העברה)',consequences:'אילו פרטים נדרשים, האם מסירתם חובה ומה קורה אם לא מוסרים אותם?',security:'אמצעי אבטחה שקיימים בפועל',tracking:'שמות כלי המדידה והפרסום ומה הם עושים',accounts:'כללי הרשמה, ניהול וסגירת חשבונות',content:'זכויות בתוכן האתר ותוכן שמעלים משתמשים',saleTypes:'מה נמכר: מוצרים, שירותים, תוכן דיגיטלי או מנויים?',fulfilment:'תשלום, אספקה ומועדי השירות',cancelChannels:'דרכי ביטול נוספות שקיימות בפועל: טלפון, כתובת וקישור',cancelTerms:'תנאי ביטול מוצעים, מועדים ודמי ביטול — לבדיקת עורך דין',returnProcess:'איך מחזירים מוצר ומי נושא בעלות ההחזרה?',refundProcess:'איך ומתי מטפלים בהחזר כספי?',specialCases:'מקרים מיוחדים: מוצר מותאם, תוכן דיגיטלי, מנוי או שירות שהחל'};
  var sources=[{title:'הרשות להגנת הפרטיות — חובת יידוע',url:'https://www.gov.il/BlobFolder/legalinfo/duty_to_notify/he/notify13.pdf'},{title:'מדריך ממשלתי לצרכנות — ביטול עסקאות',url:'https://www.gov.il/BlobFolder/generalpage/information-olim-consumerism/he/smart-consumerism-he.pdf'}];
  function facts(project,details){var values=project.values||{},answers=project.answers||{},out={market:values.market,business:values['business-name']||'',website:values['site-url']||'',email:values['contact-email']||'',privacy:values['privacy-url']||'',answers:{},details:{}};['sales','accounts','forms','tracking','sensitive'].forEach(function(k){out.answers[k]=answers[k]||'unknown';});Object.keys(fields).forEach(function(k){out.details[k]=details[k]||'';});
    if(project.integrations && Object.keys(project.integrations).length)out.integrations=Object.assign({},project.integrations);
    return out;
  }
  function build(project,details){
    var f=facts(project,details);if(f.market!=='il')throw new Error('Israel-only drafts');
    var missing=[],d=f.details;
    function value(key){if(d[key].trim())return d[key].trim();if(!missing.includes(fields[key]))missing.push(fields[key]);return '[להשלמה: '+fields[key]+']';}
    function answer(key){if(f.answers[key]==='yes')return 'כן';if(f.answers[key]==='no')return 'לא';missing.push('בירור: '+({sales:'מכירה באתר',accounts:'חשבונות משתמשים',forms:'טפסים',tracking:'כלי מעקב',sensitive:'מידע רגיש או ילדים'})[key]);return '[להשלמה: טרם נמסרה תשובה]';}
    function base(title){return title+'\n\nטיוטה לבדיקה משפטית — לא לפרסום לפני השלמה וביקורת.\nהפרטים מבוססים על תשובות בעל העסק; האתר לא נסרק.\n\n'+f.business+'\nאתר: '+f.website+'\nמפעיל: '+value('owner')+'\nכתובת: '+value('address')+'\nיצירת קשר: '+f.email+'\n\n';}
    function section(title,body){return title+'\n'+body+'\n\n';}
    var privacy=base(titles.privacy)+section('על העסק והמדיניות','האתר מופעל עבור הפעילות הבאה: '+value('activity')+'. מדיניות זו מתארת את הטיפול במידע במסגרת פעילות האתר.')+
      section('המידע שנאסף ודרכי האיסוף',value('data'))+section('מטרות השימוש במידע',value('purposes'))+section('מסירת מידע והשלכות אי־מסירתו',value('consequences'))+
      section('מקבלי המידע',value('recipients'))+section('מידע שמועבר מחוץ לישראל',value('transfers'))+section('משך שמירת המידע',value('retention'));
    var trackingAnswer=answer('tracking');privacy+=section('עוגיות וכלי מעקב','כלי מדידה או פרסום לפי תשובת העסק: '+trackingAnswer+'.\n'+(f.answers.tracking==='no'?'יש להשלים מיפוי של העוגיות הטכניות ושל נתוני השרת; היעדר כלי פרסום אינו מעיד שאין איסוף מידע.':value('tracking'))+'\n[לבדיקה: התאמה בין הבאנר, אפשרויות שינוי ההסכמה והבקשות שהאתר שולח בפועל.]');
    if(f.integrations){
      var names={ga4:'Google Analytics 4',gtm:'Google Tag Manager',meta:'Meta Pixel',clarity:'Microsoft Clarity',tiktok:'TikTok Pixel'};
      var selected=Object.keys(f.integrations).map(function(key){return names[key];});
      privacy+=section('כלים שנבחרו בחבילת ההתקנה',selected.join(', ')+
        '\n[לבדיקה מול האתר בפועל: אילו כלים הופעלו, לאילו מטרות, למי מועבר מידע ולכמה זמן הוא נשמר.'+
        (f.integrations.clarity?' בדקו הקלטות ביקור והסתרת מידע רגיש.':'')+
        (f.integrations.gtm?' בדקו גם את התגים שבתוך המכל.':'')+']');
    }
    privacy+=section('אבטחת המידע',value('security'))+section('פניות בנושא מידע אישי','לפניות בנוגע למידע, לעיון בו או לבקשת תיקונו ניתן לפנות אל '+f.email+'. אופן הטיפול והזכאות ייבחנו לפי הדין החל.\n[לבדיקה: נוהל זיהוי הפונה, טיפול בבקשה, חריגים ומועדי מענה; אין להבטיח מחיקה גורפת.]')+
      section('מידע רגיש או מידע על ילדים','לפי תשובת העסק: '+answer('sensitive')+'.\n[לבדיקה פרטנית: סוג המידע, קהל היעד וההתאמות הנדרשות, ככל שרלוונטי.]')+
      section('עדכונים','[להשלמה לפני פרסום: תאריך תחולה, תאריך עדכון ודרך הודעה על שינוי מהותי.]');
    var terms=base(titles.terms)+section('פעילות האתר',value('activity'))+section('שימוש באתר','יש להשתמש באתר למטרותיו ובהתאם לדין. אין להתחזות לאחר, לפגוע באבטחת האתר, להעלות קוד מזיק או לפגוע בזכויות אחרים.')+
      section('הרשמה וחשבונות','אפשרות לפתיחת חשבון לפי תשובת העסק: '+answer('accounts')+'.\n'+(f.answers.accounts==='no'?'סעיף תנאי חשבון אינו נכלל בטיוטה בהתאם לתשובת העסק.':value('accounts')))+
      section('תוכן וזכויות',value('content'))+section('רכישה ותשלום','מכירת מוצרים או שירותים לפי תשובת העסק: '+answer('sales')+'.\n'+(f.answers.sales==='no'?'לא נכללו תנאי רכישה בהתאם לתשובת העסק.':value('saleTypes')+'\n'+value('fulfilment')))+
      section('פרטיות','פרטי הטיפול במידע מופיעים במדיניות הפרטיות: '+(f.privacy||'[להשלמה: כתובת המדיניות לאחר פרסומה]')+'. יש לעיין במדיניות המעודכנת בנפרד מתנאים אלה.')+
      section('זמינות, אחריות וזכויות משתמשים','[לבדיקת עורך דין: התחייבויות השירות, אחריות, חריגים והסדרי טיפול בתקלות בהתאם לפעילות. לא נקבעה תקרת אחריות אוטומטית.]\nאין בתנאים אלה כדי לגרוע מזכויות שלא ניתן להתנות עליהן לפי הדין החל.')+
      section('תחולה, הסכמה ועדכון','[לבדיקה לפני פרסום: מתי וכיצד מוצגים התנאים ומתקבלת הסכמה, כשנדרשת; התאמה לגיל המשתמשים; תאריך תחולה והודעה על שינוי מהותי.]')+
      section('פניות ומחלוקות','ניתן לפנות אל '+f.email+'.\n[לבדיקת עורך דין: הדין והסדר יישוב המחלוקות המתאימים. לא נבחרו מקום שיפוט בלעדי או מגבלה על פנייה לערכאות.]');
    var docs={privacy:privacy,terms:terms};
    if(f.answers.sales!=='no')docs.refunds=base(titles.refunds)+section('סוג העסקאות',value('saleTypes'))+section('ביטול עסקה','בקשת ביטול אפשר לשלוח לכתובת '+f.email+'.\nערוצים נוספים: '+value('cancelChannels')+'\nאפשר לציין פרטים המאפשרים לזהות את ההזמנה.\n[לבדיקה: הצגת כל דרכי הביטול הנדרשות והקישור המקוון, ככל שנדרש.]')+
      section('מועדים ותנאי ביטול מוצעים',value('cancelTerms')+'\n[לבדיקה משפטית: סוג העסקה, מועד מסירת המוצר או תחילת השירות, מסמך הגילוי, אופן ההתקשרות, זכאויות מיוחדות וחריגים. אין להחיל כלל ביטול אחד על כל העסקאות.]')+
      section('החזרת מוצרים',value('returnProcess'))+section('החזר כספי',value('refundProcess'))+section('מנויים, תוכן דיגיטלי ומקרים מיוחדים',value('specialCases')+'\n[לבדיקה: אין בטיוטה קביעה שמוצר דיגיטלי, שירות שהחל או מוצר מותאם פטורים תמיד מביטול.]')+
      section('זכויות על פי דין','התנאים המוצעים כפופים לזכויות הצרכן לפי הדין החל. לפני פרסום יש לבדוק התאמה לחוק הגנת הצרכן ולסוגי העסקאות בפועל, לרבות פגם, אי־התאמה ואיחור באספקה.');
    return {version:version,facts:f,documents:docs,missing:Array.from(new Set(missing)),review:['תחולת חוק הגנת הפרטיות וחובת היידוע; התאמת העובדות להתנהגות האתר','נוסח התנאים, דרך הצגתם, אחריות וזכויות שאין להתנות עליהן','התאמת ביטולים והחזרים לכל סוג עסקה וזכאויות מיוחדות'],sources:sources,reviewStatus:'unreviewed'};
  }
  function escape(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function html(title,text){return '<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+' — טיוטה</title><style>body{font:18px/1.8 Arial,sans-serif;max-width:850px;margin:30px auto;padding:24px;color:#183348}pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}.notice{border:2px solid #145f78;padding:16px}@media print{body{font-size:12pt;margin:0}}</style><body><p class="notice">טיוטה לא מאושרת לבדיקה משפטית. אין כאן חתימה, אישור או הבטחת תאימות. אין לפרסם לפני השלמה וביקורת.</p><h1>'+escape(title)+'</h1><pre>'+escape(text)+'</pre><p class="notice">סוף טיוטה — נדרשת בדיקה של עורך דין ושל העובדות באתר.</p></body></html>';}
  return {version:version,titles:titles,fields:fields,sources:sources,facts:facts,build:build,html:html};
});

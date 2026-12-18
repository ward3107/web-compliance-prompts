/* Optional guided-export integrations. Only the serialized installTags function
   runs on the destination site. No vendor script runs in the studio. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ToolkitTags = factory();
})(globalThis, function () {
  'use strict';

  const vendors = {
    ga4: { name: 'Google Analytics 4', category: 'analytics', pattern: /^G-[A-Z0-9]{6,16}$/, example: 'G-XXXXXXXXXX' },
    gtm: { name: 'Google Tag Manager', category: 'both', pattern: /^GTM-[A-Z0-9]{4,16}$/, example: 'GTM-XXXXXXX' },
    meta: { name: 'Meta Pixel', category: 'marketing', pattern: /^[0-9]{5,24}$/, example: '123456789012345' },
    clarity: { name: 'Microsoft Clarity', category: 'analytics', pattern: /^[a-z0-9]{5,20}$/, example: 'abcdefghij' },
    tiktok: { name: 'TikTok Pixel', category: 'marketing', pattern: /^[A-Z0-9]{12,32}$/, example: 'XXXXXXXXXXXXXXXXXXXX' }
  };

  function validate(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) ||
        Object.keys(raw).some(key => !Object.hasOwn(vendors, key))) throw new Error('Invalid tracker settings');
    const ids = {};
    for (const [key, vendor] of Object.entries(vendors)) {
      if (!Object.hasOwn(raw, key)) continue;
      const id = raw[key];
      if (typeof id !== 'string' || id !== id.trim() || !vendor.pattern.test(id)) throw new Error(key);
      ids[key] = id;
    }
    return ids;
  }

  function descriptions(ids, language) {
    const copy = {
      en: ['Site measurement', 'Advertising and campaign measurement', 'session recordings', 'requires both choices'],
      he: ['מדידת השימוש באתר', 'פרסום ומדידת קמפיינים', 'הקלטות ביקור באתר', 'נדרשת הסכמה לשתי הקטגוריות'],
      ar: ['قياس استخدام الموقع', 'الإعلانات وقياس الحملات', 'تسجيل الجلسات', 'يتطلب الموافقة على الفئتين'],
      ru: ['Анализ посещений', 'Реклама и оценка кампаний', 'записи сеансов', 'нужны оба согласия']
    }[language];
    const result = {};
    for (const category of ['analytics', 'marketing']) {
      const tools = Object.keys(ids).filter(k => vendors[k].category === category || k === 'gtm')
        .map(k => vendors[k].name + (k === 'clarity' ? ' (' + copy[2] + ')' : k === 'gtm' ? ' (' + copy[3] + ')' : ''));
      if (tools.length) result[category] = copy[category === 'analytics' ? 0 : 1] + ' — ' + tools.join(', ');
    }
    return { [language]: result };
  }

  // Serialized into install.js only for configured sites. Keep all dependencies
  // local to this function and all script origins fixed.
  function installTags(ids, language) {
    'use strict';
    const w = window;
    const cc = w.CookieConsent;
    const refreshFor = new Set();
    let refreshButton;

    function refreshNotice(vendor, required) {
      if (required) refreshFor.add(vendor);
      else refreshFor.delete(vendor);
      if (!refreshFor.size) {
        if (refreshButton) refreshButton.remove();
        refreshButton = null;
        return;
      }
      if (refreshButton) return;
      // Never discard an unfinished form or checkout by reloading automatically.
      refreshButton = document.createElement('button');
      refreshButton.type = 'button';
      refreshButton.className = 'wct-preferences wct-reload';
      refreshButton.lang = language;
      refreshButton.dir = ['he', 'ar'].includes(language) ? 'rtl' : 'ltr';
      refreshButton.textContent = {
        en: 'Reload to finish applying privacy changes',
        he: 'רענון העמוד להשלמת שינויי הפרטיות',
        ar: 'إعادة تحميل الصفحة لتطبيق تغييرات الخصوصية',
        ru: 'Обновить страницу для применения настроек конфиденциальности'
      }[language];
      refreshButton.addEventListener('click', () => w.location.reload());
      document.body.appendChild(refreshButton);
    }

    function notify(type, vendor, reason) {
      w.dispatchEvent(new CustomEvent('compliance:' + type, { detail: { vendor, reason } }));
    }

    // One loader per vendor. Never queue page views while a library is in
    // flight. Withdrawal can race the network or be followed by a new grant.
    function adapter(vendor, category, url, prepare, grant, revoke) {
      let loading, first = true;
      function start(signal) {
        if (!loading) {
          if (!prepare()) {
            notify('tracker-error', vendor, 'existing-installation');
            return;
          }
          loading = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.async = true;
            script.referrerPolicy = 'strict-origin-when-cross-origin';
            script.onload = resolve;
            script.onerror = reject;
            script.src = url;
            document.head.appendChild(script);
          });
        }
        signal.addEventListener('abort', () => {
          try { revoke(); }
          catch (error) { notify('tracker-error', vendor, 'withdrawal'); }
          // A tag manager can run custom HTML. Removing the script element
          // cannot undo arbitrary code that has already executed.
          if (vendor === 'gtm' || vendor === 'clarity') {
            refreshNotice(vendor, true);
            notify('reload-required', vendor, 'withdrawal');
          }
        }, { once: true });
        loading.then(() => {
          if (signal.aborted) return;
          grant(first);
          refreshNotice(vendor, false);
          first = false;
        }).catch(() => notify('tracker-error', vendor, 'load-or-init'));
      }
      if (category === 'both') {
        cc.registerTracker('analytics', signal => {
          const remove = cc.registerTracker('marketing', start);
          signal.addEventListener('abort', remove, { once: true });
        });
      } else cc.registerTracker(category, start);
    }

    if (ids.ga4) {
      const id = ids.ga4, disabled = 'ga-disable-' + id;
      adapter('ga4', 'analytics', 'https://www.googletagmanager.com/gtag/js?id=' + id, () => {
        if (w.gtag || w[disabled] === true) return false;
        w.gtag = function () { w.dataLayer.push(arguments); };
        w.gtag('js', new Date());
        return true;
      }, first => {
        w[disabled] = false;
        if (first) w.gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
      }, () => { w[disabled] = true; });
    }

    if (ids.gtm) {
      adapter('gtm', 'both', 'https://www.googletagmanager.com/gtm.js?id=' + ids.gtm, () => {
        if (w.google_tag_manager && w.google_tag_manager[ids.gtm]) return false;
        w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
        return true;
      }, () => {}, () => {
        // The widget already sent the Consent Mode update before aborting.
        w.dataLayer.push({ event: 'wct_container_withdrawn' });
      });
    }

    if (ids.meta) {
      adapter('meta', 'marketing', 'https://connect.facebook.net/en_US/fbevents.js', () => {
        if (w.fbq || w._fbq) return false;
        function fbq() {
          if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
          else fbq.queue.push(arguments);
        }
        fbq.push = fbq;
        fbq.loaded = true;
        fbq.version = '2.0';
        fbq.queue = [];
        w.fbq = w._fbq = fbq;
        return true;
      }, first => {
        w.fbq('consent', 'grant');
        if (first) {
          w.fbq('init', ids.meta);
          w.fbq('trackSingle', ids.meta, 'PageView');
        }
      }, () => w.fbq('consent', 'revoke'));
    }

    if (ids.clarity) {
      let stopped = false;
      adapter('clarity', 'analytics', 'https://www.clarity.ms/tag/' + ids.clarity, () => {
        if (w.clarity) return false;
        w.clarity = function () { (w.clarity.q = w.clarity.q || []).push(arguments); };
        return true;
      }, () => {
        if (stopped) w.clarity('start', { projectId: ids.clarity });
        stopped = false;
        w.clarity('consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' });
      }, () => {
        w.clarity('consentv2', { analytics_Storage: 'denied', ad_Storage: 'denied' });
        w.clarity('stop');
        stopped = true;
      });
    }

    if (ids.tiktok) {
      const id = ids.tiktok;
      const src = 'https://analytics.tiktok.com/i18n/pixel/events.js';
      adapter('tiktok', 'marketing', src + '?sdkid=' + id + '&lib=ttq', () => {
        if (w.ttq || w.TiktokAnalyticsObject) return false;
        w.TiktokAnalyticsObject = 'ttq';
        const q = w.ttq = [];
        q.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once',
          'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent'];
        q.setAndDefer = (queue, name) => { queue[name] = (...args) => queue.push([name, ...args]); };
        q.methods.forEach(name => q.setAndDefer(q, name));
        q._i = { [id]: [] };
        q._i[id]._u = src;
        q._t = { [id]: Date.now() };
        q._o = { [id]: {} };
        q.instance = key => {
          const instance = q._i[key] || [];
          q.methods.forEach(name => q.setAndDefer(instance, name));
          return instance;
        };
        return true;
      }, first => {
        w.ttq.grantConsent();
        w.ttq.enableCookie();
        if (first) w.ttq.page();
      }, () => {
        w.ttq.revokeConsent();
        w.ttq.disableCookie();
      });
    }
  }

  function build(kit, config, raw) {
    const ids = validate(raw);
    if (!Object.keys(ids).length) return kit.script(config);
    const settings = { ...config, categoryDescriptions: descriptions(ids, config.language) };
    const scope = 'cc_tags_v1_' + Object.keys(ids).map(k => k + '-' + ids[k]).join('_');
    // Keep local and HTTP previews inert, even if served beside a real site.
    return '(function(){"use strict";if(window.__wctInstalled)return;\n' +
      'if(!/^https?:$/.test(location.protocol)||document.documentElement.hasAttribute("data-wct-preview")){\n' +
      kit.script({ ...settings, storageKey: 'cc_package_preview' }) + 'return;}\n' +
      (ids.ga4 || ids.gtm ? 'window.dataLayer=window.dataLayer||[];\n' : '') +
      kit.script({ ...settings, storageKey: scope }) +
      '(' + installTags.toString() + ')(' + JSON.stringify(ids) + ',' + JSON.stringify(config.language) + ');\n})();\n';
  }

  return { vendors, validate, descriptions, build };
});

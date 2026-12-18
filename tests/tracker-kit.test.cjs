const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const tags = require('../docs/site/tracker-kit.js');
const kit = require('../docs/site/install-kit.js');
const config = { language: 'he', privacyPolicyUrl: '/privacy', brandColor: '#123456' };
const ids = { ga4: 'G-123ABC4567', gtm: 'GTM-ABC1234', meta: '123456789012345', clarity: 'abc12def34', tiktok: 'ABC01234567890XYZ123' };

test('empty settings preserve the four-file installer without vendor code', () => {
  const code = tags.build(kit, config, {});
  assert.equal(code, kit.script(config));
  assert.doesNotMatch(code, /googletagmanager|facebook.net|clarity.ms|analytics.tiktok|installTags/);
});

test('import and serialization reject arbitrary scripts, extra keys and malformed IDs', () => {
  for (const value of [false, [], null, 'bad', JSON.parse('{"__proto__":{}}'), { constructor: 'x' },
    { url: 'https://evil.example' }, { ga4: 'GTM-ABC1234' }, { meta: 123456789 },
    { tiktok: 'abc' }, { gtm: 'GTM-ABC1234\n' }, { clarity: 'a'.repeat(99) }]) {
    assert.throws(() => tags.build(kit, config, value));
  }
  for (const key of Object.keys(ids)) {
    for (const suffix of ['"', '\\', '</script>', '&param=x', '?', '/path', ' ']) {
      assert.throws(() => tags.validate({ [key]: ids[key] + suffix }));
    }
  }
});

test('canonical IDs give a stable, distinct consent scope and safe script serialization', () => {
  const reversed = Object.fromEntries(Object.entries(ids).reverse());
  const code = tags.build(kit, config, ids);
  assert.equal(tags.build(kit, config, reversed), code);
  assert.doesNotThrow(() => new vm.Script(code));
  const scope = code => code.match(/"storageKey": "(cc_tags_v1_[^"]+)"/)[1];
  assert.notEqual(scope(code), scope(tags.build(kit, config, { ...ids, meta: '22222222222' })));
  assert.notEqual(scope(code), scope(tags.build(kit, config, { ga4: ids.ga4 })));
  const unsafe = { ...config, textOverrides: { he: { title: '</script><img src=x>' } } };
  assert.doesNotMatch(tags.build(kit, unsafe, ids), /<\/script|<img/);
});

test('each language lists providers only in applicable categories without IDs', () => {
  for (const lang of ['en','he','ar','ru']) {
    const text = tags.descriptions(ids, lang)[lang];
    assert.match(text.analytics, /Google Analytics 4/);
    assert.match(text.analytics, /Microsoft Clarity/);
    assert.doesNotMatch(text.analytics, /Meta Pixel|TikTok/);
    assert.match(text.marketing, /Meta Pixel/);
    assert.match(text.marketing, /TikTok/);
    assert.doesNotMatch(text.marketing, /Clarity|Analytics 4/);
    for (const category of Object.values(text)) {
      assert.match(category, /Google Tag Manager/);
      assert.ok(Object.values(ids).every(id => !category.includes(id)));
    }
  }
});

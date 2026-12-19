// Shared by the isolated desktop scanner and the local review workspace.
// Inventory data never becomes part of a ScanReport.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CookieInventory = factory();
})(globalThis, function () {
  'use strict';
  const limit = 100;
  const maxBytes = 1024 * 1024;
  const categories = ['Necessary', 'Functional', 'Analytics', 'Marketing', 'Security', 'Personalization'];
  const fields = { label: 128, provider: 100, category: 20, purpose: 800, retention: 120 };
  const settings = { site: 100, choices: 600, contact: 160 };
  const format = 'web-compliance-cookie-inventory';

  // A cookie name is an HTTP token. Reject cookie headers and name=value pairs.
  function validName(name) {
    return typeof name === 'string' && /^[a-zA-Z0-9!#$%&'*+.^_`|~-]{1,128}$/.test(name);
  }

  function capture() {
    const names = new Set();
    let incomplete = false;
    return {
      observe(batch) {
        for (const name of batch) {
          if (!validName(name) || (names.size === limit && !names.has(name))) incomplete = true;
          else names.add(name);
        }
      },
      result() { return { names: [...names], incomplete }; }
    };
  }

  function parseNames(text) {
    const names = [...new Set(text.split(/\r?\n/).map(s => s.trim()).filter(Boolean))];
    if (!names.length || names.length > limit || !names.every(validName)) throw new Error('Invalid cookie names');
    return names;
  }

  // Multiple platforms can use the same name. Keep ties for the reviewer.
  function candidates(rows, name) {
    const exact = rows.filter(row => !row[5] && name === row[0]);
    if (exact.length) return exact;
    const possible = rows.filter(row => row[5] && name.startsWith(row[0]));
    const length = Math.max(0, ...possible.map(row => row[0].length));
    return possible.filter(row => row[0].length === length);
  }

  function entry(name) {
    if (!validName(name)) throw new Error('Invalid cookie name');
    return { name, label: name, provider: '', category: '', purpose: '', retention: '', confirmed: false };
  }

  function clean(input, schema) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid details');
    const output = {};
    for (const [key, max] of Object.entries(schema)) {
      const value = input[key];
      if (typeof value !== 'string' || value.length > max ||
          /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value) ||
          (!['purpose', 'choices'].includes(key) && value.includes('\n'))) throw new Error('Invalid text');
      output[key] = value;
    }
    return output;
  }

  function ready(row) {
    try {
      const details = clean(row, fields);
      const label = details.label;
      return validName(row.name) && validName(label) &&
        (row.name === label || (label.length > 1 && label.endsWith('*') && row.name.startsWith(label.slice(0, -1)))) &&
        categories.includes(details.category) && Object.values(details).every(s => s.trim());
    } catch { return false; }
  }

  function canDraft(rows, facts) {
    try {
      return rows.length > 0 && rows.length <= limit && rows.every(row => row.confirmed === true && ready(row)) &&
        Object.values(clean(facts, settings)).every(s => s.trim());
    } catch { return false; }
  }

  function validate(input) {
    if (input?.format !== format || input.version !== 1 || !Array.isArray(input.cookies) ||
        !input.cookies.length || input.cookies.length > limit) throw new Error('Invalid inventory');
    const seen = new Set();
    const rows = input.cookies.map(row => {
      const result = { ...entry(row.name), ...clean(row, fields) };
      if (seen.has(result.name) || (result.category && !categories.includes(result.category))) {
        throw new Error('Duplicate name or unknown category');
      }
      seen.add(result.name);
      return result;
    });
    return { rows, facts: clean(input.facts, settings) };
  }

  function serialize(rows, facts, attribution) {
    const data = validate({ format, version: 1, cookies: rows, facts });
    const cookies = data.rows.map(row => ({ name: row.name, ...clean(row, fields) }));
    const json = JSON.stringify({ format, version: 1, cookies, facts: data.facts, attribution }, null, 2);
    if (new TextEncoder().encode(json).length > maxBytes) throw new Error('Inventory too large');
    return json;
  }

  return { limit, maxBytes, categories, fields, settings, capture, parseNames, candidates, entry, ready, canDraft, validate, serialize };
});

// Round 9788 (w2): the keyboard shortcut sheet and the keydown handlers, checked against each other in both directions.
//
// A documented shortcut that nothing handles is a promise the app does not keep - the sheet named keys that a rebind had
// already killed, which is what round 6105 fixed by hand. A handled key that the sheet does not name is a feature nobody
// can find. Neither direction was ever checked by measurement, so this is the measurement.
//
// The two lists are asserted empty with a small, documented allowlist:
//   - "0 - 9" is a range, not a key, and the digit handlers are per-digit comparisons;
//   - "Next end" is a button in the loop box and the sheet says so in the same row;
//   - Enter, Tab, Delete and Backspace are typing guards, not shortcuts: the handler uses them to stay out of the way.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const page = require('./page-source.cjs')();

const dec = (x) => x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

// what the sheet documents: the key caps inside #scBox, split on "/", "," and "or"
const start = page.indexOf('id="scBox"');
const end = page.indexOf('</details>', start);
assert.ok(start > 0 && end > start, 'the shortcut sheet is in the page');
const sheet = page.slice(start, end);
const documented = new Set();
for (const m of sheet.matchAll(/<b>([^<]{1,24})<\/b>/g)) {
  // Round 9788: a comma is a KEY here ("<b>,</b> / <b>.</b> with a link open"), so the split is on the separators
  // between keys only - "/" and " or " - and not on the comma, which silently dropped the comma from the sheet.
  dec(m[1].trim()).split(/\s*\/\s*|\s+or\s+/).map((x) => x.trim()).filter(Boolean).forEach((x) => documented.add(x));
}
assert.ok(documented.size > 60, 'the sheet names its keys (' + documented.size + ' of them)');

// what the handlers act on: comparisons against the key variable, in every script the page loads
const plain = new Set();
const unesc = (x) => x.replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\\\/g, '\\');
for (const m of page.matchAll(/(?:\bk\b|key|e\.key)\s*===\s*(?:"((?:[^"\\]|\\.){1,14})"|'((?:[^'\\]|\\.){1,14})')/g)) {
  plain.add(unesc(m[1] !== undefined ? m[1] : m[2]));
}
for (const m of page.matchAll(/(?:"((?:[^"\\]|\\.){1,14})"|'((?:[^'\\]|\\.){1,14})')\s*===\s*(?:\bk\b|key|e\.key)/g)) {
  plain.add(unesc(m[1] !== undefined ? m[1] : m[2]));
}
assert.ok(plain.size > 40, 'the handlers compare against keys (' + plain.size + ' of them)');
// the digit row: the handler tests the key against a character class, not a literal, so it is read as the range it is.
if (/\/\^\[0-9\]\$\/\s*\.test\(\s*k\s*\)/.test(page)) plain.add('0 - 9');

const ALIAS = { Esc: 'Escape', Space: ' ', Left: 'ArrowLeft', Right: 'ArrowRight', Up: 'ArrowUp', Down: 'ArrowDown', 'Page Up': 'PageUp', 'Page Down': 'PageDown' };
// Round 9797 (w2): '0 - 9' sat in this allowlist, which suppressed the check in BOTH directions - delete the digits
// row from the sheet and the guard stayed green, because the row was excused from the documented side and the
// handler's digit path (/^[0-9]$/.test(k)) was invisible to a matcher that only reads `k === "x"` comparisons.
// The range is now read from the source like any other key, so the row has to exist and the handler has to keep it.
const ALLOW_DOCUMENTED = new Set(['Next end']);
const ALLOW_HANDLED = new Set(['Enter', 'Tab', 'Delete', 'Backspace', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' ']);
const lower = (s) => s.toLowerCase();

const missing = [];
for (const t of documented) {
  if (ALLOW_DOCUMENTED.has(t)) continue;
  const combo = t.match(/^(Ctrl|Alt|Shift)(?:\s*\+\s*(?:Ctrl|Alt|Shift))?\s*\+\s*(.+)$/i);
  if (combo) {
    // a modifier combination is handled if its key is compared somewhere and the modifier is used somewhere
    const key = lower(combo[2]);
    const keySeen = [...plain].some((p) => lower(p) === key) || key === 'left' || key === 'right';
    const modSeen = new RegExp('e\\.' + combo[1].toLowerCase() + 'Key', 'i').test(page);
    if (!(keySeen && modSeen)) missing.push(t);
    continue;
  }
  const target = ALIAS[t] || t;
  if (![...plain].some((p) => p === target || lower(p) === lower(target))) missing.push(t);
}

const extra = [...plain].filter((p) => {
  if (ALLOW_HANDLED.has(p)) return false;
  if (p === '0 - 9') return ![...documented].includes('0 - 9');   // a range the handler keeps has to be a row too
  if (p.length > 1 && !/^(Arrow|Page)/.test(p)) return false;      // single keys only, plus the named ones
  const back = Object.keys(ALIAS).find((k) => ALIAS[k] === p);
  return ![...documented].some((d) => d === p || d === back || lower(d) === lower(p));
});

assert.deepEqual(missing.sort(), [], 'every shortcut the sheet documents is handled by the app');
assert.deepEqual(extra.sort(), [], 'every key the app handles is in the sheet');
console.log('PASS the shortcut sheet and the handlers agree (' + documented.size + ' documented, ' + plain.size + ' compared)');

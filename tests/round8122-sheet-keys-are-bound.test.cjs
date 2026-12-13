/* Round 8122 (w2): the shortcut sheet is a contract in one direction only - rounds 8114-8119 proved
   each documented key does what the sheet says. This is the other direction: every key the sheet
   names must still have a binding in the code, because a row whose handler was removed or rebound
   teaches a person a keystroke that does nothing, and they conclude the app is broken rather than the
   sheet. Static, no browser: the sheet's rows and the code's key comparisons are both read from
   index.html.
   Measured on the tree: 58 rows, 90 named keys, 90 with a binding. Proven able to fail: removing the
   `k === "|"` comparison (the subtitle-file key) in a mutation that was not committed turns it red
   naming sc41. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const dec = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const esc = (k) => k.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

const rows = [...src.matchAll(/<li id="(sc\d+)">([\s\S]*?)<\/li>/g)].map((m) => ({ id: m[1], html: m[2] }));
assert.ok(rows.length > 40, 'the sheet has its rows: ' + rows.length);

// how each kind of key is found in the code
const NAMED = { Left: 'ArrowLeft', Right: 'ArrowRight', Up: 'ArrowUp', Down: 'ArrowDown', 'Page Up': 'PageUp', 'Page Down': 'PageDown', Space: ' ' };
// Round 8406: the sheet names three combinations - Ctrl + K, Ctrl + Z, Ctrl + Shift + Z - and this check only looked
// for a bare `k === "x"` comparison, so a modifier combination read as unbound even though the app binds it. A
// combination is bound when a modifier guard is followed, close by, by a comparison on its base key; that is the shape
// every handler in this app uses ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K"), or e.key.toLowerCase()
// followed by k === 'z' with e.shiftKey for the redo). The check stays strict about the pairing: a guard with no base
// key near it, or a base key with no guard, is still a missing binding.
function comboBindingFor(cell) {
  const parts = cell.split('+').map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const base = parts[parts.length - 1];
  if (base.length !== 1) return null;
  const wantsShift = parts.some((x) => x === 'Shift');
  const wantsCtrl = parts.some((x) => x === 'Ctrl' || x === 'Cmd');
  if (!wantsCtrl) return null;
  const b = base.toLowerCase(), B = base.toUpperCase();
  const forms = ['e.key === "' + b + '"', 'e.key === "' + B + '"', "'" + b + "'", '"' + b + '"', "'" + B + '"'];
  const guards = ['(e.ctrlKey || e.metaKey)', 'e.ctrlKey || e.metaKey', 'e.metaKey || e.ctrlKey'];
  for (const g of guards) {
    let at = src.indexOf(g);
    while (at >= 0) {
      const near = src.slice(at, at + 400);
      if (forms.some((f) => near.indexOf(f) >= 0) && (!wantsShift || /e\.shiftKey/.test(near))) {
        return g + ' near ' + base;
      }
      at = src.indexOf(g, at + 1);
    }
  }
  return null;
}
function bindingFor(key) {
  if (key === '0 - 9') return /\/\^\[0-9/.test(src) ? 'regex cluster on k' : null;
  if (key === 'Ctrl+V') return /addEventListener\("paste"/.test(src) ? 'paste listener' : null;
  if (key === 'Alt+Z') return /e\.altKey && key === "z"/.test(src) ? 'altKey && key === "z"' : null;
  if (key === 'Esc') return /e\.key === "Escape"/.test(src) ? 'e.key === "Escape"' : null;
  if (key === 'Shift + Left' || key === 'Right') return /e\.shiftKey/.test(src) ? 'e.shiftKey in the arrow handlers' : null;
  if (key === 'Next end') return 'a control label, not a key';
  const combo = comboBindingFor(key);
  if (combo) return combo;
  const name = NAMED[key] || key;
  for (const v of [name, name.toLowerCase(), name.toUpperCase()]) {
    const pat = 'k === "' + esc(v) + '"';
    if (src.indexOf(pat) >= 0) return pat;
  }
  return null;
}

const missing = [];
let examined = 0;
rows.forEach((r) => {
  const cells = [...r.html.matchAll(/<b>([^<]+)<\/b>/g)].map((b) => dec(b[1]).trim());
  cells.forEach((cell) => {
    cell.split('/').forEach((part) => {
      const key = part.trim();
      if (!key) return;
      examined++;
      if (!bindingFor(key)) missing.push(r.id + ' ' + JSON.stringify(key));
    });
  });
});
assert.equal(missing.length, 0, 'every key the sheet names still has a binding: ' + JSON.stringify(missing));

// and the sheet is not empty of the keys this lane has been proving, so a truncated sheet fails too
['F6', 'F7', 'F8', 'F9', '|', '"', 'Insert', '?', '*', '~', '$'].forEach((k) => {
  assert.ok(src.indexOf('k === "' + esc(k) + '"') >= 0, 'the code still binds ' + JSON.stringify(k));
});

console.log('PASS: every key the shortcut sheet names still has a binding - ' + rows.length + ' rows, ' + examined +
  ' named keys, including the modifier combinations the sheet spells out (Ctrl + K, Ctrl + Z, Ctrl + Shift + Z)');

// Round 12548: no undo callback puts a per-video store back with a raw write.
//
// The "Forget the playing video" undo wrote its per-video stores with localStorage.setItem inside a catch that swallowed the
// failure, so "Everything restored." could be said over memories the device never took back. The undo now goes through one
// saver that sets the shared undo-refusal flag, which the toast wrapper already reads before it prints a done message.
//
// This is a shape guard, not a driven one: the forget path needs a YouTube id and a title lookup the harness cannot give it.
// It is narrow on purpose - the other raw writes in undo callbacks each name a failure another way, and a blanket rule would
// fail on all of them for no reason.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function callBodies(text, name) {
  const out = [];
  const re = new RegExp(name + '\\s*\\(', 'g');
  let m;
  while ((m = re.exec(text))) {
    let i = m.index + m[0].length, depth = 1;
    const start = i;
    while (i < text.length && depth) {
      const c = text[i];
      if (c === '(') depth++;
      else if (c === ')') depth--;
      else if (c === '"' || c === "'") {
        const q = c; i++;
        while (i < text.length && text[i] !== q) { if (text[i] === '\\') i++; i++; }
      }
      i++;
    }
    out.push(text.slice(start, i - 1));
  }
  return out;
}
function args(s) {
  const parts = []; let depth = 0, cur = '';
  for (const c of s) {
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    if (c === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += c;
  }
  parts.push(cur);
  return parts;
}

// Round 13001 (w2): the bundles the page loads, through the reader the app's own tests use.
const bundles = require('./page-source.cjs').namedScripts().filter((n) => /^app-[0-9]\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(bundles.length >= 4, 'the page names the bundles: ' + bundles.join(', '));
const PER_VIDEO = /vp-(vmem|abmem|rotmem|picmem)\.v1/;
let checked = 0;
const offenders = [];
for (const b of bundles) {
  const text = fs.readFileSync(path.join(root, b), 'utf8');
  for (const body of callBodies(text, 'toastUndo')) {
    const a = args(body);
    const undo = a[1] || '';
    checked++;
    const writes = /localStorage\.setItem\s*\(/.test(undo);
    if (!writes) continue;
    const perVideo = PER_VIDEO.test(undo) || /STORES\.forEach\s*\(/.test(undo);
    if (perVideo) offenders.push(b + ': ' + undo.replace(/\s+/g, ' ').slice(0, 140));
  }
}
assert.ok(checked > 100, 'the undo callbacks were found at all: ' + checked);
assert.deepEqual(offenders, [], 'no undo callback writes a per-video store with a raw write:\n' + offenders.join('\n'));
console.log('Round 12548: no undo callback puts a per-video store back with a raw write (' + checked + ' undos checked)');

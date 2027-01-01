// Round 13105: every undo that restores a second store goes through the one verdict helper.
//
// Six undos write a second store (the saved position, or the queue) after the library, and each used to name its own
// refusal and then print its done sentence anyway, because saveLib() sets the shared refusal flag from its own result.
// The fix is one helper: it takes the write's verdict, names the refusal through the app's own sentence, and returns
// false so the undo wrapper withholds the done sentence. This guard is what lets the round say "six sites" without
// claiming six measurements: the two driven ones prove the behaviour, and this proves the other four go through the same
// code rather than each carrying its own copy of the three statements.
//
// It is a shape guard, and narrow: it looks only at undo callbacks that carry a done message, write a store of their own
// and call saveLib() - the shape where a later successful save can wipe a refusal.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pageSource = require('./page-source.cjs');
const root = path.resolve(__dirname, '..');

function calls(text, name) {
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

// Round 13118: the bundle names come from page-source's own list of the scripts the page loads. A static test that reads
// index.html directly measures a page with no script in it the moment the extraction lands - round 9351's rule, and the
// reason this file was its last offender.
const bundles = pageSource.namedScripts(root).filter((f) => /^app-[0-9]\.[0-9a-f]{10}\.js$/.test(f));
assert.ok(bundles.length >= 4, 'the page names the bundles: ' + bundles.join(', '));

let helper = 0, sites = 0;
const offenders = [];
for (const b of bundles) {
  const text = fs.readFileSync(path.join(root, b), 'utf8');
  if (/window\.__vpUndoVerdict13105 = undoVerdict13105;/.test(text)) helper++;
  for (const body of calls(text, 'toastUndo')) {
    const a = args(body);
    if (a.length < 3 || !a[2].trim()) continue;
    const undo = a[1] || '';
    const writesOwn = /localStorage\.setItem\s*\(/.test(undo);
    if (!writesOwn || !/saveLib\(/.test(undo)) continue;
    sites++;
    if (!/__vpUndoVerdict13105/.test(undo)) offenders.push(a[2].trim().slice(0, 40) + ' :: ' + undo.replace(/\s+/g, ' ').slice(0, 110));
    if (/storageWarn\(\)/.test(undo)) offenders.push('names the refusal inline instead of through the helper :: ' + a[2].trim().slice(0, 40));
  }
}
assert.equal(helper, 1, 'the verdict helper is defined once and exposed for the callbacks');
assert.ok(sites >= 6, 'the sites were found at all: ' + sites);
assert.deepEqual(offenders, [], 'every undo that writes a second store goes through the helper:\n' + offenders.join('\n'));
console.log('Round 13105: ' + sites + ' undo callbacks that write a second store all go through the one verdict helper');

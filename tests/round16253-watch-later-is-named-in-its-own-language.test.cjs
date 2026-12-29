// GUARD-BUDGET: 120 s
// Round 16253 (w4): the app names "Watch later" in its own language. 189 Hindi rows and 196 Gujarati rows already said
// बाद में देखें / પછી જુઓ; nine said the English name instead, so the same panel showed two names for one thing. This guard
// keeps the one name, and proves each of the nine rows now reads as written.
const assert = require('node:assert');
const path = require('path');
const root = path.join(__dirname, '..');
console.log('tree ' + root);
const raw = require('./page-source.cjs')(root);
const decodeEscapes = (s) => s.replace(/(?:\\u[0-9a-fA-F]{4})+/g, (m) => { try { return JSON.parse('"' + m + '"'); } catch (e) { return m; } });
const page = raw + '\n' + decodeEscapes(raw);
const unq = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } };
const rows = new Map();
for (const m of page.matchAll(/TR_MSG\[\s*"((?:[^"\\]|\\.){2,300})"\s*\]\s*=\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g)) rows.set(unq(m[1]), [unq(m[2]), unq(m[3])]);
for (const m of page.matchAll(/\n\s*"((?:[^"\\]|\\.){2,300})"\s*:\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g)) if (!rows.has(unq(m[1]))) rows.set(unq(m[1]), [unq(m[2]), unq(m[3])]);
const FIXED = [["{n} not added: Watch later is full at ", ["{n} नहीं जोड़े: बाद में देखें भर गया है ", "{n} ઉમેર્યા નહીં: પછી જુઓ ભરાઈ ગયું છે "]], ["Watch later is full (", ["बाद में देखें भर गया है (", "પછી જુઓ ભરાઈ ગયું છે ("]], ["Watch later is full at ", ["बाद में देखें भर गया है ", "પછી જુઓ ભરાઈ ગયું છે "]], ["left out - Watch later is full at ", ["छूट गए - बाद में देखें भर गया है ", "બાકી રહ્યા - પછી જુઓ ભરાઈ ગયું છે "]], ["more did not fit - Watch later is full at ", ["और जगह नहीं बची - बाद में देखें भर गया है ", "વધુ બાકી રહ્યા - પછી જુઓ ભરાઈ ગયું છે "]], ["stayed - Watch later is full at ", ["रह गए - बाद में देखें भर गया है ", "રહી ગયા - પછી જુઓ ભરાઈ ગયું છે "]], ["Some stayed archived - Watch later is full (", ["कुछ संग्रह में ही रहे - बाद में देखें भर गया है (", "કેટલાક આર્કાઇવમાં જ રહ્યા - પછી જુઓ ભરાઈ ગયું છે ("]], ["{a} already in Watch later, {b} left out - Watch later is full at ", ["{a} पहले से बाद में देखें में, {b} छूट गए - बाद में देखें भर गया है ", "{a} પહેલેથી પછી જુઓ માં, {b} બાકી રહ્યા - પછી જુઓ ભરાઈ ગયું છે "]], ["{n} did not fit - Watch later stops at ", ["{n} जगह नहीं बची - बाद में देखें यहाँ रुकता है ", "{n} બાકી રહ્યા - પછી જુઓ અહીં અટકે છે "]]];
const REMOVED = {"lines": ["    \"{n} not added: Watch later is full at \": [\"{n} नहीं जोड़े: Watch later भर गया है \", \"{n} ઉમેર્યા નહીં: Watch later ભરાઈ ગયું છે \"],", "    \"Watch later is full (\": [\"Watch later भर गया है (\", \"Watch later ભરાઈ ગયું છે (\"],", "    \"Watch later is full at \": [\"Watch later भर गया है \", \"Watch later ભરાઈ ગયું છે \"],", "    \"left out - Watch later is full at \": [\"छूट गए - Watch later भर गया है \", \"બાકી રહ્યા - Watch later ભરાઈ ગયું છે \"],", "    \"more did not fit - Watch later is full at \": [\"और जगह नहीं बची - Watch later भर गया है \", \"વધુ બાકી રહ્યા - Watch later ભરાઈ ગયું છે \"],", "    \"stayed - Watch later is full at \": [\"रह गए - Watch later भर गया है \", \"રહી ગયા - Watch later ભરાઈ ગયું છે \"],", "    \"Some stayed archived - Watch later is full (\": [\"कुछ संग्रह में ही रहे - Watch later भर गया है (\", \"કેટલાક આર્કાઇવમાં જ રહ્યા - Watch later ભરાઈ ગયું છે (\"],", "    \"{a} already in Watch later, {b} left out - Watch later is full at \": [\"{a} पहले से Watch later में, {b} छूट गए - Watch later भर गया है \", \"{a} પહેલેથી Watch later માં, {b} બાકી રહ્યા - Watch later ભરાઈ ગયું છે \"],", "    \"{n} did not fit - Watch later stops at \": [\"{n} जगह नहीं बची - Watch later यहाँ रुकता है \", \"{n} બાકી રહ્યા - Watch later અહીં અટકે છે \"],"], "keys": ["{n} not added: Watch later is full at ", "Watch later is full (", "Watch later is full at ", "left out - Watch later is full at ", "more did not fit - Watch later is full at ", "stayed - Watch later is full at ", "Some stayed archived - Watch later is full (", "{a} already in Watch later, {b} left out - Watch later is full at ", "{n} did not fit - Watch later stops at "]};
function problems(map, fixedRows, removedLines) {
  const out = [];
  for (const [k, row] of map) {
    for (const [i, cell] of row.entries()) {
      // a file name or a URL path is not the feature name
      const plain = cell.replace(/\{[a-z]+\}[a-z]*/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\b[\w-]+\.(json|html|csv|txt|m3u|srt|vtt)\b/gi, ' ');
      if (/watch\s+later/i.test(plain)) out.push((i ? 'gujarati' : 'hindi') + ' still names it in English: ' + k.slice(0, 45));
    }
  }
  for (const line of (removedLines && removedLines.lines) || []) if (page.indexOf(line) !== -1) out.push('a line this round took out is still in the page: ' + line.slice(0, 50));
  for (const [key, cells] of fixedRows) {
    if (page.indexOf(cells[0]) === -1) out.push('the hindi this round wrote is not in the page: ' + key.slice(0, 40));
    if (page.indexOf(cells[1]) === -1) out.push('the gujarati this round wrote is not in the page: ' + key.slice(0, 40));
  }
  return out;
}
// the accept case: a row that names it in Hindi passes, one that keeps the English name is caught
{
  const ok = new Map([['Watch later is full at ', ['बाद में देखें भर गया है ', 'પછી જુઓ ભરાઈ ગયું છે ']]]);
  assert.deepEqual(problems(ok, [], { lines: [], keys: [] }), [], 'the checker accepts the name in its own language');
  const bad = new Map([['Watch later is full at ', ['Watch later भर गया है ', 'પછી જુઓ ભરાઈ ગયું છે ']]]);
  assert.ok(problems(bad, [], { lines: [], keys: [] }).length > 0, 'the checker catches the English name');
}
const found = problems(rows, FIXED, REMOVED);
assert.deepEqual(found, [], 'the app names Watch later in its own language: ' + JSON.stringify(found.slice(0, 8)));
console.log('PASS ' + rows.size + ' row(s) checked, ' + FIXED.length + ' rewritten by this round, no row names it in English');

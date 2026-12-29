// GUARD-BUDGET: 120 s
// Round 16258 (w4): a singular feminine noun takes a singular verb. Six rows said "सूची में 20 ही रह सकती हैं" - the list is
// one thing, so the verb is "है" - and one of them also read "सूची में बाहर" where it meant "सूची से बाहर". This guard keeps
// the agreement and reads the six rows as written.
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
const FIXED = [["The playlist list keeps 30 at most - {name} was left out of the list.", ["प्लेलिस्ट सूची में 30 तक ही रह सकती है - {name} सूची से बाहर रह गया.", "પ્લેલિસ્ટ યાદીમાં 30 સુધી જ રહી શકે - {name} યાદીમાં બહાર રહી ગયો."]], ["The playlist list keeps 30 at most - {name} and {n} more were left out of the list.", ["प्लेलिस्ट सूची में 30 तक ही रह सकती है - {name} और {n} और सूची से बाहर रह गए.", "પ્લેલિસ્ટ યાદીમાં 30 સુધી જ રહી શકે - {name} અને {n} વધુ યાદીમાં બહાર રહી ગયા."]], ["The list holds 20 - the oldest entry was dropped.", ["सूची में 20 ही रह सकती है - सबसे पुरानी प्रविष्टि हट गई।", "યાદીમાં 20 જ રહી શકે છે - સૌથી જૂની નોંધ દૂર થઈ ગઈ."]], ["The list holds 20 - {n} older entries were dropped.", ["सूची में 20 ही रह सकती है - {n} पुरानी प्रविष्टियाँ हट गईं।", "યાદીમાં 20 જ રહી શકે છે - {n} જૂની નોંધ દૂર થઈ ગઈ."]], ["The list holds 8 - 1 saved collection beyond that is not shown, and the next save drops it.", ["सूची में 8 ही रह सकती है - उससे आगे का 1 सेव किया संग्रह नहीं दिख रहा, और अगली बार सेव करने पर वह हट जाएगा।", "યાદીમાં 8 જ રહી શકે છે - તેનાથી આગળનો 1 સેવ કરેલો સંગ્રહ દેખાતો નથી, અને આગલી વાર સેવ કરતાં તે કઢાઈ જશે."]], ["The list holds 8 - {n} saved collections beyond that are not shown, and the next save drops them.", ["सूची में 8 ही रह सकती है - उससे आगे के {n} सेव किए संग्रह नहीं दिख रहे, और अगली बार सेव करने पर वे हट जाएँगे।", "યાદીમાં 8 જ રહી શકે છે - તેનાથી આગળના {n} સેવ કરેલા સંગ્રહ દેખાતા નથી, અને આગલી વાર સેવ કરતાં તે કઢાઈ જશે."]]];
const REMOVED = {"lines": ["   \"The playlist list keeps 30 at most - {name} was left out of the list.\": [\"प्लेलिस्ट सूची में 30 तक ही रह सकती हैं - {name} सूची में बाहर रह गई.\", \"પ્લેલિસ્ટ યાદીમાં 30 સુધી જ રહી શકે - {name} યાદીમાં બહાર રહી ગઈ.\"],", "    \"The playlist list keeps 30 at most - {name} and {n} more were left out of the list.\": [\"प्लेलिस्ट सूची में 30 तक ही रह सकती हैं - {name} और {n} और सूची में बाहर रह गईं.\", \"પ્લેલિસ્ટ યાદીમાં 30 સુધી જ રહી શકે - {name} અને {n} વધુ યાદીમાં બહાર રહી ગઈ.\"],", "    \"The list holds 20 - the oldest entry was dropped.\": [\"सूची में 20 ही रह सकती हैं - सबसे पुरानी प्रविष्टि हट गई।\", \"યાદીમાં 20 જ રહી શકે છે - સૌથી જૂની નોંધ દૂર થઈ ગઈ.\"],", "    \"The list holds 20 - {n} older entries were dropped.\": [\"सूची में 20 ही रह सकती हैं - {n} पुरानी प्रविष्टियाँ हट गईं।\", \"યાદીમાં 20 જ રહી શકે છે - {n} જૂની નોંધ દૂર થઈ ગઈ.\"],", "    \"The list holds 8 - 1 saved collection beyond that is not shown, and the next save drops it.\": [\"सूची में 8 ही रह सकती हैं - उससे आगे का 1 सेव किया संग्रह नहीं दिख रहा, और अगली बार सेव करने पर वह हट जाएगा।\", \"યાદીમાં 8 જ રહી શકે છે - તેનાથી આગળનો 1 સેવ કરેલો સંગ્રહ દેખાતો નથી, અને આગલી વાર સેવ કરતાં તે કઢાઈ જશે.\"],", "    \"The list holds 8 - {n} saved collections beyond that are not shown, and the next save drops them.\": [\"सूची में 8 ही रह सकती हैं - उससे आगे के {n} सेव किए संग्रह नहीं दिख रहे, और अगली बार सेव करने पर वे हट जाएँगे।\", \"યાદીમાં 8 જ રહી શકે છે - તેનાથી આગળના {n} સેવ કરેલા સંગ્રહ દેખાતા નથી, અને આગલી વાર સેવ કરતાં તે કઢાઈ જશે.\"]"], "keys": ["The playlist list keeps 30 at most - {name} was left out of the list.", "The playlist list keeps 30 at most - {name} and {n} more were left out of the list.", "The list holds 20 - the oldest entry was dropped.", "The list holds 20 - {n} older entries were dropped.", "The list holds 8 - 1 saved collection beyond that is not shown, and the next save drops it.", "The list holds 8 - {n} saved collections beyond that are not shown, and the next save drops them."]};
const PLURAL_AFTER_SINGULAR = /सूची[^.]{0,40}(रह सकती हैं|सकती हैं)/;
function problems(map, fixedRows, removedLines) {
  const out = [];
  for (const [k, row] of map) if (PLURAL_AFTER_SINGULAR.test(row[0])) out.push('a singular list still takes a plural verb: ' + k.slice(0, 50));
  for (const line of (removedLines && removedLines.lines) || []) if (page.indexOf(line) !== -1) out.push('a line this round took out is still in the page: ' + line.slice(0, 50));
  for (const [key, cells] of fixedRows) {
    if (page.indexOf(cells[0]) === -1) out.push('the hindi this round wrote is not in the page: ' + key.slice(0, 40));
    if (page.indexOf(cells[1]) === -1) out.push('the gujarati this round wrote is not in the page: ' + key.slice(0, 40));
  }
  return out;
}
// the accept case: the singular verb passes, the plural one is caught
{
  const ok = new Map([['The list holds 20 - x', ['सूची में 20 ही रह सकती है - x', 'યાદીમાં 20 જ રહી શકે છે - x']]]);
  assert.deepEqual(problems(ok, [], { lines: [], keys: [] }), [], 'the checker accepts the singular verb');
  const bad = new Map([['The list holds 20 - x', ['सूची में 20 ही रह सकती हैं - x', 'યાદીમાં 20 જ રહી શકે છે - x']]]);
  assert.ok(problems(bad, [], { lines: [], keys: [] }).length > 0, 'the checker catches the plural verb');
}
const found = problems(rows, FIXED, REMOVED);
assert.deepEqual(found, [], 'the agreement holds: ' + JSON.stringify(found.slice(0, 8)));
console.log('PASS ' + rows.size + ' row(s) checked, ' + FIXED.length + ' rewritten, no singular list takes a plural verb');

/* Round 8149 (w2): the shortcut sheet is static markup - 59 rows, each an element with an id like #sc12 - and
   the translation pass reaches it by selector, not by the words. Its rows live in their own tables (I18N_HTML
   and I18N_GU_HTML, because the rows carry <b> and &quot;), so a row can fail to translate in two different
   ways, and they are different defects: a row with no translation row stays English in Hindi and Gujarati while
   its neighbours change language, and a translation row with no element can never be applied at all. This
   check reads both sides from the source and reports them separately, with line numbers.
   Scope, because a source check is easy to over-trust. It says nothing about whether a row's words are true -
   whether the key it names really does what the row says, which earlier rounds drove - and nothing about
   whether the file runs. Reachability here is one modelled claim: a selector with no element in the sheet's own
   markup. A row could also be reachable only through a branch, or through an element a script creates later;
   every sheet row is static markup inside #scBox, which is why the claim holds here and would not hold for the
   panels a script builds. The first version of this check read the plain I18N table and reported 59 rows as
   untranslated - the model of the source was wrong, not the product, which is why it is bounded to the sheet's
   own region and tables now. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = process.env.VP_T_SCAN_FILE || null;
const src = file ? fs.readFileSync(file, 'utf8') : require('./page-source.cjs')();
const lineOf = (i) => src.slice(0, i).split('\n').length;

// The sheet's own markup: from the #scBox details to the list that closes it.
const boxAt = src.indexOf('id="scBox"');
assert.ok(boxAt > 0, 'the shortcut sheet is still one details element with this id');
const ulAt = src.indexOf('</ul>', boxAt);
assert.ok(ulAt > boxAt, 'the sheet still closes with its list');
const region = src.slice(boxAt, ulAt);

function block(startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  assert.ok(a >= 0, 'the table is still declared: ' + startMarker);
  const b = src.indexOf(endMarker, a);
  assert.ok(b > a, 'the table still ends where this check expects: ' + endMarker);
  return { text: src.slice(a, b), at: a };
}
const rowsTbl = block('var I18N_HTML = [', '\n  ];');
const guTbl = block('var I18N_GU_HTML = {', '\n  };');

const rows = new Map();
const rowRe = /\[\s*"(#[A-Za-z0-9_\-]+)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
for (let m; (m = rowRe.exec(rowsTbl.text));) rows.set(m[1], { en: m[2], hi: m[3], line: lineOf(rowsTbl.at + m.index) });
const gu = new Map();
const guRe = /"(#[A-Za-z0-9_\-]+)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
for (let m; (m = guRe.exec(guTbl.text));) gu.set(m[1], { gu: m[2], line: lineOf(guTbl.at + m.index) });

const ids = [];
const idRe = /\bid="(sc\d+)"/g;
for (let m; (m = idRe.exec(region));) ids.push({ id: m[1], line: lineOf(boxAt + m.index) });
const idSet = new Set(ids.map((x) => x.id));

// 1. A sheet row with no translation row: it stays English in both languages.
const noRow = ids.filter((x) => !rows.has('#' + x.id)).map((x) => '#' + x.id + ' (index.html:' + x.line + ')');
// 2. A sheet translation row with no element: the words are written for nothing.
const noEl = [...rows.entries()].filter(([sel]) => /^#sc\d+$/.test(sel) && !idSet.has(sel.slice(1)))
  .map(([sel, r]) => sel + ' (index.html:' + r.line + ')');
// 3. A row whose Gujarati is missing or empty: a Gujarati reader gets the English words.
const noGu = ids.filter((x) => rows.has('#' + x.id)).filter((x) => { const g = gu.get('#' + x.id); return !g || !g.gu.trim(); })
  .map((x) => '#' + x.id + ' (index.html:' + x.line + ')');
// 4. A row with an empty Hindi or English value: a Hindi reader gets nothing, or the wrong language.
const empty = [...rows.entries()].filter(([, r]) => !r.hi.trim() || !r.en.trim()).map(([sel, r]) => sel + ' (index.html:' + r.line + ')');

assert.deepEqual(noRow, [], 'a shortcut sheet row with no translation row stays English in Hindi and Gujarati while its neighbours change language');
assert.deepEqual(noEl, [], 'a sheet translation row with no element can never be applied - the words are written for nothing');
assert.deepEqual(noGu, [], 'a row with no Gujarati entry falls back to the English words, so a Gujarati reader gets one English line in a translated panel');
assert.deepEqual(empty, [], 'a row with an empty Hindi or English value paints nothing, or paints the wrong language');

console.log('Round 8149: ' + ids.length + ' sheet rows, each with a translation row, an element and a Gujarati entry');

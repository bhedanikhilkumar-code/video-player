/* Round 373: every literal T("...") key in the scripts must have a row in the global
   translation table. Round 372 fix 1 ('Finish rate') and round 373 fix 1 ('Best day')
   were both cases where a dedup cleanup removed the GLOBAL row while a card kept its own
   LOCAL table - every caller of the global T() then silently fell back to English in
   Hindi and Gujarati. T() falls back to the key itself, so a missing row never throws;
   only a scan like this sees it. Language-neutral strings (punctuation, emoji) are
   allowlisted - they read the same in every language. */
// Round 9662 (w2): this file is also run by scripts/ci-static.test.cjs, so the prepush gate checks it on
// every merge instead of only when a lane sweeps its own tests. The rule lives here and only here; the gate
// invokes this file. Keep it under a second - the gate is meant to stay quick enough that nobody skips it.
const fs = require("fs");
const path = require("path");
module.exports = function keys(root) {
  const src = require('./page-source.cjs')(root);

const blocks = [...src.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const all = blocks.join("\n");

// collect global translation keys: the TR_MSG literal, Object.assign(TR_MSG, {...}) merges
// and TR_MSG["key"] = [...] bracket rows (double- and single-quoted).
const keys = new Set();
const unescD = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return null; } };
const unescS = (s) => s.replace(/\\'/g, "'");
for (const m of all.matchAll(/TR_MSG\[\s*"((?:\\.|[^"])*)"\s*\]\s*=\s*\[/g)) { const k = unescD(m[1]); if (k !== null) keys.add(k); }
for (const m of all.matchAll(/TR_MSG\[\s*'((?:\\.|[^'])*)'\s*\]\s*=\s*\[/g)) keys.add(unescS(m[1]));
// Round 9773 (w2): a pattern that stops at the second brace inside a key cannot see a block whose keys carry two
// placeholders - "{n} could not be marked: history keeps the newest {cap} videos." is one - so a row written that way was
// invisible here. Round 9772's first version wrote its rows as such a block and the gate named six keys "missing" that
// were in the file. Object literals are found by brace matching now, with strings skipped so a brace inside a sentence
// cannot close the object early, and comments are skipped because a brace inside a comment - this file's comments are full
// of them - would otherwise end the literal in the wrong place and the rows inside it would be dropped.
const objectFrom = (s, openBrace) => {
  let depth = 0;
  for (let j = openBrace; j < s.length; j++) {
    const c = s[j];
    if (c === '/' && s[j + 1] === '/') { while (j < s.length && s[j] !== '\n') j++; continue; }
    if (c === '/' && s[j + 1] === '*') { j += 2; while (j < s.length && !(s[j] === '*' && s[j + 1] === '/')) j++; j += 1; continue; }
    if (c === '"' || c === "'" || c === '`') { const q = c; j++; while (j < s.length) { if (s[j] === '\\') { j += 2; continue; } if (s[j] === q) break; j++; } continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (!depth) return s.slice(openBrace, j + 1); }
  }
  return null;
};
const addLiteralObjects = (text, re) => {
  for (const m of text.matchAll(re)) {
    const brace = m.index + m[0].length - 1;
    if (text[brace] !== '{') continue;
    const lit = objectFrom(text, brace);
    if (!lit) continue;
    try { Object.keys(eval('(' + lit + ')')).forEach((k) => keys.add(k)); } catch (e) {}
  }
};
addLiteralObjects(all, /Object\.assign\(\s*TR_MSG\s*,\s*\{/g);

// Round 505 fix: also count guarded merges of the form
//   var add = { ... }; Object.keys(add).forEach(function (k) { if (!TR_MSG[k]) TR_MSG[k] = add[k]; });
// Round 503 (Colour-vision assist, Own subtitle look) adds rows this way on purpose so existing
// words ("Off", "Light", "Medium", "Strong") keep their earlier translation. The runtime rows are
// real - the audit simply could not see this fourth merge shape and reported them missing.
const guardVars = new Set();
for (const gm of all.matchAll(/Object\.keys\(\s*([A-Za-z_$][\w$]*)\s*\)\.forEach\(\s*function\s*\([^)]*\)\s*\{[^}]*?TR_MSG\[[^\]]*\]\s*=\s*[A-Za-z_$][\w$]*\[[^\]]*\]/g)) guardVars.add(gm[1]);
for (const vn of guardVars) {
  addLiteralObjects(all, new RegExp("var\\s+" + vn + "\\s*=\\s*\\{", "g"));
}
// Round 3293 fix: window.vpTrAdd({...}) is Object.assign(TR_MSG, o) at runtime, so its rows are real too.
// The audit could not see this merge shape and reported seven live rows as missing.
addLiteralObjects(all, /vpTrAdd\(\s*\{/g);
// Round 6120 (w2): two rows are built on a local object and merged in one call - `var tr = {};
// tr["Key"] = [...]; window.vpTrAdd(tr);` - and the same with a declared literal passed to
// vpTrAdd. The audit saw neither shape, so a row written that way looked missing and the gate
// would fail on a key that does have a row. Checked with a scratch probe before changing this:
// an inline vpTrAdd({...}) row passed, both variable shapes failed, and after this change both
// pass while a key with no row at all still fails.
const mergedVars = new Set();
for (const m of all.matchAll(/vpTrAdd\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/g)) mergedVars.add(m[1]);
for (const m of all.matchAll(/Object\.assign\(\s*TR_MSG\s*,\s*([A-Za-z_$][\w$]*)\s*\)/g)) mergedVars.add(m[1]);
for (const vn of mergedVars) {
  const esc = vn.replace(/\$/g, "\\$");
  for (const m of all.matchAll(new RegExp(esc + "\\[\\s*\"((?:\\\\.|[^\"])*)\"\\s*\\]\\s*=\\s*\\[", "g"))) { const k = unescD(m[1]); if (k !== null) keys.add(k); }
  for (const m of all.matchAll(new RegExp(esc + "\\[\\s*'((?:\\\\.|[^'])*)'\\s*\\]\\s*=\\s*\\[", "g"))) keys.add(unescS(m[1]));
  for (const m of all.matchAll(new RegExp(esc + "\\.([A-Za-z_$][\\w$]*)\\s*=\\s*\\[", "g"))) keys.add(m[1]);
  addLiteralObjects(all, new RegExp("var\\s+" + esc + "\\s*=\\s*\\{", "g"));
}
const li = all.indexOf("TR_MSG = {");
if (li >= 0) {
  let depth = 0, j = all.indexOf("{", li); const start = j;
  for (; j < all.length; j++) { if (all[j] === "{") depth++; else if (all[j] === "}") { depth--; if (!depth) break; } }
  try { const o = eval("(" + all.slice(start, j + 1) + ")"); Object.keys(o).forEach((k) => keys.add(k)); } catch (e) {}
}
  return keys;
};

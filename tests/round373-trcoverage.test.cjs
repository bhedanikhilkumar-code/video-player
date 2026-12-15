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
const src = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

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
if (keys.size < 4000) { console.error("FAIL: key extraction looks broken, only " + keys.size + " keys"); process.exit(1); }

// Round 6121 (w2): one key, two rows, and the last row silently wins for every caller. That is how
// the colour-vision strength chip came to read the theme's word for Light instead of its own: its
// row was written later in the file but lost to the older theme row, and nothing said so. The
// global table now has one row per key, and this guard keeps it that way. Only the GLOBAL table
// counts: a card's own local table is allowed its own words for the same English key, so the scan
// is limited to the objects that merge into TR_MSG.
const spanOf = (body, braceAt) => {
  let depth = 0;
  for (let i = braceAt; i < body.length; i++) {
    if (body[i] === "{") depth++;
    else if (body[i] === "}") { depth--; if (!depth) return [i - (i - braceAt), i + 1]; }
  }
  return null;
};
const rowsByKey = new Map();
const scanBody = (body) => {
  const gSpans = [];
  const pushObj = (at) => {
    const j = body.indexOf("{", at);
    if (j < 0) return;
    let depth = 0;
    for (let i = j; i < body.length; i++) {
      if (body[i] === "{") depth++;
      else if (body[i] === "}") { depth--; if (!depth) { gSpans.push([j, i + 1]); return; } }
    }
  };
  for (const m of body.matchAll(/Object\.assign\(\s*TR_MSG\s*,\s*\{/g)) pushObj(m.index);
  for (const m of body.matchAll(/vpTrAdd\s*\(\s*\{/g)) pushObj(m.index);
  const gvars = new Set();
  for (const gm of body.matchAll(/Object\.keys\(\s*([A-Za-z_$][\w$]*)\s*\)\.forEach\(\s*function\s*\([^)]*\)\s*\{[^}]*?TR_MSG\[[^\]]*\]\s*=\s*[A-Za-z_$][\w$]*\[[^\]]*\]/g)) gvars.add(gm[1]);
  for (const m of body.matchAll(/vpTrAdd\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/g)) gvars.add(m[1]);
  for (const m of body.matchAll(/Object\.assign\(\s*TR_MSG\s*,\s*([A-Za-z_$][\w$]*)\s*\)/g)) gvars.add(m[1]);
  for (const vn of gvars) {
    const esc = vn.replace(/\$/g, "\\$");
    for (const dm of body.matchAll(new RegExp("var\\s+" + esc + "\\s*=\\s*\\{", "g"))) pushObj(dm.index);
  }
  const li = body.indexOf("TR_MSG = {");
  if (li >= 0) pushObj(li);
  // Round 9774 (w2): a row written as TR_MSG["key"] = [hi, gu] is a global row like any other, and this scan could not
  // see it - so one key could carry two wordings, the bracket row winning at load and the module row winning later, and
  // nothing said so. Six keys reached that state in round 9772 before anyone noticed. Bracket rows are counted here now.
  for (const m of body.matchAll(/TR_MSG\[\s*"((?:\\.|[^"])*)"\s*\]\s*=\s*\[\s*"((?:\\.|[^"])*)"\s*,\s*"((?:\\.|[^"])*)"\s*\]/g)) {
    const key = unescD(m[1]); if (key === null) continue;
    const hi = unescD(m[2]), gu = unescD(m[3]);
    if (hi === null || gu === null) continue;
    if (!rowsByKey.has(key)) rowsByKey.set(key, []);
    rowsByKey.get(key).push(hi + "\u0000" + gu);
  }
  // Offsets are per script block, so a span only ever matches rows in its own block.
  const rowRe = /"((?:[^"\\]|\\.){2,400})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
  for (const m of body.matchAll(rowRe)) {
    if (!gSpans.some(([s, e]) => s <= m.index && m.index < e)) continue;
    const key = unescD(m[1]); if (key === null) continue;
    const hi = unescD(m[2]), gu = unescD(m[3]);
    if (hi === null || gu === null) continue;
    if (!rowsByKey.has(key)) rowsByKey.set(key, []);
    rowsByKey.get(key).push(hi + "\u0000" + gu);
  }
};
blocks.forEach(scanBody);
const conflicting = [...rowsByKey.entries()].filter(([, v]) => new Set(v).size > 1).map(([k]) => k).sort();
if (conflicting.length) {
  console.error("FAIL: " + conflicting.length + " keys have two global rows with different words (the last one silently wins):");
  conflicting.forEach((k) => console.error(" - " + JSON.stringify(k)));
  process.exit(1);
}

// collect literal T("...") / T('...') calls
const used = new Set();
for (const m of all.matchAll(/[^A-Za-z0-9_.]T\(\s*"((?:\\.|[^"]){2,120})"\s*\)/g)) { const k = unescD(m[1]); if (k !== null) used.add(k); }
for (const m of all.matchAll(/[^A-Za-z0-9_.]T\(\s*'((?:\\.|[^']){2,120})'\s*\)/g)) used.add(unescS(m[1]));

// Round 9679 (w2): __vpCountLine takes two literals - the one and the many - and they are translation keys like
// any other. They reach the table through the helper rather than through T(), so this scan could not see them:
// the sentence round 9678 added for a dropped caption line went in with no Hindi and Gujarati rows, and the only
// thing that caught it was an anchor in my own edit failing to match. Counted here now, for every lane at once.
for (const m of all.matchAll(/__vpCountLine\(\s*"((?:\\.|[^"]){2,200})"\s*,\s*"((?:\\.|[^"]){2,200})"/g)) {
  const a = unescD(m[1]), b = unescD(m[2]);
  if (a !== null) used.add(a);
  if (b !== null) used.add(b);
}
for (const m of all.matchAll(/__vpCountLine\(\s*'((?:\\.|[^']){2,200})'\s*,\s*'((?:\\.|[^']){2,200})'/g)) {
  used.add(unescS(m[1]));
  used.add(unescS(m[2]));
}

// language-neutral strings: no letters in any script - same read in every language
const neutral = (s) => !/[\p{L}]/u.test(s);

const missing = [...used].filter((k) => !keys.has(k) && !neutral(k)).sort();
if (missing.length) {
  console.error("FAIL: " + missing.length + " literal keys have no translation row (T() or the count helper):");
  missing.forEach((k) => console.error(" - " + JSON.stringify(k)));
  process.exit(1);
}
console.log("Round 373 translation coverage: all " + used.size + " literal keys have a translation row (" + keys.size + " rows).");

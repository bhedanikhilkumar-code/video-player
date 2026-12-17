// GUARD-BUDGET: 20 s - it reads the whole built page and its rows, which costs seconds under the sweep's parallel load (measured 2.6 s alone, reported red by the sweep at the 5 s default)
/* Round 9692 (w2): the page that ships is not the page round 373 checks.

   round373 reads index.html with the app scripts inlined, which is the page a browser assembles in the repo - and in that
   page every translation row is inline, so a missing row is a missing row and the scan sees it. The page that ships is a
   different page: the build moves the Hindi and Gujarati rows out into lang-hi.<hash>.js and lang-gu.<hash>.js, merges them
   into TR_MSG at runtime, and marks the page with meta name="vp-lang-split". A row the splitter drops is not a row that is
   missing from the source - it is a row that exists in the source, survives round373, and still reaches a reader as English,
   because T() falls back to the key. Nothing in the suite read the built page for this, so nothing could see it.

   Measured over the current build: 4,908 literal keys, 12,795 rows, zero missing in Hindi and zero in Gujarati. This keeps
   it that way. It reads dist/video-player as the browser loads it - index.html with each script the page names inlined where
   the page loads it, plus both packs converted into the rows they become - and requires a Hindi and a Gujarati row for every
   literal key the built scripts ask for.

   The build is not run here on purpose: the guard is over the artifact, so it measures what a visitor downloads. What keeps
   it from being green while blind is the tripwire below - if the built scripts ask for far fewer keys than the source page
   does, the artifact is stale and this scan would pass by having nothing to look at, which is the one failure a coverage
   scan cannot report on its own. */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist', 'video-player');
// dist/ is build output and not in git, so a checkout that has never built has nothing to read. The build is the app's
// own script and takes about three seconds; it runs here only when the artifact is absent, so an existing build (CI, or
// the one a lane just made) is read as it stands and never rewritten under a running suite.
if (!fs.existsSync(dist)) {
  try { require('node:child_process').execFileSync('node', [path.join(root, 'scripts', 'package-static.mjs')], { cwd: root, stdio: 'pipe' }); }
  catch (e) { console.error('FAIL: the built page is missing and the build failed: ' + String(e.message).slice(0, 200)); process.exit(1); }
}

// The page as the browser loads it, then both language packs turned into the rows they become.
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const inlined = html.replace(/<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*><\/script>/g, function (whole, src) {
  try { return '<script>\n' + fs.readFileSync(path.join(dist, src.replace(/^\.?\//, '')), 'utf8') + '\n</script>'; } catch (e) { return whole; }
});
const all = [...inlined.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');

const packs = {};
for (const lg of ['hi', 'gu']) {
  const file = fs.readdirSync(dist).filter((f) => f.indexOf('lang-' + lg + '.') === 0 && f.endsWith('.js'))[0];
  if (!file) { console.error('FAIL: the page ships no ' + lg + ' pack, so this scan would have nothing to check'); process.exit(1); }
  const text = fs.readFileSync(path.join(dist, file), 'utf8');
  const at = text.indexOf(').' + lg + '=');
  if (at < 0) { console.error('FAIL: ' + file + ' does not assign window.__vpLangPacks.' + lg); process.exit(1); }
  const open = text.indexOf('{', at);
  let depth = 0, end = -1;
  for (let j = open; j < text.length; j++) {
    const c = text[j];
    if (c === '"') { j++; while (j < text.length) { if (text[j] === '\\') { j += 2; continue; } if (text[j] === '"') break; j++; } continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (!depth) { end = j; break; } }
  }
  try { packs[lg] = JSON.parse(text.slice(open, end + 1)); } catch (e) { console.error('FAIL: ' + file + ' does not parse as rows: ' + e.message); process.exit(1); }
  if (Object.keys(packs[lg]).length < 5000) { console.error('FAIL: ' + file + ' carries only ' + Object.keys(packs[lg]).length + ' rows'); process.exit(1); }
}

// Rows, in every shape the built scripts write them. A row is written three ways here - `"key": ["hi", "gu"]` in an
// object literal, `TR_MSG["key"] = ["hi", "gu"]` as a bracket row, and a value that is an expression such as
// `"key": ["\u092e...".replace(...), "..."]` - and a scan that knows only the first shape reports the other two as
// missing. Measured: it named ten keys that do have rows, "Mix volume" and "Previous video" among them. So the scripts
// are unescaped first (the tree writes one key two ways, `\uD83D\uDCAC` in one place and the literal emoji in another)
// and then every place the quoted key is followed by a row is read, whatever the value's shape, and asked for the
// script its two halves are written in.
const unescD = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return null; } };
const unescS = (s) => s.replace(/\\'/g, "'");
const unescape = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (w, h) => String.fromCharCode(parseInt(h, 16)));
const text = unescape(all);
const DEV = /[\u0900-\u097F]/;
const GUJ = /[\u0A80-\u0AFF]/;
const rowFor = (key) => {
  // A key that carries a double quote in it - 'Added 1 video from "{name}" to the queue.' - is written in the source
  // single-quoted, because inside a double-quoted string that quote would have to be escaped, so searching for the raw
  // key found nothing and the row was reported missing although it is there and live (round 10723: measured in a Hindi
  // session on the shipped page, T() returned the Hindi row for both of those keys). The escaped spelling and the
  // single-quoted spelling are searched too; a row is still only accepted with its two halves in the two scripts, so
  // this sees more rows and demands nothing less.
  const forms = ['"' + key + '"'];
  const esc = key.replace(/"/g, '\\"');
  if (esc !== key) forms.push('"' + esc + '"');
  if (key.indexOf("'") < 0) forms.push("'" + key + "'");
  const found = [];
  let i = -1, which = 0;
  for (const q of forms) {
  i = text.indexOf(q);
  while (i >= 0) {
    // 40 characters is all the row opener needs. Slicing the whole tail copied about 10 MB per occurrence of every key and took
    // 8.7 of the guard's 8.7 seconds, which put it over the landing gate's budget so it was skipped on every bundle landing.
    const rest = text.slice(i + q.length, i + q.length + 40);
    const m = rest.match(/^\s*\]?\s*[:=]\s*\[/);
    if (m) {
      const open = i + q.length + m[0].length - 1;
      let depth = 0, end = -1;
      for (let j = open; j < text.length; j++) {
        const c = text[j];
        if (c === '"') { j++; while (j < text.length) { if (text[j] === '\\') { j += 2; continue; } if (text[j] === '"') break; j++; } continue; }
        if (c === '[') depth++;
        else if (c === ']') { depth--; if (!depth) { end = j; break; } }
      }
      if (end > 0) found.push(text.slice(open, end + 1));
    }
    i = text.indexOf(q, i + 1);
  }
  }
  return found;
};

// Every literal the built scripts ask T() - or the count helper - for.
const used = new Set();
for (const m of all.matchAll(/[^A-Za-z0-9_.$]T\(\s*"((?:\\.|[^"]){2,120})"\s*\)/g)) { const k = unescD(m[1]); if (k !== null) used.add(k); }
for (const m of all.matchAll(/[^A-Za-z0-9_.$]T\(\s*'((?:\\.|[^']){2,120})'\s*\)/g)) used.add(unescS(m[1]));
for (const m of all.matchAll(/__vpCountLine\(\s*"((?:\\.|[^"]){2,200})"\s*,\s*"((?:\\.|[^"]){2,200})"/g)) { const a = unescD(m[1]), b = unescD(m[2]); if (a) used.add(a); if (b) used.add(b); }
for (const m of all.matchAll(/__vpCountLine\(\s*'((?:\\.|[^']){2,200})'\s*,\s*'((?:\\.|[^']){2,200})'/g)) { used.add(unescS(m[1])); used.add(unescS(m[2])); }

// The tripwire: a stale artifact would make this scan pass by finding nothing to look at.
const sourcePage = require('./page-source.cjs')();
const sourceUsed = new Set();
for (const m of sourcePage.matchAll(/[^A-Za-z0-9_.$]T\(\s*"((?:\\.|[^"]){2,120})"\s*\)/g)) { const k = unescD(m[1]); if (k !== null) sourceUsed.add(k); }
for (const m of sourcePage.matchAll(/[^A-Za-z0-9_.$]T\(\s*'((?:\\.|[^']){2,120})'\s*\)/g)) sourceUsed.add(unescS(m[1]));
if (used.size < sourceUsed.size * 0.98) {
  console.error('FAIL: the built page asks for ' + used.size + ' literal keys but the source page asks for ' + sourceUsed.size
    + ' - the artifact is older than the code, so this scan would pass without seeing the rows that changed. Rebuild it.');
  process.exit(1);
}

const neutral = (s) => !/[\p{L}]/u.test(s);
// The two halves of a row, as written. A value that is an expression (a `.replace` call) puts more strings in the
// bracket, and a row whose two halves are the same string is the app saying the words are the same in every language -
// "YouTube", "BPM", "RMS (dBFS)" and the " of " connector are four rows written that way, and a scan that demanded
// Devanagari in every row named all four as missing when they are deliberate.
const halvesOf = (rowText) => {
  const out = [];
  for (let i = 0; i < rowText.length; i++) {
    if (rowText[i] !== '"') continue;
    let j = i + 1, str = '';
    while (j < rowText.length) {
      if (rowText[j] === '\\') { str += rowText[j] + rowText[j + 1]; j += 2; continue; }
      if (rowText[j] === '"') break;
      str += rowText[j]; j++;
    }
    out.push({ s: str, after: rowText.slice(j + 1, j + 2) });
    i = j;
  }
  return out;
};
const carries = (lg, rowText) => {
  if (!rowText) return false;
  const want = lg === 'hi' ? DEV : GUJ;
  if (want.test(rowText)) return true;
  const h = halvesOf(rowText);
  return h.length === 2 && h[0].s === h[1].s && !/[.+(]/.test(h[0].after) && !/[.+(]/.test(h[1].after);
};
const missing = { hi: [], gu: [] };
for (const key of used) {
  if (neutral(key)) continue;
  for (const lg of ['hi', 'gu']) {
    const inPack = packs[lg][key];
    // The same words in both packs is the app saying the term is the same in every language - "BPM" and "RMS (dBFS)"
    // are rows like that, and their inline entry is a null the page fills later, so neither shape looks like a row here.
    const packSame = !!inPack && packs.hi[key] === packs.gu[key];
    const packOk = !!inPack && ((lg === 'hi' ? DEV : GUJ).test(String(inPack)) || packSame);
    const inlineOk = !packOk && rowFor(key).some((r) => carries(lg, r));
    if (!packOk && !inlineOk) missing[lg].push(key);
  }
}
const bad = missing.hi.concat(missing.gu.filter((k) => missing.hi.indexOf(k) < 0));
if (bad.length) {
  console.error('FAIL: ' + bad.length + ' literal keys in the built page would reach a reader as English'
    + ' (' + missing.hi.length + ' with no Hindi row, ' + missing.gu.length + ' with no Gujarati row):');
  bad.slice(0, 20).forEach((k) => console.error(' - ' + JSON.stringify(k)));
  process.exit(1);
}
console.log('Round 9692 shipped-page coverage: all ' + used.size + ' literal keys in the built page have a Hindi and a Gujarati row'
  + ' (' + Object.keys(packs.hi).length + ' hi rows, ' + Object.keys(packs.gu).length + ' gu rows).');

// Round 10808 (worker 17): dir="auto" belongs on a name, not on a sentence.
//
// The page sets dir="auto" in 23 places so a name the person typed lays out in its own direction. That is right for a
// name and wrong for a sentence: an element whose text is "label: <name>" takes its base direction from the first strong
// character, so an RTL name at the front would turn the whole sentence around and put the label on the wrong side. This
// test holds the answer to "how many of these hold a sentence", so the next edit that puts one there fails here instead
// of on someone's screen.
//
// Two shapes are read:
//   X.dir = 'auto'      the element takes the direction of its text. Its text must be a name or a generated fallback,
//                       never a translated sentence with a name inside it.
//   dir="auto" in HTML  only a form field, where the direction of what the person is typing is the point.
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const pageSource = require('./page-source.cjs');

function bundles() {
  return pageSource.namedScripts().filter((f) => /^app-[0-9]\.[0-9a-f]+\.js$/.test(f));
}
function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

// A generated fallback name: a translated word plus an ordinal, for a video, frame or cue that has no title yet. These are
// not user text, and a number after them cannot drag anything because the label is left to right.
const FALLBACKS = [
  ['T("Video ") + item.id', 'the fallback name of a video with no title: the word and its id'],
  ["T('Saved frame {n}').replace('{n}',i+1)", 'the fallback name of a saved frame: the word and its number'],
  ["T('Cue name') + ' ' + (n + 1)", 'the fallback name of a cue with no name: the words and its number']
];

// An element in markup that holds a name and nothing else: the daily pick's title is a video title, so an automatic
// direction is exactly right for it. Listed rather than matched, because the next such element should be read by a person.
// Round 13142 (w16): the rule below said "a form field", and the header above says "a name" - so two elements that hold a
// name outside a form were red for sitting where a name sits. Both are listed here for the reason the list exists, and the
// check that follows is the one the header actually promises: no translated sentence with a value spliced into it.
const NAME_ELEMENTS = [
  ['dpTitle', 'the daily pick title holds a video title and nothing else'],
  ['lpPickName', 'the file picker status holds the chosen file name, or a count of files, and no name inside a sentence'],
  ['recoverySource346', 'the recovery card holds the source host or file name, or a sentence with no name in it']
];

function markupSites() {
  const sites = [];
  for (const file of ['index.html', ...bundles()]) {
    const src = read(file);
    const re = /<([a-z]+)([^<>]*?)dir=("auto"|'auto')/g;
    let m;
    while ((m = re.exec(src))) {
      const tagText = src.slice(m.index, src.indexOf('>', m.index));
      const id = (/\sid=["']([^"']+)["']/.exec(tagText) || [])[1] || null;
      sites.push({ file, tag: m[1], id });
    }
  }
  return sites;
}

function assignmentSites() {
  const sites = [];
  for (const file of bundles()) {
    const src = read(file);
    const re = /([A-Za-z_$][\w$]*)\s*\.dir\s*=\s*['"]auto['"]/g;
    let m;
    while ((m = re.exec(src))) {
      const v = m[1];
      const window = src.slice(m.index + m[0].length, m.index + m[0].length + 2500);
      const t = new RegExp(v.replace(/\$/g, '\\$') + '\\.textContent\\s*=\\s*([^;]{0,200});').exec(window);
      sites.push({ file, var: v, text: t ? t[1].trim() : null });
    }
  }
  return sites;
}

const assignments = assignmentSites();
assert.ok(assignments.length > 0, 'the scan found the page\'s dir="auto" elements; it found none, so it is reading the wrong files: ' + bundles().join(' '));

const sentenceLike = [];
for (const s of assignments) {
  if (s.text === null) continue;                      // an input or a field: it takes text, it does not hold a sentence
  if (!/\bT\(/.test(s.text)) continue;                // a plain name from the data
  if (FALLBACKS.some(([expr]) => s.text.includes(expr))) continue;
  sentenceLike.push(s);
}
assert.deepEqual(sentenceLike.map((s) => s.file + ' ' + s.var + ' -> ' + s.text), [],
  'a dir="auto" element holds a translated sentence rather than a name, so an RTL name inside it would turn the whole ' +
  'sentence around; give the sentence its own direction and keep the name in an isolate, or add the site here with why ' +
  'it is a name');

// Round 13142 (w16): what the header promises, for the elements this guard has just called name holders - that each of them
// is really filled with a name. A translated sentence joined to a value cannot be told from a sentence joined to a name
// without reading the value, so the rule is the narrow one the app actually keeps: at least one writer of each listed
// element must put something other than a bare translated sentence into it.
function writersFor(id) {
  const out = [];
  const esc = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const file of bundles()) {
    const src = read(file);
    const vars = [];
    const bind = new RegExp('([A-Za-z_$][\\w$]*)\\s*=\\s*\\$\\(\\s*[\"\']' + esc + '[\"\']\\s*\\)', 'g');
    let b;
    while ((b = bind.exec(src))) vars.push(b[1]);
    for (const t of vars.concat(['\\$\\(\\s*[\"\']' + esc + '[\"\']\\s*\\)'])) {
      const w = new RegExp(t + '\\.textContent\\s*=\\s*([^;]{0,400});', 'g');
      let m;
      while ((m = w.exec(src))) out.push({ file, expr: m[1].trim() });
    }
  }
  return out;
}
const bareSentence = [];
for (const [id, why] of NAME_ELEMENTS) {
  const writers = writersFor(id);
  const named = writers.some((w) => !/^T\(/.test(w.expr));
  if (!named) bareSentence.push(id + ' (' + why + ') -> ' + JSON.stringify(writers.map((w) => w.expr.slice(0, 80))));
}
assert.deepEqual(bareSentence, [],
  'an element listed here as holding a name is filled by nothing but a bare translated sentence, so the listing is out of ' +
  'date or the sentence belongs somewhere with its own direction: ' + bareSentence.join(' | '));

const bad = markupSites().filter((s) => !['input', 'textarea', 'select'].includes(s.tag) && !NAME_ELEMENTS.some(([id]) => s.id === id));
assert.deepEqual(bad.map((s) => s.file + ' <' + s.tag + (s.id ? ' id=' + s.id : '') + ' dir="auto">'), [],
  'dir="auto" is written on markup that is not a form field, where it sets a sentence\'s direction from its first strong ' +
  'character rather than the direction of what someone is typing');

console.log('PASS ' + assignments.length + ' dir="auto" element(s) hold a name or a generated fallback, and ' +
  markupSites().length + ' markup site(s) are form fields or hold a name');

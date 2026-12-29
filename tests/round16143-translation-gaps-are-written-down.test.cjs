// GUARD-BUDGET: 60 s
// Round 16143 (w4): the translation-gap list names every sentence the app can show with no Hindi or Gujarati row.
// The list is a survey of the bundle, so it is recomputed here: a sentence added to T() without a table row has to appear
// on the page, and the page's count has to match, or a Hindi or Gujarati reader is the one who finds out.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
console.log('tree ' + root);

let bundle = '';
for (const f of fs.readdirSync(root).filter((n) => /^app-.*\.js$/.test(n))) bundle += fs.readFileSync(path.join(root, f), 'utf8');

const ENTRY = /"((?:[^"\\]|\\.){3,200})"\s*:\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const USED = /\bT\(\s*"((?:[^"\\]|\\.){2,200})"/g;
const unq = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } };
const table = new Set();
for (const m of bundle.matchAll(ENTRY)) table.add(unq(m[1]));
const used = new Set();
for (const m of bundle.matchAll(USED)) used.add(unq(m[1]));
const missing = [...used].filter((s) => !table.has(s) && s.trim() && s.trim() !== '...').sort();

function problems(doc, list) {
  const out = [];
  if (!doc) return ['the list is missing'];
  if (!doc.includes('| passed to T() with no table row (shown in English) | ' + list.length + ' |')) {
    out.push('the count line does not say ' + list.length);
  }
  for (const s of list) if (!doc.includes('- `' + s.replace(/`/g, "'") + '`')) out.push('the list does not name: ' + s.slice(0, 60));
  return out;
}

// the accept case: a list built from the survey has to pass, so a green run is not a checker that refuses everything
{
  const ok = ['| passed to T() with no table row (shown in English) | 1 |', '- `Could not play`'].join('\n');
  assert.deepEqual(problems(ok, ['Could not play']), [], 'the checker accepts a list that is right');
}

const docPath = path.join(root, 'docs/lane-notes/translation-gaps.md');
const doc = fs.existsSync(docPath) ? fs.readFileSync(docPath, 'utf8') : '';
const found = problems(doc, missing);
assert.deepEqual(found, [], 'the translation-gap list is in step with the bundle: ' + JSON.stringify(found.slice(0, 6)));
console.log('PASS the translation-gap list names all ' + missing.length + ' sentences shown in English, and its count matches');

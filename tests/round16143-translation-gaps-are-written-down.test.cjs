// GUARD-BUDGET: 120 s
// Round 16143 (w4), repaired by 16189: the gap page is measured the way the app writes rows.
// The first version of this guard only read the object literal, so every row written as TR_MSG["k"] = [...] or
// inside an Object.assign(TR_MSG, {...}) block looked absent - it reported 78 sentences missing while the page
// (measured with all three shapes) said 0. A guard that overstates the gap is as wrong as one that hides it.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
console.log('tree ' + root);

// the page as the coverage rule reads it: index.html with every script it loads inlined where it loads it
const bundle = require('./page-source.cjs')(root);

const unq = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } };

const table = new Set(require('./translation-rows.cjs')(root));


const used = new Set();
for (const m of bundle.matchAll(/\bT\(\s*"((?:[^"\\]|\\.){2,200})"/g)) used.add(unq(m[1]));
const missing = [...used].filter((s) => !table.has(s) && s.trim() && s.trim() !== '...').sort();

function problems(doc, list, rows) {
  const out = [];
  if (!doc) return ['the page is missing'];
  if (!doc.includes('| passed to T() with no table row (shown in English) | ' + list.length + ' |')) out.push('the count line does not say ' + list.length);
  if (!doc.includes('| sentences in the table | ' + rows + ' |')) out.push('the table count does not say ' + rows);
  for (const s of list) if (!doc.includes('- `' + s.replace(/`/g, "'") + '`')) out.push('the list does not name: ' + s.slice(0, 50));
  return out;
}

// the accept case: a page built from the measurement passes, so a green run is not a checker that refuses everything
assert.deepEqual(problems('| sentences in the table | 3 |\n| passed to T() with no table row (shown in English) | 1 |\n- `Could not play`', ['Could not play'], 3), [], 'the checker accepts a page that matches');

const docPath = path.join(root, 'docs/lane-notes/translation-gaps.md');
const doc = fs.existsSync(docPath) ? fs.readFileSync(docPath, 'utf8') : '';
const found = problems(doc, missing, table.size);
assert.deepEqual(found, [], 'the translation-gap page is in step with the bundle: ' + JSON.stringify(found.slice(0, 6)));
console.log('PASS the gap page says ' + table.size + ' rows and ' + missing.length + ' sentence(s) still in English, measured across all three row shapes');

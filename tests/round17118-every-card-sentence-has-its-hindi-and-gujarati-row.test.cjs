// GUARD-BUDGET: 30 s - it reads the bundles as text, boots nothing.
// Round 17118 (w5), from the w2 red list: four sentences the card can show had no Hindi and no Gujarati row - private_video,
// age_restricted and live_stream, which round 16030 split out of extract_failed, and server_error. Round 14118 drives every
// code through the card in Hindi and named them; this is the static half, so the gap is caught by reading the tables rather
// than by a browser run. VP_GUARD_ROOT points it at another tree, which is how it was shown red on the tip.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.env.VP_GUARD_ROOT || path.resolve(__dirname, '..');
const files = fs.readdirSync(ROOT).filter((f) => /^app-\d+\.[a-f0-9]+\.js$/.test(f));
assert.ok(files.length > 0, 'the bundles are in this tree: ' + files.join(', '));
const sources = files.map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'));

const errBundle = sources.find((s) => s.includes('var ERR = {'));
assert.ok(errBundle, 'one bundle carries the card\'s ERR table');
const start = errBundle.indexOf('var ERR = {');
const table = errBundle.slice(start, errBundle.indexOf('\n  };', start));
const entries = [...table.matchAll(/^\s*([a-z_]+):\s*"((?:[^"\\]|\\.)*)"/gm)].map((m) => [m[1], m[2]]);
assert.ok(entries.length >= 20, 'the ERR table was read (' + entries.length + ' codes)');

const DEVANAGARI = /[\u0900-\u097F]/;
const GUJARATI = /[\u0A80-\u0AFF]/;
const missing = [];
for (const [code, sentence] of entries) {
  // The dictionary is written two ways - TR_MSG["sentence"] = [...] and "sentence": [...], - so both are read.
  const lit = JSON.stringify(sentence);
  const forms = [lit + ': [', 'TR_MSG[' + lit + '] = ['];
  let dict = null, at = -1;
  for (const form of forms) {
    const found = sources.find((s) => s.includes(form));
    if (found) { dict = found; at = found.indexOf(form) + form.length; break; }
  }
  if (!dict) { missing.push(code + ' (no row)'); continue; }
  const row = dict.slice(at, dict.indexOf(']', at));
  if (!DEVANAGARI.test(row)) missing.push(code + ' (no Hindi)');
  else if (!GUJARATI.test(row)) missing.push(code + ' (no Gujarati)');
}
assert.deepEqual(missing, [], 'every sentence the card can show has its Hindi and its Gujarati row: ' + missing.join('; '));
console.log('PASS every-card-sentence-has-its-hindi-and-gujarati-row: ' + entries.length + ' card sentences, each with a Hindi and a Gujarati row');

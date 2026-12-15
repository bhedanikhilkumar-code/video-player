// The translation table carries this label in Hindi and Gujarati. Round 9127: this file used to pin the exact
// words, so a retranslation turned it red while the label was still translated - twenty-five files were red on main
// for that reason. The property is the shape: the key is there, it carries two strings, each is written in its own
// script, and they are not the same string twice. The words themselves belong to whoever owns the copy.
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const key = "Volume three quarters button";
const esc = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hit = new RegExp('"' + esc + '":\\s*\\[([^\\]]*)\\]').exec(src);
assert.ok(hit, 'the translation table has a row for "' + key + '"');

let pair = null;
try { pair = JSON.parse('[' + hit[1] + ']'); } catch (e) { pair = null; }
assert.ok(Array.isArray(pair) && pair.length === 2, 'and it carries two names, not ' + JSON.stringify(hit[1]));

const [hi, gu] = pair;
assert.ok(typeof hi === 'string' && hi.trim() && typeof gu === 'string' && gu.trim(), 'both names are non-empty (' + JSON.stringify(pair) + ')');
assert.ok(/[\u0900-\u097F]/.test(hi), 'the Hindi name is written in Devanagari (' + JSON.stringify(hi) + ')');
assert.ok(/[\u0A80-\u0AFF]/.test(gu), 'the Gujarati name is written in Gujarati script (' + JSON.stringify(gu) + ')');
assert.notEqual(hi, gu, 'and the two languages are not the same string (' + JSON.stringify(pair) + ')');

console.log('PASS "' + key + '" carries Hindi and Gujarati names: ' + JSON.stringify(pair));

#!/usr/bin/env node
// Round 8197: one English key, one translation.
//
// The page keeps translation rows in more than one table: TR_MSG (read by T())
// and the per-scope `var TR` tables read by their own t(). A key can therefore
// appear twice, and when the two rows disagree the same control is called two
// different things depending on which scope drew it. Round 8197 found exactly
// that for "Undo": "पूर्ववत करें" / "પૂર્વવત કરો" in one table against
// "पहले जैसा करें" / "પાછું લાવો" in the other, where the house wording is the
// second (18 uses of પાછું લાવો against 4 of પૂર્વવત) and the two sentences that
// quote the Undo label already use it.
//
// The rule needs no list of keys: every row in the file is read, and a key may
// not carry two different translations.
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const decode = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

const ROW = /"((?:[^"\\]|\\.){1,300})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const seen = new Map();
const conflicts = [];
let m;
let count = 0;
while ((m = ROW.exec(html))) {
  count++;
  const key = decode(m[1]);
  const value = decode(m[2]) + '\u0000' + decode(m[3]);
  const prior = seen.get(key);
  if (prior === undefined) { seen.set(key, value); continue; }
  if (prior === value) continue;
  const [hi, gu] = value.split('\u0000');
  conflicts.push(key + ' has two translations, second is ' + hi + ' / ' + gu);
}

assert.deepStrictEqual(conflicts, [], 'an English key carried two different translations');
console.log('Round 8197: ' + count + ' rows read; every English key carries one translation');

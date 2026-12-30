// Round 14106 (downloader): the finder's link-panel sentences are translated.
//
// Round 14066 put six entries in the finder for the link panel. Two of those sentences already had rows in the dictionary; the other
// four did not, and tests/round468-tr-names said so as soon as the sweep reached it. A finder entry that answers in English only is
// half an entry for a person reading the app in Hindi or Gujarati.
//
// The names are read out of FEATS in the page the app serves, by the control each one lands on, so this cannot go stale the way a
// hand-written list of names would: change an entry's sentence and the guard follows it, remove the entry and the guard says the
// link panel lost its finder row.
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = require('./page-source.cjs')(root);

const CONTROLS = ['#loadBtn', '#queueBtn', '#pasteLinkBtn', '#clearLinkBtn', '#cleanLinkBtn', '#dlHandoffBtn'];

for (const sel of CONTROLS) {
  const row = src.match(new RegExp('\\["([^"]+)",\\s*"[^"]*",\\s*"' + sel + '"\\]'));
  assert.ok(row, sel + ' is named by a finder entry');
  const sentence = row[1];
  // The dictionary is written two ways in the page: a TR_MSG["sentence"] = [...] row, and a "sentence": [...] entry
  // inside an Object.assign(TR_MSG, {...}) block. A sentence is translated if either form carries it.
  const key = sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tr = src.match(new RegExp('TR_MSG\\["' + key + '"\\]\\s*=\\s*\\[([^\\]]*)\\]'))
    || src.match(new RegExp('"' + key + '"\\s*:\\s*\\[([^\\]]*)\\]'));
  assert.ok(tr, 'the finder sentence "' + sentence + '" has a translation row');
  const parts = tr[1].split(/"\s*,\s*"/).map((s) => s.replace(/^"|"$/g, ''));
  assert.equal(parts.length, 2, 'the row for "' + sentence + '" carries Hindi and Gujarati');
  assert.ok(/[\u0900-\u097F]/.test(parts[0]), 'the Hindi row for "' + sentence + '" is Hindi');
  assert.ok(/[\u0A80-\u0AFF]/.test(parts[1]), 'the Gujarati row for "' + sentence + '" is Gujarati');
}

console.log('ok - every link-panel finder sentence answers in Hindi and Gujarati, read from the finder itself');

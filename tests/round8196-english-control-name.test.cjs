#!/usr/bin/env node
// Round 8196: a Hindi or Gujarati sentence must not name a control in English
// when the control itself is translated.
//
// The rule is cross-row and needs no list of names: for every translation row,
// take each Latin run in the Hindi and Gujarati values and ask whether that run
// is itself the English key of another row that has translations. If it is, the
// sentence points at a control by a name the reader cannot find on screen - the
// control shows the translated label. One allowlist entry, "RMS (dBFS)", which
// is a unit rather than a control and is meant to stay in Latin script.
//
// Round 8196 found six rows this way: four that said "Media queue recovery" and
// two that said "Peak softener", while the cards themselves show
// "મીડિયા કતારની રિકવરી" / "मीडिया कतार की रिकवरी" and "તીવ્ર અવાજ નરમ કરો" /
// "तेज़ ध्वनि नरम करें".
const fs = require('fs');
const path = require('path');

const html = require('./page-source.cjs')();
const decode = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

const ROW = /"((?:[^"\\]|\\.){3,300})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const rows = [];
let m;
while ((m = ROW.exec(html))) rows.push({ key: decode(m[1]), hi: decode(m[2]), gu: decode(m[3]) });

const ALLOW = new Set(['RMS (dBFS)']);
const keys = new Set(rows.filter((r) => r.key.includes(' ')).map((r) => r.key));
const LATIN = /[A-Za-z][A-Za-z0-9 ()+\-]{2,60}/g;

const hits = [];
for (const r of rows) {
  for (const [lang, value] of [['HI', r.hi], ['GU', r.gu]]) {
    let run;
    LATIN.lastIndex = 0;
    while ((run = LATIN.exec(value))) {
      const phrase = run[0].trim();
      if (phrase === r.key || ALLOW.has(phrase)) continue;
      if (!keys.has(phrase)) continue;
      hits.push(lang + ' names the control "' + phrase + '" in English: ' + r.key.slice(0, 80));
    }
  }
}

const assert = require('assert');
assert.deepStrictEqual(hits, [], 'translated sentences naming a translated control in English');
console.log('Round 8196: ' + rows.length + ' rows read; no Hindi or Gujarati sentence names a translated control in English');

// Round 13446 (w17), from the control-label sweep: this guard was RED on main at aabd247d on one row - the hint that
// sends a reader to the collection editor named that button as "Edit collection" in Hindi and in Gujarati while the
// button shows "संग्रह बदलें" / "સંગ્રહ બદલો". Round 13446 fixed the row and it is green here. The sweep also found
// five rows this guard cannot see, because a translated synonym is not a Latin key: प्ले for चलाएं, अगला for आगे,
// पिछला for पीछे. Those are the class guard's own round, not this one.

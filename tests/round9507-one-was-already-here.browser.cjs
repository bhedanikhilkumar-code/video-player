// Round 9507 (w2): a count of one printed a plural verb - "1 were already here".
//
// The line after importing a list reads "{n} were already here" and is built by putting the count in front of a fixed
// tail, so at exactly one duplicate it said "1 were already here". The verb has to follow the count, not the tail, so
// there is a singular line now and the call site picks it.
//
// The other two counts that looked wrong in the scan were not: the subtitle offset always carries one decimal
// ("1.0 seconds", which is right), and the count-in chips only offer 0, 2 and 4 beats, so "1 beats" cannot be reached.
// Both were checked against their call sites rather than their key names, and both were left alone.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  // The call site is the authority: it must choose on the count, not just carry a second string.
  const site = /out\.already === 1 \? T\("1 was already here"\) : T\("\{n\} were already here"\)\.replace\("\{n\}", out\.already\)/.test(SRC);
  assert.ok(site, 'the line after an import picks the singular when exactly one was already there');
  for (const [lang, singular] of [['en', '1 was already here'], ['hi', '1 पहले से मौजूद था'], ['gu', '1 પહેલેથી હાજર હતું']]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(300);
    const got = await p.evaluate(() => ({
      one: window.T('1 was already here'),
      many: window.T('{n} were already here').replace('{n}', '2'),
      oneAtOne: window.T('{n} were already here').replace('{n}', '1'),
    }));
    // The disagreement this round is about: the plural line carried the verb "were" at one.
    assert.notEqual(got.one, got.oneAtOne, lang + ': one duplicate has its own line, not the plural one (' + got.one + ')');
    assert.ok(got.one.indexOf(singular) >= 0, lang + ': it reads "' + singular + '" (' + got.one + ')');
    assert.notEqual(got.one, got.many, lang + ': and it differs from the line used for several');
  }
  assert.deepEqual(errors, []);
  console.log('PASS a single duplicate says "1 was already here", in all three languages');
}).catch((e) => { console.error(e); process.exitCode = 1; });

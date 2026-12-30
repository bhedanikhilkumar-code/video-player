// Round 9470 (w2): seven rows of alternative chips in the sound workbench
//
// THE RULE, so the next sweep of this reaches the same answer. A row of chips is a choice set - and needs a group
// name - when its chips are mutually exclusive alternatives for one stored value. Mechanically that is: two or
// more chips carry aria-pressed AND exactly one of them is true at rest. A row of unrelated action chips fails
// that test in one of two ways: its chips have no aria-pressed at all (Search, Install app, Stop scanning), or
// several can be true at once because each toggles something of its own (Simple mode and Car mode, Shuffle and
// Repeat, Mute and Loop and Play). Those rows are not choices for one setting, and naming them as a group would
// tell a screen-reader user they are picking between things they can actually have together. That is why the
// sweep of 42 pressed-chip rows produced seven here and not thirty-three.
// - low-cut, high-cut, the mains notch,
// crossfeed, channel offset, polarity and band audition - read as "Low-cut off, 20 Hz low-cut, 80 Hz low-cut" with
// nothing saying they are alternatives for one setting. The card's own summary is that name, so each row is a
// group labelled by it, the way round 5984 did for the subtitle position row. The label follows the language
// because it points at the summary, which the cards already translate.
const path = require('node:path'); // Round 9453: fixture paths are built from this directory
const assert = require('node:assert/strict');

const ROWS = { lowCut557: 'lcChoices557', highCut562: 'hcChoices562', notch561: 'ntChoices561', crossfeed554: 'cfChoices554',
  channelOffset567: 'coChoices567', polarity559: 'plrChoices559', bandAudition570: 'baChoices570' };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.locator('#lpFile').setInputFiles(path.resolve(__dirname, 'round9192-dark-frame.mp4'));
    await p.waitForFunction(() => lpVideo.readyState >= 2);
    await p.waitForTimeout(600);

    const found = await p.evaluate((rows) => Object.keys(rows).map((card) => {
      const row = document.getElementById(rows[card]);
      const lb = row ? row.getAttribute('aria-labelledby') : null;
      const lab = lb ? document.getElementById(lb) : null;
      const chips = row ? [...row.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0) : [];
      return { card: card, role: row ? row.getAttribute('role') : null, name: lab ? lab.textContent.trim() : null, chips: chips.length,
        pressed: chips.filter((b) => b.getAttribute('aria-pressed') === 'true').length };
    }), ROWS);

    found.forEach((f) => {
      assert.equal(f.role, 'group', lang + ': ' + f.card + '\'s choice row is a group (' + f.role + ')');
      assert.ok(f.name, lang + ': ' + f.card + '\'s row is named by the card\'s summary');
      assert.ok(f.chips >= 2, lang + ': ' + f.card + '\'s row still holds its chips (' + f.chips + ')');
      // The rule above, checked on the row itself: a choice set has exactly one chip chosen at rest. A row that
      // drifts into several-at-once is no longer a choice set and should leave this list rather than keep a name
      // that says it is.
      assert.equal(f.pressed, 1, lang + ': ' + f.card + ' has exactly one chip chosen, which is what makes it a choice set (' + f.pressed + ')');
    });
    const names = found.map((f) => f.name);
    assert.equal(new Set(names).size, names.length, lang + ': each row has its own name (' + JSON.stringify(names) + ')');
    if (lang !== 'en') assert.ok(names.every((n) => !/^[A-Za-z]/.test(n)), lang + ': the names are in this language (' + JSON.stringify(names) + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the sound workbench choice rows are named groups, in English, Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });

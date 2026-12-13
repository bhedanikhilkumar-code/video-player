// Round 9470 (w2): seven rows of alternative chips in the sound workbench - low-cut, high-cut, the mains notch,
// crossfeed, channel offset, polarity and band audition - read as "Low-cut off, 20 Hz low-cut, 80 Hz low-cut" with
// nothing saying they are alternatives for one setting. The card's own summary is that name, so each row is a
// group labelled by it, the way round 5984 did for the subtitle position row. The label follows the language
// because it points at the summary, which the cards already translate.
const assert = require('node:assert/strict');

const ROWS = { lowCut557: 'lcChoices557', highCut562: 'hcChoices562', notch561: 'ntChoices561', crossfeed554: 'cfChoices554',
  channelOffset567: 'coChoices567', polarity559: 'plrChoices559', bandAudition570: 'baChoices570' };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.locator('#lpFile').setInputFiles('/tmp/vp2/tests/round9192-dark-frame.mp4');
    await p.waitForFunction(() => lpVideo.readyState >= 2);
    await p.waitForTimeout(600);

    const found = await p.evaluate((rows) => Object.keys(rows).map((card) => {
      const row = document.getElementById(rows[card]);
      const lb = row ? row.getAttribute('aria-labelledby') : null;
      const lab = lb ? document.getElementById(lb) : null;
      const chips = row ? [...row.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0) : [];
      return { card: card, role: row ? row.getAttribute('role') : null, name: lab ? lab.textContent.trim() : null, chips: chips.length };
    }), ROWS);

    found.forEach((f) => {
      assert.equal(f.role, 'group', lang + ': ' + f.card + '\'s choice row is a group (' + f.role + ')');
      assert.ok(f.name, lang + ': ' + f.card + '\'s row is named by the card\'s summary');
      assert.ok(f.chips >= 2, lang + ': ' + f.card + '\'s row still holds its chips (' + f.chips + ')');
    });
    const names = found.map((f) => f.name);
    assert.equal(new Set(names).size, names.length, lang + ': each row has its own name (' + JSON.stringify(names) + ')');
    if (lang !== 'en') assert.ok(names.every((n) => !/^[A-Za-z]/.test(n)), lang + ': the names are in this language (' + JSON.stringify(names) + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the sound workbench choice rows are named groups, in English, Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });

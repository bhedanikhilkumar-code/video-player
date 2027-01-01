// Round 9472 (w2): four more choice rows, outside the sound workbench, had the same fault as round 9470's seven.
//
// The rule from round 9470 is unchanged: a row of chips is a choice set - and needs a group name - when its chips
// are mutually exclusive alternatives for one stored value (two or more chips with aria-pressed, exactly one true
// at rest). Applied to the rows a sweep of the app turned up, these four qualify and each already has a label of
// its own, so the name points at that label rather than adding a new string:
//   #goalChips    - the daily goal chips, named by #goalLab  ("Daily goal:")
//   #wgoalChips   - the weekly goal chips, named by #wgoalLab ("Weekly goal:")
//   #lpEqPresets  - the equalizer preset chips, under the "Equalizer" heading #lpEqH
// Because every name is the label element itself, it follows the language for free.
const path = require('node:path'); // Round 9453: fixture paths are built from this directory
const assert = require('node:assert/strict');

// The voice pitch row is not in this list: its chips span is already a named group, so naming the row too made a
// screen reader say "Voice pitch, Voice pitch". Round 9473 removed that and checks the pitch set is named once.
const ROWS = ['goalChips', 'wgoalChips', 'lpEqPresets'];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.locator('#lpFile').setInputFiles(path.resolve(__dirname, 'round9192-dark-frame.mp4'));
    await p.waitForFunction(() => lpVideo.readyState >= 2);
    await p.waitForTimeout(600);

    const found = await p.evaluate((ids) => ids.map((id) => {
      const row = document.getElementById(id);
      const lb = row ? row.getAttribute('aria-labelledby') : null;
      const lab = lb ? document.getElementById(lb) : null;
      const chips = row ? [...row.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0) : [];
      return { id, role: row ? row.getAttribute('role') : null, name: lab ? lab.textContent.trim() : null, chips: chips.length,
        pressed: chips.filter((b) => b.getAttribute('aria-pressed') === 'true').length };
    }), ROWS);

    found.forEach((f) => {
      assert.equal(f.role, 'group', lang + ': ' + f.id + ' is a group (' + f.role + ')');
      assert.ok(f.name, lang + ': ' + f.id + ' is named by its own label');
      assert.ok(f.chips >= 2, lang + ': ' + f.id + ' still holds its chips (' + f.chips + ')');
      assert.equal(f.pressed, 1, lang + ': ' + f.id + ' has exactly one chip chosen, which is what makes it a choice set (' + f.pressed + ')');
    });
    const names = found.map((f) => f.name);
    assert.equal(new Set(names).size, names.length, lang + ': each row has its own name (' + JSON.stringify(names) + ')');
    if (lang !== 'en') assert.ok(names.every((n) => !/^[A-Za-z]/.test(n)), lang + ': the names are in this language (' + JSON.stringify(names) + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the goal and equalizer preset choice rows are named groups, in English, Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });

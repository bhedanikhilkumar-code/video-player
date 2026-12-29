// Round 9670 (w2): the caption card's chips carry their state in their own words - "CC off", "Captions: normal",
// "Own subtitle size: Medium" - and a chip whose words do not follow the state is the same defect this lane has
// fixed four times in other places (a label promising the opposite of what the pick does). Checked by hand in
// four states and clean, so it is pinned here: each chip's visible words and its aria-pressed change together,
// in English and in Hindi, where the words are translated and a stale suffix would show.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });

  const read = (id) => p.evaluate((i) => {
    const b = document.getElementById(i);
    if (!b) return null;
    return { text: (b.textContent || '').replace(/\s+/g, ' ').trim(), pressed: b.getAttribute('aria-pressed') };
  }, id);
  const click = (id) => p.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, id);

  // Each chip is clicked once and has to say something different, and its pressed state has to move with it.
  const CHIPS = ['ccBtn', 'ccMuteBtn', 'ccSizeBtn307', 'subSizeBtn329'];

  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => {
      const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      s.lang = l; s.langPick360 = true; s.cc = false; s.ccMute = false; s.ccSize307 = 0; s.subSize329 = 1;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
    }, lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
    await p.waitForTimeout(300);

    const carried = [];
    for (const id of CHIPS) {
      const before = await read(id);
      if (before.pressed !== null) carried.push(id);
      assert.ok(before, lang + ': ' + id + ' is on the page');
      assert.ok(before.text.length > 0, lang + ': ' + id + ' has words (' + JSON.stringify(before.text) + ')');
      await click(id);
      await p.waitForTimeout(350);
      const after = await read(id);
      assert.notEqual(after.text, before.text, lang + ': ' + id + ' says its new state (' + JSON.stringify(before.text) + ' -> ' + JSON.stringify(after.text) + ')');
      if (before.pressed !== null) {
        assert.notEqual(after.pressed, before.pressed, lang + ': ' + id + ' moves aria-pressed with its words (' + before.pressed + ' -> ' + after.pressed + ')');
      }
      await click(id); // back to where it was
      await p.waitForTimeout(250);
    }
    // Counted across the loop, not per chip: a chip that carries no aria-pressed skips its own state assertion,
    // so the state half of this guard disappears silently if the app stops putting aria-pressed on the toggles.
    assert.ok(carried.length >= 3, lang + ': at least three caption chips carry aria-pressed, so the state half of this '
      + 'guard cannot vanish - carried ' + JSON.stringify(carried));
  }

  assert.deepEqual(errors, []);
  console.log('PASS every caption chip says its own state, in English and Hindi, and aria-pressed moves with it');
}).catch((e) => { console.error(e); process.exitCode = 1; });

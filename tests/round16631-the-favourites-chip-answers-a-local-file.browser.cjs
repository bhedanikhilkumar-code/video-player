// Round 16620 (lane w27, library favourites): the favourites chip answers a local file.
//
// Measured on 44c0ea6f5 with a 12 second clip loaded through the file picker: the "Add to favourites" chip is drawn and
// enabled, and pressing it writes nothing to the library and says nothing at all - no message, no state change, no
// toast. The Watch later chip beside it answers the same press.
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const input = await p.$('#lpFile');
  assert.equal(!!input, true, 'the file picker is there');
  await input.setInputFiles(path.join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForTimeout(2500);

  const chip = await p.evaluate(() => {
    const drawn = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const b = document.getElementById('favBtn');
    return { drawn: drawn(b), txt: b ? (b.textContent || '').trim().slice(0, 26) : '' };
  });
  console.log('the chip: ' + JSON.stringify(chip));
  assert.equal(chip.drawn, true, 'the favourites chip is drawn: ' + JSON.stringify(chip));

  const pressed = await p.evaluate(() => { const b = document.getElementById('favBtn'); if (!b) return false; b.click(); return true; });
  assert.equal(pressed, true, 'and it can be pressed');
  await p.waitForTimeout(1200);

  const after = await p.evaluate(() => {
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const favs = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs) || [];
    return { msg: txt(document.getElementById('shareMsg')), favsCount: favs.length };
  });
  console.log('after the press: ' + JSON.stringify(after));
  assert.equal(after.msg.length > 0, true, 'the press is answered, not silent: ' + JSON.stringify(after.msg));
  assert.match(after.msg, /local file/i, 'and the answer names the reason: ' + JSON.stringify(after.msg));
  assert.equal(after.favsCount, 0, 'nothing is claimed as saved: ' + JSON.stringify(after.favsCount));
});

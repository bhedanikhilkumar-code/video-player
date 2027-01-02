// Round 14268 (queue lane): the m / f / r keys and the voice-search key v, measured on 2026-12-25 and pinned so no lane can
// quietly break the qualifier. Nothing in the page changes: every case below was measured true first.
//   - with nothing open, m, f, r and v change nothing at all;
//   - with a local FILE playing, m flips mute, f turns full screen on, r turns loop on, and v stays quiet (the sheet gives v
//     to a link open, not to a file).
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14641: the /tmp fixture this guard names, written if missing
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'AAAAAAAAAAA', title: 'Queue A' }], fav: [], later: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const state = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const t = document.getElementById('vpToast');
    return {
      muted: v ? v.muted : null,
      loop: v ? v.loop : null,
      fullscreen: !!document.fullscreenElement,
      toast: (t && t.classList.contains('show')) ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
      focus: (document.activeElement || {}).id || ''
    };
  });
  const press = async (k, wait) => {
    await p.evaluate(() => document.body.focus());
    await p.keyboard.press(k);
    await p.waitForTimeout(wait || 800);
    return state();
  };

  // A. nothing open at all
  let before = await state();
  assert.equal(before.fullscreen, false, 'the page starts out of full screen');
  for (const k of ['m', 'f', 'r', 'v']) {
    const s = await press(k);
    assert.deepEqual({ muted: s.muted, loop: s.loop, fullscreen: s.fullscreen }, { muted: before.muted, loop: before.loop, fullscreen: before.fullscreen },
      k + ' with nothing open changes nothing');
    assert.equal(s.toast, before.toast, k + ' with nothing open says nothing new');
  }

  // B. a local file playing
  await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
  await p.evaluate(() => { const el = document.getElementById('lpFile'); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = false; try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(500);

  let s = await press('v');
  assert.equal(s.muted, true, 'v with a file open does not touch the sound, because the sheet gives v to a link open');
  assert.equal(s.fullscreen, false, 'v with a file open does not change the screen');
  assert.equal(s.loop, false, 'v with a file open does not touch loop');

  s = await press('m');
  assert.equal(s.muted, false, 'm with a file open unmutes a muted file');
  s = await press('f');
  assert.equal(s.fullscreen, true, 'f with a file open turns full screen on');
  s = await press('r');
  assert.equal(s.loop, true, 'r with a file open turns loop on');

  console.log('round14268: m, f and r still act on the file player, and v still waits for a link');
});

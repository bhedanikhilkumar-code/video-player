// Round 16628 (lane w27, library share row): the park chip answers a local file.
//
// Measured on cb8323cdd with a 12 second clip loaded through the file picker, the player showing it and the chip drawn:
//
//   "🅿 Park this video"      the note says "Load a video first." - a request for a video already on screen
//   "✔ Mark as watched"      the note says "This needs a saved video, not a file opened from this device."
//
// Two chips in the same row, the same press, two different answers about the same screen. The guard pins both chips'
// words and that the store stays honest: a local file cannot be parked, so nothing is claimed as parked.
const assert = require('node:assert/strict');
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

  // The note the app writes on screen. One line, one host: #vpToast while it shows, .vp-toast-text3391 for the words.
  const readNote = () => p.evaluate(() => {
    const host = document.getElementById('vpToast');
    if (!host || !host.classList.contains('show')) return '';
    const t = host.querySelector('.vp-toast-text3391');
    return (t ? (t.innerText || t.textContent || '') : '').replace(/\s+/g, ' ').trim();
  });
  const waitClear = async () => {
    for (let k = 0; k < 30; k++) { if (!(await readNote())) return true; await p.waitForTimeout(200); }
    return false;
  };
  const press = async (id) => {
    const cleared = await waitClear();
    assert.equal(cleared, true, 'the last note cleared the line before the next press (' + id + ')');
    const drawn = await p.evaluate((i) => {
      const b = document.getElementById(i);
      if (!b) return { there: false, drawn: false, txt: '' };
      const r = b.getBoundingClientRect();
      return { there: true, drawn: r.width > 0 && r.height > 0, txt: (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 26) };
    }, id);
    assert.equal(drawn.there, true, 'the chip ' + id + ' is on the page');
    assert.equal(drawn.drawn, true, 'the chip ' + id + ' is drawn and pressable: ' + JSON.stringify(drawn));
    await p.evaluate((i) => { document.getElementById(i).click(); }, id);
    let note = '';
    for (let k = 0; k < 16; k++) { note = await readNote(); if (note) break; await p.waitForTimeout(200); }
    return { chip: drawn.txt, note };
  };
  const store = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const arch = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]');
    return {
      later: (lib.later || []).length,
      hist: (lib.hist || []).length,
      queue: (lib.queue || []).length,
      archive: Array.isArray(arch) ? arch.length : 0,
    };
  });

  // 1. Nothing loaded: the share row is not drawn at all, so there is no chip to press and no words to get wrong.
  const empty = await p.evaluate(() => {
    const b = document.getElementById('parkBtn296');
    if (!b) return { there: false, drawn: false, txt: '' };
    const r = b.getBoundingClientRect();
    return { there: true, drawn: r.width > 0 && r.height > 0, txt: (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 26) };
  });
  console.log('nothing loaded: ' + JSON.stringify(empty));
  assert.equal(empty.drawn, false, 'with nothing loaded the park chip is not drawn: ' + JSON.stringify(empty));

  // 2. A local file playing: the same chip must not ask for the video that is on screen.
  const input = await p.$('#lpFile');
  assert.equal(!!input, true, 'the file picker is there');
  await input.setInputFiles(require('node:path').join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForTimeout(2500);
  const playing = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return { shown: !!(v && !v.hidden), src: v ? String(v.currentSrc || '').slice(0, 12) : '' };
  });
  assert.equal(playing.shown, true, 'the clip is playing on the player: ' + JSON.stringify(playing));
  assert.match(playing.src, /^blob:/, 'and it is a file from this device: ' + JSON.stringify(playing.src));

  const park = await press('parkBtn296');
  console.log('local file, park: ' + JSON.stringify(park));
  assert.equal(
    park.note,
    'This needs a saved video, not a file opened from this device.',
    'the park chip names the real reason for a local file: ' + JSON.stringify(park.note)
  );

  const watched = await press('watchedBtn');
  console.log('local file, watched: ' + JSON.stringify(watched));
  assert.equal(
    watched.note,
    'This needs a saved video, not a file opened from this device.',
    'and the watched chip beside it says the same: ' + JSON.stringify(watched.note)
  );

  // 3. The store does not lie about either press.
  const after = await store();
  console.log('the store after both presses: ' + JSON.stringify(after));
  assert.equal(after.later, 0, 'nothing was claimed as parked: ' + JSON.stringify(after));
  assert.equal(after.hist, 0, 'nothing was claimed as watched: ' + JSON.stringify(after));
  assert.equal(after.queue, 0, 'and nothing was queued: ' + JSON.stringify(after));
  assert.equal(after.archive, 0, 'and nothing was archived: ' + JSON.stringify(after));
});

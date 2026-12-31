// Round 16660 (lane w27, library share row): the rest of the Share and save row answers a local file in the same words.
//
// Measured on 409de1096 with a 12 second clip loaded through the file picker, the player showing it and every chip drawn:
//
//   "🚫 Never suggest this"      "Load a video first."
//   "</> Copy embed code"        "Load a video first."
//   "[ ] Copy as Markdown link"  "Load a video first."
//   "QR code"                    "Load a video first, then make its QR code."
//   "Open in YouTube"            "Load a video first, then open it on YouTube."
//   "Video card"                 "Load a video first, then make its card."
//
// Every one of them asks for a video that is already on screen. The park and watched chips in the same row were taught
// the honest sentence (rounds 10490, 15334, 16628) and the share and WhatsApp chips already say "Sharing needs a YouTube
// link - a file on this device has no link to share." These six say it in the same words now, and nothing is claimed.
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const SENTENCE = 'This needs a saved video, not a file opened from this device.';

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

  const note = () => p.evaluate(() => {
    const host = document.getElementById('vpToast');
    if (!host || !host.classList.contains('show')) return '';
    const t = host.querySelector('.vp-toast-text3391');
    return (t ? (t.innerText || t.textContent || '') : '').replace(/\s+/g, ' ').trim();
  });
  const line = () => p.evaluate(() => {
    const el = document.getElementById('shareMsg');
    return el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  const clearNote = async () => {
    for (let k = 0; k < 30; k++) { if (!(await note())) return true; await p.waitForTimeout(200); }
    return false;
  };
  const drawn = (id) => p.evaluate((i) => {
    const b = document.getElementById(i);
    if (!b) return { there: false, drawn: false, txt: '' };
    const r = b.getBoundingClientRect();
    return { there: true, drawn: r.width > 0 && r.height > 0, txt: (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30) };
  }, id);
  const press = async (id) => {
    const d = await drawn(id);
    assert.equal(d.there, true, 'the chip ' + id + ' is on the page');
    assert.equal(d.drawn, true, 'the chip ' + id + ' is drawn and pressable: ' + JSON.stringify(d));
    await p.evaluate((i) => { document.getElementById(i).click(); }, id);
    let n = '';
    for (let k = 0; k < 15; k++) { n = await note(); if (n) break; await p.waitForTimeout(200); }
    return { chip: d.txt, note: n, line: await line() };
  };

  const input = await p.$('#lpFile');
  assert.equal(!!input, true, 'the file picker is there');
  await input.setInputFiles(path.join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForTimeout(2500);
  const playing = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return { shown: !!(v && !v.hidden), src: v ? String(v.currentSrc || '').slice(0, 12) : '' };
  });
  assert.equal(playing.shown, true, 'the clip is playing on the player: ' + JSON.stringify(playing));
  assert.match(playing.src, /^blob:/, 'and it is a file from this device: ' + JSON.stringify(playing.src));

  // The two chips that answer on the share row's own line. The line is put to a different sentence between them, so a
  // chip that stayed silent cannot pass on the words the one before it left there.
  const qr = await press('qrBtn');
  console.log('QR code: ' + JSON.stringify(qr));
  assert.equal(qr.line, SENTENCE, 'the QR chip names the real reason for a local file: ' + JSON.stringify(qr.line));

  const reset = await press('shareBtn');
  console.log('share at this time (puts a different line): ' + JSON.stringify(reset));
  assert.match(reset.line, /no link to share/, 'the share chip writes its own sentence to the line: ' + JSON.stringify(reset.line));

  const yt = await press('ytOpenBtn');
  console.log('Open in YouTube: ' + JSON.stringify(yt));
  assert.equal(yt.line, SENTENCE, 'the YouTube chip names the real reason for a local file: ' + JSON.stringify(yt.line));

  // The four chips that answer on the note.
  const cleared = await clearNote();
  assert.equal(cleared, true, 'the last note cleared the line before the note chips are pressed');
  for (const [id, label] of [['neverBtn316', 'Never suggest this'], ['embedBtn', 'Copy embed code'], ['mdLinkBtn', 'Copy as Markdown link'], ['vidCardBtn298', 'Video card']]) {
    const r = await press(id);
    console.log(label + ': ' + JSON.stringify(r));
    assert.equal(r.note, SENTENCE, 'the ' + label + ' chip names the real reason for a local file: ' + JSON.stringify(r.note));
    const again = await clearNote();
    assert.equal(again, true, 'the note cleared before the next chip (' + label + ')');
  }

  // Nothing is claimed about the file: not saved, not queued, not suggested-away.
  const store = await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    return {
      later: (lib.later || []).length,
      favs: (lib.favs || []).length,
      hist: (lib.hist || []).length,
      queue: (lib.queue || []).length,
      never: (prefs.never316 || []).length,
    };
  });
  console.log('the store after all six presses: ' + JSON.stringify(store));
  assert.equal(store.later, 0, 'nothing was saved for later: ' + JSON.stringify(store));
  assert.equal(store.favs, 0, 'nothing was made a favourite: ' + JSON.stringify(store));
  assert.equal(store.hist, 0, 'nothing was counted as watched: ' + JSON.stringify(store));
  assert.equal(store.queue, 0, 'nothing was queued: ' + JSON.stringify(store));
  assert.equal(store.never, 0, 'and the local file was not put on the never-suggest list: ' + JSON.stringify(store));
});

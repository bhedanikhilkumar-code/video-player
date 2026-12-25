/* Round 10490 (w2): the cards a person writes in, while a video plays from their own device.

   The control panel was shown by the library path alone, so a file opened from this device played with every card off
   screen - notes, lyrics, study sheet, moments, the scratch pad. The notes and lyrics boxes were shut behind the saved
   video id as well, and the notes card said "Notes are for saved videos, not for a file opened from this device." while a
   video was playing in front of it.

   A device file now has an identity of its own, built from the same triple the playback bundle already publishes on the
   element for its own per-file memories: name, size and lastModified. This guard drives it the way a person does - the
   file picker, then typing - and reads what comes back after a reload. The file is built in the page with a fixed
   lastModified, because the fixture's own File carries the moment it was made and a second pick would be a different
   file by this app's own rule.

   What it cannot see: the moments card and the study sheet, which build a YouTube address from the video id and are not
   reachable for a file with no such address; that is named in the note rather than claimed here. */
const assert = require('node:assert/strict');
const fixture = require('./round799-sqrt-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const pick = async () => p.evaluate(({ b64, name, mime }) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const f = new File([bytes], name, { type: mime, lastModified: 1700000000000 });
    const dt = new DataTransfer(); dt.items.add(f);
    const inp = document.getElementById('lpFile'); inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, { b64: fixture.buffer.toString('base64'), name: fixture.name, mime: fixture.mimeType });
  const card = () => p.evaluate(() => {
    const panel = document.querySelector('#controls'), b = document.querySelector('#noteBox'), l = document.querySelector('#lyricsBox');
    const vis = (n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    return { panel: !panel.hidden && vis(panel), note: { dis: b.disabled, ph: b.placeholder, vis: vis(b), val: b.value }, lyrics: { dis: l.disabled, ph: l.placeholder }, key: (typeof window.__vpNoteKey10490 === 'function') ? window.__vpNoteKey10490() : null };
  });
  const key = 'file:' + fixture.name + '|' + fixture.buffer.length + '|1700000000000';

  // nothing loaded: the card is shut and says so
  const boot = await card();
  assert.equal(boot.note.dis, true, 'with nothing loaded the notes box is shut');
  assert.equal(boot.note.ph, 'Load a video first, then write a note.', 'and it asks for a video');

  await pick();
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.locator('#lpVideo').evaluate((v) => v.pause());
  await p.waitForTimeout(600);
  const open = await card();
  assert.equal(open.panel, true, 'the control cards are on screen while a device file plays');
  assert.equal(open.note.vis, true, 'the notes box is on screen');
  assert.equal(open.note.dis, false, 'and a person can write in it');
  assert.equal(open.note.ph, 'Write a note for this video...', 'the card asks for a note, not for a video that is playing');
  assert.equal(open.lyrics.dis, false, 'the lyrics box is open for a device file too');
  assert.equal(open.key, key, 'the file is keyed by its own name, size and lastModified');

  await p.locator('#noteBox').click();
  await p.locator('#noteBox').type('w2 device note', { delay: 12 });
  await p.waitForTimeout(1200);
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-notes.v1') || '{}'));
  assert.equal(stored[key], 'w2 device note', 'the note is stored under the file identity');

  // and it is still the note when the same file is opened again in a new page
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(400);
  await pick();
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.locator('#lpVideo').evaluate((v) => v.pause());
  await p.waitForTimeout(600);
  const back = await card();
  assert.equal(back.note.val, 'w2 device note', 'the note is still there after a reload');
  assert.equal(back.key, key, 'and the identity is the same file');

  // the library path is unchanged: a saved video keys by its own id, not by a file
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra' }], favs: [], later: [], hist: [] })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(500);
  await p.locator('#queueList .lib-item .lib-open').first().click();
  await p.waitForTimeout(1500);
  const lib = await card();
  assert.equal(lib.key, 'aaaaaaaaaaa', 'a saved video is still keyed by its own id');
  assert.equal(lib.note.dis, false, 'and its notes box is open');
  assert.equal(lib.note.val, '', 'with no note of its own, not the device file\'s');
  assert.deepEqual(errors, []);
  console.log('PASS the cards are on screen and writable for a device file (key ' + key + '), the note survives a reload, and a saved video is still keyed by its id');
});

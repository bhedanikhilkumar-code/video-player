// Round 14113 (w19): the backup file names the saved frames it does not carry.
// Measured before this round: with a frame saved in the gallery, the backup's own "what is not included" list named
// offline shelf copies and recovered stores and nothing else - a person holding the file after the app is gone read a
// list of what is missing that did not mention a whole gallery.
const R = __dirname + '/';
const assert = require('node:assert/strict');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }], favs: [], later: [], hist: [] }));
  });
  await boot();
  const frame = await p.evaluate(() => new Promise((res) => {
    try {
      const r = indexedDB.open('vp-frames.v1', 1);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('frames')) r.result.createObjectStore('frames', { keyPath: 'id', autoIncrement: true }); };
      r.onsuccess = () => {
        const db = r.result;
        const t = db.transaction('frames', 'readwrite');
        t.objectStore('frames').add({ blob: new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }), name: 'frame one', t: 30, w: 1, h: 1, at: Date.now() });
        t.oncomplete = () => res('one frame saved');
        t.onerror = () => res('add failed: ' + (t.error && t.error.name));
      };
      r.onerror = () => res('open failed');
    } catch (e) { res('threw: ' + e.message); }
  }));
  assert.equal(frame, 'one frame saved', 'the gallery holds a saved frame: ' + frame);

  await p.evaluate(() => {
    window.__bk = null;
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__bk = String(t); return Promise.resolve(); } } }); } catch (e) {}
  });
  await p.evaluate(() => { const b = document.getElementById('libCopyBackup'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(1200);
  const raw = await p.evaluate(() => window.__bk);
  assert.ok(raw, 'the backup text came from the app\'s own copy button');
  const bk = JSON.parse(raw);
  const notIncluded = String(bk.notIncluded || '');
  assert.ok(/offline shelf copies/i.test(notIncluded), 'the file still names the offline shelf copies: ' + notIncluded.slice(0, 200));
  assert.ok(/saved frames/i.test(notIncluded), 'the file names the saved frames it does not carry: ' + notIncluded.slice(0, 300));
  assert.ok(/archive/i.test(notIncluded), 'and names the archive that does carry them: ' + notIncluded.slice(0, 300));
  assert.equal((bk.queue || []).length, 1, 'and the file still carries the queue: ' + JSON.stringify(bk.queue));
  console.log('PASS frames-sentence notIncluded=' + JSON.stringify(notIncluded));
  process.exit(0);
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });

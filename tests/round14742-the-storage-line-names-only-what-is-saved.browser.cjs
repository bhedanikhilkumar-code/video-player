// Run: node tests/round14742-the-storage-line-names-only-what-is-saved.browser.cjs
// Round 14742 (w19): the storage line's "saved files and frames" figure is the app's own total for those two stores,
// not the browser's whole IndexedDB estimate. Measured on the base: a device with an empty shelf and no frames read
// "App data on this device: 4.1 KB · saved files and frames: 216 KB", and after saving one 7.5 KB file the shelf card
// said "Offline files: 1 · 7.5 KB of 250 MB" while the same screen's line said "saved files and frames: 220 KB".
// Round 14166 made this figure the larger of the two so it could never read lower than the files the app can see; the
// browser's estimate is not those files, so the part now names the app's own bytes and the rest is named as other
// browser storage for this site.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  const line = () => p.evaluate(() => { const e = document.getElementById('dataSize'); return e ? (e.textContent || '').trim() : ''; });
  // The shelf card is built after boot, so wait for it instead of reading once.
  const openShelf = async () => {
    for (let i = 0; i < 15; i += 1) {
      const ok = await p.evaluate(() => {
        const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
        if (d) { d.open = true; return true; }
        return false;
      });
      if (ok) return true;
      await p.waitForTimeout(200);
    }
    return false;
  };
  assert.ok(await openShelf(), 'the offline file shelf is on the page');
  const empty = await line();
  assert.equal(/saved files and frames/.test(empty), false, 'with nothing saved the line does not name saved files: ' + empty);
  // save one real copy through the shelf's own picker
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-shelf-'));
  const file = path.join(tmp, 'copy.mp4');
  fs.writeFileSync(file, Buffer.alloc(7671, 7));
  const chooserP = p.waitForEvent('filechooser', { timeout: 20000 }).catch(() => null);
  await p.evaluate(() => {
    const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
    const b = Array.from(d.querySelectorAll('button')).find((x) => /Save|Choose|Pick/i.test(x.textContent || ''));
    if (b) b.click();
  });
  const ch = await chooserP;
  assert.ok(ch, 'the shelf opened its file picker');
  await ch.setFiles(file);
  await p.waitForFunction(() => (Number(window.__vpShelfBytes432) || 0) > 0, null, { timeout: 30000 });
  await p.evaluate(() => { if (window.__vpDataSizePaint) window.__vpDataSizePaint(); });
  // the figure arrives from navigator.storage.estimate(), so wait for the part to be written
  await p.waitForFunction(() => /saved files and frames|other browser storage/.test((document.getElementById('dataSize') || {}).textContent || ''), null, { timeout: 20000 });
  const saved = await p.evaluate(() => {
    const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
    const head = d ? ((d.textContent || '').match(/Offline files:[^R]*/) || [''])[0].trim() : '';
    return { shelfLine: head, own: Number(window.__vpShelfBytes432) || 0, line: (document.getElementById('dataSize') || {}).textContent || '' };
  });
  assert.ok(saved.own > 0, 'the shelf holds the copy it saved: ' + JSON.stringify(saved));
  const m = saved.line.match(/saved files and frames: ([0-9.]+) (KB|MB)/);
  assert.ok(m, 'the line names the saved files it really holds: ' + saved.line);
  const named = m[2] === 'MB' ? Number(m[1]) * 1024 : Number(m[1]);
  const real = saved.own / 1024;
  assert.ok(Math.abs(named - real) <= 0.6, 'the named figure is the shelf\'s own bytes (' + real.toFixed(1) + ' KB), not the browser\'s estimate: ' + saved.line + ' vs ' + saved.shelfLine);
  process.exit(0);
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });

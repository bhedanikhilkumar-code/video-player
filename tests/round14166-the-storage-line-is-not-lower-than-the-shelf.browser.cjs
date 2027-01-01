// GUARD-BUDGET: 90 s - one boot, one 90 MB device copy on the shelf, and the two lines read together.
// Round 14166 (lane 13): the storage line cannot read lower than the saved files the app can see.
//
// Measured on the tip with device copies on the shelf: the shelf said "Offline files: 1 · 90.6 MB of 250 MB" and the storage card on
// the same screen said "saved files and frames: 10.2 MB" - the browser's estimate, which does not count the blob bytes the app stores.
// The guard reads both lines in the same state and asserts the storage line's figure is not lower than the shelf's own total, so a
// fix that only rewords one of them cannot pass.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const BIG = 92 * 1024 * 1024;
const BIGFILE = path.join(os.tmpdir(), 'round-big-device-file.mp4');
// A device file of a known size, written here so the tree carries no 92 MB fixture. Playwright refuses an in-memory buffer over
// 50 MB ("Cannot set buffer larger than 50Mb"), so the file goes to disk and the picker is handed its path.
function writeBig() { fs.writeFileSync(BIGFILE, Buffer.alloc(BIG, 7)); return BIGFILE; }

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const read = () => p.evaluate(() => {
    const cnt = document.getElementById('offlineCount432'), ds = document.getElementById('dataSize');
    const mb = (text, after) => {
      const s = after ? String(text).split(after)[1] || '' : String(text);
      const m = /([0-9]+(?:\.[0-9]+)?)\s*(MB|KB)/.exec(s);
      if (!m) return null;
      return Number(m[1]) * (m[2] === 'MB' ? 1 : 1 / 1024);
    };
    return { count: cnt ? (cnt.hidden ? '(hidden)' : cnt.textContent.trim()) : 'absent',
      dataSize: ds ? ds.textContent.trim() : 'absent',
      shelfMB: cnt ? mb(cnt.textContent, '·') : null,
      ownMB: ds ? mb(ds.textContent, 'saved files and frames:') : null,
      status: (document.getElementById('offlineStatus432') || {}).textContent || '' };
  });
  await p.evaluate(async () => { await new Promise((res) => { const r = indexedDB.deleteDatabase('vp-offline-media432.v1'); r.onsuccess = r.onerror = r.onblocked = () => res(); }); });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2200);
  await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
  await p.waitForTimeout(600);
  const before = await read();

  await p.setInputFiles('#offlineFiles432', writeBig());
  await p.waitForFunction(() => /Saved:/.test((document.getElementById('offlineStatus432') || {}).textContent || ''),null,  { timeout: 90000 });
  await p.waitForTimeout(2500);
  const after = await read();

  console.log('before ' + JSON.stringify(before) + '\nafter ' + JSON.stringify(after));

  assert.ok(after.shelfMB !== null && after.shelfMB > 80, 'the shelf holds the 92 MB copy it was given: ' + JSON.stringify(after));
  assert.ok(after.ownMB !== null, 'the storage line still names a figure for saved files and frames: ' + JSON.stringify(after));
  assert.ok(after.ownMB >= after.shelfMB - 1,
    'the storage line is not lower than the shelf it sits beside (' + after.shelfMB + ' MB on the shelf, ' + after.ownMB + ' MB on the storage line): ' + JSON.stringify(after));
  assert.deepEqual(errors, []);
  try { fs.unlinkSync(BIGFILE); } catch (e) {}
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

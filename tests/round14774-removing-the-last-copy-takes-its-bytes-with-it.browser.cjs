// Run: node tests/round14774-removing-the-last-copy-takes-its-bytes-with-it.browser.cjs
// Round 14774 (w19): removing the last offline copy takes the shelf's published bytes with it. Measured on the base:
// save one 7,671-byte copy, remove it, and the shelf card is empty while the storage line still reads
// "saved files and frames: 7.5 KB" - window.__vpShelfBytes432 kept the deleted bytes because the shelf published its
// total only on the branch that has rows.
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
  const savedBytes = await p.evaluate(() => Number(window.__vpShelfBytes432) || 0);
  assert.ok(savedBytes > 0, 'the shelf published the bytes it saved: ' + savedBytes);
  // remove the only copy and answer its own confirm chip
  await p.evaluate(() => {
    const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
    const b = Array.from(d.querySelectorAll('article button')).find((x) => /Remove offline copy/i.test(x.textContent || ''));
    if (b) b.click();
  });
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip'));
    (cs.find((c) => /Remove|Delete|Yes/i.test((c.textContent || '').trim())) || cs[cs.length - 1]).click();
  });
  await p.waitForTimeout(2500);
  const after = await p.evaluate(() => {
    if (window.__vpDataSizePaint) window.__vpDataSizePaint();
    const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
    const rows = d ? d.querySelectorAll('article').length : -1;
    return { rows: rows, shelf: Number(window.__vpShelfBytes432) || 0, line: (document.getElementById('dataSize') || {}).textContent || '' };
  });
  assert.equal(after.rows, 0, 'the shelf holds no copy after the removal: ' + JSON.stringify(after));
  assert.equal(after.shelf, 0, 'the shelf publishes no bytes after the removal: ' + JSON.stringify(after));
  await p.waitForTimeout(800);
  const line = await p.evaluate(() => (document.getElementById('dataSize') || {}).textContent || '');
  assert.equal(/saved files and frames/.test(line), false, 'with nothing saved the storage line does not name saved files: ' + line);
  process.exit(0);
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });

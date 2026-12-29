// Round %NUM% (w31): the backup carries the whole history, not the rows the list draws.
//
// Measured on the tree that carries 15124 and kit21 to kit27 at 390x844, the size at 200: a store of 1000 rows exported
// video-player-backup-<date>.json with history: 200, and a store of 300 rows exported history: 200. The file's own
// notIncluded sentence names offline shelf copies and says nothing about the rest, and the import side reports "History
// included: {n}" from that field, so a restore would put back a fifth of the history and call it the history.
//
// The guard pins, at 390 and at 320: with 1000 rows in the store the exported backup holds every one of them, both ends of
// the history included, and it still names what it leaves out; with 300 rows it holds those 300. The count is read out of
// the downloaded file and compared with the store, never with a sentence.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

function mk(n, per) {
  const h = [];
  for (let i = 0; i < n; i++) h.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'history video number ' + i, ts: 1700000000000 + Math.floor(i / per) * 86400000, t: 12, dur: 120 });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    const seed = async (n) => {
      await p.evaluate((h) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
      }, mk(n, 4));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 40000 });
      return p.evaluate(() => {
        const h = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist) || [];
        return { store: h.length, drawn: document.querySelectorAll('#histList li[data-vid]').length, newest: (h[0] || {}).id, oldest: (h[h.length - 1] || {}).id };
      });
    };
    const exportBackup = async () => {
      const [d] = await Promise.all([
        p.waitForEvent('download', { timeout: 30000 }),
        p.evaluate(() => {
          const b = Array.prototype.slice.call(document.querySelectorAll('button, .chip')).find((x) => /^Export backup$/.test(((x.innerText || '').trim() || (x.textContent || '').trim())));
          if (!b) throw new Error('no Export backup chip');
          b.click();
        }),
      ]);
      const target = path.join('/tmp', 'round' + '%NUM%' + '-backup-' + Date.now() + '.json');
      await d.saveAs(target);
      const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
      try { fs.unlinkSync(target); } catch (e) {}
      const hist = parsed.history || [];
      return { rows: hist.length, first: (hist[0] || {}).id, last: (hist[hist.length - 1] || {}).id, notIncluded: parsed.notIncluded || '' };
    };

    const copyBackup = async () => {
      await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) { t.classList.remove('show'); t.style.pointerEvents = 'none'; } });
      const clicked = await p.evaluate(() => {
        const b = Array.prototype.slice.call(document.querySelectorAll('button, .chip')).find((x) => /^Copy backup to clipboard$/.test(((x.innerText || '').trim() || (x.textContent || '').trim())));
        if (!b) return false;
        b.click();
        return true;
      });
      await p.waitForTimeout(1200);
      const clip = await p.evaluate(async () => { try { return await navigator.clipboard.readText(); } catch (e) { return 'ERR'; } });
      let hist = null;
      try { hist = ((JSON.parse(clip) || {}).history || []).length; } catch (e) { hist = null; }
      return { clicked, hist };
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });

      const big = await seed(1000);
      assert.equal(big.drawn, 200, '(' + width + ') the list draws the size it is set to: ' + JSON.stringify(big));
      const f = await exportBackup();
      assert.equal(f.rows, big.store, '(' + width + ') the backup holds every row the store holds: ' + JSON.stringify({ file: f.rows, store: big.store, drawn: big.drawn }));
      assert.equal(f.first, big.newest, '(' + width + ') the newest row is in it: ' + JSON.stringify({ first: f.first, newest: big.newest }));
      assert.equal(f.last, big.oldest, '(' + width + ') and so is the oldest, the row the size hides: ' + JSON.stringify({ last: f.last, oldest: big.oldest }));
      assert.match(f.notIncluded, /Offline shelf copies/, '(' + width + ') the file still names what it does not carry: ' + JSON.stringify(f.notIncluded.slice(0, 60)));

      const small = await seed(300);
      const f2 = await exportBackup();
      assert.equal(f2.rows, small.store, '(' + width + ') a 300-row history exports 300 rows: ' + JSON.stringify({ file: f2.rows, store: small.store }));

      // the same builder backs "Copy backup to clipboard", so the copy carries the whole history too
      const copy = await copyBackup();
      assert.ok(copy.clicked, '(' + width + ') the Copy backup to clipboard chip is there');
      assert.equal(copy.hist, small.store, '(' + width + ') the copied backup holds every row the store holds: ' + JSON.stringify({ clip: copy.hist, store: small.store }));
    }
    console.log('PASS backup-whole-history: the backup holds every row the store holds at 1000 and at 300, both ends included, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

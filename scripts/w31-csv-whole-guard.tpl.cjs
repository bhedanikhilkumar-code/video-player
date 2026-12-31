// Round %NUM% (w31): the CSV export writes the whole history it promises, not the rows the list draws.
//
// Measured on the tree that carries 15124 and kit21 to kit26 at 390x844, the size at 200: the store held 400, 1000 and
// 3000 rows and video-player-history.csv held 200 rows every time, while the toast said "History saved as CSV · the whole
// history, filters ignored". A backup of a 1000-row history was a fifth of it.
//
// The guard pins, at 390 and at 320: with 1000 rows in the store and the size at 200, the CSV holds every row the store
// holds and both ends of the history are in it; with 200 rows it holds those 200; and the sentence keeps saying the whole
// history, which is now true. The row count is read out of the downloaded file and compared with the store, never with the
// sentence.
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
    const clickCsv = async () => {
      const [d] = await Promise.all([
        p.waitForEvent('download', { timeout: 30000 }),
        p.evaluate(() => {
          const b = Array.prototype.slice.call(document.querySelectorAll('button, .chip')).find((x) => /^History as CSV$/.test(((x.innerText || '').trim() || (x.textContent || '').trim())));
          if (!b) throw new Error('no History as CSV chip');
          b.click();
        }),
      ]);
      const target = path.join('/tmp', 'round' + '%NUM%' + '-history-' + Date.now() + '.csv');
      await d.saveAs(target);
      const text = fs.readFileSync(target, 'utf8');
      const lines = text.split(/\r?\n/).filter((x) => x.trim());
      const ids = lines.slice(1).map((l) => (l.match(/https:\/\/youtu\.be\/([A-Za-z0-9_-]+)/) || [])[1]).filter(Boolean);
      try { fs.unlinkSync(target); } catch (e) {}
      return { header: lines[0] || '', rows: lines.length - 1, ids: ids, first: ids[0] || null, last: ids[ids.length - 1] || null };
    };
    const seed = async (n) => {
      await p.evaluate((h) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
      }, mk(n, 4));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 40000 });
      return p.evaluate(() => ({
        store: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).length,
        drawn: document.querySelectorAll('#histList li[data-vid]').length,
        newest: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || [])[0].id,
        oldest: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).slice(-1)[0].id,
      }));
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });

      // (a) a history bigger than the size: the file holds the whole store
      const big = await seed(1000);
      assert.equal(big.drawn, 200, '(' + width + ') the list draws the size it is set to: ' + JSON.stringify(big));
      const csv = await clickCsv();
      assert.equal(csv.rows, big.store, '(' + width + ') the CSV holds every row the store holds: ' + JSON.stringify({ csv: csv.rows, store: big.store, drawn: big.drawn }));
      assert.equal(csv.first, big.newest, '(' + width + ') the newest row is in it: ' + JSON.stringify({ first: csv.first, newest: big.newest }));
      assert.equal(csv.last, big.oldest, '(' + width + ') and so is the oldest, the row the size hides: ' + JSON.stringify({ last: csv.last, oldest: big.oldest }));
      const said = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? ((t.innerText || '').trim() || (t.textContent || '').trim()).replace(/\s+/g, ' ') : ''; });
      assert.match(said, /History saved as CSV · the whole history, filters ignored/, '(' + width + ') and the sentence still names the whole history: ' + JSON.stringify(said));

      // (b) a history inside the size: the file holds those rows too
      const small = await seed(200);
      const csv2 = await clickCsv();
      assert.equal(csv2.rows, small.store, '(' + width + ') a 200-row history exports 200 rows: ' + JSON.stringify({ csv: csv2.rows, store: small.store }));
    }
    console.log('PASS csv-whole-history: the CSV holds every row the store holds at 1000 and at 200, both ends included, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

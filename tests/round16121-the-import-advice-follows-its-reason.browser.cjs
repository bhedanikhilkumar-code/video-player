// Round 16121 (w29): the import summary says why a row did not come in before it says what to do about it.
//
// Measured on the base, a 45-row queue file imported into a device holding 49 queued rows:
//   "Imported 1 queued, 0 favourites and 0 playlists. Remove a row from that list and import the file again to bring the
//    rest in. Watch later restored: 1. Not added because the queue is full at 50: 44. Not added because Watch later is
//    full at 50: 44."
// The advice is read before the sentence that names the list and counts what did not fit. The guard pins the order in
// both shapes - one list full, and both lists full - and pins the numbers, so a reorder can never move a count.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const ADVICE = 'Remove a row from that list and import the file again to bring the rest in.';
const Q = 'Not added because the queue is full at 50: 44.';
const L = 'Not added because Watch later is full at 50: 44.';

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = (q, l, base) => p.evaluate(([q, l, base]) => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      const id = (i) => ('0000000000' + i.toString(36)).slice(-11);
      const row = (i, t) => ({ id: id(i), title: t });
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: Array.from({ length: q }, (_, i) => row(base + i, 'Q' + i)),
        favs: [], later: Array.from({ length: l }, (_, i) => row(base + 500 + i, 'L' + i)), hist: [], pls: [],
      }));
    }, [q, l, base]);

    const exportFile = async (tag) => {
      const [dl] = await Promise.all([
        p.waitForEvent('download', { timeout: 40000 }),
        p.evaluate(() => {
          const b = Array.from(document.querySelectorAll('button, .chip')).find((x) => /^Export backup$/.test((x.textContent || '').trim()));
          if (!b) throw new Error('no Export backup chip');
          b.click();
        }),
      ]);
      const f = path.join('/tmp', 'round' + '16121' + '-' + tag + '.json');
      await dl.saveAs(f);
      return f;
    };

    const importFile = async (file) => {
      const input = await p.$('#libImportFile');
      assert.ok(input, 'the import input is on the page');
      await input.setInputFiles(file);
      await p.waitForTimeout(1200);
      const clicked = await p.evaluate(() => {
        const bg = document.getElementById('vpAskBg');
        if (!bg) return 'no-dialog';
        const b = Array.from(bg.querySelectorAll('button')).find((x) => /^(Import|Restore)$/i.test((x.textContent || '').trim()));
        if (!b) return 'no-button';
        b.click();
        return 'clicked';
      });
      // the page reloads once to apply the file's settings, so the line can be blank for a moment: wait for it
      try {
        await p.waitForFunction(() => {
          const m = document.getElementById('libBackupMsg');
          const t = m ? (m.textContent || '') : '';
          return /Not added because|Imported |Nothing new/.test(t);
        }, null, { timeout: 20000 });
      } catch (e) { /* read the state below and fail on it */ }
      await p.waitForTimeout(400);
      return p.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
        const m = document.getElementById('libBackupMsg');
        return { msg: m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : '', queue: (s.queue || []).length, later: (s.later || []).length, clicked: null };
      });
    };

    // (a) both lists full: file carries 45 queued and 45 Watch later rows, device holds 49 of each
    await seed(45, 45, 0);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1500);
    const bothFile = await exportFile('both');
    await seed(49, 49, 2000);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1200);
    const both = await importFile(bothFile);
    assert.equal(both.queue, 50, 'the queue takes one row and stops at its cap: ' + JSON.stringify(both));
    assert.equal(both.later, 50, 'Watch later takes one row and stops at its cap: ' + JSON.stringify(both));
    assert.ok(both.msg.includes(Q), 'the queue clause names the cap and the count: ' + both.msg);
    assert.ok(both.msg.includes(L), 'the Watch later clause names the cap and the count: ' + both.msg);
    assert.ok(both.msg.includes(ADVICE), 'the advice is still there: ' + both.msg);
    assert.ok(both.msg.indexOf(Q) < both.msg.indexOf(ADVICE), 'the queue reason comes before the advice: ' + both.msg);
    assert.ok(both.msg.indexOf(L) < both.msg.indexOf(ADVICE), 'the Watch later reason comes before the advice: ' + both.msg);

    // (b) one list full: file carries 45 queued rows and no Watch later rows
    await seed(45, 0, 0);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1500);
    const qFile = await exportFile('queue');
    await seed(49, 0, 3000);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1200);
    const one = await importFile(qFile);
    assert.equal(one.queue, 50, 'one list full: the queue still takes its one row: ' + JSON.stringify(one));
    assert.ok(one.msg.includes(Q), 'one list full: the queue clause is there: ' + one.msg);
    assert.ok(one.msg.includes(ADVICE), 'one list full: the advice is there: ' + one.msg);
    assert.ok(one.msg.indexOf(Q) < one.msg.indexOf(ADVICE), 'one list full: the reason comes before the advice: ' + one.msg);

    console.log('PASS import-advice-follows-reason: both shapes put "Not added because ... full at 50: 44" before the advice, and the counts are unchanged at 50 rows per list');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

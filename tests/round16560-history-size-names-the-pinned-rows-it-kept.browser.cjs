// Round 16560 (w29): the history size chip names the rows it kept when pinned rows hold the list above the new size.
//
// Measured on the base: 30 rows, the 25 oldest pinned, size at 200 -> tap to 20. The store kept the 25 pinned rows and
// removed the 5 newest, and the line said "History trimmed to the newest 25 - 5 removed" - the wrong rows named as kept.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const hist = (n, pinnedFrom) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push({ id: 'hvid' + String(i).padStart(7, '0'), title: 'watched ' + i, ts: Date.now() - i * 60000, t: 40, dur: 600, done: false, keep320: i >= pinnedFrom });
  return out;
};

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();

    const seed = async (rows, cap) => {
      await p.evaluate(([rows, cap]) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: cap }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
      }, [rows, cap]);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1600);
    };
    const tap = async () => {
      const r = await p.evaluate(() => {
        const b = Array.from(document.querySelectorAll('button')).find((x) => /History size/.test(x.textContent || ''));
        if (!b) return 'missing';
        b.click();
        return 'clicked';
      });
      /* Round 17301 (lane w27) repair: this returned after a fixed 1200 ms and the caller read the toast once, so a loaded
         box that painted the line later made the guard red on an app that was right. It waits for the line the size chip
         writes, up to 4 s, and the assertions are unchanged. */
      await p.waitForFunction(() => {
        const t = document.getElementById('vpToast');
        const s = t ? (t.textContent || '') : '';
        return /History trimmed to the newest/.test(s) || /pinned videos were kept/.test(s);
      },null,  { timeout: 4000 }).catch(() => {});
      return r;
    };
    const note = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim() : ''; });
    const store = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map((x) => x.id); } catch (e) { return []; } });

    // 25 pinned rows are what holds the list above the new size of 20
    await seed(hist(30, 5), 200);
    assert.equal(await tap(), 'clicked', 'the size chip is there');
    const ids = await store();
    assert.equal(ids.length, 25, 'the pinned rows are kept: ' + JSON.stringify(ids.length));
    assert.deepEqual(ids, hist(30, 5).slice(5).map((x) => x.id), 'the 25 kept are the pinned ones');
    const say = await note();
    assert.ok(/25 pinned videos were kept/.test(say), 'the line names the pinned rows it kept: ' + JSON.stringify(say));
    assert.ok(/5 removed/.test(say), 'the line counts what went: ' + JSON.stringify(say));
    assert.ok(!/newest 25/.test(say), 'the line does not call the oldest rows the newest: ' + JSON.stringify(say));

    // no pinned rows: the sentence is the one it always was
    await seed(hist(30, 30), 200);
    assert.equal(await tap(), 'clicked', 'the size chip is there the second time');
    const say2 = await note();
    assert.ok(/History trimmed to the newest 20 - 10 removed/.test(say2), 'an ordinary trim keeps its own sentence: ' + JSON.stringify(say2));

    console.log('PASS history-size-names-the-pinned-rows-it-kept: with 25 pinned rows the line says 25 pinned videos were kept and 5 removed, and an ordinary trim still says "the newest 20"');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

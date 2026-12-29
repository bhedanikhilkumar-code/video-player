// GUARD-BUDGET: 150 s - one boot, two widths (320 and 390), three lists and a mixed-direction name
/* Round 15562 (lane w17): a name a row has to cut still carries its whole text on the row. */
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
const LONG = 'a'.repeat(60) + '-' + 'b'.repeat(60) + '-' + 'c'.repeat(60) + '.mp4';   // 184 chars
const HEB = 'סרטון-הפגישה-השבועית-הגרסה-הסופית-של-הצוות-לשנת-אלפיים-עשרים-ושש.mp4';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();
  await p.setViewportSize({ width: 320, height: 900 });
  await p.evaluate(({ LONG, HEB, now }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'dQw4w9WgXcQ', title: LONG, dur: 600 }],
      favs: [{ id: 'dQw4w9WgXcQ', title: LONG }],
      later: [],
      qcur: null,
      hist: [
        { id: 'dQw4w9WgXcQ', title: LONG, t: 30, dur: 600, ts: now - 60000 },
        { id: 'dQw4w9WgXcR', title: HEB, t: 12, dur: 900, ts: now - 120000 }
      ]
    }));
  }, { LONG, HEB, now });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1700);
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(1200);

  const read = () => {
    const rows = [];
    ['#queueList', '#favList', '#histList'].forEach(sel => {
      document.querySelectorAll(sel + ' li.lib-item').forEach((li, i) => {
        li.scrollIntoView({ block: 'center' });
        const el = li.querySelector('.lib-t-split');
        if (!el) { rows.push({ sel, i, split: false }); return; }
        const title = el.getAttribute('title');
        rows.push({
          sel, i, split: true,
          title,
          titleLen: title ? title.length : 0,
          titleHead: title ? title.slice(0, 24) : null,
          titleTail: title ? title.slice(-12) : null,
          shownLen: (el.textContent || '').length,
          dir: getComputedStyle(el).direction
        });
      });
    });
    return rows;
  };

  const check = (rows, width) => {
    assert.ok(rows.length >= 3, `width ${width}: the three lists render rows (${rows.length})`);
    const cut = rows.filter(r => r.split);
    assert.ok(cut.length >= 3, `width ${width}: a 184-char name is cut on every row it is in, so each row splits its name (${cut.length} of ${rows.length})`);
    for (const r of cut) {
      const want = r.titleHead && /^[\u0590-\u05FF]/.test(r.titleHead) ? HEB : LONG;
      assert.equal(r.titleLen, want.length,
        `width ${width}: the cut name keeps its whole text on the row (${r.sel} row ${r.i}: title ${r.titleLen} chars, the name is ${want.length}, row shows ${r.shownLen})`);
      assert.equal(r.title, want,
        `width ${width}: the title carries the whole name, not the cut text (${r.sel} row ${r.i}: title ${r.titleLen} chars, the name is ${want.length})`);
    }
    // the mixed-direction row: same rule, and the name keeps its own direction
    const heb = cut.find(r => r.titleHead && /^[\u0590-\u05FF]/.test(r.titleHead));
    assert.ok(heb, `width ${width}: the Hebrew-titled row is cut too, so it is in the check (${JSON.stringify(cut.map(c => c.titleHead))})`);
    assert.equal(heb.titleLen, HEB.length, `width ${width}: the Hebrew name is on the row in full (title length ${heb.titleLen} vs ${HEB.length})`);
    assert.equal(heb.dir, 'rtl', `width ${width}: the Hebrew name still runs right to left (${heb.dir})`);
  };

  const at320 = await p.evaluate(read);
  check(at320, 320);
  await p.screenshot({ path: '/tmp/w17-nametitle-320.png' });

  await p.setViewportSize({ width: 390, height: 900 });
  await p.waitForTimeout(900);
  const at390 = await p.evaluate(read);
  check(at390, 390);
  await p.screenshot({ path: '/tmp/w17-nametitle-390.png' });

  console.log('NAMETITLE ' + JSON.stringify({ at320, at390 }).slice(0, 1400));
});

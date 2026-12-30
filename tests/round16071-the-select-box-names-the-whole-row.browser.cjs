// GUARD-BUDGET: 150 s - one boot, two widths (320 and 390), two long names in the list Select videos acts on
/* Round 16071 (lane w17): the box that selects a row names the whole row, not the first sixty characters. */
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
const LAT = 'a'.repeat(60) + '-' + 'b'.repeat(60) + '-' + 'c'.repeat(60) + '.mp4';   // 186 chars
const HEB = 'סרטון-הפגישה-השבועית-הגרסה-הסופית-של-הצוות-לשנת-אלפיים-עשרים-ושש.mp4';    // 68 chars

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  const now = Date.now();
  await p.evaluate(({ LAT, HEB, now }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [{ id: 'dQw4w9WgXcQ', title: LAT }, { id: 'dQw4w9WgXcR', title: HEB }], later: [], qcur: null,
      hist: [{ id: 'dQw4w9WgXcQ', title: LAT, t: 30, dur: 600, ts: now - 60000 }]
    }));
  }, { LAT, HEB, now });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1600);
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    const b = document.getElementById('selBtn');
    if (b) { b.scrollIntoView({ block: 'center' }); b.click(); }
  });
  await p.waitForTimeout(1100);

  const read = () => {
    const out = { open: !document.getElementById('selPanel').hidden, boxes: [] };
    document.querySelectorAll('#favList li[data-vid] .sel-cb').forEach(cb => {
      const li = cb.closest('li');
      const nameEl = li.querySelector('.lib-t-split');
      out.boxes.push({
        aria: cb.getAttribute('aria-label') || '',
        ariaLen: (cb.getAttribute('aria-label') || '').length,
        titleLen: (cb.getAttribute('title') || '').length,
        rowName: nameEl ? (nameEl.getAttribute('title') || '') : '',
        rowNameLen: nameEl ? (nameEl.getAttribute('title') || '').length : 0,
        box: { w: Math.round(cb.getBoundingClientRect().width), h: Math.round(cb.getBoundingClientRect().height) }
      });
    });
    return out;
  };

  const check = (m, width) => {
    assert.ok(m.open, `width ${width}: Select videos opened its panel`);
    assert.equal(m.boxes.length, 2, `width ${width}: both rows carry a select box (${m.boxes.length})`);
    for (const b of m.boxes) {
      const want = b.rowName || (b.aria.indexOf('ס') === 0 ? HEB : LAT);
      assert.ok(b.ariaLen > 60, `width ${width}: the box names the whole row, not the first sixty characters (${b.ariaLen} characters)`);
      assert.equal(b.aria, want, `width ${width}: the box's name is the row's whole name (${b.ariaLen} vs ${want.length})`);
      assert.equal(b.titleLen, want.length, `width ${width}: the same whole name is on the box as its title (${b.titleLen} vs ${want.length})`);
    }
  };

  const at320 = await p.evaluate(read);
  check(at320, 320);
  await p.screenshot({ path: '/tmp/w17-selcb-320.png' });

  await p.setViewportSize({ width: 390, height: 900 });
  await p.waitForTimeout(900);
  const at390 = await p.evaluate(read);
  check(at390, 390);
  await p.screenshot({ path: '/tmp/w17-selcb-390.png' });

  console.log('SELCBG ' + JSON.stringify({ at320, at390 }).slice(0, 1200));
});

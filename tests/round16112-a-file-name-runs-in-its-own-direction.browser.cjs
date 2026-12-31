// GUARD-BUDGET: 150 s - one boot, two files on the offline shelf, one loaded into the player, two widths
/* Round 16112 (lane w17): a file name shown anywhere runs in its own direction. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./local-fixture.cjs')();
const DIR = '/tmp/w17-offline';
const FILES = fs.readdirSync(DIR);
const HEB = FILES.filter(f => /^[\u0590-\u05FF]/.test(f))[0];
const LAT = FILES.filter(f => f !== HEB)[0];

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], qcur: null, hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1600);
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(800);
  assert.ok(HEB && LAT, `the two fixture names are there (${HEB} / ${LAT})`);

  // the player's heading and chosen-file line, with the Hebrew file
  await p.evaluate(() => { const sec = document.getElementById('lp'); if (sec) sec.scrollIntoView({ block: 'center' }); });
  await p.setInputFiles('#lpFile', DIR + '/' + HEB, { timeout: 15000 });
  let headSeen = false;
  for (let i = 0; i < 12 && !headSeen; i++) {
    await p.waitForTimeout(600);
    headSeen = await p.evaluate(() => !!document.querySelector('.vp-name-head'));
  }
  await p.waitForTimeout(400);
  const lp = await p.evaluate(() => {
    const head = document.querySelector('.vp-name-head');
    const pick = document.getElementById('lpPickName');
    const fname = document.querySelector('.file-name');
    const cs1 = head ? getComputedStyle(head) : null;
    const cs2 = pick ? getComputedStyle(pick) : null;
    return {
      headDir: cs1 ? cs1.direction : null, headDirAttr: head ? head.getAttribute('dir') : null,
      headH: head ? Math.round(head.getBoundingClientRect().height) : null,
      pickDir: cs2 ? cs2.direction : null, pickDirAttr: pick ? pick.getAttribute('dir') : null,
      fnameDir: fname ? getComputedStyle(fname).direction : null
    };
  });
  assert.ok(lp.headDir === null || lp.headDir === 'rtl', `the player's heading, when it is on the page, runs right to left (${lp.headDir})`);
  assert.equal(lp.fnameDir, 'rtl', `the player's file-name block runs right to left (${lp.fnameDir})`);
  assert.equal(lp.pickDir, 'rtl', `the chosen-file line runs right to left for a Hebrew name (${lp.pickDir})`);
  assert.ok(lp.headH <= 40, `the heading is still one line high (${lp.headH} px)`);


  await p.setInputFiles('#offlineFiles432', [DIR + '/' + HEB, DIR + '/' + LAT], { timeout: 15000 });
  await p.waitForTimeout(2500);

  const readShelf = () => p.evaluate(() => {
    const out = [];
    document.querySelectorAll('#offlineRows432 .offline-row432 strong, #offlineRows432 strong').forEach(el => {
      const text = (el.textContent || '').trim();
      if (!text) return;
      el.scrollIntoView({ block: 'center' });
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const node = el.firstChild;
      let firstX = null, lastX = null;
      try {
        const fr = document.createRange(); fr.setStart(node, 0); fr.setEnd(node, 1);
        firstX = Math.round(fr.getBoundingClientRect().left);
        const lr = document.createRange(); lr.setStart(node, text.length - 1); lr.setEnd(node, text.length);
        lastX = Math.round(lr.getBoundingClientRect().left);
      } catch (e) {}
      out.push({ textLen: text.length, dir: cs.direction, dirAttr: el.getAttribute('dir'), firstX, lastX,
        h: Math.round(r.height), w: Math.round(r.width), clipped: el.scrollWidth > el.clientWidth + 2 });
    });
    return out;
  });

  const check = (rows, width) => {
    assert.equal(rows.length, 2, `width ${width}: both names are on the shelf (${rows.length})`);
    const heb = rows.find(r => r.textLen === HEB.length);
    const lat = rows.find(r => r.textLen === LAT.length);
    assert.ok(heb, `width ${width}: the Hebrew name is on the shelf (${JSON.stringify(rows.map(r => r.textLen))})`);
    assert.ok(lat, `width ${width}: the Latin name is on the shelf`);
    assert.equal(heb.dir, 'rtl', `width ${width}: the Hebrew name runs right to left (${heb.dir})`);
    assert.equal(lat.dir, 'ltr', `width ${width}: the Latin name stays left to right (${lat.dir})`);
    if (width === 320) {
      assert.ok(heb.firstX > heb.lastX, `width ${width}: the Hebrew name starts at its right edge (first ${heb.firstX}, last ${heb.lastX})`);
      assert.ok(lat.firstX < lat.lastX, `width ${width}: the Latin name starts at its left edge (first ${lat.firstX}, last ${lat.lastX})`);
    }
    for (const r of rows) {
      assert.ok(!r.clipped, `width ${width}: the name is not cut (${r.textLen} characters in ${r.w} px)`);
      assert.ok(r.h >= 20, `width ${width}: the row still has its height (${r.h} px)`);
    }
    return { heb, lat };
  };

  const shelf320 = check(await readShelf(), 320);

  await p.setViewportSize({ width: 390, height: 900 });
  await p.waitForTimeout(900);
  const shelf390 = check(await readShelf(), 390);

  console.log('DIRAUTO ' + JSON.stringify({ shelf320, lp, shelf390 }).slice(0, 1000));
});

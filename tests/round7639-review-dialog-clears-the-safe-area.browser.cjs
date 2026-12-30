// Round 7639: the gallery review dialog is a full-height surface that scrolls and had no safe-area padding at
// all. Measured before this change its Close button ended 38px from the bottom edge in portrait and 31px in
// landscape - a 34px home indicator clears the first by 4px and covers the second by 3px. The dialog's padding
// now ADDS the inset instead of replacing it, so nothing that already had room loses it. The insets are read
// through --vp-safe-*, which default to the real env() values, so this test can stand in for a notched device.
// The assertion is a margin, not "not overlapping": 4px of clearance passes a naive test and still fails on a
// device whose indicator is taller.
const assert = require('node:assert/strict');
const fx = require('./vp-fixtures.cjs');
const fs = require('node:fs');
const INDICATOR = 34, MARGIN = 6;
const INSETS = ':root{--vp-safe-t:0px;--vp-safe-r:44px;--vp-safe-b:34px;--vp-safe-l:44px}';
require('./round538-harness.cjs')(async ({p,c}) => {
  const seen = [];
  const measureAt = async (w,h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
    await p.addStyleTag({ content: INSETS });
    await p.locator('#lpFile').setInputFiles({ name:'clip.mp4', mimeType:'video/mp4', buffer: fs.readFileSync(fx.clip('clip.mp4', 5)) });
    await p.waitForTimeout(1100);
    await p.evaluate(async () => {
      const db = await new Promise((res,rej) => { const r = indexedDB.open('vp-frames.v1',1);
        r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('frames')) d.createObjectStore('frames',{keyPath:'name'}); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90; const g = cv.getContext('2d');
      for (const n of ['one','two']) { g.fillStyle = '#123'; g.fillRect(0,0,160,90);
        const blob = await new Promise(r => cv.toBlob(r,'image/png'));
        await new Promise((res,rej) => { const tx = db.transaction('frames','readwrite'); tx.objectStore('frames').put({name:n,blob:blob,ts:Date.now()}); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
      db.close();
    });
    await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
    await p.addStyleTag({ content: INSETS });
    await p.locator('#lpFile').setInputFiles({ name:'clip.mp4', mimeType:'video/mp4', buffer: fs.readFileSync(fx.clip('clip.mp4', 5)) });
    await p.waitForTimeout(1100);
    await p.evaluate(() => { const g = document.getElementById('lpGalGrid285'); const b = g && g.querySelector('button'); if (b) b.click(); });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const b = document.getElementById('galReview494'); if (b) b.click(); });
    await p.waitForTimeout(600);
    return p.evaluate(() => {
      const d = document.getElementById('galReviewDialog494');
      if (!d || !(d.open || d.hasAttribute('open'))) return { open:false };
      d.scrollTop = d.scrollHeight;
      const ctrls = Array.from(d.querySelectorAll('button, a[href], input, select, textarea')).filter(el => {
        const q = el.getBoundingClientRect(), cs = getComputedStyle(el);
        return q.width > 0 && q.height > 0 && cs.display !== 'none'; });
      const lowest = ctrls.map(el => ({ id: el.id || el.tagName, r: el.getBoundingClientRect() })).sort((a,b) => b.r.bottom - a.r.bottom)[0];
      return { open:true, lowestId: lowest.id, gapToEdge: Math.round(innerHeight - lowest.r.bottom),
        padBottom: getComputedStyle(d).paddingBottom, vh: innerHeight };
    });
  };
  for (const [w,h] of [[320,568],[568,320]]) {
    const m = await measureAt(w,h);
    seen.push({ vp: w + 'x' + h, m });
    assert.equal(m.open, true, 'the review dialog opens at ' + w + 'x' + h);
    assert.ok(m.gapToEdge >= INDICATOR + MARGIN, 'the last control clears a ' + INDICATOR + 'px indicator with a margin at ' + w + 'x' + h + ' (' + m.lowestId + ' ends ' + m.gapToEdge + 'px from the edge)');
  }
  console.log('PASS the review dialog keeps its last control clear of a 34px home indicator at both orientations (' + JSON.stringify(seen) + ')');
});

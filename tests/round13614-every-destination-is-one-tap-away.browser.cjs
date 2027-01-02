// Round 13614 (w15): every destination in the band is one tap away, at 390 and 320.
// Before: the band held 1,869 px of chips in a 294 px window at 390 and 232 px at 320, so 18 of 21 destinations at 390 and 19 of
// 21 at 320 were off to the right with nothing saying there was more - Help, the route to settings, was the last of them. The
// opener is the first chip in the band and says how many; the list is built from the band itself, so the two cannot drift.
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');
harness(async ({ p, boot }) => {
  const report = {};
  for (const [w, h] of [[390, 844], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    await boot();
    const band = await p.evaluate(() => {
      const nav = document.getElementById('featNav');
      const r = nav.getBoundingClientRect();
      const items = Array.from(nav.querySelectorAll('a.feat, .sec-all-open')).map((a) => { const b = a.getBoundingClientRect(); return { label: (a.textContent || '').trim(), visible: b.left >= r.left - 1 && b.right <= r.right + 1 }; });
      return { total: items.length, visibleWithoutScrolling: items.filter((i) => i.visible).map((i) => i.label), scrollWidth: nav.scrollWidth, clientWidth: nav.clientWidth };
    });
    const opener = await p.evaluate(() => {
      const b = document.getElementById('secAllOpen');
      if (!b) return { found: false };
      const r = b.getBoundingClientRect();
      const nav = document.getElementById('featNav').getBoundingClientRect();
      return { found: true, label: (b.textContent || '').trim(), inBand: r.left >= nav.left - 1 && r.right <= nav.right + 1, width: Math.round(r.width) };
    });
    assert.ok(opener.found, w + ': the band has an opener for the destinations it cannot show');
    assert.ok(opener.inBand, w + ': the opener is visible in the band without scrolling it sideways (' + JSON.stringify(opener) + ')');
    const n = Number((opener.label.match(/(\d+)/) || [])[1] || 0);
    assert.ok(n >= 20, w + ': the opener says how many destinations there are, and it said "' + opener.label + '"');

    const opened = await p.evaluate(() => {
      document.getElementById('secAllOpen').click();
      const dlg = document.getElementById('secAllDlg');
      const items = Array.from(document.querySelectorAll('#secAllList .sec-all-go'));
      return { open: dlg.open === true || dlg.hasAttribute('open'), count: items.length, labels: items.map((b) => (b.textContent || '').trim()), blanks: items.filter((b) => !(b.textContent || '').trim()).length };
    });
    assert.ok(opened.open, w + ': the opener opens the list');
    assert.equal(opened.count, n, w + ': the list holds exactly the destinations the opener counted');
    assert.equal(opened.blanks, 0, w + ': no row in the list is blank - a destination without a name is not a destination');

    const landings = [];
    for (let i = 0; i < opened.count; i++) {
      const r = await p.evaluate((idx) => {
        const btn = document.querySelectorAll('#secAllList .sec-all-go')[idx];
        const go = btn.getAttribute('data-go');
        btn.click();
        // A jump across 67,000 px is a smooth scroll, so the landing is read once the page has stopped moving rather than
        // after a fixed wait - the three longest jumps were still in flight at 350 ms and read as off-viewport.
        return new Promise((res) => {
          const t = document.querySelector(go);
          if (!t) return res({ go, missing: true });
          let last = -1, still = 0;
          const tick = () => {
            const y = Math.round(window.scrollY);
            if (y === last) still++; else { still = 0; last = y; }
            if (still >= 3) {
              const b = t.getBoundingClientRect();
              return res({ go, top: Math.round(b.top), inViewport: b.top >= -2 && b.top < window.innerHeight, height: Math.round(b.height) });
            }
            setTimeout(tick, 60);
          };
          tick();
        });
      }, i);
      landings.push(r);
      await p.evaluate(() => { const d = document.getElementById('secAllDlg'); if (d.open) d.close(); });
    }
    const missing = landings.filter((l) => l.missing).map((l) => l.go);
    const outOfView = landings.filter((l) => !l.missing && !l.inViewport).map((l) => l.go + '@' + l.top);
    report[w] = { band: band.total, visible: band.visibleWithoutScrolling.length, opener: opener.label, list: opened.count, missing, outOfView };
    assert.equal(missing.length, 0, w + ': every listed destination exists on the page, missing ' + JSON.stringify(missing));
    assert.equal(outOfView.length, 0, w + ': every listed destination lands its section in the viewport, off-viewport ' + JSON.stringify(outOfView));
  }
  console.log('band at 390: ' + report[390].band + ' chips, ' + report[390].visible + ' visible without scrolling it; at 320: ' + report[320].band + ' chips, ' + report[320].visible + ' visible');
  console.log('opener "' + report[390].opener + '", list of ' + report[390].list + ' at 390 and ' + report[320].list + ' at 320, every one lands its section');
  console.log('PASS round13614: every destination is one tap away at 390 and 320, and none of them is blank');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });

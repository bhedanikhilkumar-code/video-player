// Round 15028 (w22): the storage card names every store that can grow.
//
// Measured on the base: with a library-sized store seeded, three of the card's top five rows were raw keys -
// "Other data (vp-recall.v1) 0.4 KB", "Other data (vp-smart.v1) 0.1 KB" and "Other data (vp-practice-loops.v1) 0.1 KB".
// The last two are things a person made (A-B practice loops per video, the files hidden from the shelf), and both grow
// with the library, so the unnamed bucket is exactly where the biggest rows land.
//
// This seeds a store where those two are bigger than any flag (more than FLAG_CAP characters), opens the card, and asks
// two questions: the two stores are listed under their names, and no row above the cap reads "Other data (vp-...)".
// Small flags may stay unnamed - that is the card's stated policy - but a store that grows may not.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const FLAG_CAP = 120;
  const BIG = ['vp-practice-loops.v1', 'vp-lp-hidden.v1'];
  const SMALL = ['vp-onetab.v1', 'vp-eyewatch.v1'];
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const loops = {};
    for (let v = 0; v < 6; v++) {
      loops['file:clip' + v + '.mp4'] = [
        { a: 10.5 + v, b: 22.25 + v, name: 'Chorus ' + v },
        { a: 40 + v, b: 52 + v, name: 'Solo ' + v },
      ];
    }
    localStorage.setItem('vp-practice-loops.v1', JSON.stringify(loops));
    localStorage.setItem('vp-lp-hidden.v1', JSON.stringify(Array.from({ length: 24 }, (_, i) => 'file:hidden-' + i + '.mp4')));
    localStorage.setItem('vp-onetab.v1', '1');
    localStorage.setItem('vp-eyewatch.v1', '1');
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(500);
  // every kind of saved data, not only the biggest five
  await p.evaluate(() => {
    const panel = document.getElementById('storChkPanel');
    const more = [...panel.querySelectorAll('button')].find((b) => /more kinds of saved data|Show only the biggest/.test(b.textContent || ''));
    if (more) more.click();
  });
  await p.waitForTimeout(400);
  const out = await p.evaluate((caps) => {
    const panel = document.getElementById('storChkPanel');
    const rows = [...panel.querySelectorAll('.bin-row')].map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim());
    const namer = window.__vpStoreName9462;
    const keys = Object.keys(localStorage).filter((k) => k.indexOf('vp-') === 0);
    const sizes = {};
    keys.forEach((k) => { sizes[k] = k.length + (localStorage.getItem(k) || '').length; });
    const names = {};
    keys.forEach((k) => { names[k] = namer ? String(namer(k) || '') : ''; });
    return { rows, keys, sizes, names, cap: caps };
  }, FLAG_CAP);
  const big = out.keys.filter((k) => out.sizes[k] > FLAG_CAP && k.indexOf('vp-corrupt-') !== 0);
  const unnamedBig = big.filter((k) => !out.names[k]);
  assert.deepEqual(unnamedBig, [], 'every store above ' + FLAG_CAP + ' characters has a name: ' + JSON.stringify({ big, names: out.names, rows: out.rows }));
  for (const k of BIG) {
    assert.ok(out.sizes[k] > FLAG_CAP, k + ' is seeded above the flag cap: ' + out.sizes[k]);
    assert.ok(out.names[k], k + ' has a name: ' + JSON.stringify(out.names));
    const raw = out.rows.find((r) => r.indexOf('Other data (' + k + ')') >= 0);
    assert.equal(raw, undefined, 'no row shows ' + k + ' as other data: ' + JSON.stringify(out.rows));
  }
  const loopRow = out.rows.find((r) => r.indexOf('Practice loops') === 0);
  const hideRow = out.rows.find((r) => r.indexOf('Hidden from the shelf') === 0);
  assert.ok(loopRow, 'the card lists the practice loops under their name: ' + JSON.stringify(out.rows));
  assert.ok(hideRow, 'and the hidden shelf too: ' + JSON.stringify(out.rows));
  assert.deepEqual(errors, []);
  console.log('PASS every store above ' + FLAG_CAP + ' characters is named: ' + loopRow + ' | ' + hideRow);
}).catch((error) => { console.error(error); process.exitCode = 1; });

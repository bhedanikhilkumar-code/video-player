// Round 12689 (w15): every root custom-property write goes through one door that skips an unchanged value.
//
// A custom property on documentElement inherits, so each write re-styles the whole page - 72 ms at 14,000 nodes. Fourteen
// writes were left doing that. Several of them write the value that is already there: two window resizes with nothing changed
// wrote --vp-rot 0deg and --vp-rs 1 twice each. This guard counts no-op writes during a real resize and asserts none are left,
// and that the values still land.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, c, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(50, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const r = await p.evaluate(async () => {
    const st = document.documentElement.style;
    const log = [];
    const sp = CSSStyleDeclaration.prototype.setProperty;
    CSSStyleDeclaration.prototype.setProperty = function (k, v) {
      if (this === st && String(k).indexOf('--vp-') === 0) log.push({ k: String(k), v: String(v), noop: this.getPropertyValue(k) === String(v) });
      return sp.call(this, k, v);
    };
    // a real interaction: open a video, then let the window be resized twice with nothing changing
    const row = document.querySelector('.lib-item a, .lib-item button'); if (row) row.click();
    await new Promise((res) => setTimeout(res, 900));
    // A stale value on the root, so the first resize has to write and the second has nothing to change.
    st.setProperty('--vp-rot', '90deg');
    log.length = 0;
    window.dispatchEvent(new Event('resize'));
    await new Promise((res) => setTimeout(res, 250));
    const firstPass = log.slice();
    log.length = 0;
    window.dispatchEvent(new Event('resize'));
    await new Promise((res) => setTimeout(res, 250));
    const secondPass = log.slice();
    CSSStyleDeclaration.prototype.setProperty = sp;
    return {
      firstPass: firstPass.map((x) => x.k + '=' + x.v),
      writes: secondPass.length,
      noops: secondPass.filter((x) => x.noop).map((x) => x.k + '=' + x.v),
      rot: st.getPropertyValue('--vp-rot'),
      rs: st.getPropertyValue('--vp-rs'),
      nodes: document.getElementsByTagName('*').length
    };
  });

  assert.ok(r.firstPass.indexOf('--vp-rot=0deg') >= 0, 'the resize path did not put the rotation back after a stale value, so this guard measured nothing: ' + JSON.stringify(r.firstPass));
  assert.deepEqual(r.noops, [], 'the second resize, with nothing changed, still wrote ' + r.noops.length + ' no-op value(s) on documentElement: ' + r.noops.join(', '));
  assert.ok(r.rot !== '' && r.rs !== '', 'the rotation and scale variables stopped reaching the root: --vp-rot=' + JSON.stringify(r.rot) + ' --vp-rs=' + JSON.stringify(r.rs));

  console.log('PASS round12689: the first resize corrected a stale --vp-rot (' + JSON.stringify(r.firstPass) + '), the second wrote ' + r.writes + ' value(s) and none a no-op, and --vp-rot=' + r.rot + ' with --vp-rs=' + r.rs + ' still reach the root (' + r.nodes + ' nodes)');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });

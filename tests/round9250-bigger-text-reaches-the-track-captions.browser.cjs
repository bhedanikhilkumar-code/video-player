// Round 9250: "Bigger text" reaches the captions the browser draws from a subtitle file.
//
// Round 9249 gave both caption surfaces one set of sizes. But "Bigger text" only scaled one of them: the app's own bar
// multiplies its type by a quarter when the setting is on (round 9176), and nothing did that for `video::cue`, so with
// the setting on the two surfaces drifted apart again - and the captions a person enlarged their text for stayed small.
// This holds both surfaces to the same quarter on top of the same three sizes.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const rules = await p.evaluate(() => {
    const out = { plain: {}, big: {} };
    const walk = (list) => {
      for (const r of list) {
        if (r.cssRules && r.cssRules.length) { walk(r.cssRules); continue; }
        const sel = r.selectorText || '';
        if (sel.indexOf('video::cue') < 0) continue;
        const m = /lp-cc-([sml])/.exec(sel);
        if (!m) continue;
        if (/big-text/.test(sel)) out.big[m[1]] = r.style.fontSize;
        else out.plain[m[1]] = r.style.fontSize;
      }
    };
    for (const s of document.styleSheets) { try { walk(s.cssRules); } catch (e) {} }
    return out;
  });

  ['s', 'm', 'l'].forEach((k) => {
    assert.equal(rules.plain[k], 'var(--vp-subfs-' + k + ')', 'size ' + k + ' still reads the shared property (' + JSON.stringify(rules) + ')');
    assert.ok(rules.big[k], 'size ' + k + ' has a Bigger text rule for the browser captions (' + JSON.stringify(rules) + ')');
    const got = rules.big[k].replace(/\s+/g, '');
    assert.equal(got, 'calc(var(--vp-subfs-' + k + ')*1.25)', 'and it is the same quarter the app bar uses (' + got + ')');
  });

  // the app's own bar really does grow by that quarter, so the two rules are multiplying the same way
  const ownSizes = await p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const read = () => parseFloat(getComputedStyle(ov).fontSize);
    if (!ov) return null;
    window.__vpSubSizeOwn('m');
    const normal = read();
    document.documentElement.classList.add('big-text');
    window.__vpSubSizeOwn('m');
    const big = read();
    document.documentElement.classList.remove('big-text');
    window.__vpSubSizeOwn('m');
    return { normal, big };
  });
  assert.ok(ownSizes && ownSizes.big > ownSizes.normal, 'Bigger text enlarges the app bar (' + JSON.stringify(ownSizes) + ')');
  assert.ok(Math.abs(ownSizes.big / ownSizes.normal - 1.25) < 0.02, 'by the same quarter (' + JSON.stringify(ownSizes) + ')');

  console.log('PASS big=' + JSON.stringify(rules.big) + ' own=' + JSON.stringify(ownSizes));
});

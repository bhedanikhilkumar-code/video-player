// Round 12932 (w3-storage): with nothing on the Recommended shelf, the only thing on it was one line of 13px text running the
// full width of the panel. An empty state is a state a person reads, not a stray sentence left where a list would be.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({}));
  });
  await boot();
  await p.waitForTimeout(500);
  const out = await p.evaluate(() => {
    const e = document.getElementById('lpRecsEmpty505');
    if (!e || e.hidden) return { missing: true };
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), pad: cs.padding, radius: cs.borderRadius,
             borderStyle: cs.borderTopStyle, borderWidth: cs.borderTopWidth, align: cs.textAlign, lh: cs.lineHeight,
             bg: cs.backgroundColor, lhPx: parseFloat(cs.lineHeight), fs: parseFloat(cs.fontSize),
             text: e.textContent.trim().slice(0, 80) };
  });
  assert.ok(!out.missing, 'the shelf shows an empty state when it holds nothing');
  assert.ok(out.w >= 300 && out.w <= 380, 'the empty state keeps a measure a person reads, not the panel width and not a sliver; it reads ' + out.w + 'px');
  assert.ok(out.h >= 60 && out.h <= 110, 'and it holds the sentence in two lines rather than three; it reads ' + out.h + 'px');
  assert.equal(out.pad, '18px', 'it has its own padding; it reads ' + out.pad);
  assert.equal(out.radius, '14px', 'and its own corners; it reads ' + out.radius);
  assert.equal(out.borderStyle, 'solid', 'and a soft edge; it reads ' + out.borderStyle);
  assert.notEqual(out.bg, 'rgba(0, 0, 0, 0)', 'and a surface of its own rather than bare page; it reads ' + out.bg);
  assert.ok(out.lhPx >= out.fs * 1.4, 'and a line height that lets the sentence breathe; it reads ' + out.lh);
  assert.equal(out.align, 'center', 'and the sentence is centred in it; it reads ' + out.align);
  assert.ok(/No suggestions yet/.test(out.text), 'the sentence itself is unchanged; it reads ' + JSON.stringify(out.text));
  assert.deepEqual(errors, []);
  console.log('PASS the shelf empty state reads as a state: ' + out.w + 'x' + out.h + ', pad ' + out.pad + ', ' + out.borderStyle + ' edge');
}).catch(error => { console.error(error); process.exitCode = 1; });

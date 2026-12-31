// Round 12941 (w3-storage): with nothing open, the queue editor's whole empty state was one 13px hint running the panel width.
// An empty state is a state a person reads, not a stray sentence left where a list would be.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({}));
  });
  await boot();
  await p.waitForTimeout(500);
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^skip$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(500);
  // the queue editor is a details element: open it, so this reads the state a person sees when they look at the queue
  await p.evaluate(() => { const d = document.getElementById('localQueueEditor443'); if (d && !d.open) d.open = true; });
  await p.waitForTimeout(300);
  const out = await p.evaluate(() => {
    const e = document.getElementById('lqeEmpty443');
    if (!e || e.hidden) return { missing: true };
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), pad: cs.padding, radius: cs.borderRadius,
             borderStyle: cs.borderTopStyle, align: cs.textAlign, bg: cs.backgroundColor, lh: cs.lineHeight,
             lhPx: parseFloat(cs.lineHeight), fs: parseFloat(cs.fontSize), text: e.textContent.trim().slice(0, 80) };
  });
  assert.ok(!out.missing, 'the queue shows an empty state when it holds nothing');
  assert.ok(out.w >= 300 && out.w <= 380, 'the empty state keeps a measure a person reads, not the panel width and not a sliver; it reads ' + out.w + 'px');
  assert.equal(out.pad, '18px', 'it has its own padding; it reads ' + out.pad);
  assert.equal(out.radius, '14px', 'and its own corners; it reads ' + out.radius);
  assert.equal(out.borderStyle, 'solid', 'and a soft edge; it reads ' + out.borderStyle);
  assert.notEqual(out.bg, 'rgba(0, 0, 0, 0)', 'and a surface of its own rather than bare page; it reads ' + out.bg);
  assert.equal(out.align, 'center', 'and the sentence is centred in it; it reads ' + out.align);
  assert.ok(out.lhPx >= out.fs * 1.4, 'and a line height that lets the sentence breathe; it reads ' + out.lh);
  assert.ok(/Open device files to edit their playing queue\./.test(out.text), 'the sentence itself is unchanged; it reads ' + JSON.stringify(out.text));
  assert.deepEqual(errors, []);
  console.log('PASS the queue empty state reads as a state: ' + out.w + 'x' + out.h + ', pad ' + out.pad + ', ' + out.borderStyle + ' edge');
}).catch(error => { console.error(error); process.exitCode = 1; });

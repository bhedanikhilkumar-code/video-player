// Round 12951 (w3-storage): the empty-state card was two copies of the same six declarations, one per surface, and a third
// surface was about to become a third copy. One named rule, three surfaces, and the two inline rules gone.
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
  await p.evaluate(() => { const d = document.getElementById('localQueueEditor443'); if (d && !d.open) d.open = true; });
  await p.waitForTimeout(300);
  const out = await p.evaluate(() => {
    const read = (id) => {
      const e = document.getElementById(id);
      if (!e) return { id, missing: true };
      const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
      const par = e.parentElement ? e.parentElement.getBoundingClientRect() : null;
      return { id, cls: e.className, w: Math.round(r.width), h: Math.round(r.height), pad: cs.padding,
        radius: cs.borderRadius, edge: cs.borderTopStyle, bg: cs.backgroundColor, align: cs.textAlign,
        parentW: par ? Math.round(par.width) : null, text: e.textContent.trim().slice(0, 60) };
    };
    const styles = [...document.querySelectorAll('style')].map(s => s.textContent || '').join('\n');
    return {
      three: ['lpRecsEmpty505', 'lqeEmpty443', 'alEmpty'].map(read),
      declarations: (styles.match(/border:1px solid rgba\(120,140,150,\.22\)/g) || []).length,
      rules: (styles.match(/max-width:min\(48ch,100%\)/g) || []).length,
      oldInline: [document.getElementById('lpRecsEmptyStyle12932'), document.getElementById('lqeEmptyStyle12941')].filter(Boolean).length,
    };
  });
  assert.equal(out.declarations, 1, 'the card declarations live in one place, not one per surface; found ' + out.declarations);
  assert.equal(out.rules, 1, 'and one rule carries them; found ' + out.rules);
  assert.equal(out.oldInline, 0, 'the two inline rules written per element are gone');
  for (const s of out.three) {
    assert.ok(!s.missing, s.id + ' is on the page');
    assert.ok(/\bvp-empty\b/.test(s.cls), s.id + ' reads the named rule; its class is ' + JSON.stringify(s.cls));
    assert.equal(s.pad, '18px', s.id + ' takes the card padding; it reads ' + s.pad);
    assert.equal(s.radius, '14px', s.id + ' takes the card corners; it reads ' + s.radius);
    assert.equal(s.edge, 'solid', s.id + ' takes the card edge; it reads ' + s.edge);
    assert.notEqual(s.bg, 'rgba(0, 0, 0, 0)', s.id + ' takes the card surface; it reads ' + s.bg);
    assert.equal(s.align, 'center', s.id + ' is centred; it reads ' + s.align);
    assert.ok(s.w <= 380, s.id + ' keeps a readable measure; it reads ' + s.w + 'px');
    assert.ok(s.parentW === null || s.w <= s.parentW, s.id + ' is not wider than the surface it sits in; it reads ' + s.w + ' in ' + s.parentW);
  }
  const act = out.three[2];
  assert.ok(act.w >= 100 && act.w <= act.parentW, 'the narrow card takes its parent width rather than a fixed 48ch; it reads ' + act.w + ' in ' + act.parentW);
  assert.deepEqual(errors, []);
  console.log('PASS one named rule, three surfaces: ' + out.three.map(s => s.id + ' ' + s.w + 'x' + s.h).join(', ') + '; declarations ' + out.declarations + ', inline rules left ' + out.oldInline);
}).catch(error => { console.error(error); process.exitCode = 1; });

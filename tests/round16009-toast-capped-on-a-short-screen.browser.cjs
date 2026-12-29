// GUARD-BUDGET: 150 s - two boots (320x480 short, 390x844 tall), one note each
/* Round 16009 (lane w17): on a short screen the note keeps to three lines and keeps its whole text. */
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
const LONG = 'a'.repeat(60) + '-' + 'b'.repeat(60) + '-' + 'c'.repeat(60) + '.mp4';   // 186 chars

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();

  const seed = async () => {
    await p.evaluate(({ a, now }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [], favs: [], later: [], qcur: null,
        hist: [{ id: 'dQw4w9WgXcQ', title: a, t: 30, dur: 600, ts: now - 60000 }]
      }));
    }, { a: LONG, now });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(700);
    await p.evaluate(() => {
      const c = document.querySelector('#histList li.lib-item button.chip.lib-act');
      if (c) { c.scrollIntoView({ block: 'center' }); c.click(); }
    });
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const txt = t && t.querySelector('.vp-toast-text3391');
      if (!txt) return { missing: true };
      const cs = getComputedStyle(txt);
      const r = t.getBoundingClientRect(), tr = txt.getBoundingClientRect();
      const lh = parseFloat(cs.lineHeight) || Math.round(tr.height / Math.max(1, Math.round(tr.height / 22)));
      const text = (txt.textContent || '').trim();
      return {
        textLen: text.length,
        clamp: cs.webkitLineClamp || cs.getPropertyValue('-webkit-line-clamp'),
        display: cs.display,
        overflow: cs.overflow,
        textH: Math.round(tr.height),
        scrollH: txt.scrollHeight,
        clientH: txt.clientHeight,
        lineH: lh,
        clipped: txt.scrollHeight > txt.clientHeight + 2,
        title: txt.getAttribute('title'),
        aria: txt.getAttribute('aria-label'),
        toast: { h: Math.round(r.height), y: Math.round(r.y), bottom: Math.round(r.bottom), w: Math.round(r.width), vw: innerWidth, vh: innerHeight },
        onScreen: r.top >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1
      };
    });
  };

  // 1. a short screen: three lines, an ellipsis, the whole text still there, and the note inside the viewport
  await p.setViewportSize({ width: 320, height: 480 });
  const short = await seed();
  assert.ok(!short.missing, 'the note is on screen after the press');
  assert.equal(short.clamp, '3', `on a 480 px screen the note text is clamped to three lines (${short.clamp})`);
  assert.ok(short.clipped, `the note text is longer than the three lines it may show, so it is cut with an ellipsis (scroll ${short.scrollH} vs client ${short.clientH})`);
  assert.ok(short.textH <= 3 * short.lineH + 4, `the note text stays inside three lines (${short.textH} px at ${short.lineH} px a line)`);
  assert.ok(short.toast.h <= 200, `the note itself stays inside 200 px on a short screen (${short.toast.h} px)`);
  assert.ok(short.onScreen, `the whole note is on screen (${JSON.stringify(short.toast)})`);
  assert.ok(short.title && short.title.endsWith(LONG), `the whole name is on the note as its title (${(short.title || '').length} chars, name ${LONG.length})`);
  assert.equal(short.aria, short.title, 'the note\'s aria-label carries the same whole text as its title');

  // 2. a tall screen: nothing changes - no clamp, no clipping, the same note
  await p.setViewportSize({ width: 390, height: 844 });
  const tall = await seed();
  assert.ok(!tall.missing, 'the note is on screen at 390x844 too');
  assert.ok(tall.clamp === 'none' || tall.clamp === '' || tall.clamp === 'auto', `at 390x844 the note text is not clamped (${tall.clamp})`);
  assert.ok(!tall.clipped, `at 390x844 the note text is not cut (scroll ${tall.scrollH} vs client ${tall.clientH})`);
  assert.ok(tall.title && tall.title.endsWith(LONG), `at 390x844 the whole name is still on the note as its title (${(tall.title || '').length} chars)`);
  assert.equal(tall.aria, tall.title, 'at 390x844 the note\'s aria-label carries the same whole text as its title');

  console.log('TOASTCAP ' + JSON.stringify({ short, tall }).slice(0, 1200));
});

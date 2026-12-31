const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); let sat = null, mon = null;
  for (let i = 1; i < 60 && (!sat || !mon); i++) {
    const d = new Date(now.getTime() - i * 86400000);
    if (!sat && d.getDay() === 6) sat = d;
    if (!mon && d.getDay() === 1) mon = d;
  }
  const days = {}; days[dk(sat)] = 3600; days[dk(mon)] = 1200; days[dk(new Date(mon.getTime() - 7 * 86400000))] = 1200;
  const run = async (lang, width) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 6000, plays: 4, videos: { dQw4w9WgXcQ: { secs: 6000, plays: 4, title: 'T' } }, days: s.days, hours: { 21: 6000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang });
    await p.setViewportSize({ width, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(300);
    return p.evaluate(() => {
      const e = document.getElementById('statsWend');
      const pieces = [].slice.call(e.querySelectorAll('.vp-piece3469'));
      const seps = [].slice.call(e.querySelectorAll('.vp-sep3469'));
      const vis = (el) => getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
      const tops = pieces.map((s) => Math.round(s.getBoundingClientRect().top));
      return {
        text: e.textContent, hidden: e.hidden, pieces: pieces.length, seps: seps.length,
        displays: pieces.map((s) => getComputedStyle(s).display),
        sepsShown: seps.filter(vis).length,
        tops,
        stranded: [].slice.call(e.childNodes).some((n) => n.nodeType === 3 && /\u00b7/.test(n.textContent))
      };
    });
  };
  const narrowTops = {};
  for (const lang of ['hi', 'gu', 'en']) {
    const r = await run(lang, 320);
    narrowTops[lang] = r.tops;
    assert.ok(!r.hidden && r.text, lang + ': the weekend line shows, got ' + JSON.stringify(r));
    assert.equal(r.pieces, 3, lang + ': three items (change, weekends, weekdays), got ' + r.pieces);
    assert.ok(r.displays.every((d) => d === 'block'), lang + ': each item sits on its own line at 320, got ' + JSON.stringify(r.displays));
    assert.equal(r.sepsShown, 0, lang + ': the dots are hidden when the items stack, got ' + r.sepsShown);
    assert.equal(new Set(r.tops).size, 3, lang + ': every item starts its own line, tops ' + JSON.stringify(r.tops));
    assert.equal(r.stranded, false, lang + ': no dot is left as bare text that could end a line');
    assert.ok(r.text.indexOf(' \u00b7 ') > 0, lang + ': the line still reads as one sentence with its dots, got "' + r.text + '"');
  }
  const wide = await run('hi', 1280);
  assert.ok(wide.displays.every((d) => d === 'inline'), 'wide screens keep the items on one line, got ' + JSON.stringify(wide.displays));
  assert.equal(wide.seps, 2, 'three items carry two dots, got ' + wide.seps);
  assert.equal(wide.sepsShown, wide.seps, 'the dots show again on a wide screen, got ' + wide.sepsShown + ' of ' + wide.seps);
  assert.ok(Math.max.apply(null, wide.tops) - Math.min.apply(null, wide.tops) <= 24, 'the items share a line on a wide screen, tops ' + JSON.stringify(wide.tops));
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the weekend items take their own line on a narrow screen and share one when wide: narrow tops '
    + JSON.stringify(narrowTops) + ', wide tops ' + JSON.stringify(wide.tops));
});

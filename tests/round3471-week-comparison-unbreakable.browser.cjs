// Round 9615: the subject is unchanged - the week line's two items stack at 320 with the dot stepped aside,
// and on a wide screen they sit on one line with the dot back - but its last assertion pinned the English
// text as "N hr M min". This fixture seeds three days at 50 min and the eleven before at 20 min, so the
// week total is 50 min on a Monday (the week holds one day), 1 hr 40 min on a Tuesday, and so on: the
// assertion only held from the day the week passed an hour. The figure is read as a duration now - an
// optional hours part and the minutes - so the shape of the line is what is pinned, not the weekday.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const days = {};
  for (let i = 0; i < 14; i++) days[dk(new Date(now.getTime() - i * 86400000))] = i < 3 ? 3000 : 1200;
  const run = async (lang, width) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 30000, plays: 9, firstDay: s.first, videos: { aaaaaaaaaaa: { secs: 30000, plays: 9, title: 'A' } }, days: s.days, hours: { 21: 30000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang, first: dk(new Date(now.getTime() - 13 * 86400000)) });
    await p.setViewportSize({ width, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const e = document.getElementById('statsWeek');
      const pieces = [].slice.call(e.querySelectorAll('.vp-piece3469'));
      const seps = [].slice.call(e.querySelectorAll('.vp-sep3469'));
      const vis = (el) => getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
      return {
        text: e.textContent, hidden: e.hidden,
        pieces: pieces.map((s) => s.textContent),
        displays: pieces.map((s) => getComputedStyle(s).display),
        tops: pieces.map((s) => Math.round(s.getBoundingClientRect().top)),
        sepsShown: seps.filter(vis).length,
        lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))
      };
    });
  };
  for (const lang of ['en', 'hi', 'gu']) {
    const r = await run(lang, 320);
    assert.ok(!r.hidden && r.text, lang + ': the week line shows, got ' + JSON.stringify(r));
    assert.equal(r.pieces.length, 2, lang + ': the total and the comparison are two items, got ' + JSON.stringify(r.pieces));
    assert.ok(r.displays.every((d) => d === 'block'), lang + ': each item sits on its own line at 320, got ' + JSON.stringify(r.displays));
    assert.equal(r.sepsShown, 0, lang + ': the dot steps aside when the items stack');
    assert.equal(r.lines, 2, lang + ': the line takes two lines, never a split comparison, got ' + r.lines);
    assert.ok(/ \u00b7 /.test(r.text), lang + ': the text still carries its dot, got "' + r.text + '"');
    assert.ok(!/\u00a0/.test(r.text), lang + ': no non-breaking space leaked into the text, got "' + r.text + '"');
  }
  const en = await run('en', 1280);
  assert.ok(en.displays.every((d) => d === 'inline'), 'wide screens keep one line, got ' + JSON.stringify(en.displays));
  assert.equal(en.sepsShown, 1, 'the dot shows again on a wide screen, got ' + en.sepsShown);
  assert.ok(/^This week: (\d+ hr )?\d+ min \u00b7 \d+% (more|less) than last week$/.test(en.text), 'the English line reads as before, at any length of week, got "' + en.text + '"');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the week comparison keeps its pieces unbreakable and reads as one sentence when wide: "'
    + en.text.trim() + '"');
});

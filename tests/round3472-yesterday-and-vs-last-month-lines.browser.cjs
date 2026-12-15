const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const days = {};
  days[dk(new Date(now.getTime() - 86400000))] = 960;        // yesterday: 16 min
  for (let i = 2; i < 6; i++) days[dk(new Date(now.getTime() - i * 86400000))] = 1500; // usual day: 25 min
  // previous month, days 1..cut, 600 sec each; current month today 1200 sec
  const cut = Math.min(now.getDate(), new Date(now.getFullYear(), now.getMonth(), 0).getDate());
  for (let d = 1; d <= cut; d++) days[dk(new Date(now.getFullYear(), now.getMonth() - 1, d))] = 600;
  days[dk(now)] = 1200;
  const run = async (lang, width) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 40000, plays: 12, firstDay: s.first, videos: { aaaaaaaaaaa: { secs: 40000, plays: 12, title: 'A' } }, days: s.days, hours: { 21: 40000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang, first: dk(new Date(now.getFullYear(), now.getMonth() - 1, 1)) });
    await p.setViewportSize({ width, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const read = (id) => {
        const e = document.getElementById(id);
        if (!e) return null;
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
      };
      return { yest: read('statsYest'), cmp: read('statsMonthCmp') };
    });
  };
  for (const lang of ['en', 'hi', 'gu']) {
    const r = await run(lang, 320);
    const y = r.yest, c = r.cmp;
    assert.ok(!y.hidden && y.text, lang + ': the yesterday line shows, got ' + JSON.stringify(y));
    assert.equal(y.pieces.length, 2, lang + ': yesterday is the day and its usual figure, got ' + JSON.stringify(y.pieces));
    assert.ok(y.displays.every((d) => d === 'block'), lang + ': each part of yesterday sits on its own line at 320, got ' + JSON.stringify(y.displays));
    assert.equal(y.sepsShown, 0, lang + ': the yesterday dot steps aside');
    assert.equal(y.lines, 2, lang + ': yesterday takes two lines, got ' + y.lines);
    assert.ok(!/\u00a0/.test(y.text), lang + ': no non-breaking space in the yesterday text');
    assert.ok(!c.hidden && c.text, lang + ': the vs-last-month line shows, got ' + JSON.stringify(c));
    assert.equal(c.pieces.length, 3, lang + ': percentage, days and time are three parts, got ' + JSON.stringify(c.pieces));
    assert.ok(c.displays.every((d) => d === 'block'), lang + ': each part of vs-last-month sits on its own line at 320, got ' + JSON.stringify(c.displays));
    assert.equal(c.sepsShown, 0, lang + ': the vs-last-month dots step aside');
    assert.equal(c.lines, 3, lang + ': vs-last-month takes three lines, got ' + c.lines);
    assert.ok(!/\u00a0/.test(c.text), lang + ': no non-breaking space in the vs-last-month text');
  }
  const en = await run('en', 1280);
  assert.ok(en.yest.displays.every((d) => d === 'inline'), 'wide screens keep yesterday on one line');
  // Round 8503 supersedes this line's "usual day 14 min": that figure now names the days it averages,
  // the way the daily average on the same card does. In this seed those are the four days at 1500 s
  // plus every one of last month's days, so the count is built from the same arithmetic rather than
  // pinned to today's date. The rest of the line - the yesterday figure, the separator, the 320-wide
  // stacking - is unchanged.
  // Round 9603: the usual-day figure is computed rather than pinned. Round 9043 made every duration
  // line floor its minutes, so the average of this seed - 4 days at 1500 s and one at 600 s for every
  // day of last month the line counts - reads 13 min where it read 14 while the card rounded. The
  // arithmetic is the same; the expectation follows the rule the line prints by.
  const yDays = 4 + cut;
  const usualMin = Math.floor(Math.floor((4 * 1500 + cut * 600) / yDays) / 60);
  assert.equal(en.yest.text, 'Yesterday: 16 min \u00b7 usual day ' + usualMin + ' min (' + yDays + ' days)', 'yesterday names the days behind its usual figure, got "' + en.yest.text + '"');
  assert.equal(en.yest.sepsShown, 1, 'the yesterday dot shows again');
  assert.ok(/^Vs last month: [+-]?\d+% \u00b7 \w+ 1-\d+ \u00b7 \d+ (hr|min)/.test(en.cmp.text), 'vs last month reads exactly as before, got "' + en.cmp.text + '"');
  assert.equal(en.cmp.sepsShown, 2, 'both vs-last-month dots show again');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the yesterday and vs-last-month lines read as before, with both dots back when wide: "'
    + en.cmp.text.trim() + '"');
});

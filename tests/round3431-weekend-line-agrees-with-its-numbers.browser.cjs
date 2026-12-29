// Round 9611: the subject is unchanged - the weekend line may not claim a gap its own two figures do not
// show - and the rule now covers both directions of it. Round 3431 was written when 2880 s and 2856 s both
// printed "48 min/day" and asked for "about the same" instead of a percentage; rounds 7515 and 9043 made the
// averages floor, so 47.6 min prints 47 and that fixture shows its gap (47 against 48, -1%). Round 8531 then
// replaced the tie rule with a raw percentage, because calling a real 3% gap "about the same" hid it.
// Both rules hold now, decided in round 9611: a percentage appears only when the printed minutes differ and
// so show the gap it names; when they tie, the line says "about the same" and then gives the gap in the unit
// that separates the two figures - seconds a day - so its size and direction stay on screen.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Dec 1-4 2026 are Tue-Fri (weekdays), Dec 5-6 are Sat-Sun.
  const seed = async (lang, wd, we) => {
    const days = { '2026-12-01': wd, '2026-12-02': wd, '2026-12-03': wd, '2026-12-04': wd, '2026-12-05': we, '2026-12-06': we };
    const total = wd * 4 + we * 2;
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { st: { total, plays: 6, videos: { dQw4w9WgXcQ: { secs: total, plays: 6, title: 'Test video' } }, days, hours: { 20: total } }, lang });
    await boot();
    // The line's own parts are unbreakable (round 3463), so its spaces are non-breaking; the assertions
    // read it as plain text.
    return p.evaluate(() => { const el = document.getElementById('statsWend'); return el && !el.hidden ? el.textContent.trim().replace(/\u00a0/g, ' ') : null; });
  };

  // The minutes differ: 2880 s prints 48 min a day, 2856 s prints 47, so the -1% describes a gap on screen.
  const same = await seed('en', 2880, 2856);
  assert.ok(same, 'the weekend line is shown');
  assert.match(same, /47 min\/day \(2 days\)/, 'the weekend average floors to the minute it prints, got "' + same + '"');
  assert.match(same, /48 min\/day \(4 days\)/, 'the weekday average prints its own figure and day count, got "' + same + '"');
  assert.match(same, /-1%/, 'the percentage describes the gap between those two figures, and its direction, got "' + same + '"');
  assert.ok(!/about the same/i.test(same), 'and two averages a minute apart are not called about the same, got "' + same + '"');

  // The minutes tie: 2880 s and 2930 s both print 48 min a day, and the 50 seconds between them is what the
  // line has to say instead of a percentage.
  const tie = await seed('en', 2880, 2930);
  assert.match(tie, /48 min\/day \(2 days\)/, 'the tie fixture prints the same weekend figure, got "' + tie + '"');
  assert.match(tie, /48 min\/day \(4 days\)/, 'and the same weekday figure, got "' + tie + '"');
  assert.ok(!/%/.test(tie), 'no percentage sits between two figures that print the same, got "' + tie + '"');
  assert.match(tie, /about the same/, 'the line says the two are about the same, got "' + tie + '"');
  assert.match(tie, /weekends 50 sec more a day/, 'and states the gap in seconds, with its direction, got "' + tie + '"');

  // Nothing between them at all: no percentage, and no gap claimed in seconds either.
  const exact = await seed('en', 2880, 2880);
  assert.ok(!/%/.test(exact), 'an even split carries no percentage, got "' + exact + '"');
  assert.match(exact, /about the same/, 'an even split says about the same, got "' + exact + '"');
  assert.ok(!/sec more a day/.test(exact), 'and claims no gap in seconds, got "' + exact + '"');

  const big = await seed('en', 1800, 3600);
  assert.match(big, /\+100%/, 'a gap of printed minutes is still a percentage, got "' + big + '"');
  assert.ok(!/about the same/i.test(big), 'a real gap is not called about the same, got "' + big + '"');

  const hi = await seed('hi', 2880, 2930);
  assert.match(hi, /\u0932\u0917\u092d\u0917 \u092c\u0930\u093e\u092c\u0930/, 'the Hindi tie line says about the same in Hindi, got "' + hi + '"');
  assert.match(hi, /\u0938\u0947\u0915\u0902\u0921 \u092a\u094d\u0930\u0924\u093f\u0926\u093f\u0928 \u091c\u093c\u094d\u092f\u093e\u0926\u093e/, 'and gives the gap in Hindi seconds a day, got "' + hi + '"');
  assert.ok(!/%/.test(hi), 'with no percentage in Hindi either, got "' + hi + '"');
  const gu = await seed('gu', 2880, 2930);
  assert.match(gu, /\u0ab8\u0ac7\u0a95\u0a82\u0aa1 \u0ab0\u0acb\u0a9c \u0ab5\u0aa7\u0ac1/, 'the Gujarati tie line gives the gap in Gujarati, got "' + gu + '"');
  assert.ok(!/%/.test(gu), 'with no percentage in Gujarati either, got "' + gu + '"');

  // The tie line is the longest the rule can make it, so it is the one to check at both phone widths: no
  // piece clipped, and the stats card still inside the viewport.
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 720 });
    await p.waitForTimeout(400);
    const m = await p.evaluate(() => {
      const el = document.getElementById('statsWend');
      const card = document.getElementById('statsBox').parentElement;
      const r = card.getBoundingClientRect();
      const kids = Array.from(el.children).filter((c) => c.textContent.trim()).map((c) => ({ t: c.textContent.trim(), clipped: c.scrollWidth > c.clientWidth + 1 }));
      return { clipped: kids.filter((k) => k.clipped).map((k) => k.t), left: Math.round(r.left), right: Math.round(r.right), inner: window.innerWidth, over: card.scrollWidth > card.clientWidth + 1 };
    });
    assert.deepEqual(m.clipped, [], 'nothing on the tie line is cut off at ' + width + ' px, got ' + JSON.stringify(m));
    assert.ok(m.left >= -1 && m.right <= m.inner + 1, 'the stats card stays inside the ' + width + ' px viewport, got left ' + m.left + ' and right ' + m.right + ' of ' + m.inner);
    assert.equal(m.over, false, 'and the card does not overflow itself at ' + width + ' px');
  }

  console.log('PASS the weekend line claims a gap only as its two figures show it, in seconds when they tie');
});

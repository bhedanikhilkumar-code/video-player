/* Round 9001: the goal line names its own question, so one card stops carrying two "Today:" numbers.

   The goal line and the today strip both opened with "Today:", and both floor their figure (8528) while
   the card's own Today line rounds (7515). At 59 min 59 s of an hour goal the card read "Today: 1 hr" and,
   directly under it, "Today: 59 min / 1 hr (99%)" - two numbers under one word, with the rounding rule
   that explains the gap nowhere on screen. The goal lines say "Today's goal" now. No figure changes.

   Round 9610: the gap this test described is closed at the other end. Round 9043 made the shared formatter
   floor, so the card's Today line floors too: at 3599 s it reads "Today: 59 min" over "Today's goal: 59 min
   / 1 hr (99%)", one figure under two names instead of two figures under one word. The test had been red on
   main since 9043 on the headline it expected ("Today: 1 hr") and on the two-rules cases below; the label
   it was written for, and the rule that the goal figure never claims more than the headline, are unchanged. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-15T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  const seed = (o) => {
    const lang = o.lang, secs = o.secs;
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {};
    // One second short of the hour: the card's Today line rounds to "1 hr", the goal figure floors to 59 min.
    days[key(new Date('2027-05-15T20:30:00'))] = secs;
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 60 }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: secs, plays: 2, firstDay: key(new Date('2027-05-15T20:30:00')), videos: { aaaaaaaaaaa: { secs: secs, plays: 2, title: 'Alpha' } }, days, hours: { 20: secs } }));
  };
  const read = () => p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
    const strip = document.getElementById('todayStrip');
    return { today: g('statsToday'), goal: g('goalStatus'), strip: strip ? strip.textContent.replace(/\s+/g, ' ').trim() : '' };
  });

  await p.evaluate(seed, { lang: 'en', secs: 3599 });
  await boot();
  const en = await read();
  assert.equal(en.today, 'Today: 59 min', 'the card\'s Today line changed: ' + JSON.stringify(en.today));
  assert.match(en.goal, /^Today's goal: 59 min \/ 1 hr \(99%\)/, 'the goal line does not name its own question: ' + JSON.stringify(en.goal));
  assert.ok(!/^Today:/.test(en.goal), 'the goal line still opens with the card\'s Today words: ' + JSON.stringify(en.goal));
  assert.match(en.strip, /Today's goal: 59 min \/ 1 hr \(99%\)/, 'the today strip does not name its own question: ' + JSON.stringify(en.strip));

  // The two other languages come from the language chip rather than a fresh boot: goalRender and
  // todayStripPaint are both registered to repaint on a language change, and a switch is what a person
  // actually does. Each switch waits for the goal line's own words to change, so a silent repaint
  // failure shows up as a timeout rather than as a stale read.
  const langs = {};
  for (const lang of ['hi', 'gu']) {
    const want = lang === 'hi' ? 'आज का लक्ष्य' : 'આજનું લક્ષ્ય';
    await p.evaluate(() => document.getElementById('langBtn').click());
    await p.waitForFunction((w) => { const e = document.getElementById('goalStatus'); return e && e.textContent.indexOf(w) !== -1; }, want, { timeout: 20000 });
    langs[lang] = await read();
  }
  assert.match(langs.hi.goal, /^आज का लक्ष्य: 59 मि \/ 1 घं \(99%\)/, 'the Hindi goal line does not name its question: ' + JSON.stringify(langs.hi.goal));
  assert.match(langs.gu.goal, /^આજનું લક્ષ્ય: 59 મિ \/ 1 કલાક \(99%\)/, 'the Gujarati goal line does not name its question: ' + JSON.stringify(langs.gu.goal));
  assert.match(langs.hi.strip, /आज का लक्ष्य: 59 मि \/ 1 घं \(99%\)/, 'the Hindi strip does not name its question: ' + JSON.stringify(langs.hi.strip));
  assert.match(langs.gu.strip, /આજનું લક્ષ્ય: 59 મિ \/ 1 કલાક \(99%\)/, 'the Gujarati strip does not name its question: ' + JSON.stringify(langs.gu.strip));

  // Round 9001: the invariant the two lines share. The goal's figure can never claim more watching than
  // the card's own Today figure - at any value, not just the one this test seeds. Round 9043 made both
  // lines floor through one formatter, so the two figures are equal now rather than ordered; the check
  // stays because it is what would catch a future round that let one of them round again. Both strings
  // are parsed back to seconds and compared.
  const secsOf = (t) => {
    const h = /(\d+) hr/.exec(t), m = /(\d+) min/.exec(t), s = /(\d+) sec/.exec(t);
    if (s) return Number(s[1]);
    return (h ? Number(h[1]) * 3600 : 0) + (m ? Number(m[1]) * 60 : 0);
  };
  const cases = [[3599, '59 min', '59 min'], [119, '1 min', '1 min'], [30, '30 sec', '30 sec']];
  for (const [secs, headWords, goalWords] of cases) {
    await p.evaluate(seed, { lang: 'en', secs: secs });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    const r = await p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((x) => setTimeout(x, 300));
      const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
      return { today: g('statsToday'), goal: g('goalStatus') };
    });
    const head = r.today.replace(/^Today: /, '');
    const goalFig = (r.goal.replace(/^Today's goal: /, '').split(' / ')[0] || '');
    assert.equal(head, headWords, 'the card\'s headline at ' + secs + ' s: ' + JSON.stringify(r.today));
    assert.equal(goalFig, goalWords, 'the goal figure at ' + secs + ' s: ' + JSON.stringify(r.goal));
    assert.ok(secsOf(goalFig) <= secsOf(head), 'the goal figure claims more than the headline at ' + secs + ' s: ' + JSON.stringify([goalFig, head]));
  }

  console.log('EN ' + JSON.stringify([en.today, en.goal, en.strip]));
  console.log('HI ' + JSON.stringify([langs.hi.goal]));
  console.log('GU ' + JSON.stringify([langs.gu.goal]));
  console.log('PASS 9001: the goal lines name their own question, and the card and the goal agree on one Today figure');
});

/* Round 8554: the goal streak and the share cards' streak name their own rules.

   Two screens report a streak. The goal line counts days that met the daily goal; the week and month
   cards count days with any watching at all. Both read "streak" / "in a row", so a device that met its
   goal on three of five watched days showed "🔥 3 day streak" on the card and "5 days in a row" on the
   picture shared from it - two different numbers under words that look like one rule. Each names its own
   now: "3 day goal streak" and "5 days watched in a row". No figure changes. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-15T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  const seed = (lang) => {
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {};
    // Three days that met a 15 minute goal, then two watched days that did not.
    for (let i = 0; i < 5; i++) { const d = new Date('2027-05-15T20:30:00'); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days[key(d)] = i < 3 ? 1200 : 300; }
    const keys = Object.keys(days).sort();
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15 }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 4200, plays: 6, firstDay: keys[0], videos: { aaaaaaaaaaa: { secs: 4200, plays: 6, title: 'Alpha' } }, days, hours: { 20: 4200 } }));
  };
  const read = () => p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
    const strip = document.getElementById('todayStrip');
    const painted = [];
    const proto = CanvasRenderingContext2D.prototype, orig = proto.fillText;
    proto.fillText = function (t) { painted.push(String(t)); return orig.apply(this, arguments); };
    const card = document.getElementById('monthCardBtn294'); if (card) card.click();
    await new Promise((r) => setTimeout(r, 700));
    proto.fillText = orig;
    return { goal: g('goalStatus'), strip: strip ? strip.textContent.replace(/\s+/g, ' ').trim() : '', painted };
  });

  await p.evaluate(seed, 'en');
  await boot();
  const en = await read();
  assert.match(en.goal, /🔥 3 day goal streak/, 'the goal line does not say which streak it counts: ' + JSON.stringify(en.goal));
  assert.ok(en.goal.indexOf('days in a row') === -1, 'the goal line still borrows the cards\' words: ' + JSON.stringify(en.goal));
  assert.match(en.strip, /🔥 3 day goal streak/, 'the today strip does not say which streak it counts: ' + JSON.stringify(en.strip));
  assert.ok(en.painted.some((t) => /^5 days watched in a row$/.test(t)), 'the month card does not say which streak it counts: ' + JSON.stringify(en.painted.filter((t) => /row|streak/i.test(t))));

  const langs = {};
  for (const lang of ['hi', 'gu']) {
    await p.evaluate(seed, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    langs[lang] = await read();
  }
  assert.match(langs.hi.goal, /🔥 3 दिन की लक्ष्य स्ट्रीक/, 'the Hindi goal line does not name its rule: ' + JSON.stringify(langs.hi.goal));
  assert.ok(langs.hi.painted.some((t) => /^5 दिन लगातार देखे$/.test(t)), 'the Hindi card does not name its rule: ' + JSON.stringify(langs.hi.painted.filter((t) => /लगातार|स्ट्रीक/.test(t))));
  assert.match(langs.gu.goal, /🔥 3 દિવસની લક્ષ્ય સ્ટ્રીક/, 'the Gujarati goal line does not name its rule: ' + JSON.stringify(langs.gu.goal));
  assert.ok(langs.gu.painted.some((t) => /^5 દિવસ સતત જોયા$/.test(t)), 'the Gujarati card does not name its rule: ' + JSON.stringify(langs.gu.painted.filter((t) => /સતત|સ્ટ્રીક/.test(t))));

  console.log('EN ' + JSON.stringify([en.goal, en.painted.filter((t) => /row/.test(t))]));
  console.log('HI ' + JSON.stringify([langs.hi.goal, langs.hi.painted.filter((t) => /लगातार/.test(t))]));
  console.log('GU ' + JSON.stringify([langs.gu.goal, langs.gu.painted.filter((t) => /સતત/.test(t))]));
  console.log('PASS 8554: the goal streak and the cards\' streak each name their own rule, in all three languages');
});

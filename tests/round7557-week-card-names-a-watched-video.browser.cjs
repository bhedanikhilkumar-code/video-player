const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const draw = async (stats) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, stats);
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    return p.evaluate(async () => {
      const seen = [];
      const proto = CanvasRenderingContext2D.prototype, of = proto.fillText;
      proto.fillText = function (t) { seen.push(String(t)); return of.apply(this, arguments); };
      const b = document.getElementById('weekCardBtn'); if (b) b.click();
      await new Promise((r) => setTimeout(r, 700));
      proto.fillText = of;
      return seen;
    });
  };

  // Round 7557: a video started and closed straight away holds a play but no whole second of
  // watching, and it became the week card's "Most watched" - the picture named a video under a line
  // that read "0 sec watched in the last 7 days".
  const barely = await draw({ total: 0.4, plays: 1, firstDay: today, videos: { aaaaaaaaaaa: { secs: 0.4, plays: 1, title: 'Barely started' } }, days: { [today]: 0.4 }, hours: { 21: 0.4 } });
  console.log('sub-second week card drew: ' + JSON.stringify(barely));
  assert.ok(barely.length > 3, 'the week card drew text, got ' + barely.length + ' lines');
  assert.equal(barely.filter((l) => /Most watched/.test(l)).length, 0, 'a card with no whole second of watching names no video, got ' + JSON.stringify(barely.filter((l) => /Most|Barely/.test(l))));
  assert.equal(barely.filter((l) => /Barely started/.test(l)).length, 0, 'and not the video it cannot show a figure for, got ' + JSON.stringify(barely.filter((l) => /Barely/.test(l))));

  // A video with real watching is still named, and a sub-second one beside it does not take its place.
  const real = await draw({ total: 900.4, plays: 2, firstDay: today, videos: { aaaaaaaaaaa: { secs: 0.4, plays: 1, title: 'Barely started' }, bbbbbbbbbbb: { secs: 900, plays: 1, title: 'Real video' } }, days: { [today]: 900.4 }, hours: { 21: 900.4 } });
  console.log('real week card drew: ' + JSON.stringify(real));
  assert.equal(real.filter((l) => /Most watched/.test(l)).length, 1, 'a card with watching names one video, got ' + JSON.stringify(real.filter((l) => /Most/.test(l))));
  assert.ok(real.includes('Real video'), 'and it names the video that was watched, got ' + JSON.stringify(real.filter((l) => /Real|Barely/.test(l))));
  assert.ok(!real.includes('Barely started'), 'the sub-second video is not named, got ' + JSON.stringify(real.filter((l) => /Barely/.test(l))));
});

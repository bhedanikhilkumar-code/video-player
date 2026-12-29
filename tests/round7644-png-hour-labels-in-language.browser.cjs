const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-16T12:00:00Z') });
  await p.setViewportSize({ width: 390, height: 1200 });
  const draw = async (lang) => {
    await p.evaluate((lang) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1500, plays: 2, firstDay: '2027-05-01', videos: { aaaaaaaaaaa: { secs: 1500, plays: 2, title: 'A' } }, days: { '2027-05-16': 1500 }, hours: { 6: 600, 18: 900 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, lang);
    await boot();
    return p.evaluate(async () => {
      window.__drawn = [];
      if (!window.__hooked7644) {
        window.__hooked7644 = true;
        const orig = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (t) { try { window.__drawn.push(String(t)); } catch (e) {} return orig.apply(this, arguments); };
      }
      const b = document.getElementById('statsPngBtn'); if (b) b.click();
      await new Promise((r) => setTimeout(r, 400));
      return window.__drawn.slice();
    });
  };

  const en = await draw('en');
  console.log('saved image drew en: ' + JSON.stringify(en));
  assert.ok(en.some((t) => /12\s*AM/i.test(t)), 'English keeps its own hour labels, got ' + JSON.stringify(en.slice(0, 8)));

  const hi = await draw('hi');
  console.log('saved image drew hi: ' + JSON.stringify(hi));
  // Round 7644: the saved image drew its hour labels from the system locale, so a Hindi phone
  // saved a chart with English day words in it - the defect round 3427 removed from the chart on
  // screen. The image uses the app's own day-part words now.
  assert.ok(!hi.some((t) => /\b\d{1,2}\s*[ap]\.?m\b/i.test(t)), 'no English day words in a Hindi image, got ' + JSON.stringify(hi));
  assert.ok(hi.some((t) => /सुबह/.test(t)), 'the morning label is the app word, got ' + JSON.stringify(hi));

  const gu = await draw('gu');
  console.log('saved image drew gu: ' + JSON.stringify(gu));
  assert.ok(!gu.some((t) => /\b\d{1,2}\s*[ap]\.?m\b/i.test(t)), 'no English day words in a Gujarati image, got ' + JSON.stringify(gu));
});

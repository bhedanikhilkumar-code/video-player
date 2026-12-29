const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  const days = {};
  for (let i = 0; i < 20; i++) days[ago(i)] = 900 + (i % 4) * 300;
  const videos = { dQw4w9WgXcQ: { secs: 3600, plays: 4, title: 'Test video one' }, aaaaaaaaaaa: { secs: 1800, plays: 2, title: 'Test video two' } };
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 6, firstDay: a.first, videos: a.videos, days: a.days, hours: { 20: 5400 } }));
  }, { days, videos, total: 20000, first: ago(19) });
  await boot();

  // Round 9007: the DOM counterpart of round 9006. A panel whose own closure throws leaves its
  // container empty while the page still loads, and nothing that does not open it can see that - the
  // same shape as the two share cards that drew nothing after 8552. Each panel is opened by the
  // control a person presses and has to show something: text, or at least children.
  const panels = [
    { btn: 'statsBtn', panel: 'statsBox', name: 'Watch stats' },
    { btn: 'calBtn', panel: 'calPanel', name: 'Watch calendar' },
    { btn: 'hxBtn', panel: 'hxPanel', name: 'Import history' },
    { btn: 'binBtn', panel: 'binPanel', name: 'Recycle bin' },
    { btn: 'selBtn', panel: 'selPanel', name: 'Selection tools' },
    { btn: 'plPasteBtn', panel: 'plPastePanel', name: 'Paste a playlist' },
  ];
  const results = [];
  for (const s of panels) {
    const out = await p.evaluate(async (panel) => {
      const b = document.getElementById(panel.btn);
      const el = document.getElementById(panel.panel);
      if (!b) return { missingBtn: true };
      if (!el) return { missingPanel: true };
      b.click();
      await new Promise((r) => setTimeout(r, 500));
      return { hidden: el.hidden, text: (el.innerText || '').trim(), kids: el.childElementCount };
    }, s);
    results.push({ s, out });
  }

  const noBtn = results.filter((r) => r.out.missingBtn || r.out.missingPanel).map((r) => r.s.name + ' (' + r.s.btn + ' -> ' + r.s.panel + ')');
  assert.deepEqual(noBtn, [], 'panels whose control or container is not on the page: ' + JSON.stringify(noBtn));
  const stillShut = results.filter((r) => r.out.hidden === true).map((r) => r.s.name + ' (' + r.s.panel + ')');
  assert.deepEqual(stillShut, [], 'panels that did not open when their control was pressed: ' + JSON.stringify(stillShut));
  const empty = results.filter((r) => !r.out.hidden && !r.out.text && r.out.kids === 0).map((r) => r.s.name + ' (' + r.s.panel + ')');
  assert.deepEqual(empty, [], 'panels that opened and showed nothing - a dead panel, not a stale pin: ' + JSON.stringify(empty));
  console.log('PASS 9007: every panel opened with content - ' + results.map((r) => r.s.name + ' ' + r.out.kids + ' children, ' + r.out.text.length + ' chars').join(', '));
});

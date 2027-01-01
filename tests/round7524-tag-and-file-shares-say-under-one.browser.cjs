const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  await p.evaluate((s) => {
    const vids = { aaa: { secs: 60, plays: 1, title: 'Small' }, bbb: { secs: 20000, plays: 3, title: 'Big' } };
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 20060, plays: 4, firstDay: s.today, videos: vids, days: { [s.today]: 20060 }, hours: { 21: 20060 } }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ aaa: ['small'], bbb: ['big'] }));
    localStorage.setItem('vp-chanmap.v1', JSON.stringify({ aaa: 'Small Channel', bbb: 'Big Channel' }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { today });
  await p.setViewportSize({ width: 390, height: 900 });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(350);
  const seen = await p.evaluate(() => {
    const btn = document.getElementById('statsTagBtn'); if (btn && !btn.hidden) btn.click();
    const list = document.getElementById('statsTagList');
    return {
      tags: list ? Array.from(list.children).map((c) => c.textContent.replace(/\s+/g, ' ').trim()) : [],
      saved: (window.__vpBreakdownLines3453 || function () { return []; })(),
    };
  });

  // Round 7524: a tag or channel with a whole minute of watching printed "0%" in the tag list and in
  // the saved text file, beside its own minute - the same contradiction round 7517 removed from the
  // channel rows. Both say "<1%" now, so the file matches the card.
  const small = seen.tags.find((t) => t.indexOf('small ') === 0);
  assert.ok(small, 'the small tag is listed, got ' + JSON.stringify(seen.tags));
  assert.match(small, /1 min \u00b7 <1%/, 'a minute out of five and a half hours is under a percent, not none, got ' + JSON.stringify(small));
  const savedSmall = seen.saved.find((l) => l.indexOf('small \u00b7') === 0);
  assert.ok(savedSmall, 'the saved file carries the tag list, got ' + JSON.stringify(seen.saved));
  assert.match(savedSmall, /<1%/, 'the saved tag line says the same as the card, got ' + JSON.stringify(savedSmall));
  const savedChan = seen.saved.find((l) => l.indexOf('Small Channel \u00b7') === 0);
  assert.ok(savedChan, 'the saved file carries the channel list, got ' + JSON.stringify(seen.saved));
  assert.match(savedChan, /<1%/, 'the saved channel line says the same as the card, got ' + JSON.stringify(savedChan));
  assert.ok(seen.saved.every((l) => !/ \u00b7 0%$/.test(l)), 'no saved line claims a share of nothing, got ' + JSON.stringify(seen.saved));

  // Round 7686 supersedes the 100% this line used to expect: the big tag holds 20000 of 20060
  // seconds and the small tag's minute is listed beside it, so the row stops at 99%. The "<1%"
  // wording and the saved file's match with the card are unchanged.
  assert.ok(seen.tags.some((t) => /^big .*99%$/.test(t)), 'got ' + JSON.stringify(seen.tags));
});

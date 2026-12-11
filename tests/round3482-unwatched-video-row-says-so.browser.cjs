const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const days = { [dk(now)]: 900 };
  const vids = {
    aaaaaaaaaaa: { secs: 900, plays: 2, title: 'Watched' },
    bbbbbbbbbbb: { secs: 0, plays: 0, title: 'Opened only' },
    ccccccccccc: { secs: 0, plays: 3, title: 'Started thrice' }
  };
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 900, plays: 5, firstDay: s.today, videos: s.vids, days: s.days, hours: { 21: 900 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, vids, lang, today: dk(now) });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(400);
    return p.evaluate(() => [].slice.call(document.querySelectorAll('#statsList li')).map((li) => {
      const t = li.querySelector('.stats-li-title'), n = li.querySelector('.stats-li-nums');
      return { title: t ? t.textContent.trim() : '', nums: n ? n.textContent.trim() : '', all: li.textContent.replace(/\s+/g, ' ').trim() };
    }));
  };
  const en = await run('en');
  const byTitle = (rows, t) => rows.find((r) => r.title === t);
  const watched = byTitle(en, 'Watched'), opened = byTitle(en, 'Opened only'), thrice = byTitle(en, 'Started thrice');
  assert.ok(watched && opened && thrice, 'all three rows are listed, got ' + JSON.stringify(en));
  assert.equal(watched.nums, '15 min \u00b7 2 plays', 'a watched video keeps its time and plays, got "' + watched.nums + '"');
  assert.doesNotMatch(opened.all, /0 sec/, 'a video never watched does not say 0 sec, got "' + opened.all + '"');
  assert.match(opened.nums, /No watching/, 'it says no watching, got "' + opened.nums + '"');
  assert.doesNotMatch(thrice.all, /0 sec/, 'a video with plays but no time does not say 0 sec, got "' + thrice.all + '"');
  assert.doesNotMatch(thrice.nums, /No watching/, 'and does not claim nothing was watched beside its plays, got "' + thrice.nums + '"');
  assert.match(thrice.nums, /3 plays/, 'it shows its plays, got "' + thrice.nums + '"');
  const hi = await run('hi');
  const hiOpened = byTitle(hi, 'Opened only');
  assert.doesNotMatch(hiOpened.all, /0 \u0938\u0947\u0915\u0902\u0921/, 'Hindi does not say 0 seconds, got "' + hiOpened.all + '"');
  const gu = await run('gu');
  const guOpened = byTitle(gu, 'Opened only');
  assert.doesNotMatch(guOpened.all, /0 \u0ab8\u0ac7\u0a95\u0a82\u0aa1/, 'Gujarati does not say 0 seconds, got "' + guOpened.all + '"');
});

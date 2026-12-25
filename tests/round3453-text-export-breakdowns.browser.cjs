const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 6000;
  const videos = { aaaaaaaaaaa: { secs: 3600, plays: 2, title: 'A' }, bbbbbbbbbbb: { secs: 1800, plays: 1, title: 'B' }, ccccccccccc: { secs: 600, plays: 1, title: 'C' } };
  const run = async (lang, cm, tg) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 6000, plays: 4, videos: s.videos, days: s.days, hours: { 21: 6000 } }));
      localStorage.setItem('vp-chanmap.v1', JSON.stringify(s.cm));
      localStorage.setItem('vp-tags.v1', JSON.stringify(s.tg));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang, videos, days, cm, tg });
    await boot();
    const text = await p.evaluate(() => {
      window.__blobText = null; const OB = window.Blob;
      window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
      document.getElementById('statsTxtBtn').click();
      return window.__blobText;
    });
    return text.split('\n');
  };
  const cm = { aaaaaaaaaaa: 'Alpha', bbbbbbbbbbb: 'Beta', ccccccccccc: 'Alpha' };
  const tg = { aaaaaaaaaaa: ['Workout', 'music'], bbbbbbbbbbb: ['workout'], ccccccccccc: ['Cooking'] };
  const en = await run('en', cm, tg);
  const ci = en.indexOf('Channel breakdown:');
  assert.ok(ci > 0, 'the file has a Channel breakdown section, got ' + JSON.stringify(en.slice(0, 30)));
  assert.equal(en[ci + 1], 'Alpha \u00b7 1 hr 10 min \u00b7 70%');
  assert.equal(en[ci + 2], 'Beta \u00b7 30 min \u00b7 30%');
  assert.equal(en[ci + 3], 'of time on videos with a known channel');
  const ti = en.indexOf('Tag breakdown:');
  assert.ok(ti > ci, 'the file has a Tag breakdown section after it');
  assert.equal(en[ti + 1], 'Workout \u00b7 1 hr 30 min \u00b7 90%');
  assert.equal(en[ti + 2], 'music \u00b7 1 hr \u00b7 60%');
  assert.equal(en[ti + 3], 'Cooking \u00b7 10 min \u00b7 10%');
  // Round 8502: the saved file's tag note carries the newer sentence (the shares can add up past
  // 100%); this line recorded the older one.
  assert.equal(en[ti + 4], 'of time on tagged videos. A video with several tags counts in each of them, so these shares can add up to more than 100%.');
  assert.ok(en.indexOf('Last 7 days:') > 0 && en.indexOf('Most watched:') > ti, 'the other sections stay in place');
  // One channel needs no section; no tags needs none.
  const lean = await run('en', { aaaaaaaaaaa: 'Alpha', ccccccccccc: 'Alpha' }, {});
  assert.ok(!lean.includes('Channel breakdown:') && !lean.includes('Tag breakdown:'), 'no sections without two channels or any tag');
  const hi = await run('hi', cm, tg);
  assert.ok(hi.some((l) => /^चैनल के हिसाब से:$/.test(l)) && hi.some((l) => /^टैग के हिसाब से:$/.test(l)), 'Hindi headings, got ' + JSON.stringify(hi.slice(0, 30)));
});

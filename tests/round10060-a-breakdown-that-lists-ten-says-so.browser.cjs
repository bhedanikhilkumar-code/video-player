// Round 10060: a breakdown that lists ten names says so when there are more.
//
// The channel and tag breakdowns draw ten rows and then the shares note. With fifteen channels and fifteen tags the card
// listed ten of each and said nothing about the other five, so a person reading "9%" down the column had no way to know
// the list had been cut.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (n) => p.evaluate((count) => {
    const vids = {}, chans = {}, tags = {};
    for (let i = 0; i < count; i++) {
      const id = 'vid' + String(i).padStart(8, '0');
      vids[id] = { secs: 600 + i * 60, plays: 2, title: 'vid ' + i };
      chans[id] = 'Chan ' + i;
      tags[id] = ['tag' + i];
    }
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ videos: vids, plays: 30, total: 9000, days: {}, hours: {} }));
    localStorage.setItem('vp-chanmap.v1', JSON.stringify(chans));
    localStorage.setItem('vp-tags.v1', JSON.stringify(tags));
  }, n);
  const openBoth = async () => {
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const c = document.getElementById('statsChanBtn'); if (c) c.click(); const t = document.getElementById('statsTagBtn'); if (t) t.click(); });
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const cl = document.getElementById('statsChanList'), tl = document.getElementById('statsTagList');
      return { chanRows: cl ? cl.querySelectorAll('[role=listitem]').length : -1, chanText: cl ? cl.textContent.replace(/\s+/g, ' ').trim() : 'missing',
               tagRows: tl ? tl.querySelectorAll('[role=listitem]').length : -1, tagText: tl ? tl.textContent.replace(/\s+/g, ' ').trim() : 'missing' };
    });
  };

  await seed(4);
  await boot();
  const small = await openBoth();
  assert.ok(small.chanRows === 4 && small.tagRows === 4, 'both breakdowns list every name when there are four: ' + JSON.stringify(small));
  assert.ok(small.chanText.indexOf('Top 10 of') < 0 && small.tagText.indexOf('Top 10 of') < 0, 'a breakdown that fits says nothing about a cut: ' + JSON.stringify(small));

  await seed(15);
  await boot();
  const big = await openBoth();
  assert.ok(big.chanRows === 10 && big.tagRows === 10, 'both breakdowns still draw ten rows: ' + JSON.stringify({ chanRows: big.chanRows, tagRows: big.tagRows }));
  assert.ok(big.chanText.indexOf('Top 10 of 15 channels.') >= 0, 'the channel breakdown says it lists ten of fifteen: ' + JSON.stringify(big.chanText.slice(0, 300)));
  assert.ok(big.tagText.indexOf('Top 10 of 15 tags.') >= 0, 'the tag breakdown says it lists ten of fifteen: ' + JSON.stringify(big.tagText.slice(0, 300)));

  assert.deepEqual(errors, []);
  console.log('PASS a breakdown that lists ten names says so');
}).catch(e => { console.error(e); process.exitCode = 1; });

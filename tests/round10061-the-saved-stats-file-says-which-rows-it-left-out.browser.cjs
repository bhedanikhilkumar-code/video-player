// Round 10061: the saved watch-stats file says which rows it left out.
//
// The file's Channel breakdown and Tag breakdown sections write the same ten rows the card shows and carried no cut line,
// so a person who saved the file and read it later saw ten channels out of fifteen with nothing saying five were missing.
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
  const savedFile = async () => {
    await p.waitForTimeout(1500);
    await p.evaluate(() => {
      window.__captured10061 = null;
      const orig = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (b) { window.__captured10061 = b; return 'blob:captured10061'; };
      const btn = document.getElementById('statsTxtBtn'); if (btn) btn.click();
      URL.createObjectURL = orig;
    });
    await p.waitForTimeout(300);
    return p.evaluate(async () => {
      const b = window.__captured10061;
      return b ? (await b.text()) : 'missing';
    });
  };

  await seed(4);
  await boot();
  const small = await savedFile();
  assert.ok(typeof small === 'string' && small.length > 40, 'the file was written: ' + JSON.stringify(String(small).slice(0, 80)));
  assert.ok(small.indexOf('Top 10 of') < 0, 'a file whose breakdowns fit says nothing about a cut: ' + JSON.stringify(small.slice(0, 200)));

  await seed(15);
  await boot();
  const big = await savedFile();
  assert.ok(big.indexOf('Top 10 of 15 channels.') >= 0, 'the file names the channels it left out: ' + JSON.stringify(big.slice(0, 600)));
  assert.ok(big.indexOf('Top 10 of 15 tags.') >= 0, 'the file names the tags it left out: ' + JSON.stringify(big.slice(0, 600)));
  assert.ok(big.indexOf('Most watched (top 10):') >= 0, 'the most-watched heading still names its own cut: ' + JSON.stringify(big.slice(-400)));

  assert.deepEqual(errors, []);
  console.log('PASS the saved stats file says which rows it left out');
}).catch(e => { console.error(e); process.exitCode = 1; });

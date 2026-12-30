// Round 10055: the saved moments library counts what it hides.
//
// The card says "Every video with saved moments on this device" and lists forty of them. With moments on forty-five videos it
// drew forty rows and said nothing about the other five, so the sentence that promises everything was false by five, and the
// only way to find out was to count the rows.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (n) => p.evaluate((count) => {
    const marks = {};
    for (let i = 0; i < count; i++) marks['vid' + String(i).padStart(8, '0')] = [{ t: 30 + i, name: 'm' }];
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-marks.v1', JSON.stringify(marks));
  }, n);
  const read = () => p.evaluate(() => {
    const list = document.getElementById('momLibList378');
    return { text: list ? list.textContent.replace(/\s+/g, ' ').trim() : 'missing', rows: list ? list.children.length : -1 };
  });

  await seed(5);
  await boot();
  await p.waitForTimeout(1400);
  const small = await read();
  assert.ok(small.text.indexOf(' of ') < 0, 'a list that fits says nothing about a cap: ' + JSON.stringify(small.text.slice(0, 120)));

  await seed(45);
  await boot();
  await p.waitForTimeout(1400);
  const big = await read();
  assert.ok(big.text.indexOf('Showing 40 of 45') >= 0, 'a list cut at forty says so: ' + JSON.stringify(big.text.slice(0, 200)));

  assert.deepEqual(errors, []);
  console.log('PASS the saved moments library counts what it hides');
}).catch(e => { console.error(e); process.exitCode = 1; });

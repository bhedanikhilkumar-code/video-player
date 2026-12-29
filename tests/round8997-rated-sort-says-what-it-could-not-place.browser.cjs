// Round 8997: the rated sort puts unrated videos at the end - it does not read them as zero stars, which
// would put them in the middle of the rated ones as the worst rating. The order was right and the list said
// nothing about it, while the queue's rated sort has said "N unrated videos stayed at the end" since round
// 5656. The same words are used here, so one fact has one voice.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (favs, rates) => p.evaluate(([f, r]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-rate.v1', JSON.stringify(r));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], later: [], queue: [], favs: f }));
  }, [favs, rates]);
  const say = async () => p.evaluate(() => {
    const el = document.getElementById('favLenSay8995');
    return el ? { hidden: el.hidden, text: String(el.textContent || '').trim() } : null;
  });
  const row = (id, title, ts) => ({ id, title, dur: 900, ts });

  // Two rated, two unrated: the unrated ones stay at the end and the line says how many.
  await seed([
    row('dQw4w9WgXc5', 'Unrated A', 2), row('dQw4w9WgXcQ', 'Rated5', 5),
    row('dQw4w9WgXc6', 'Unrated B', 1), row('dQw4w9WgXc2', 'Rated3', 4)
  ], { dQw4w9WgXcQ: 5, dQw4w9WgXc2: 3 });
  await boot();
  assert.equal((await say()) === null || (await say()).hidden, true, 'no line until the rated sort is on');
  await p.evaluate(() => document.getElementById('favSortRateBtn323').click());
  await p.waitForTimeout(700);
  let s = await say();
  assert.equal(s.text, '2 unrated videos stayed at the end', 'the line uses the queue’s words (' + JSON.stringify(s) + ')');
  assert.equal(s.hidden, false, 'and it is showing');

  // One unrated video reads as one.
  await seed([
    row('dQw4w9WgXcQ', 'Rated5', 5), row('dQw4w9WgXc2', 'Rated3', 4), row('dQw4w9WgXc6', 'Unrated B', 1)
  ], { dQw4w9WgXcQ: 5, dQw4w9WgXc2: 3 });
  await boot();
  await p.evaluate(() => document.getElementById('favSortRateBtn323').click());
  await p.waitForTimeout(700);
  s = await say();
  assert.equal(s.text, '1 unrated video stayed at the end', 'one is not "1 unrated videos" (' + JSON.stringify(s) + ')');

  // Every video rated: nothing to say.
  await seed([
    row('dQw4w9WgXcQ', 'Rated5', 5), row('dQw4w9WgXc2', 'Rated3', 4)
  ], { dQw4w9WgXcQ: 5, dQw4w9WgXc2: 3 });
  await boot();
  await p.evaluate(() => document.getElementById('favSortRateBtn323').click());
  await p.waitForTimeout(700);
  s = await say();
  assert.equal(s.hidden, true, 'with every video rated the line goes away (' + JSON.stringify(s) + ')');
  console.log('PASS the rated sort says how many unrated videos stayed at the end, in the queue’s words');
}).catch((e) => { console.error(e); process.exitCode = 1; });

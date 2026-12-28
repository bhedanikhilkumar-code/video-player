// The queue's Filter box answered an empty queue with "0 of 0 shown" over the queue's own
// "Queue is empty. Add links with Add to queue." Two lines for one empty state, and the filter line
// reported a filtering result where nothing could be filtered: there are no rows to show or hide, so
// the count told the person nothing the queue's own sentence did not already say. With no rows to
// count the line now stays out of the way, and it still counts and refuses exactly as before once
// the queue has rows. Round 8438.
const assert = require('node:assert/strict');
const item = (id, title) => ({ id: (id + '0000abcdefghij').slice(0, 11), title, dur: 600, ts: Date.now() });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const boot = async (lib) => {
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(d));
    }, lib);
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(700);
  };
  const line = () => p.evaluate(() => (document.getElementById('qFilterMsg297').textContent || '').replace(/\s+/g, ' ').trim());
  const queueLine = () => p.evaluate(() => {
    const el = [...document.querySelectorAll('#queueList .lib-empty')].find((e) => e.getBoundingClientRect().height > 0);
    return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  const filter = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('qFilter297'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(350);
  };

  // An empty queue: the queue's own sentence is the only line about it.
  await boot({ queue: [], hist: [], favs: [], later: [] });
  assert.match(await queueLine(), /Queue is empty\. Add links with Add to queue\./, 'the queue says it is empty: ' + await queueLine());
  await filter('zzz');
  assert.equal(await line(), '', 'the filter line stays out of the way with no rows to count (' + await line() + ')');
  assert.match(await queueLine(), /Queue is empty\./, 'and the queue still says why it is empty: ' + await queueLine());

  // With rows, the line counts and refuses exactly as before.
  await boot({ queue: [item('q1', 'queue one'), item('q2', 'queue two'), item('q3', 'queue three')], hist: [], favs: [], later: [] });
  await filter('queue one');
  assert.equal(await line(), '1 of 3 shown', 'a matching word counts what is shown (' + await line() + ')');
  await filter('zzz');
  assert.equal(await line(), 'No queue rows match.', 'a word that matches no row still says so (' + await line() + ')');
  await filter('');
  assert.equal(await line(), '', 'and an empty box says nothing at all (' + await line() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS an empty queue gets only its own sentence, and the filter line still counts and refuses once there are rows');
}).catch((e) => { console.error(e); process.exitCode = 1; });

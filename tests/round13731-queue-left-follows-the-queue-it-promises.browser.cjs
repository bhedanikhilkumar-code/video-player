// GUARD-BUDGET: 70 s - one boot, one link load, two queue removals.
// Round 13731 (lane 13): "Queue left" follows the queue it promises to stop at the end of.
//
// The chip arms "Will stop after N more videos" where N is the queue's length at that moment, and says it will stop when the
// queue finishes. Removing a row afterwards left the sentence naming a count the queue can no longer reach - measured on the
// tip: "Will stop after 3 more videos" over a queue of two, so the timer would never stop and the sentence was false.
const assert = require('node:assert/strict');
const label = (p) => p.evaluate(() => document.getElementById('sleepLabel').textContent.trim());

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({
    hist: [], favs: [], later: [],
    queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: '9bZkp7q19f0', title: 'Two' }, { id: 'kJQP7kiw5Fk', title: 'Three' }],
  })));
  await p.reload();
  await p.waitForTimeout(1600);
  await p.locator('#linkInput').fill('https://youtu.be/dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(4000);
  await p.evaluate(() => document.getElementById('sleepQueueBtn279').click());
  await p.waitForTimeout(500);
  assert.equal(await label(p), 'Will stop after 3 more videos', 'the chip arms the queue it can see');

  const removeOne = (name) => p.evaluate((n) => {
    const b = Array.from(document.querySelectorAll('[aria-label^="Remove:"]')).find((x) => new RegExp(n).test(x.getAttribute('aria-label')));
    if (!b) return false;
    b.click();
    return true;
  }, name);

  assert.ok(await removeOne('Three'), 'the third row can be removed');
  await p.waitForTimeout(900);
  assert.equal(await label(p), 'Will stop after 2 more videos', 'the sentence follows the queue down to two');

  assert.ok(await removeOne('Two'), 'the second row can be removed');
  await p.waitForTimeout(900);
  assert.equal(await label(p), 'Will stop after 1 more video', 'the sentence follows the queue down to one');
  console.log('queue left: the count follows the queue');
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

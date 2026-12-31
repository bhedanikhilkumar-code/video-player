// GUARD-BUDGET: 75 s - one boot, two playlist reads: two videos, then the same two plus two new ones.
// Round 16110 (downloader): a playlist import says how many of its videos it left out because they were already queued.
//
// The playlist reader counts three things - what it added, what it skipped as already in the queue, and what it skipped at
// the 50 cap - and the sentence uses only the first unless nothing was added at all ("Those videos are already in the
// queue."). So a playlist of four that shares two videos with the queue said "Added 2 videos from "X" to the queue." with no
// word about the other two: the count is the one thing a person checks against what they asked for, and it was short with no
// reason given.
//
// Mutation: drop the skipped clause and the second read goes back to a bare "Added 2 videos".
const assert = require('node:assert/strict');

const SAID = '2 were already in the queue';

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const TWO = { title: 'Test List', videos: [{ id: 'vid00000001', title: 'One' }, { id: 'vid00000002', title: 'Two' }] };
  const FOUR = { title: 'Test List', videos: [
    { id: 'vid00000001', title: 'One' }, { id: 'vid00000002', title: 'Two' },
    { id: 'vid00000003', title: 'Three' }, { id: 'vid00000004', title: 'Four' }] };
  let answer = TWO;
  await p.route('**/playlist?id=*', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer) }));
  await boot();
  await p.waitForTimeout(1200);

  const read = async (payload) => {
    answer = payload;
    await p.locator('#linkInput').fill('https://www.youtube.com/playlist?list=PLfixture123456');
    await p.locator('#plBtn').click();
    await p.waitForTimeout(1500);
    return p.evaluate(() => (document.getElementById('plStatus') || {}).textContent || '');
  };

  const first = await read(TWO);
  console.log('first ' + JSON.stringify(first));
  assert.match(first, /Added 2 videos/, 'the first read adds the two videos: ' + JSON.stringify(first));

  const second = await read(FOUR);
  console.log('second ' + JSON.stringify(second));
  assert.equal(second.indexOf(SAID) >= 0, true,
    'the second read says how many it left out because they were already queued: ' + JSON.stringify(second));
  assert.match(second, /Added 2 videos/, 'and still says what it added: ' + JSON.stringify(second));
  console.log('PASS the playlist import names the videos it skipped as already queued');
}).catch(error => { console.error(error); process.exitCode = 1; });

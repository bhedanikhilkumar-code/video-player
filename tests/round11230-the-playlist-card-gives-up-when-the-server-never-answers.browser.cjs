/* Round 11230 (w2): the playlist card gives up when the free server never answers.

   The card writes "Waking up the free server. This can take up to a minute, please wait." six seconds after the click,
   and then it waits on a fetch with no deadline of its own - fetch has none - and the button is disabled for the whole
   wait. A free server that accepts the connection and then never answers is not a rare shape on a sleeping host, and in
   that case the card keeps the spinner, keeps the button disabled, and never says anything again.

   This guard stubs the playlist endpoint with a route that never answers, presses the button the way a person does, and
   reads the card. It first checks the card is really waiting (the waking sentence, the button disabled), then waits out
   the minute the sentence itself promises and asks for a give-up line and a button that can be pressed again.
*/
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.route('**/playlist?id=*', () => { /* never answers, like a host that took the connection and slept */ });
  await p.locator('#linkInput').fill('https://www.youtube.com/playlist?list=PLw2probe11230');
  await p.locator('#plBtn').click();

  await p.waitForFunction(() => /Waking up the free server/.test((document.getElementById('plStatus') || {}).textContent || ''), null, { timeout: 20000 });
  const waiting = (await p.locator('#plStatus').textContent()).trim();
  assert.match(waiting, /up to a minute/, 'the card is waiting and says so: ' + waiting);
  assert.equal(await p.locator('#plBtn').isDisabled(), true, 'and the button is held while it waits');

  let said = waiting;
  const started = Date.now();
  while (Date.now() - started < 70000) {
    said = (await p.locator('#plStatus').textContent() || '').trim();
    if (/did not answer within a minute/.test(said)) break;
    await p.waitForTimeout(1000);
  }
  assert.match(said, /did not answer within a minute/, 'the card gives up at the minute it promised: ' + said);
  assert.equal(await p.locator('#plBtn').isDisabled(), false, 'and hands the button back so a person can try again');
  assert.deepEqual(errors, []);
  console.log('PASS a server that never answers reads: "' + said + '" after ' + Math.round((Date.now() - started) / 1000) + 's, with the button live again');
});

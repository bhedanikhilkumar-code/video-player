/* Round 8154 (w2): a chapter list can arrive from a longer copy of the same video - the import takes any
   positive time - and the player clamps a seek past the duration to the end. So the row said "1:40" and
   tapping it landed at the end of a 35 second file with nothing said: the card claimed a position the file
   does not have. A chapter past the end now goes to the end and says why, in the card's own status line.
   Driven with a chapter at 100 s seeded for a 35 s file, tapped through the row's own chip. A chapter inside
   the file is driven too, so the new sentence cannot be shown for a chapter that is fine. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, bytes, errors }) => {
  const b64 = Buffer.from(bytes).toString('base64');
  const NAME = 'same-name.mp4', LM = 1600000000000;
  await c.addInitScript(([name, size, lm]) => {
    try {
      localStorage.setItem('vp-chapters.v1', JSON.stringify({ [name + '|' + size + '|' + lm]: [{ t: 100, n: 'Beyond' }, { t: 5, n: 'Inside' }] }));
    } catch (e) {}
  }, [NAME, bytes.length, LM]);
  await p.goto((process.env.VP_TEST_ORIGIN || 'http://localhost:8443') + '/?cb=8154');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443);
  await p.evaluate(async ([data, name, lm]) => {
    const bin = atob(data), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const f = new File([arr], name, { type: 'video/mp4', lastModified: lm });
    const input = document.getElementById('lpFile');
    Object.defineProperty(input, 'files', { value: [f], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, [b64, NAME, LM]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration) && v.readyState >= 2; }, null, { timeout: 30000 });
  await p.waitForTimeout(500);

  const tap = (t) => p.evaluate((x) => {
    const b = Array.from(document.querySelectorAll('#lpChList .ch-go')).find((e) => e.dataset.t411 === x);
    if (!b) return null; b.click(); return b.textContent;
  }, String(t));
  const status = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const state = () => p.evaluate(() => { const v = document.querySelector('#lpVideo'); return { t: v.currentTime, d: v.duration }; });

  // A chapter inside the file: it goes there and says nothing about the end.
  assert.ok(await tap(5), 'the inside chapter is on the card');
  await p.waitForTimeout(400);
  let s = await state();
  assert.ok(Math.abs(s.t - 5) < 0.6, 'the inside chapter plays from its own time: ' + JSON.stringify(s));
  assert.doesNotMatch(await status(), /past the end/, 'and nothing claims it is past the end: ' + JSON.stringify(await status()));

  // A chapter past the end: it goes to the end and says why.
  assert.ok(await tap(100), 'the beyond chapter is on the card');
  await p.waitForTimeout(500);
  s = await state();
  assert.ok(Math.abs(s.t - s.d) < 0.6, 'a chapter past the end plays from the end: ' + JSON.stringify(s));
  const st = await status();
  assert.match(st, /past the end of this file/, 'and the card says why: ' + JSON.stringify(st));
  assert.match(st, /1:40/, 'naming the time the row claimed: ' + JSON.stringify(st));
});

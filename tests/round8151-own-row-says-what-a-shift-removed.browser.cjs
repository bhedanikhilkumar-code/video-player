/* Round 8151 (w2): a shift far enough earlier takes cues out of the video entirely. The sync row beside the
   own subtitle row says so - "Cues removed before the start: 3" - while the own row's toast said only
   "Timing shifted by -5.0s", so two rows describing one shift disagreed about whether anything was lost, and
   the row a person was pressing was the one that left it out. The own row counts the same cues and says the
   same words now, and says nothing extra when nothing was lost.
   Driven with three cues: a shift earlier that drops one cue, then a shift later that drops none. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration); }, null, { timeout: 30000 });
  await p.evaluate(() => {
    const input = document.getElementById('subFile314');
    const srt = '1\n00:00:01,000 --> 00:00:02,000\nEarly\n\n2\n00:00:03,000 --> 00:00:08,000\nStraddles\n\n3\n00:00:10,000 --> 00:00:12,000\nLate\n';
    const f = new File([srt], 'probe.srt', { type: 'text/plain' });
    Object.defineProperty(input, 'files', { value: [f], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.waitForTimeout(800);
  const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim() : ''; });

  // Five seconds earlier, one press at a time, reading the toast the row fires.
  let last = '';
  for (let i = 0; i < 10; i++) { await p.evaluate(() => document.getElementById('subBack314').click()); await p.waitForTimeout(90); last = await toast(); }
  assert.match(last, /Timing shifted by -5\.0s/, 'the row still says how far it moved: ' + JSON.stringify(last));
  assert.match(last, /Cues removed before the start: 1/, 'and says what the shift took out of the video: ' + JSON.stringify(last));

  // Back to zero and forward: nothing is lost, so nothing is claimed.
  await p.evaluate(() => document.getElementById('subReset314').click());
  await p.waitForTimeout(200);
  for (let i = 0; i < 10; i++) { await p.evaluate(() => document.getElementById('subFwd314').click()); await p.waitForTimeout(90); last = await toast(); }
  assert.match(last, /Timing shifted by 5\.0s/, 'the later shift says how far it moved: ' + JSON.stringify(last));
  assert.doesNotMatch(last, /Cues removed before the start/, 'and claims nothing was removed, because nothing was: ' + JSON.stringify(last));
});

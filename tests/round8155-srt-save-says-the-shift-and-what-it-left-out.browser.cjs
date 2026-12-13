/* Round 8155 (w2): the own subtitle row's save chip writes the cues at their shift and leaves out any cue the
   shift pushed before the start - the file name carries the shift, and the sync row's save beside it says both
   the shift and what it left out. This chip's note said only "Corrected subtitles saved.", so the one chip a
   person presses for a .srt told them the least about the file they had just made.
   Driven with three cues: a five second shift earlier, saved, then the same file saved with no shift. */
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
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const save = async () => { await p.evaluate(() => document.getElementById('subSaveBtn316').click()); await p.waitForTimeout(400); };

  // Five seconds earlier: the note names the shift and the cue it left out.
  for (let i = 0; i < 10; i++) { await p.evaluate(() => document.getElementById('subBack314').click()); await p.waitForTimeout(80); }
  await save();
  let t = (await toast()).trim();
  assert.match(t, /Corrected subtitles saved/, 'the chip still confirms the save: ' + JSON.stringify(t));
  assert.match(t, /\(-5\.0 s\)/, 'and names the shift the file was written at: ' + JSON.stringify(t));
  assert.match(t, /Cues removed before the start: 1/, 'and what the file left out: ' + JSON.stringify(t));

  // No shift, nothing lost: the note is the plain sentence, with nothing bolted on.
  await p.evaluate(() => document.getElementById('subReset314').click());
  await p.waitForTimeout(250);
  await save();
  t = (await toast()).trim();
  assert.equal(t, 'Corrected subtitles saved.', 'an unshifted save says only what it says: ' + JSON.stringify(t));
});

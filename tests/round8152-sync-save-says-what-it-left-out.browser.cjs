/* Round 8152 (w2): with a local file loaded, the sync row's save chip writes the own subtitle row's cues as
   WebVTT - and after round 8150 that file leaves out any cue a shift pushed before the start. Its message said
   only "Subtitles saved (-5.0 s)." while the file had lost a cue, and the same chip on the <track> path does
   append "Cues removed before the start: N". So one chip described the same save two ways depending on which
   path wrote it. The count is one function now, asked for by name, and the local branch says the same words.
   Driven with three cues: a shift earlier that drops one, saved through this chip, then a shift later that
   drops none. */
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

  const msg = () => p.evaluate(() => (document.getElementById('lpSubSyncMsg') || {}).textContent || '');
  const grab = async () => {
    await p.evaluate(() => {
      window.__vpBlobs8152 = [];
      const orig = URL.createObjectURL;
      URL.createObjectURL = function (b) { try { window.__vpBlobs8152.push(b); } catch (e) {} return orig.call(URL, b); };
      document.getElementById('lpSubSaveBtn').click();
    });
    await p.waitForTimeout(600);
    return p.evaluate(async () => { const b = (window.__vpBlobs8152 || [])[0]; return b ? await b.text() : null; });
  };

  // Five seconds earlier: one cue is gone, and the message says so.
  for (let i = 0; i < 10; i++) { await p.evaluate(() => document.getElementById('subBack314').click()); await p.waitForTimeout(80); }
  const vtt = await grab();
  assert.ok(vtt, 'the save chip wrote a file');
  assert.doesNotMatch(vtt, /Early/, 'the file it wrote has left the cue out: ' + JSON.stringify(vtt));
  let m = (await msg()).trim();
  // Round 16921 (w11): the chip says "Subtitles download requested. Your browser chooses where it is saved." now -
  // a later round stopped promising a save the browser decides - so the old /Subtitles saved/ pin could never pass again and
  // the guard has been red on every tree. What it exists for is unchanged: the chip confirms the download and names the cue
  // it left out.
  assert.match(m, /Subtitles download requested/, 'the chip still confirms the download: ' + JSON.stringify(m));
  assert.match(m, /Cues removed before the start: 1/, 'and says what the file it wrote left out: ' + JSON.stringify(m));

  // Later, where nothing is lost: the same chip claims nothing extra.
  await p.evaluate(() => document.getElementById('subReset314').click());
  await p.waitForTimeout(200);
  for (let i = 0; i < 10; i++) { await p.evaluate(() => document.getElementById('subFwd314').click()); await p.waitForTimeout(80); }
  await grab();
  m = (await msg()).trim();
  assert.match(m, /Subtitles download requested/, 'the later save confirms itself: ' + JSON.stringify(m));
  assert.doesNotMatch(m, /Cues removed before the start/, 'and claims nothing was removed, because nothing was: ' + JSON.stringify(m));
});

/* Round 8150 (w2): shifting a subtitle earlier than the start of the video pushed a cue's end past zero, and
   both time stamps clamp a negative time to zero - so the saved file carried a cue reading
   "00:00:00,000 --> 00:00:00,000", a cue of no length that most players drop and some readers choke on. A cue
   that ends at or before zero is not in the video any more; it is left out of the saved file now, a cue that
   straddles zero keeps its start at zero, and the numbering follows what is left. Both formats come from one
   helper, so the .srt the own row saves and the .vtt the sync row saves cannot disagree.
   Driven with three cues and a five second shift earlier: one cue is gone, one straddles zero, one is untouched.
   Not covered here: the download itself (the name and the file reaching the disk), and cues beyond the end of
   the video, which this round did not change. */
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

  // Five seconds earlier, through the row's own chip.
  for (let i = 0; i < 10; i++) { await p.evaluate(() => document.getElementById('subBack314').click()); await p.waitForTimeout(80); }
  const off = await p.evaluate(() => window.__vpSubOffNow314());
  assert.equal(off, -5, 'the offset is five seconds earlier: ' + off);

  // The .vtt the sync row saves, from the app's own builder.
  const vtt = await p.evaluate(() => window.__vpSubVtt314());
  assert.doesNotMatch(vtt, /00:00:00\.000 --> 00:00:00\.000/, 'no zero-length cue in the WebVTT: ' + JSON.stringify(vtt));
  assert.doesNotMatch(vtt, /Early/, 'the cue that ended before the start of the video is gone: ' + JSON.stringify(vtt));
  assert.match(vtt, /00:00:00\.000 --> 00:00:03\.000\nStraddles/, 'the cue that straddles zero starts at zero: ' + JSON.stringify(vtt));
  assert.match(vtt, /00:00:05\.000 --> 00:00:07\.000\nLate/, 'and the cue further in keeps its shifted time: ' + JSON.stringify(vtt));

  // The .srt the own row saves: click the real chip and read the blob it hands the browser.
  await p.evaluate(() => {
    window.__vpBlobs8150 = [];
    const orig = URL.createObjectURL;
    URL.createObjectURL = function (b) { try { window.__vpBlobs8150.push(b); } catch (e) {} return orig.call(URL, b); };
  });
  await p.evaluate(() => document.getElementById('subSaveBtn316').click());
  await p.waitForTimeout(600);
  const srt = await p.evaluate(async () => {
    const b = (window.__vpBlobs8150 || [])[0];
    return b ? await b.text() : null;
  });
  assert.ok(srt, 'the save chip handed the browser a file');
  assert.doesNotMatch(srt, /00:00:00,000 --> 00:00:00,000/, 'no zero-length cue in the .srt: ' + JSON.stringify(srt));
  assert.doesNotMatch(srt, /Early/, 'the cue that ended before the start of the video is gone from the .srt too: ' + JSON.stringify(srt));
  assert.match(srt, /^1\n00:00:00,000 --> 00:00:03,000\nStraddles/m, 'the first cue left is numbered one and starts at zero: ' + JSON.stringify(srt));
  assert.match(srt, /^2\n00:00:05,000 --> 00:00:07,000\nLate/m, 'the second is numbered two and keeps its shifted time: ' + JSON.stringify(srt));
});

/* Round 8153 (w2): the subtitle timing saved on this device was keyed by the file's name and size alone, while
   everything else in the tab keys a file by name, size and last-modified. Two different videos that share a
   name and a size therefore shared one correction: open the second and the row said "(Remembered for this
   file.)" about a file it had never seen, with its subtitles already shifted - and the correction the person
   had made for the first file was gone the moment they touched the second.
   The key carries the timestamp now, and a timing saved under the old key is still read once.
   Driven with two files of the same name and the same bytes but different timestamps: shift the first, then
   open the second and check that it starts at zero and claims nothing. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, bytes, errors }) => {
  const b64 = Buffer.from(bytes).toString('base64');
  const openFile = async (lastModified) => {
    await p.evaluate(async ([data, lm]) => {
      const bin = atob(data), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const f = new File([arr], 'same-name.mp4', { type: 'video/mp4', lastModified: lm });
      const input = document.getElementById('lpFile');
      Object.defineProperty(input, 'files', { value: [f], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, [b64, lastModified]);
    await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration) && v.readyState >= 2; }, null, { timeout: 30000 });
    await p.waitForTimeout(400);
  };
  const loadSub = async () => {
    await p.evaluate(() => {
      const input = document.getElementById('subFile314');
      const srt = '1\n00:00:06,000 --> 00:00:12,000\nCue one\n';
      const f = new File([srt], 'probe.srt', { type: 'text/plain' });
      Object.defineProperty(input, 'files', { value: [f], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await p.waitForTimeout(700);
  };
  const msg = () => p.evaluate(() => (document.getElementById('subMsg314') || {}).textContent || '');
  const off = () => p.evaluate(() => window.__vpSubOffNow314 ? window.__vpSubOffNow314() : null);

  // The first file: shift its subtitles five seconds later.
  await openFile(1600000000000);
  await loadSub();
  await p.evaluate(() => document.getElementById('subFwd5').click());
  await p.waitForTimeout(250);
  assert.equal(await off(), 5, 'the first file carries the shift: ' + await off());

  // A different video with the same name and the same bytes, opened later.
  await openFile(1700000000000);
  await loadSub();
  assert.equal(await off(), 0, 'the second file starts at zero, not with a correction made for another file: ' + await off());
  assert.doesNotMatch(await msg(), /Remembered for this video/, 'and the row does not claim to remember a timing for it: ' + JSON.stringify(await msg()));

  // The first file keeps its own correction when it comes back.
  await openFile(1600000000000);
  await loadSub();
  assert.equal(await off(), 5, 'the first file still has its own timing: ' + await off());
});

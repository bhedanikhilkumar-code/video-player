// Loading another subtitle file must not leave a shift message that belonged to the file before it.
//
// Repaired in round 9159. This pin was written before the timing became a memory of the video (round
// 6006 and after): the correction is kept per video and re-applied to whatever subtitles you load for
// it, and the line says so - "Subtitles shifted by -0.5 s. (Remembered for this video.)" - because a
// silent shift on a freshly loaded file would be exactly the surprise the line exists to prevent.
// So the assertion is not "empty" but "it says remembered, and the new file really is shifted by the
// remembered amount", plus the original point: a language switch must not rebuild the old sentence.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files }) => {
  await pick(files.slice(0, 1));
  const a = 'WEBVTT\n\n00:00:00.400 --> 00:00:01.000\nFirst file line\n';
  const b = 'WEBVTT\n\n00:00:00.800 --> 00:00:01.500\nSecond file line\n';
  const cue = () => p.evaluate(() => { const t = document.querySelector('#lpVideo track'); const tr = t && t.track; return tr && tr.cues && tr.cues[0] ? { start: tr.cues[0].startTime, text: tr.cues[0].text } : null; });
  // Reading a cue once is not a measurement here: applying the remembered shift rebuilds the track, so the
  // cue list is empty for a moment (measured at d58cee9ce79: cues.length 0 right after the new file's cues
  // appear), and the shift itself lands a beat after the cues do. So the read settles first, then asserts.
  const settledCue = async () => {
    let last = null, same = 0;
    for (let i = 0; i < 40; i++) {
      const c = await cue();
      if (c && last && c.start === last.start && c.text === last.text) { if (++same >= 2) return c; } else same = 0;
      last = c;
      await p.waitForTimeout(50);
    }
    return last;
  };

  await p.locator('#lpSubFile').setInputFiles({ name: 'one.vtt', mimeType: 'text/vtt', buffer: Buffer.from(a) });
  await p.waitForFunction(() => document.querySelector('#lpVideo track')?.track?.cues?.length === 1);
  const first = await settledCue();
  assert.ok(first && Math.abs(first.start - 0.4) < 0.05, 'the first file starts where it says: ' + JSON.stringify(first));
  await p.locator('#lpSubMinus05').click();
  assert.match(await p.locator('#lpSubSyncMsg').textContent(), /Subtitles shifted by -0\.5 s\./);

  await p.locator('#lpSubFile').setInputFiles({ name: 'two.vtt', mimeType: 'text/vtt', buffer: Buffer.from(b) });
  await p.waitForFunction(() => { const t = document.querySelector('#lpVideo track')?.track; return t && t.cues && t.cues.length === 1 && /Second file line/.test(t.cues[0].text); });
  const second = await settledCue();
  assert.ok(second && Math.abs(second.start - 0.3) < 0.05, 'the new file is shifted by the remembered correction, not left as written: ' + JSON.stringify(second));
  const line = (await p.locator('#lpSubSyncMsg').textContent()).trim();
  assert.match(line, /Subtitles shifted by -0\.5 s\./, 'the line names the shift the new file is under: ' + JSON.stringify(line));
  assert.match(line, /Remembered for this video/, 'and says it is remembered rather than just made: ' + JSON.stringify(line));

  await p.locator('#langBtn').click();
  // A fixed wait is a coin toss under load (one run read the English line 1.5 s after the tap), so wait for the
  // repaint itself: the line is Devanagari once the switch has rebuilt it.
  await p.waitForFunction(() => /[\u0900-\u097F]/.test((document.getElementById('lpSubSyncMsg') || {}).textContent || ''), null, { timeout: 15000 });
  const after = (await p.locator('#lpSubSyncMsg').textContent()).trim();
  assert.ok(/[\u0900-\u097F]/.test(after), 'a language switch rebuilds it in the new language: ' + JSON.stringify(after));
  assert.doesNotMatch(after, /Subtitles shifted by/, 'and never brings back the English sentence: ' + JSON.stringify(after));
  console.log('PASS a newly loaded subtitle file is shifted by the remembered correction and the line says so');
}).catch((e) => { console.error(e); process.exitCode = 1; });

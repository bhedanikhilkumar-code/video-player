/* Round 8116 (w2): with a local file carrying a subtitle file on BOTH paths - the own-subtitle
   overlay (#subFile314) and the native <track> (#lpSubFile) - the Subtitle sync row's chips moved
   only the track. bump() branches on `if (!subText || !track())`, so with a track present it takes
   the track branch and never touches the own store: the readout said "+5.0 s", the track moved 5 s,
   and the overlay kept painting the file's original cues. One button, one surface moved.
   Measured here: both paths loaded with the same three-cue file, +5.0 s pressed, then the overlay's
   line at 7.0 s and the track's own cue times are read and must agree. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8116.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n\n2\n00:00:04,000 --> 00:00:08,000\nSecond line\n\n3\n00:00:08,000 --> 00:00:12,000\nThird line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8116');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
  await p.waitForTimeout(600);
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(900);
  await p.setInputFiles('#lpSubFile', srt);
  await p.waitForTimeout(1200);

  const both = await p.evaluate(() => ({
    tracks: document.querySelectorAll('#lpVideo track').length,
    src: (document.querySelector('#lpVideo track') || {}).src || '',
  }));
  assert.equal(both.tracks, 1, 'the native track is loaded as well: ' + JSON.stringify(both));
  assert.match(both.src, /^blob:/, 'and it is the app\'s own converted WebVTT blob');

  const line = () => p.evaluate(() => { const o = document.getElementById('subOv314'); return o && !o.hidden ? o.textContent : ''; });
  const trackCues = () => p.evaluate(async () => {
    const tr = document.querySelector('#lpVideo track');
    if (!tr || !tr.src) return null;
    const text = await (await fetch(tr.src)).text();
    const out = [];
    text.split(/\n\n+/).forEach((b) => {
      const m = b.match(/(\d+):(\d+):(\d+)[.,](\d+)\s*-->\s*(\d+):(\d+):(\d+)[.,](\d+)/);
      if (m) out.push([(+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000, (+m[5]) * 3600 + (+m[6]) * 60 + (+m[7]) + (+m[8]) / 1000]);
    });
    return out;
  });

  const before = await trackCues();
  assert.deepEqual(before[0], [0, 4], 'the track starts unshifted: ' + JSON.stringify(before[0]));

  await p.click('#lpSubPlus5');
  await p.waitForTimeout(600);
  const readout = await p.evaluate(() => document.getElementById('lpSubSyncVal').textContent.trim());
  assert.equal(readout, '+5.0 s', 'the row says +5.0 s: ' + JSON.stringify(readout));

  const after = await trackCues();
  assert.deepEqual(after[0], [5, 9], 'the track moved 5 s later: ' + JSON.stringify(after[0]));

  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.pause(); v.currentTime = 7.0; });
  await p.waitForTimeout(500);
  const shown = await line();
  assert.equal(shown, 'First line', 'and the overlay shows the same shifted cue at 7.0 s, not the original one: ' + JSON.stringify(shown));
  await p.evaluate(() => { document.querySelector('#lpVideo').currentTime = 2.0; });
  await p.waitForTimeout(500);
  const at2 = await line();
  assert.equal(at2, '', 'and nothing at 2.0 s, where the unshifted cue used to be: ' + JSON.stringify(at2));

  console.log('Round 8116 one chip two surfaces: a chip moves the track and the overlay together');
});

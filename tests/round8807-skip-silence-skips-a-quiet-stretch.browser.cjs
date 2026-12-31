// Round 8807, a pin: the Skip silence hint promises that quiet stretches of 1.5 seconds or more are skipped on their
// own. Nobody had measured it. This measures it, so a later change that quietly stops the skipping goes red here.
//
// The fixture is tone 0-2s, silence 2-5s, tone 5-10s, built in the test because no other file in the suite has a
// silence in it. The assertion is about the playhead and the sound together: the playhead jumps over the quiet part
// and the sound is there again where it lands, so a jump caused by something else would not pass.
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8807-'));
  const file = path.join(dir, 'Pauses.mp4');
  cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', "aevalsrc='0.5*sin(2*PI*440*t)*((gte(t,0)*lt(t,2))+(gte(t,5)))':d=10:s=44100",
    '-f', 'lavfi', '-i', 'color=c=navy:s=160x90:r=5:d=10',
    '-map', '1:v', '-map', '0:a', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '45', '-c:a', 'aac', '-y', file]);
  await pick([{ name: 'Pauses.mp4', mimeType: 'video/mp4', buffer: fs.readFileSync(file) }]);
  await p.waitForTimeout(400);

  const on = await p.evaluate(() => {
    const b = document.getElementById('lpSilBtn');
    if (!b) return 'missing';
    if (b.getAttribute('aria-pressed') !== 'true') b.click();
    return b.getAttribute('aria-pressed');
  });
  assert.equal(on, 'true', 'Skip silence is on');

  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 0; v.play(); });
  const samples = [];
  for (let i = 0; i < 14; i++) {
    await p.waitForTimeout(400);
    samples.push(await p.evaluate(() => {
      const v = document.querySelector('#lpVideo');
      return { t: Math.round((v.currentTime || 0) * 10) / 10, rms: window.__lpRms275 ? Math.round(window.__lpRms275() * 1000) / 1000 : -1 };
    }));
  }

  const quiet = samples.filter((s) => s.rms >= 0 && s.rms < 0.01);
  assert.ok(quiet.length >= 2, `the silent stretch was really silent (${quiet.length} quiet samples)`);

  let hop = null;
  for (let i = 1; i < samples.length; i++) {
    if (samples[i].t - samples[i - 1].t > 1.2) { hop = { from: samples[i - 1].t, to: samples[i].t, rmsAfter: samples[i].rms }; break; }
  }
  assert.ok(hop, `the playhead jumped over the quiet part: ${JSON.stringify(samples.map((s) => s.t))}`);
  assert.ok(hop.to > 4.5, `and it landed past the silence, not inside it: ${hop.from} to ${hop.to}`);
  assert.ok(hop.rmsAfter > 0.05, `and there is sound where it landed, so it is the skip and not a seek: ${hop.rmsAfter}`);

  assert.deepEqual(errors, []);
  console.log(`PASS round 8807: Skip silence jumped the playhead ${hop.from} to ${hop.to} over a silent stretch, landing on sound`);
});

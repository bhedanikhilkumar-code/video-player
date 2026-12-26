/* Round 8103 (w2): the own-subtitle overlay is force-hidden every 800 ms by a watchdog written
   before round 6136, when only the YouTube tick drove it - it hid the bar whenever the local player
   was visible, so the YouTube bar could not linger over a local file. Since 6136 the local file
   drives the same overlay, and the watchdog now hides the local file's own line: the line only
   comes back on the next timeupdate, so a paused video sitting on a cue shows nothing at all.
   Measured on the tree before the fix: seeked to 1.0 s with the two-cue .srt loaded, the overlay
   read "First line", then paused, and 1.2 s later it was hidden while the cue was still current. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8103.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n\n2\n00:00:04,000 --> 00:00:08,000\nSecond line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8103');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
  await p.waitForTimeout(600);
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(900);

  const line = () => p.evaluate(() => { const o = document.getElementById('subOv314'); return o && !o.hidden ? o.textContent : ''; });
  const seek = async (t) => { await p.evaluate((x) => { document.querySelector('#lpVideo').currentTime = x; }, t); await p.waitForTimeout(500); };

  await seek(1.0);
  let seen = '';
  for (let i = 0; i < 20 && seen !== 'First line'; i++) { seen = await line(); if (seen !== 'First line') await p.waitForTimeout(100); }
  assert.equal(seen, 'First line', 'the cue is on screen while the file plays');

  await p.evaluate(() => document.querySelector('#lpVideo').pause());
  await p.waitForTimeout(200);
  assert.equal(await line(), 'First line', 'the line stays when the file is paused on its cue');
  await p.waitForTimeout(1800);
  const after = await line();
  assert.equal(after, 'First line', 'and it is still there two seconds later, not hidden by the watchdog: ' + JSON.stringify(after));
  const paused = await p.evaluate(() => document.querySelector('#lpVideo').paused);
  assert.equal(paused, true, 'the file really is paused');

  console.log('Round 8103 paused cue: a paused local file keeps its subtitle line on screen');
});

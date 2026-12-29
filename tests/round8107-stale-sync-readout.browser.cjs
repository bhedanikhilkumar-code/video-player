/* Round 8107 (w2): round 8101 made the Subtitle sync row read a local file's timing from the
   own-subtitle store. That mirror only writes when a number arrives, so moving to a file with no
   subtitle file left the previous file's timing on screen: the row read "+1.0 s" and the line under
   it claimed a shift for a video that has no subtitles at all. Measured on the tree before the fix:
   Opening.mp4 with a two-cue .srt shifted to +1.0 s, then Next to Middle.mp4 - the readout still
   read "+1.0 s" and the row still said "Subtitles shifted by +1.0 s." */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8107.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8107');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files);
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
  await p.waitForTimeout(600);
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(900);
  await p.waitForFunction(() => {
    const b = document.getElementById('lpSubMinus05'), v = document.getElementById('lpSubSyncVal');
    if (!b || !v) return false;
    const before = v.textContent;
    b.click();
    const moved = v.textContent !== before;
    if (moved) document.getElementById('lpSubSyncReset').click();
    return moved;
  }, null, { timeout: 10000 });

  const row = () => p.evaluate(() => ({
    val: document.getElementById('lpSubSyncVal').textContent.trim(),
    msg: (document.getElementById('lpSubSyncMsg') || {}).textContent || '',
  }));
  await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('F7');
  await p.waitForTimeout(250);
  await p.keyboard.press('F7');
  await p.waitForTimeout(350);
  const shifted = await row();
  assert.equal(shifted.val, '+1.0 s', 'the first file is shifted a second later: ' + JSON.stringify(shifted.val));
  assert.match(shifted.msg, /shifted by \+1\.0 s/, 'and the row says so: ' + JSON.stringify(shifted.msg));

  // the two readouts are meant to show one number, in both directions: shifting from the
  // own-subtitle row's own chips must move the sync row's readout too
  await p.click('#subFwd314');
  await p.waitForTimeout(350);
  const fromOwn = await row();
  assert.equal(fromOwn.val, '+1.5 s', 'the sync readout follows a shift made on the own row: ' + JSON.stringify(fromOwn.val));

  await p.click('#lpNext');
  await p.waitForTimeout(1200);
  const name = await p.evaluate(() => (window.__vpLocalQueue443.fileIdentity509() || {}).name || '');
  assert.equal(name, 'Middle.mp4', 'the second file is playing: ' + name);
  const after = await row();
  assert.equal(after.val, '0.0 s', 'the row is back to zero for a file with no subtitles: ' + JSON.stringify(after.val));
  assert.doesNotMatch(after.msg, /shifted by/, 'and it does not claim a shift that is not there: ' + JSON.stringify(after.msg));

  console.log('Round 8107 stale sync readout: the timing row resets when the next file has no subtitles');
});

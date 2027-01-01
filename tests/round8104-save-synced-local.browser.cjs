/* Round 8104 (w2): the Save synced subtitles chip reads the video's <track>, which a local file never
   has - the same reason the timing keys were dead before round 8101 - so with a local file and a
   shifted subtitle it answered "Load a subtitle file first, then adjust." while the own-subtitle row
   beside it could save the same file. The chip writes the shifted .vtt now, built from the
   own-subtitle cue store, with the offset in its name like the YouTube path already does.
   Measured on the tree before the fix: local clip + two-cue .srt, F6 to -0.5 s, click Save - no
   download event at all and the row said to load a subtitle file. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8104.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n\n2\n00:00:04,000 --> 00:00:08,000\nSecond line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8104');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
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
  await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('F6');
  await p.waitForTimeout(300);
  const shown = await p.evaluate(() => document.getElementById('lpSubSyncVal').textContent.trim());
  assert.equal(shown, '-0.5 s', 'the timing is shifted half a second earlier: ' + shown);

  const got = await new Promise((resolve) => {
    const done = (d) => resolve(d);
    p.once('download', done);
    setTimeout(() => resolve(null), 4000);
    p.click('#lpSubSaveBtn').catch(() => {});
  });
  const msg = await p.evaluate(() => document.getElementById('lpSubSyncMsg').textContent);
  assert.ok(got, 'the Save chip produced a file: ' + JSON.stringify(msg));
  const name = got.suggestedFilename();
  assert.match(name, /^subtitles-synced-minus-0\.5s\.vtt$/, 'the name carries the shift: ' + name);
  // download.path() is refused when the browser is driven remotely ("Path is not available when connecting remotely"),
  // which is how a lane's browser runs on this box. saveAs writes the same file to a local path, so the guard reads that.
  const local = '/tmp/round8104-synced.vtt';
  await got.saveAs(local);
  const text = fs.readFileSync(local, 'utf8');
  assert.match(text, /^WEBVTT/, 'the file is WebVTT: ' + JSON.stringify(text.slice(0, 20)));
  assert.match(text, /00:00:00\.000 --> 00:00:03\.500\nFirst line/, 'the first cue is half a second earlier: ' + JSON.stringify(text));
  assert.match(text, /00:00:03\.500 --> 00:00:07\.500\nSecond line/, 'and so is the second: ' + JSON.stringify(text));

  // the own-subtitle row's own save chip, from the same state, must write the same cues at the same
  // shift - a test that only checked each chip alone would let the two drift apart
  const other = await new Promise((resolve) => {
    p.once('download', (d) => resolve(d));
    setTimeout(() => resolve(null), 4000);
    p.click('#subSaveBtn316').catch(() => {});
  });
  assert.ok(other, 'the own-subtitle row\'s save chip also writes a file');
  const cues = (text) => text.split(/\n\n+/).filter((b) => /-->/.test(b)).map((b) => {
    const m = b.match(/(\d+):(\d+):(\d+)[.,](\d+)\s*-->\s*(\d+):(\d+):(\d+)[.,](\d+)/);
    const sec = (h, mi, se, ms) => (+h) * 3600 + (+mi) * 60 + (+se) + (+ms) / 1000;
    return [sec(m[1], m[2], m[3], m[4]), sec(m[5], m[6], m[7], m[8]), b.split(/\n/).slice(-1)[0].trim()];
  });
  const localOther = '/tmp/round8104-own.vtt';
  await other.saveAs(localOther);
  const a = cues(text), b2 = cues(fs.readFileSync(localOther, 'utf8'));
  assert.deepEqual(a, b2, 'both save chips write the same cues at the same shift: ' + JSON.stringify({ a, b: b2 }));

  console.log('Round 8104 save synced local: both save chips write the same shifted cues for a local file');
});

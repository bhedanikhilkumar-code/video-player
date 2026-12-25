// Round 9364: a subtitle file the app saved is not shifted a second time when it is loaded back.
//
// "Save synced subtitles" writes the cue times with the shift already applied, and the shift is also remembered per
// video - so loading the app's own file back applied the correction again: a cue saved at 2.000 s came back at 3.500 s,
// while the row still read "Subtitles saved". The file now carries a WebVTT NOTE line saying how much shift is inside
// it. That is a fact about the contents, not about the name: the second case below renames the file first, which a
// person may well do, and it must still not shift twice. A file from anywhere else has no note, so nothing changes.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1200);
  await p.setInputFiles('#subFile314', __dirname + '/f6-sync.vtt');
  await p.waitForTimeout(1200);
  const start = await p.evaluate(() => window.__vpSubVtt314 ? window.__vpSubVtt314() : '');
  assert.match(start, /00:00:00\.500 --> 00:00:01\.500/, 'the file loads at its own timing: ' + JSON.stringify(start.slice(0, 80)));

  for (let i = 0; i < 3; i++) { await p.click('#lpSubPlus05'); await p.waitForTimeout(120); }
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.click('#lpSubSaveBtn')]);
  const saved = fs.readFileSync(await dl.path(), 'utf8');
  assert.match(saved, /^WEBVTT[\s\S]*NOTE vp-shift=1\.5/, 'the saved file says how much shift it carries: ' + JSON.stringify(saved.slice(0, 90)));
  assert.match(saved, /00:00:02\.000 --> 00:00:03\.000/, 'and carries the shifted cue times: ' + JSON.stringify(saved.slice(0, 90)));
  const savedCue = saved.match(/(\d\d:\d\d:\d\d\.\d\d\d) --> /)[1];

  const loadBack = async (name) => {
    await p.setInputFiles('#subFile314', { name, mimeType: 'text/vtt', buffer: Buffer.from(saved, 'utf8') });
    await p.waitForTimeout(1600);
    return p.evaluate(() => ({
      vtt: window.__vpSubVtt314 ? window.__vpSubVtt314() : '',
      note: (document.getElementById('subMsg314') || {}).textContent || '',
      row: (document.getElementById('lpSubSyncMsg') || {}).textContent || '',
    }));
  };

  const same = await loadBack(dl.suggestedFilename());
  const sameCue = (same.vtt.match(/(\d\d:\d\d:\d\d\.\d\d\d) --> /) || [])[1];
  assert.equal(sameCue, savedCue, 'the file comes back at the timing it was saved with (saved ' + savedCue + ', loaded ' + sameCue + ')');
  assert.match(same.note, /already carries the timing saved in it/i, 'and the row says why the shift is at zero: ' + same.note);
  assert.match(same.note, /\+1\.5 s/, 'naming the correction the file carries: ' + same.note);

  const renamed = await loadBack('my subtitles (1).vtt');
  const renamedCue = (renamed.vtt.match(/(\d\d:\d\d:\d\d\.\d\d\d) --> /) || [])[1];
  assert.equal(renamedCue, savedCue, 'a renamed copy is read the same way (saved ' + savedCue + ', loaded ' + renamedCue + ')');
  assert.match(renamed.note, /already carries the timing saved in it/i, 'and still says why the shift is at zero: ' + renamed.note);

  console.log('Round 9364: saved ' + savedCue + ', loaded back same name ' + sameCue + ', renamed ' + renamedCue + '. Row: "' + renamed.note.trim() + '"');
  process.exit(0);
});

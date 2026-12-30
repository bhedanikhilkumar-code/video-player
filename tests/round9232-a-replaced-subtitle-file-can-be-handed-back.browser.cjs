// Round 9232: a subtitle file that was replaced by the other row can be handed back.
//
// Round 9231 made the file picked last win, which is right - but the file it discarded came from a file dialog, so
// "pick it again" costs a person a browse, not a tap. The note now offers the old layer back the same way the list's
// destructive actions do, and this test proves it in both directions: an own file replacing a track file, and a track
// file replacing an own file.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9232-'));
  const track = path.join(dir, 'track.vtt');
  const own = path.join(dir, 'own.vtt');
  fs.writeFileSync(track, 'WEBVTT\n\n00:00:01.000 --> 00:00:06.000\nfrom the track\n');
  fs.writeFileSync(own, 'WEBVTT\n\n00:00:01.000 --> 00:00:06.000\nfrom my own file\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(500);

  const look = async () => {
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 2; });
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const v = document.getElementById('lpVideo'), o = document.getElementById('subOv314');
      const tt = v.textTracks && v.textTracks[0];
      const live = tt && tt.cues ? [...tt.cues].filter((c) => c.startTime <= v.currentTime && v.currentTime < c.endTime).map((c) => c.text) : [];
      const undo = document.querySelector('#vpToast .vp-undo');
      return {
        overlay: o ? ((o.hidden ? '' : o.textContent) || '').trim() : '',
        trackCues: live,
        ownMsg: (document.getElementById('subMsg314') || {}).textContent || '',
        trackMsg: (document.getElementById('lpSubMsg') || {}).textContent || '',
        undo: undo ? undo.textContent : '',
      };
    });
  };
  const undo = async () => {
    const clicked = await p.evaluate(() => {
      const b = document.querySelector('#vpToast .vp-undo');
      if (!b) return false;
      b.click();
      return true;
    });
    assert.ok(clicked, 'the note offers the old file back');
    await p.waitForTimeout(900);
  };

  // own file replaces a track file, then Undo brings the track back
  await p.setInputFiles('#lpSubFile', track); await p.waitForTimeout(1200);
  await p.setInputFiles('#subFile314', own); await p.waitForTimeout(1200);
  const a = await look();
  assert.ok(/replaced by your own file/i.test(a.trackMsg), 'the track row says it was replaced (' + JSON.stringify(a) + ')');
  assert.ok(/undo/i.test(a.undo), 'and the note offers Undo (' + JSON.stringify(a) + ')');
  await undo();
  const b = await look();
  assert.deepEqual(b.trackCues, ['from the track'], 'Undo hands the track file back (' + JSON.stringify(b) + ')');
  assert.equal(b.overlay, '', 'and the own line gives the screen back (' + JSON.stringify(b) + ')');
  assert.ok(/loaded/i.test(b.trackMsg), 'the track row says its file is loaded (' + JSON.stringify(b) + ')');
  assert.ok(/replaced by this file/i.test(b.ownMsg), 'the own row says its file was replaced (' + JSON.stringify(b) + ')');

  // and the other direction: a track file replaces the own file, then Undo brings the own line back
  await p.setInputFiles('#subFile314', own); await p.waitForTimeout(1200);
  await p.setInputFiles('#lpSubFile', track); await p.waitForTimeout(1200);
  const c = await look();
  assert.ok(/replaced by this file/i.test(c.ownMsg), 'the own row says it was replaced (' + JSON.stringify(c) + ')');
  assert.ok(/undo/i.test(c.undo), 'and the note offers Undo (' + JSON.stringify(c) + ')');
  await undo();
  const d = await look();
  assert.equal(d.overlay, 'from my own file', 'Undo hands the own file back (' + JSON.stringify(d) + ')');
  assert.deepEqual(d.trackCues, [], 'and the track file gives the screen back (' + JSON.stringify(d) + ')');
  assert.ok(/loaded/i.test(d.ownMsg), 'the own row says its file is loaded (' + JSON.stringify(d) + ')');
  assert.ok(/replaced by your own file/i.test(d.trackMsg), 'the track row says its file was replaced (' + JSON.stringify(d) + ')');

  console.log('PASS ' + JSON.stringify(b) + ' | ' + JSON.stringify(d));
});

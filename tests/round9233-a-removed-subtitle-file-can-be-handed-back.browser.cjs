// Round 9233: removing the subtitle file offers it back instead of sending the person to the file dialog.
//
// The Remove subtitle file chip threw the picked file away and left "Subtitles removed. Pick the file again to bring
// them back." - a browse for something the person had already chosen. Round 9232 taught the row how to hand a file
// back; this chip uses the same offer, so the sentence no longer has to send anyone anywhere.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9233-'));
  const track = path.join(dir, 'track.vtt');
  fs.writeFileSync(track, 'WEBVTT\n\n00:00:01.000 --> 00:00:06.000\nfrom the track\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(500);
  await p.setInputFiles('#lpSubFile', track);
  await p.waitForTimeout(1400);

  const look = async () => {
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 2; });
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      const tt = v.textTracks && v.textTracks[0];
      const live = tt && tt.cues ? [...tt.cues].filter((c) => c.startTime <= v.currentTime && v.currentTime < c.endTime).map((c) => c.text) : [];
      const undo = document.querySelector('#vpToast .vp-undo');
      return {
        trackCues: live,
        msg: (document.getElementById('lpSubMsg') || {}).textContent || '',
        undo: undo ? undo.textContent : '',
        rmHidden: (document.getElementById('lpSubRm5958') || {}).hidden,
      };
    });
  };

  const before = await look();
  assert.deepEqual(before.trackCues, ['from the track'], 'the file is loaded first (' + JSON.stringify(before) + ')');

  await p.click('#lpSubRm5958');
  await p.waitForTimeout(900);
  const gone = await look();
  assert.deepEqual(gone.trackCues, [], 'the chip removes the file (' + JSON.stringify(gone) + ')');
  assert.ok(/Subtitles removed/.test(gone.msg), 'and says so (' + JSON.stringify(gone) + ')');
  assert.ok(!/pick the file again/i.test(gone.msg), 'without sending the person back to the dialog (' + JSON.stringify(gone) + ')');
  assert.ok(/undo/i.test(gone.undo), 'and the note offers Undo (' + JSON.stringify(gone) + ')');

  const clicked = await p.evaluate(() => { const b = document.querySelector('#vpToast .vp-undo'); if (!b) return false; b.click(); return true; });
  assert.ok(clicked, 'the Undo chip is there to click');
  await p.waitForTimeout(1000);
  const back = await look();
  assert.deepEqual(back.trackCues, ['from the track'], 'Undo hands the same file back (' + JSON.stringify(back) + ')');
  assert.ok(/loaded/i.test(back.msg), 'and the row says it is loaded (' + JSON.stringify(back) + ')');
  assert.equal(back.rmHidden, false, 'the Remove chip is back with it (' + JSON.stringify(back) + ')');

  console.log('PASS ' + JSON.stringify(gone) + ' | ' + JSON.stringify(back));
});

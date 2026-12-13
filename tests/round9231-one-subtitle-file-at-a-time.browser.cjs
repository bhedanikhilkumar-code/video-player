// Round 9231: one subtitle file at a time - the file picked last wins, and the row that loses its file says so.
//
// The two subtitle rows each hold their own file: the <track> row draws through the browser, the 📄 Own subtitle file
// row draws its own line. Picking a file in one left the other drawing, so two different lines stacked on screen at
// the same moment while both rows said "loaded" - a person who picked a second file to replace the first got both.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9231-'));
  const track = path.join(dir, 'track.vtt');
  const own = path.join(dir, 'own.vtt');
  fs.writeFileSync(track, 'WEBVTT\n\n00:00:01.000 --> 00:00:06.000\nfrom the track\n');
  fs.writeFileSync(own, 'WEBVTT\n\n00:00:01.000 --> 00:00:06.000\nfrom my own file\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(500);

  const look = async () => {
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 2; });
    await p.waitForTimeout(800);
    return p.evaluate(() => {
      const v = document.getElementById('lpVideo'), o = document.getElementById('subOv314');
      const tt = v.textTracks && v.textTracks[0];
      const live = tt && tt.cues ? [...tt.cues].filter((c) => c.startTime <= v.currentTime && v.currentTime < c.endTime).map((c) => c.text) : [];
      return {
        overlay: o ? ((o.hidden ? '' : o.textContent) || '').trim() : '',
        trackCues: live,
        ownMsg: (document.getElementById('subMsg314') || {}).textContent || '',
        trackMsg: (document.getElementById('lpSubMsg') || {}).textContent || '',
      };
    });
  };

  await p.setInputFiles('#lpSubFile', track); await p.waitForTimeout(1200);
  await p.setInputFiles('#subFile314', own); await p.waitForTimeout(1200);
  const a = await look();
  assert.equal(a.overlay, 'from my own file', 'the own file draws (' + JSON.stringify(a) + ')');
  assert.deepEqual(a.trackCues, [], 'and the track file it replaced is gone (' + JSON.stringify(a) + ')');
  assert.ok(!/loaded/i.test(a.trackMsg), 'the track row stops claiming its file (' + JSON.stringify(a) + ')');
  assert.ok(/replaced by your own file/i.test(a.trackMsg), 'and says what happened to it (' + JSON.stringify(a) + ')');
  assert.ok(/loaded/i.test(a.ownMsg), 'the own row says its file is the one loaded (' + JSON.stringify(a) + ')');

  await p.setInputFiles('#lpSubFile', track); await p.waitForTimeout(1200);
  const b = await look();
  assert.equal(b.overlay, '', 'the own line is gone (' + JSON.stringify(b) + ')');
  assert.deepEqual(b.trackCues, ['from the track'], 'and the track file draws (' + JSON.stringify(b) + ')');
  assert.ok(/replaced by this file/i.test(b.ownMsg), 'the own row says its file was replaced (' + JSON.stringify(b) + ')');
  assert.ok(/loaded/i.test(b.trackMsg), 'the track row says its file is loaded (' + JSON.stringify(b) + ')');

  console.log('PASS ' + JSON.stringify(a) + ' | ' + JSON.stringify(b));
});

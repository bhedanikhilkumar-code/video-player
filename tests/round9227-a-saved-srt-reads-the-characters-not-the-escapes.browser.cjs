// Round 9227: the .srt the app saves is plain text, so it carries the characters, not the escapes.
//
// WebVTT writes & and < as &amp; and &lt;. The .srt save chip wrote the cue text exactly as the WebVTT file had
// it, so a person who saved corrected subtitles and opened them in any other player read "Tom &amp; Jerry". The
// .vtt chip beside it must keep the escapes - that file needs them - so this test checks both, and a fix that
// decoded everywhere would fail the second half.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9227-'));
  const file = path.join(dir, 'entities.vtt');
  fs.writeFileSync(file, 'WEBVTT\n\n00:00:00.000 --> 00:00:30.000\nTom &amp; Jerry &lt;tag&gt;\n');

  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.locator('#subFile314').setInputFiles(file);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(400);

  const save = async (id) => {
    const dl = p.waitForEvent('download', { timeout: 15000 });
    await p.evaluate((id) => { const b = document.getElementById(id); if (b) b.click(); }, id);
    const d = await dl;
    const out = path.join(dir, id + '.txt');
    await d.saveAs(out);
    return fs.readFileSync(out, 'utf8');
  };

  const srt = await save('subSaveBtn316');
  assert.ok(/Tom & Jerry <tag>/.test(srt), 'the .srt carries the characters the file meant (' + JSON.stringify(srt.split('\n').slice(0, 3)) + ')');
  assert.ok(!/&amp;|&lt;/.test(srt), 'and no WebVTT escapes (' + JSON.stringify(srt.split('\n').slice(0, 3)) + ')');

  const vtt = await save('lpSubSaveBtn');
  assert.ok(/&amp;|&lt;/.test(vtt), 'the .vtt keeps the escapes its format needs (' + JSON.stringify(vtt.split('\n').slice(0, 3)) + ')');
  console.log('PASS .srt reads ' + JSON.stringify(srt.split('\n')[2]) + ' and .vtt keeps its escapes');
});

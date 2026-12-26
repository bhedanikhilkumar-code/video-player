// Round 9226: the own-subtitle line shows the characters the file meant, not its escapes.
//
// A caption written "Tom &amp; Jerry" means Tom & Jerry. The line drawn from the browser's own <track> reads that
// way, because the browser decodes; the overlay this app draws for the same file wrote the cue text straight in,
// so the person saw "Tom &amp; Jerry" and "&lt;tag&gt;" on screen. The overlay decodes the five named entities and
// the numeric ones now, and leaves anything it does not recognise alone rather than mangling it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9226-'));
  const file = path.join(dir, 'entities.vtt');
  fs.writeFileSync(file, 'WEBVTT\n\n00:00:00.000 --> 00:00:30.000\nTom &amp; Jerry &lt;tag&gt; &#233;t&#xe9; &unknown;\n');

  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.locator('#subFile314').setInputFiles(file);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(600);

  const line = await p.evaluate(() => {
    const o = document.getElementById('subOv314');
    return { hidden: o.hidden, text: o.textContent.trim() };
  });
  assert.equal(line.hidden, false, 'the own line is on screen');
  assert.ok(line.text.indexOf('&amp;') < 0, 'the ampersand escape is not printed (' + JSON.stringify(line.text) + ')');
  assert.ok(line.text.indexOf('&lt;') < 0, 'nor the angle-bracket escape (' + JSON.stringify(line.text) + ')');
  assert.ok(/Tom & Jerry <tag>/.test(line.text), 'the line reads the characters the file meant (' + JSON.stringify(line.text) + ')');
  assert.ok(/\u00e9t\u00e9/.test(line.text), 'numeric escapes are decoded too (' + JSON.stringify(line.text) + ')');
  assert.ok(/&unknown;/.test(line.text), 'and an escape it does not know is left as written (' + JSON.stringify(line.text) + ')');
  console.log('PASS the own line reads ' + JSON.stringify(line.text));
});

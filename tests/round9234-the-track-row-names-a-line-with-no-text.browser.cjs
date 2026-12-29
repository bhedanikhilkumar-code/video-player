// Round 9234: the <track> row names a line whose words are all tags.
//
// Round 9229 taught the own-subtitle row to count a line that has no words left once its tags are read; round 9230
// gave both rows one owner for the shape rules. The <track> row still drew nothing for such a line and said nothing
// about it, so a file whose second line is "<i></i>" read as a clean two-line file. The blank count joins the two
// rules the shared helper already owns.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9234-'));
  const blank = path.join(dir, 'blank.vtt');
  const clean = path.join(dir, 'clean.vtt');
  fs.writeFileSync(blank, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nkept line\n\n00:00:04.000 --> 00:00:05.000\n<i></i>\n');
  fs.writeFileSync(clean, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nkept line\n\n00:00:04.000 --> 00:00:05.000\nsecond line\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(600);

  const load = async (f) => {
    await p.setInputFiles('#lpSubFile', f);
    await p.waitForTimeout(1600);
    return p.evaluate(() => (document.getElementById('lpSubMsg') || {}).textContent || '');
  };

  const a = await load(clean);
  assert.ok(/loaded/i.test(a), 'a clean file loads (' + JSON.stringify(a) + ')');
  assert.ok(!/no text/i.test(a), 'and says nothing about missing words (' + JSON.stringify(a) + ')');

  const b = await load(blank);
  assert.ok(/1 line has no text\./.test(b), 'a line whose words are all tags is named (' + JSON.stringify(b) + ')');

  console.log('PASS ' + JSON.stringify(a) + ' | ' + JSON.stringify(b));
});

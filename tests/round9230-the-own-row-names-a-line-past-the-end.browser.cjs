// Round 9230: the 📄 Own subtitle file row names a line that starts after the video ends.
//
// Round 9225 taught the <track> row to say when a line can never show. The other loader - the row the timing chips
// and the overlay read - kept every cue, including one parked past the end, and said only how many lines it had.
// The rule for "starts after the video ends" now lives in one place and both rows ask it; this test drives the own
// row, and round9225's test keeps the track row honest.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9230-'));
  const past = path.join(dir, 'past.vtt');
  const clean = path.join(dir, 'clean.vtt');
  fs.writeFileSync(past, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nin range\n\n00:05:00.000 --> 00:05:02.000\nfar past the end\n');
  fs.writeFileSync(clean, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nin range\n\n00:00:05.000 --> 00:00:06.000\nlater\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(600);

  const load = async (f) => {
    await p.setInputFiles('#subFile314', f);
    await p.waitForTimeout(1200);
    return p.evaluate(() => (document.getElementById('subMsg314') || {}).textContent || '');
  };

  const b = await load(clean);
  assert.ok(/2 lines/.test(b), 'a clean file still counts two lines (' + JSON.stringify(b) + ')');
  assert.ok(!/starts after the video ends|ends before it starts|has no text/i.test(b), 'and says nothing of the sort (' + JSON.stringify(b) + ')');

  const a = await load(past);
  assert.ok(/2 lines/.test(a), 'both lines are kept (' + JSON.stringify(a) + ')');
  assert.ok(/1 line starts after the video ends\./.test(a), 'and the one past the end is named (' + JSON.stringify(a) + ')');

  const hi = await p.evaluate(async () => {
    window.__vpSetLangOnce && window.__vpSetLangOnce('hi');
    await new Promise((r) => setTimeout(r, 700));
    return (document.getElementById('subMsg314') || {}).textContent || '';
  });
  assert.ok(!/after the video ends/i.test(hi), 'a language switch rebuilds it in Hindi (' + JSON.stringify(hi) + ')');
  assert.ok(/\u0935\u0940\u0921\u093f\u092f\u094b \u0916\u0924\u094d\u092e \u0939\u094b\u0928\u0947 \u0915\u0947 \u092c\u093e\u0926/.test(hi), 'and the Hindi sentence is the one for a line past the end (' + JSON.stringify(hi) + ')');

  console.log('PASS ' + JSON.stringify(b) + ' | ' + JSON.stringify(a) + ' | ' + JSON.stringify(hi));
});

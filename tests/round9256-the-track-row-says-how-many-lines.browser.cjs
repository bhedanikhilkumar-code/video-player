// Round 9256: the <track> row says how many lines a subtitle file brought, like the own-subtitle row does.
//
// The own row has said "Subtitles loaded: x.vtt (2 lines)" since round 9152; the track row said only the file name, so
// the same file told a person two different things depending on which row loaded it. The count is known once the browser
// has parsed the cues - which is also when the shape counts are worked out - so the note carries it from then on, and
// asks the same sentence builder the other row uses rather than keeping a second copy.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9256-'));
  const two = path.join(dir, 'two.vtt');
  const one = path.join(dir, 'one.vtt');
  fs.writeFileSync(two, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nfirst\n\n00:00:04.000 --> 00:00:05.000\nsecond\n');
  fs.writeFileSync(one, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nonly\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(600);

  const load = async (f) => {
    await p.setInputFiles('#lpSubFile', f);
    await p.waitForTimeout(1600);
    return p.evaluate(() => (document.getElementById('lpSubMsg') || {}).textContent || '');
  };

  const a = await load(two);
  assert.match(a, /2 lines/, 'two cues are counted (' + JSON.stringify(a) + ')');
  const b = await load(one);
  assert.match(b, /1 line\)/, 'and one cue reads as one line, not one lines (' + JSON.stringify(b) + ')');

  // the count follows a language switch, because it is rebuilt rather than frozen
  const hi = await p.evaluate(async () => {
    window.__vpSetLangOnce && window.__vpSetLangOnce('hi');
    await new Promise((r) => setTimeout(r, 700));
    return (document.getElementById('lpSubMsg') || {}).textContent || '';
  });
  assert.ok(!/lines?/.test(hi), 'the line is rebuilt in Hindi (' + JSON.stringify(hi) + ')');
  assert.match(hi, /\u0932\u093e\u0907\u0928/, 'and carries the Hindi word for line (' + JSON.stringify(hi) + ')');

  console.log('PASS two=' + JSON.stringify(a) + ' one=' + JSON.stringify(b) + ' hi=' + JSON.stringify(hi));
});

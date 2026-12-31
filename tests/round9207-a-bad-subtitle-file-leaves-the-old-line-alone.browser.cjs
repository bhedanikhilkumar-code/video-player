// Round 9207: a subtitle file the app cannot read leaves the subtitles that were already loaded alone.
//
// The message says so - "No readable subtitles were found. Your previous subtitles are unchanged." - and a
// person reads that as permission to try a second file without risking the first. Nothing checked it. The
// loader's bad path returns before clearSub(), which is what makes the sentence true; one line moved above the
// return would make the app say the old subtitles are unchanged while removing them.
//
// The test loads a real video and a real .vtt, notes the track it ends up with, then feeds a file that is not a
// subtitle and checks the message, the track and its cues are all still the ones from before.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.setInputFiles('#lpFile', require('node:path').join(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden; }, null, { timeout: 30000 });
  await p.waitForTimeout(1200);

  const read = () => p.evaluate(() => {
    const t = document.querySelector('#lpVideo track');
    return { src: t ? t.src : null, cues: t && t.track ? t.track.cues.length : null, msg: (document.getElementById('lpSubMsg') || {}).textContent };
  });

  await p.setInputFiles('#lpSubFile', require('node:path').join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(1500);
  const good = await read();
  assert.ok(good.src, 'the good file put a track on the video');
  assert.ok(good.cues > 0, 'and the track carries its cues (' + good.cues + ')');
  assert.ok(/सबटाइटल जुड़ गए/.test(good.msg), 'the app said it added them (' + good.msg + ')');

  const notSubs = require('node:path').join(require('node:os').tmpdir(), 'vp-9207-not-subtitles.txt');
  require('node:fs').writeFileSync(notSubs, 'this is not a subtitle file\njust some text\n');
  await p.setInputFiles('#lpSubFile', notSubs);
  await p.waitForTimeout(1500);
  const bad = await read();

  assert.equal(bad.msg, 'पढ़ने योग्य सबटाइटल नहीं मिले. पहले वाले सबटाइटल नहीं बदले हैं.', 'the message says the old subtitles are unchanged, in the page language (' + bad.msg + ')');
  assert.equal(bad.src, good.src, 'the track is still the one from the good file');
  assert.equal(bad.cues, good.cues, 'and it still carries the same cues');

  assert.deepEqual(errors, []);
  console.log('PASS a bad subtitle file leaves the loaded line alone');
}).catch((e) => { console.error(e); process.exitCode = 1; });

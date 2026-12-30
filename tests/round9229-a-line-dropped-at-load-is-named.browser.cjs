// Round 9229: a subtitle line the loader has to drop is named, not silently subtracted.
//
// The 📄 Own subtitle file row reads srt, vtt, lrc and ass itself, and its parser throws away two kinds of line:
// one that ends before it starts, and one with no words left once its tags are read. Both are the wrong shape a
// person can actually write, and both vanished without a word - the row then counted the lines that survived, so a
// file of three lines read as a file of two and the missing caption looked like a fault in the app. The counts ride
// on the entry and are said in the same words the <track> row already uses, in every language the app ships.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9229-'));
  const clean = path.join(dir, 'clean.vtt');
  const bad = path.join(dir, 'bad.vtt');
  fs.writeFileSync(clean, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nkept line\n\n00:00:05.000 --> 00:00:06.000\nanother line\n');
  fs.writeFileSync(bad, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nkept line\n\n00:00:03.000 --> 00:00:02.500\nends before it starts\n\n00:00:04.000 --> 00:00:05.000\n<i></i>\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(600);

  const load = async (f) => {
    await p.setInputFiles('#subFile314', f);
    await p.waitForTimeout(1200);
    return p.evaluate(() => (document.getElementById('subMsg314') || {}).textContent || '');
  };

  const a = await load(clean);
  assert.ok(/2 lines/.test(a), 'a clean file counts both of its lines (' + JSON.stringify(a) + ')');
  assert.ok(!/ends before it starts|has no text/i.test(a), 'and says nothing about dropped lines (' + JSON.stringify(a) + ')');

  const b = await load(bad);
  assert.ok(/1 line\)/.test(b), 'the row counts the one line that can show (' + JSON.stringify(b) + ')');
  assert.ok(/ends before it starts/i.test(b), 'and names the line that ends before it starts (' + JSON.stringify(b) + ')');
  assert.ok(/has no text/i.test(b), 'and the one whose words are all tags (' + JSON.stringify(b) + ')');

  const hi = await p.evaluate(async () => {
    window.__vpSetLangOnce && window.__vpSetLangOnce('hi');
    // Round 16240 (w12): this waited a flat 700 ms for the switch, and on a loaded box the line was still English at 700 ms
    // and rebuilt in Hindi by 1500 ms. It waits for the rebuild itself now - the language is hi and the line carries
    // Devanagari - for up to six seconds, so a slow box is slow rather than red.
    const dev = /[\u0900-\u097f]/;
    for (let i = 0; i < 120; i++) {
      const t = (document.getElementById('subMsg314') || {}).textContent || '';
      if (document.documentElement.lang === 'hi' && dev.test(t)) return t;
      await new Promise((r) => setTimeout(r, 50));
    }
    return (document.getElementById('subMsg314') || {}).textContent || '';
  });
  assert.ok(!/has no text|ends before it starts/i.test(hi), 'a language switch rebuilds the line in Hindi (' + JSON.stringify(hi) + ')');
  assert.ok(/\u0932\u093e\u0907\u0928/.test(hi), 'and the Hindi word for line is there (' + JSON.stringify(hi) + ')');

  console.log('PASS ' + JSON.stringify(a) + ' | ' + JSON.stringify(b) + ' | ' + JSON.stringify(hi));
});

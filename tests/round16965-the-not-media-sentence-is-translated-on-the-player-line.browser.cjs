// GUARD-BUDGET: 120 s - one boot per language, three boots, no reloads inside a language.
// Round 16965 (w5): the not-media sentence is a key in the table, so it is translated on the player line too.
//
// Measured on the tip in the Hindi pass: the batch position was translated and the sentence beside it was raw English -
// "फ़ाइल 2 / 2: junk.mp4 - This file is not a video or audio file. Choose a media file or Previous file." - because
// notMediaLine8660() returned its six strings directly instead of through T(). Every one of them is a key the table
// already holds in Hindi and in Gujarati. This guard pins all three languages, on the player line and on the card.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tline-'));
  const good = path.join(dir, 'good.mp4'), junk = path.join(dir, 'junk.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), good);
  fs.writeFileSync(junk, Buffer.alloc(40000, 3));
  await p.setViewportSize({ width: 1280, height: 900 });

  const read = () => p.evaluate(() => ({
    line: (document.getElementById('lpSessionMsg') || {}).textContent || '',
    card: (document.getElementById('lpFileErr') || {}).textContent || '',
  }));

  // The refusal in any of the three languages, so the wait below does not depend on which one is expected.
  const SENT = /(This file is not a video or audio file|यह फ़ाइल वीडियो या ऑडियो फ़ाइल नहीं है|આ ફાઇલ વ[ીિ]ડિયો કે [ઑઓ]ડિયો ફાઇલ નથી)/;

  const run = async (lang) => {
    await p.evaluate((l) => {
      const k = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      k.lang = l;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(k));
    }, lang);
    await boot();
    await p.evaluate(() => { const x = document.getElementById('lp360'); if (x) { const b = x.querySelector('button'); if (b) b.click(); } });
    await p.waitForTimeout(400);
    await p.setInputFiles('#lpFile', [good, junk]);
    await p.waitForTimeout(1200);
    // The junk file is not the current one until Next is pressed - do what a person does, then read the line.
    for (let i = 0; i < 3; i++) {
      const now = await read();
      if (SENT.test(now.line) || SENT.test(now.card)) break;
      await p.evaluate(() => { const b = document.getElementById('lpNext'); if (b) b.click(); });
      await p.waitForTimeout(1200);
    }
    // The line first paints the pick-time sentence and the sniff answers a moment after the step, so wait for the
    // refusal to arrive instead of reading the first paint: measured at about 2 s after Next on this box.
    for (let i = 0; i < 32; i++) {
      const now = await read();
      if (SENT.test(now.line) && SENT.test(now.card)) return now;
      await p.waitForTimeout(250);
    }
    return read();
  };

  // The table spells the Gujarati sentence two ways across its keys (વીડિયો/ઑડિયો and વિડિયો/ઓડિયો), so the pattern takes both.
  const EN = /This file is not a video or audio file/;
  const HI = /यह फ़ाइल वीडियो या ऑडियो फ़ाइल नहीं है/;
  const GU = /આ ફાઇલ વ[ીિ]ડિયો કે [ઑઓ]ડિયો ફાઇલ નથી/;

  const hi = await run('hi');
  assert.match(hi.line, HI, 'the player line is Hindi: ' + JSON.stringify(hi.line));
  assert.doesNotMatch(hi.line, EN, 'and not English on that line: ' + JSON.stringify(hi.line));
  assert.match(hi.line, /2 \/ 2/, 'and still carries the batch position: ' + JSON.stringify(hi.line));
  assert.match(hi.card, HI, 'the card is Hindi too: ' + JSON.stringify(hi.card));

  const gu = await run('gu');
  assert.match(gu.line, GU, 'the player line is Gujarati: ' + JSON.stringify(gu.line));
  assert.doesNotMatch(gu.line, EN, 'and not English on that line: ' + JSON.stringify(gu.line));
  assert.match(gu.line, /2 \/ 2/, 'and still carries the batch position: ' + JSON.stringify(gu.line));
  assert.match(gu.card, GU, 'the card is Gujarati too: ' + JSON.stringify(gu.card));

  const en = await run('en');
  assert.match(en.line, EN, 'and English still reads as English: ' + JSON.stringify(en.line));
  assert.match(en.line, /File 2 of 2/, 'and still carries the batch position: ' + JSON.stringify(en.line));
  assert.match(en.card, EN, 'the card too: ' + JSON.stringify(en.card));
  console.log('PASS the-not-media-sentence-is-translated-on-the-player-line: hi, gu and en all say it in their own language');
}).catch((e) => { console.error(e && e.stack || e); process.exit(1); });

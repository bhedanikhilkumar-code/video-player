// Round 7593: the landscape player speaks the app's language.
// The stage's chip and its way back were added from a separate script, where the app's translation table is not
// reachable, so they stayed English in Hindi and Gujarati while the rest of the page was translated. The rows
// now live in the app's own table, and the stage's labels follow the language like everything else.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const HINDI = '\u21a9 \u092a\u0947\u091c \u092a\u0930 \u0935\u093e\u092a\u0938';
  const GUJARATI = '\u21a9 \u0aaa\u0ac7\u0a9c \u0aaa\u0ab0 \u0aaa\u0abe\u0a9b\u0abe';
  const EN = '\u21a9 Back to the page';
  const labels = () => p.evaluate(() => ({
    exit: (document.getElementById('landExit7578') || {}).textContent || '',
    chip: (document.getElementById('landAutoBtn7578') || {}).textContent || '',
    lang: (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}')).lang || 'en'
  }));
  const play = async () => {
    const bytes = await p.evaluate(async () => {
      const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90;
      const rec = new MediaRecorder(cv.captureStream(10), { mimeType: 'video/webm' });
      const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      const done = new Promise(r => rec.onstop = r);
      rec.start(); let i = 0;
      await new Promise(r => { const t = setInterval(() => { cv.getContext('2d').fillRect(0, 0, 160, 90); if (i++ > 110) { clearInterval(t); r(); } }, 80); });
      rec.stop(); await done;
      return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()));
    });
    await p.locator('#lpFile').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) });
    await p.waitForFunction(() => lpVideo.readyState >= 2 && lpVideo.videoWidth > 0, null, { timeout: 15000 });
    await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play(); });
    await p.waitForFunction(() => !lpVideo.paused, null, { timeout: 10000 });
  };

  for (const [lang, exit] of [['hi', HINDI], ['gu', GUJARATI], ['en', EN]]) {
    await p.setViewportSize({ width: 390, height: 844 });
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await p.evaluate((lang) => {
      const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      prefs.lang = lang; prefs.langPick360 = true; prefs.lowFxHinted = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    }, lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await play();
    await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForTimeout(800);
    const got = await labels();
    assert.equal(got.lang, lang, `the app is in ${lang}`);
    assert.equal(got.exit, exit, `the way back reads in ${lang} (${JSON.stringify(got.exit)})`);
    assert.ok(got.chip, `the chip exists in ${lang}`);
    assert.equal(got.chip.indexOf('Landscape player') >= 0, lang === 'en', `the chip reads in ${lang} (${JSON.stringify(got.chip)})`);
    await p.evaluate(() => document.getElementById('landExit7578').click());
    await p.waitForTimeout(300);
  }

  console.log('PASS the landscape stage chip and its way back read in English, Hindi and Gujarati');
});

// Round 6114 (w2): the frame-rate picker's first choice named the measured rate in English in every
// language - "From this file (12 fps)" sat in a Hindi or Gujarati picker. The words are translated and
// the rate stays digits plus "fps" outside the key, like the "24 fps" choices beside it. The number
// still follows the file, so a second file with another rate updates the same option.
const assert = require('node:assert/strict');
const fs = require('fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const record = async (fps, out) => {
    const b64 = await p.evaluate(async (rate) => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 36;
      const ctx = c.getContext('2d'), stream = c.captureStream(rate);
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks = []; rec.ondataavailable = (e) => chunks.push(e.data);
      const stopped = new Promise((r) => { rec.onstop = r; });
      rec.start();
      for (let i = 0; i < rate * 3; i++) { ctx.fillStyle = i % 2 ? '#000' : '#111'; ctx.fillRect(0, 0, 64, 36); await new Promise((r) => setTimeout(r, 1000 / rate)); }
      rec.stop(); await stopped;
      const u = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer());
      let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
      return btoa(s);
    }, fps);
    fs.writeFileSync(out, Buffer.from(b64, 'base64'));
  };
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await record(10, '/tmp/vp6114-ten.webm');
  await record(25, '/tmp/vp6114-fast.webm');
  const option = () => p.evaluate(() => {
    const o = document.querySelector('#lpFps option[value="file"]');
    return o ? o.textContent : null;
  });
  const measured = () => p.waitForFunction(() => ((window.__vpFrameMs7604 && window.__vpFrameMs7604.get()) || 0) > 0, null, { timeout: 20000 });
  await p.setInputFiles('#lpFile', '/tmp/vp6114-ten.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await measured();
  await p.waitForFunction(() => !!document.querySelector('#lpFps option[value="file"]'), null, { timeout: 15000 });
  await p.waitForTimeout(200);
  const en = await option();
  assert.match(en, /^From this file \(\d+ fps\)$/, 'the English option names the file and the rate: ' + en);
  const tenRate = Number((en.match(/\((\d+) fps\)/) || [])[1]);
  assert.ok(tenRate >= 8 && tenRate <= 12, 'the measured rate is the ten fps file: ' + en);
  // Hindi
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(400);
  const hi = await option();
  assert.match(hi, /^इस फ़ाइल से \(\d+ fps\)$/, 'the Hindi option reads "इस फ़ाइल से (12 fps)": ' + hi);
  // Gujarati
  await p.evaluate(() => window.__vpSetLangOnce('gu'));
  await p.waitForFunction(() => document.documentElement.lang === 'gu', null, { timeout: 15000 });
  await p.waitForTimeout(400);
  const gu = await option();
  assert.match(gu, /^આ ફાઇલમાંથી \(\d+ fps\)$/, 'the Gujarati option reads "આ ફાઇલમાંથી (12 fps)": ' + gu);
  // a second file with another rate updates the same option
  await p.evaluate(() => window.__vpSetLangOnce('en'));
  await p.waitForFunction(() => document.documentElement.lang === 'en', null, { timeout: 15000 });
  await p.evaluate(() => { window.__vpFrameMs7604 && window.__vpFrameMs7604.reset && window.__vpFrameMs7604.reset(); });
  await p.setInputFiles('#lpFile', '/tmp/vp6114-fast.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await measured();
  await p.waitForFunction(() => !!document.querySelector('#lpFps option[value="file"]'), null, { timeout: 15000 });
  await p.waitForTimeout(400);
  const second = await option();
  const fastRate = Number((String(second).match(/\((\d+) fps\)/) || [])[1]);
  assert.ok(fastRate > tenRate, 'the number follows the new file: ' + en + ' -> ' + second);
  console.log('PASS the frame-rate picker names the file in all three languages and follows the file');
});

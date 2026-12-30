// Round 6106 fix (w2): the file player's H reminder printed the default J and L even after the
// reader moved back / forward 10 seconds to other keys in Customize shortcuts, so it named two
// keys that no longer did anything. It now fills in the keys the reader actually has.
// Round 9541 (w2): the move here is a swap of the two (J / L), because the card now refuses any key
// the shortcut list itself gives a job to - V is search-with-your-voice.
const assert = require('node:assert/strict');
const fs = require('fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  // open a device file so the file player owns the keys; the clip is recorded here, so the
  // test carries no outside fixture
  const b64 = await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 36;
    const ctx = c.getContext('2d'), stream = c.captureStream(10);
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = []; rec.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((r) => { rec.onstop = r; });
    rec.start();
    for (let i = 0; i < 20; i++) { ctx.fillStyle = i % 2 ? '#000' : '#111'; ctx.fillRect(0, 0, 64, 36); await new Promise((r) => setTimeout(r, 50)); }
    rec.stop(); await stopped;
    const u = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer());
    let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return btoa(s);
  });
  fs.writeFileSync('/tmp/vp6106.webm', Buffer.from(b64, 'base64'));
  await p.setInputFiles('#lpFile', '/tmp/vp6106.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1; }, null, { timeout: 20000 });
  const hint = async () => {
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); document.activeElement && document.activeElement.blur(); });
    await p.keyboard.press('h');
    await p.waitForTimeout(400);
    return p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
  };
  const before = await hint();
  assert.match(before, /J\/L 10s/, 'the reminder starts on the default keys: ' + before);
  // swap back 10 seconds with forward 10 seconds in Customize shortcuts
  await p.evaluate(() => {
    const c = document.getElementById('keymapCard'); if (c && !c.open) c.open = true;
    const b = document.querySelector('#kmGrid .km-key[data-act="back"]'); if (b) b.click();
  });
  await p.keyboard.press('l');
  await p.waitForTimeout(200);
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-keymap.v1')), '{"back":"l","fwd":"j"}', 'the swap is saved');
  const after = await hint();
  assert.ok(!/J\/L/.test(after), 'the reminder no longer names the dead key: ' + after);
  assert.match(after, /L\/J 10s/, 'the reminder names the key you moved back 10 seconds to: ' + after);
  console.log('PASS the file player key reminder follows a remapped key');
});

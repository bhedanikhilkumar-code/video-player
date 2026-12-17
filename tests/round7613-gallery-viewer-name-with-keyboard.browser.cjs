// Round 7613: the saved-frame viewer's name field comes into view when the screen loses height to a keyboard.
// The viewer is a full-screen dialog that scrolls its own content, so the name field and its Save button can sit
// below the fold on a short screen. What matters is that focusing the field brings it, and the button under it,
// fully into view - not that they happen to be on screen before anyone touches them.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180;
    const x = cv.getContext('2d'); x.fillStyle = '#1d4ed8'; x.fillRect(0, 0, 320, 180);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-frames.v1', 1); r.onupgradeneeded = () => { r.result.createObjectStore('frames', { keyPath: 'id', autoIncrement: true }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => { const t = db.transaction('frames', 'readwrite'); const s = t.objectStore('frames'); s.clear(); s.add({ name: 'Frame one', blob: blob, ts: Date.now() }); t.oncomplete = res; t.onerror = () => rej(t.error); });
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  const bytes = await p.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90;
    const rec = new MediaRecorder(cv.captureStream(10), { mimeType: 'video/webm' });
    const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(r => rec.onstop = r);
    rec.start(); let i = 0;
    await new Promise(r => { const t = setInterval(() => { cv.getContext('2d').fillRect(0, 0, 160, 90); if (i++ > 40) { clearInterval(t); r(); } }, 80); });
    rec.stop(); await done;
    return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()));
  });
  await p.locator('#lpFile').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) });
  await p.waitForFunction(() => lpVideo.readyState >= 2 && lpVideo.videoWidth > 0, null, { timeout: 20000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('#lpGalGrid285 button').click());
  await p.waitForTimeout(600);

  // A keyboard-sized screen, then the field focused the way a person focuses it.
  for (const h of [400, 300]) {
    await p.setViewportSize({ width: 390, height: h });
    await p.waitForTimeout(700);
    const got = await p.evaluate(() => {
      const v = document.getElementById('lpGalView285');
      const i = document.getElementById('lpGalName492');
      i.blur(); i.focus();
      const ir = i.getBoundingClientRect();
      const save = document.getElementById('lpGalNameSave492');
      const sr = save ? save.getBoundingClientRect() : null;
      return { ih: innerHeight, scrollTop: Math.round(v.scrollTop),
        input: { top: Math.round(ir.top), bottom: Math.round(ir.bottom), inside: ir.top >= -1 && ir.bottom <= innerHeight + 1 },
        save: sr ? { top: Math.round(sr.top), bottom: Math.round(sr.bottom), inside: sr.top >= -1 && sr.bottom <= innerHeight + 1 } : null,
        focused: document.activeElement === i };
    });
    await p.waitForTimeout(300);
    assert.equal(got.focused, true, `the field takes the cursor at ${h} tall`);
    assert.equal(got.input.inside, true, `and the viewer brings it fully into view at ${h} tall (${JSON.stringify(got.input)})`);
    if (got.save) assert.equal(got.save.inside, true, `with the Save button under it at ${h} tall (${JSON.stringify(got.save)})`);
  }

  console.log('PASS focusing the saved-frame name field brings it and its Save button fully into view on a keyboard-sized screen');
});

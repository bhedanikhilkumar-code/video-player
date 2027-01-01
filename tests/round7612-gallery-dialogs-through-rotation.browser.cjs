// Round 7612: the saved-frame viewer and its review dialog stay whole when the phone turns.
// Both are reached the way a person reaches them: two frames seeded into the store the gallery reads, then the
// first thumbnail, then the review chip. A dialog half off a 320-high landscape screen is the failure this locks
// out, so the assertion is a bounding box against the viewport, not visibility.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const box = (id, tag) => p.evaluate(([id, tag]) => {
    const d = document.getElementById(id);
    const r = d.getBoundingClientRect();
    const top = document.elementFromPoint(Math.round(r.x + r.width / 2), Math.round(r.y + Math.min(30, r.height / 2)));
    const open = d.open !== undefined ? d.open : !d.hidden;
    return { tag, open, iw: innerWidth, ih: innerHeight, w: Math.round(r.width), h: Math.round(r.height),
      inside: r.top >= -1 && r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
      inFront: top ? !!top.closest('#' + id) : null };
  }, [id, tag]);

  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);

  // Two frames in the store the gallery reads.
  await p.evaluate(async () => {
    const blobFor = async (label, color) => {
      const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180;
      const x = cv.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 320, 180);
      x.fillStyle = '#fff'; x.font = 'bold 40px sans-serif'; x.fillText(label, 20, 100);
      return await new Promise(r => cv.toBlob(r, 'image/png'));
    };
    const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-frames.v1', 1); r.onupgradeneeded = () => { r.result.createObjectStore('frames', { keyPath: 'id', autoIncrement: true }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const b1 = await blobFor('ONE', '#1d4ed8'), b2 = await blobFor('TWO', '#b91c1c');
    await new Promise((res, rej) => { const t = db.transaction('frames', 'readwrite'); const s = t.objectStore('frames'); s.clear(); s.add({ name: 'Frame one', blob: b1, ts: Date.now() }); s.add({ name: 'Frame two', blob: b2, ts: Date.now() }); t.oncomplete = res; t.onerror = () => rej(t.error); });
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);

  // A local file, so the gallery is on screen, then its own first thumbnail.
  const bytes = await p.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90;
    const rec = new MediaRecorder(cv.captureStream(10), { mimeType: 'video/webm' });
    const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(r => rec.onstop = r);
    rec.start(); let i = 0;
    await new Promise(r => { const t = setInterval(() => { cv.getContext('2d').fillRect(0, 0, 160, 90); if (i++ > 60) { clearInterval(t); r(); } }, 80); });
    rec.stop(); await done;
    return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()));
  });
  await p.locator('#lpFile').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) });
  await p.waitForFunction(() => lpVideo.readyState >= 2 && lpVideo.videoWidth > 0, null, { timeout: 20000 });
  await p.waitForTimeout(700);
  const thumb = await p.evaluate(() => {
    const b = document.querySelector('#lpGalGrid285 button');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.equal(thumb, true, 'the gallery has a frame to open');
  await p.waitForTimeout(600);

  for (const [w, h] of [[568, 320], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(700);
    const v = await box('lpGalView285', 'viewer');
    assert.equal(v.open, true, `the saved-frame viewer stays open at ${w}x${h}`);
    assert.equal(v.inside, true, `and covers the screen inside the viewport at ${w}x${h} (${v.w}x${v.h})`);
    assert.equal(v.inFront, true, `and is in front at ${w}x${h}`);
  }

  // The review dialog, from the gallery's own chip.
  await p.evaluate(() => document.getElementById('lpGalClose285').click());
  await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('galReview494').click());
  await p.waitForTimeout(700);
  for (const [w, h] of [[568, 320], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(700);
    const r = await box('galReviewDialog494', 'review');
    assert.equal(r.open, true, `the review dialog stays open at ${w}x${h}`);
    assert.equal(r.inside, true, `and is fully inside the viewport at ${w}x${h} (${r.w}x${r.h})`);
    assert.equal(r.inFront, true, `and is in front at ${w}x${h}`);
  }

  console.log('PASS the saved-frame viewer and the review dialog stay open, inside the viewport and in front through rotation at both phone sizes');
});

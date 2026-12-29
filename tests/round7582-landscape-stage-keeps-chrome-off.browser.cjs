// Round 7582: the landscape stage is a video and nothing else.
// The stage covers the page, but the sleep pill sat behind it and the toast floated over it, so a message about
// something else covered the picture the person had just made full-screen. Both stay out of the way while the
// stage is up, a toast still on its timer comes back when the stage gives the page back, and the sleep timer
// keeps running whether its pill is on screen or not.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const stageUp = () => p.evaluate(() => document.documentElement.classList.contains('vp-land-on'));
  const shown = (id) => p.evaluate((id) => {
    const e = document.getElementById(id);
    if (!e) return null;
    const cs = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    return { display: cs.display, visibility: cs.visibility, w: Math.round(r.width), h: Math.round(r.height) };
  }, id);
  const overPicture = (x, y) => p.evaluate(([x, y]) => {
    const el = document.elementFromPoint(x, y);
    return el ? (el.id || el.tagName) : '';
  }, [x, y]);

  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  // A sleep timer running, so its pill has something to show.
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 600000)));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);

  const bytes = await p.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90;
    const x = cv.getContext('2d');
    const rec = new MediaRecorder(cv.captureStream(10), { mimeType: 'video/webm' });
    const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(r => rec.onstop = r);
    rec.start(); let i = 0;
    await new Promise(r => { const t = setInterval(() => { x.fillStyle = '#123'; x.fillRect(0, 0, 160, 90); if (i++ > 40) { clearInterval(t); r(); } }, 80); });
    rec.stop(); await done;
    return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()));
  });
  await p.locator('#lpFile').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) });
  await p.waitForFunction(() => lpVideo.readyState >= 2 && lpVideo.videoWidth > 0, null, { timeout: 15000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play(); });
  await p.waitForFunction(() => !lpVideo.paused, null, { timeout: 10000 });
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(800);
  assert.equal(await stageUp(), true, 'the stage is up for the test');

  // A toast while the stage is up does not land on the picture.
  await p.evaluate(() => window.toast('Saved for later', 8000));
  await p.waitForTimeout(400);
  const toast = await shown('vpToast');
  assert.ok(toast, 'the toast element exists');
  assert.equal(toast.display, 'none', `a toast stays off the picture while the stage is up (${JSON.stringify(toast)})`);

  // The sleep pill is not on the picture either, and the timer keeps running.
  const pill = await shown('sleepPill');
  assert.equal(pill.visibility, 'hidden', `the sleep pill stays off the picture (${JSON.stringify(pill)})`);
  assert.equal(await p.evaluate(() => !!localStorage.getItem('vp-sleep-end.v1')), true, 'the timer keeps running while its pill is away');

  // Nothing of the page's own chrome is on top of the video.
  assert.equal(await overPicture(422, 195), 'lpVideo', 'the picture is what is on screen at the centre');
  assert.equal(await overPicture(422, 300), 'lpVideo', 'and near the bottom edge too');

  // Dropping back to the page brings them back.
  await p.evaluate(() => document.getElementById('landExit7578').click());
  await p.waitForTimeout(600);
  assert.equal(await stageUp(), false, 'the stage is gone');
  const back = await shown('vpToast');
  assert.notEqual(back.display, 'none', `a toast still on its timer comes back with the page (${JSON.stringify(back)})`);

  console.log('PASS the landscape stage keeps the toast and the sleep pill off the picture, and the toast comes back when the stage goes');
});

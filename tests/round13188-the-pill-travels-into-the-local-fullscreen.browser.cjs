// Round 13188 (worker 8): in the local player's fullscreen the sleep timer had no face and no actions at all. Measured at
// 360x640 with a local file playing and a timer started from the Sleep card's own 10 min chip: fullscreenElement was
// lpFullWrap, the pill was 24..336 x 572..626, fullscreenElement.contains(pill) was false, elementFromPoint at its centre
// returned lpFullBtn, and the census of the element found only "Ends at 8:45 PM" on #lpEndsAt400 - the file's end time -
// with none of the timer's three parts. The controls that do travel passed in the same reading (#lpSeekWrap and the
// music-controls row both inside and answering their own centres), so the negative was real. Worse than 13145, where a
// countdown could be seen and the two buttons could not be reached: here there was nothing to reach for.
// The fix moves the pill into the fullscreen element through barFor(), the way #miniTools travels for a link player - one
// pill in one place, no second fullscreen-only face - and gives it a bottom above the seek wrap and the music row so it
// does not land on them.
// Asserted: out of fullscreen the pill is on screen and answers its own centre; in fullscreen it is INSIDE the fullscreen
// element, its centre returns the pill or something inside it, the countdown and both actions are inside the element and
// each answers its own centre, #lpSeekWrap still travels, the pill clears the seek wrap's top edge, and leaving fullscreen
// puts it back where it was.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 360, height: 640 });
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; await v.play().catch(() => {}); });
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const row = document.getElementById('sleepChips');
    const b = row && Array.from(row.querySelectorAll('button')).find((x) => /\d/.test(x.textContent || ''));
    if (b) b.click();
  });
  await p.waitForFunction(() => document.getElementById('sleepPill').classList.contains('show'), null, { timeout: 6000 });
  await p.waitForTimeout(700);
  const read = async (label) => {
    for (let i = 0; i < 4; i++) await p.waitForTimeout(200);
    const m = await p.evaluate(() => {
      const fs = document.fullscreenElement;
      const box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const probe = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); const h = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2)); return { box: box(e), inFs: fs ? fs.contains(e) : null, hitId: h ? (h.id || h.tagName) : null, hitIsMe: !!(h && (h === e || e.contains(h))) }; };
      const pill = document.getElementById('sleepPill');
      const scope = fs || document.body;
      const time = Array.from(scope.querySelectorAll('*')).filter((e) => e.children.length === 0 && /Pauses in/.test(e.textContent || '') && e.getBoundingClientRect().width > 0);
      return { vw: innerWidth, vh: innerHeight, fs: fs ? (fs.id || fs.tagName) : null,
        pillShown: pill.classList.contains('show'), pill: probe(pill),
        plus: probe(document.getElementById('sleepPillPlus')), off: probe(document.getElementById('sleepPillOff')),
        seek: probe(document.getElementById('lpSeekWrap')),
        timerTextInside: time.length ? time[0].textContent.trim() : null };
    });
    console.log(label + ' ' + JSON.stringify(m));
    return m;
  };
  const out = await read('A out-of-fullscreen');
  assert.ok(out.pillShown, 'the timer is not running, so this guard would measure nothing');
  assert.ok(out.pill && out.pill.hitIsMe, 'out of fullscreen the pill does not answer its own centre - ' + JSON.stringify(out.pill));
  await p.evaluate(() => { const b = document.getElementById('lpFullBtn'); if (b) { b.hidden = false; b.scrollIntoView({ block: 'center' }); } });
  await p.waitForTimeout(400);
  await p.click('#lpFullBtn', { timeout: 6000 });
  await p.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 6000 });
  const fs = await read('B fullscreen');
  assert.equal(fs.fs, 'lpFullWrap', 'the local player did not go fullscreen - fullscreenElement ' + fs.fs);
  assert.ok(fs.pill && fs.pill.inFs, 'the pill is outside the fullscreen element - ' + JSON.stringify(fs.pill));
  assert.ok(fs.pill.hitIsMe, 'the pill does not answer its own centre in fullscreen - it hit ' + (fs.pill && fs.pill.hitId));
  assert.ok(/Pauses in/.test(fs.timerTextInside || ''), 'the countdown is not inside the fullscreen element - ' + fs.timerTextInside);
  assert.ok(fs.plus && fs.plus.inFs && fs.plus.hitIsMe, '+10 min is not reachable inside the fullscreen element - ' + JSON.stringify(fs.plus));
  assert.ok(fs.off && fs.off.inFs && fs.off.hitIsMe, 'stop is not reachable inside the fullscreen element - ' + JSON.stringify(fs.off));
  assert.ok(fs.seek && fs.seek.inFs && fs.seek.hitIsMe, 'the seek wrap stopped travelling, so this reading proves nothing - ' + JSON.stringify(fs.seek));
  assert.ok(fs.pill.box.b <= fs.seek.box.t + 1, 'the pill lands on the seek wrap - pill ' + JSON.stringify(fs.pill.box) + ' against seek ' + JSON.stringify(fs.seek.box));
  assert.ok(fs.pill.box.t >= 0 && fs.pill.box.b <= fs.vh, 'the pill is off screen in fullscreen - ' + JSON.stringify(fs.pill.box));
  await p.evaluate(() => { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); });
  await p.waitForTimeout(1200);
  const back = await read('C back-out');
  assert.equal(back.fs, null, 'still in fullscreen after exiting - ' + back.fs);
  assert.ok(back.pill && back.pill.hitIsMe, 'the pill did not come back out of the fullscreen element - ' + JSON.stringify(back.pill));
});

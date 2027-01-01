// Round 10774 (w12, timers lane): both ways a video can end say the sleep timer's stop on screen.
//
// 10773 fixed the clock timer's end. This is the second ending - "Stop at end of video" - which had the same hole: the
// sentence lived in the sleep card's own line, a panel that is closed while a person watches. Measured on the tip with a
// file playing and the chip set: the video reaches its end, the card says "Stopped at the end of the video (sleep
// timer).", and the note region stays empty.
//
// The sentence appears in two paths in the bundle - the frame's ended handler and the local player's - so this guard
// walks both: the local file to its end, then the fake YouTube player driven to playerState 0 with __fakeFinish(), which
// is how a real player ends. Both now raise the sentence as a note.
//
// Found while writing this and NOT fixed here, because it is its own defect: after the frame's end the chip is still
// aria-pressed="true" and the card reads "Stops at the end of this video." - the app says the timer is still armed after
// it has just fired. The local path clears both.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
require('./round445-harness.cjs')(async ({ p, boot, pick, files }) => {
  await boot();
  const read = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const lab = document.getElementById('sleepLabel');
    const v = document.getElementById('lpVideo');
    return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '', card: (lab && lab.textContent || '').trim(), ended: v ? v.ended : null };
  });
  await pick([files[0]]);
  await p.evaluate(() => { const b = document.getElementById('sleepEndBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = Math.max(0, v.duration - 2); return v.play(); });
  let local = null;
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(500); const r = await read(); if (r.ended) { local = r; break; } }
  assert.ok(local, 'the local file reaches its end with the sleep timer set to stop there');
  assert.match(local.card, /Stopped at the end of the video \(sleep timer\)\./, 'the card says what happened (' + local.card + ')');
  assert.match(local.toast, /Stopped at the end of the video \(sleep timer\)\./, 'and the screen says it for the local player (' + local.toast + ')');
  await fake.install(p);
  await p.evaluate(() => {
    const inp = document.querySelector('#url, #linkInput, input[type="url"]');
    inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
  assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');
  await p.waitForTimeout(800);
  await p.evaluate(() => { const b = document.getElementById('sleepEndBtn'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
  await p.waitForTimeout(400);
  await fake.playerFrame(p).evaluate(() => window.__fakeFinish());
  let framed = null;
  for (let i = 0; i < 16; i++) { await p.waitForTimeout(400); const r = await read(); if (/Stopped at the end of the video/.test(r.toast)) { framed = r; break; } }
  const after = await p.evaluate(() => { const b = document.getElementById('sleepEndBtn'); const lab = document.getElementById('sleepLabel'); return { pressed: b ? b.getAttribute('aria-pressed') : null, card: (lab && lab.textContent || '').trim() }; });
  console.log('frame end: chip pressed=' + after.pressed + ' card="' + after.card + '"');
  assert.ok(framed, 'the frame reaches its end with the sleep timer set to stop there (' + JSON.stringify(await read()) + ')');
  assert.match(framed.toast, /Stopped at the end of the video \(sleep timer\)\./, 'and the screen says it for the frame too (' + framed.toast + ')');
  console.log('PASS both endings say so on screen: local "' + local.toast + '", frame "' + framed.toast + '"');
});

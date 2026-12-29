// Round 9544 (w2): the transcript reader follows the player the person is actually watching.
//
// Measured on main: Playback target starts on the link player. Open a local file, load the same cues, put the file at
// 0:00.8 (inside the second cue) and press "Current line" - it said "No subtitle at the current time." That sentence
// is true of the link player sitting at 0:00 and false of the file on screen, and it reads as the card being broken.
// With no link video open, opening a local file puts the target on it now, and the select says so.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    const c = document.getElementById('transcriptCard261'); if (c) c.open = true;
  });
  await p.waitForTimeout(600);
  await p.setInputFiles('#trFile261', path.join(__dirname, 'cues9527.vtt'));
  await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => document.getElementById('trTarget261').value), 'youtube', 'the target starts on the link player');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1; }, null, { timeout: 20000 });
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => document.getElementById('trTarget261').value), 'local', 'opening a local file with no link video open moves the target to it');

  await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 0.8; });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
  await p.evaluate(() => document.getElementById('trCurrent261').click());
  await p.waitForTimeout(500);
  const toast = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
  assert.ok(!/No subtitle at the current time/.test(toast), 'the card does not claim nothing is there while the file is inside a cue ("' + toast + '")');
  const marked = await p.evaluate(() => [].map.call(document.querySelectorAll('#trLines261 [data-cue261]'), (b) => b.getAttribute('aria-current') === 'true' ? b.textContent.replace(/\s+/g, ' ').trim() : '').filter(Boolean));
  assert.equal(marked.length, 1, 'exactly one line is marked as the current one: ' + JSON.stringify(marked));
  assert.match(marked[0], /Cue two text/, 'and it is the line the file is inside (' + marked[0] + ')');

  // A person who has chosen the link player keeps it: the target is only moved while it is still the default.
  await p.evaluate(() => { const s = document.getElementById('trTarget261'); s.value = 'youtube'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.dispatchEvent(new Event('durationchange')); });
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => document.getElementById('trTarget261').value), 'youtube', 'a chosen target is not taken back');

  assert.deepEqual(errors, []);
  console.log('PASS the reader follows the file the person is playing');
}).catch((e) => { console.error(e); process.exitCode = 1; });

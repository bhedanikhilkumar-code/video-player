// GUARD-BUDGET: 120 s - measured against a 5 s default; it presses pairs of dock chips at three gaps and reads the note line.
// Run: node tests/round15212-the-note-that-answers-a-press-takes-the-line.browser.cjs
// Round 15212 (w16): notes queue behind each other (round 9283), and a dock chip's answer queued behind the note before it
// - measured: press the captions chip and then the cinema chip 120 ms apart and the line keeps saying "Captions need a
// YouTube video." while the cinema chip has already done its work; the other way round, "Cinema mode on" holds the line
// for over two seconds and the captions answer arrives after it. A person reads the answer to the thing they did before.
//
// The guard presses the two chips at 120, 400 and 900 ms apart in both orders, then a single press on its own, and holds
// that the newest answer is the one on the line within 400 ms and that the earlier note has left it.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });
  const line = () => p.evaluate(() => { const s = document.querySelector('#vpToast .vp-toast-text3391'); return s ? (s.textContent || '').trim() : ''; });
  const press = (id) => p.evaluate((i) => { const e = document.getElementById(i); if (e) { e.hidden = false; e.click(); } }, id);
  const quiet = () => p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) { t.classList.remove('show'); const s = t.querySelector('.vp-toast-text3391'); if (s) s.textContent = ''; } });
  const cinemaOn = () => p.evaluate(() => document.documentElement.classList.contains('cinema-on'));
  const reset = async () => { if (await cinemaOn()) { await press('miniCine474'); await p.waitForTimeout(300); } };

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('one.mp4'), mk('two.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(600);

  for (const gap of [120, 400, 900]) {
    // captions, then cinema: the cinema answer is the one on the line
    await reset();
    await quiet();
    await press('miniCcBtn473');
    await p.waitForTimeout(gap);
    await press('miniCine474');
    await p.waitForTimeout(400);
    let said = await line();
    assert.ok(/Cinema mode/.test(said), 'with the chips ' + gap + ' ms apart, after the captions chip and then the cinema chip, the line answers the cinema press, got "' + said + '"');
    assert.ok(!/aptions/i.test(said), 'and the captions answer has left the line, got "' + said + '"');

    // cinema, then captions: the captions answer is the one on the line
    await reset();
    await quiet();
    await press('miniCine474');
    await p.waitForTimeout(gap);
    await press('miniCcBtn473');
    await p.waitForTimeout(400);
    said = await line();
    assert.ok(/aptions/i.test(said), 'with the chips ' + gap + ' ms apart, after the cinema chip and then the captions chip, the line answers the captions press, got "' + said + '"');
    assert.ok(!/Cinema mode/.test(said), 'and the cinema answer has left the line, got "' + said + '"');
  }

  // a single press with no second press behind it still puts its own answer on the line
  await reset();
  await quiet();
  await press('miniCine474');
  await p.waitForTimeout(400);
  let said = await line();
  assert.ok(/Cinema mode/.test(said), 'a cinema press on its own puts its answer on the line, got "' + said + '"');
  await reset();
  await quiet();
  await press('miniCcBtn473');
  await p.waitForTimeout(400);
  said = await line();
  assert.ok(/aptions/i.test(said), 'a captions press on its own puts its answer on the line, got "' + said + '"');

  // the same with the dock docked over a local file
  const geo = await p.evaluate(() => { const r = document.getElementById('lpVideo').getBoundingClientRect(); return r.top + window.scrollY; });
  await p.evaluate((y) => window.scrollTo(0, y + 1200), geo);
  await p.waitForFunction(() => { const d = document.getElementById('playerDock'); return !!d && d.classList.contains('is-mini'); }, null, { timeout: 8000 });
  await p.waitForTimeout(300);
  await quiet();
  await press('miniCine474');
  await p.waitForTimeout(400);
  await press('miniCcBtn473');
  await p.waitForTimeout(400);
  said = await line();
  assert.ok(/aptions/i.test(said), 'with the dock docked, the newest answer is still the one on the line, got "' + said + '"');

  console.log('PASS round15212: the note that answers a press takes the line, at 120/400/900 ms gaps in both orders, on a single press, and with the dock docked');
});

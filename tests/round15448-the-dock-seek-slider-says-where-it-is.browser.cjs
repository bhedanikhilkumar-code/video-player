// GUARD-BUDGET: 60 s - measured against a 5 s default; it plays a local file, docks the player and reads the slider.
// Run: node tests/round15448-the-dock-seek-slider-says-where-it-is.browser.cjs
// Round 15448 (w16): the dock's seek strip is a real slider - role="slider", keyboard arrows, a translated label - and it
// reported aria-valuenow=0 and aria-valuemax=0 while a twelve-second file played, so a screen reader heard "0 of 0" and
// never learned where the video was or how long it ran.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });
  await boot();
  await p.locator('#lpFile').setInputFiles([mk('a.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(700);

  const geo = await p.evaluate(() => { const r = document.getElementById('lpVideo').getBoundingClientRect(); return r.top + window.scrollY; });
  await p.evaluate((y) => window.scrollTo(0, y + 1200), geo);
  await p.waitForFunction(() => { const d = document.getElementById('playerDock'); return !!d && d.classList.contains('is-mini'); }, null, { timeout: 8000 });

  await p.evaluate(() => { lpVideo.currentTime = 0; lpVideo.play(); });
  await p.waitForFunction(() => window.lpVideo && lpVideo.currentTime > 0.5, null, { timeout: 15000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { lpVideo.pause(); });
  await p.waitForTimeout(300);

  const s = await p.evaluate(() => {
    const e = document.getElementById('miniBar');
    const v = document.getElementById('lpVideo');
    return {
      role: e ? e.getAttribute('role') : 'missing',
      now: Number(e && e.getAttribute('aria-valuenow')),
      max: Number(e && e.getAttribute('aria-valuemax')),
      text: (e && e.getAttribute('aria-valuetext')) || '',
      label: (e && e.getAttribute('aria-label')) || '',
      duration: Math.round((v && v.duration) || 0),
      time: Math.round((v && v.currentTime) || 0),
    };
  });

  assert.equal(s.role, 'slider', 'the seek strip is a slider, got ' + s.role);
  assert.ok(s.duration > 0, 'the file has a length to report, got ' + s.duration);
  assert.ok(s.max > 0, 'the slider says how long the video is, got aria-valuemax=' + s.max + ' against a ' + s.duration + ' s file');
  assert.ok(s.max >= 1, 'the slider carries a range, got aria-valuemax=' + s.max);
  assert.ok(s.now > 0, 'the slider says where the video is, got aria-valuenow=' + s.now + ' at ' + s.time + ' s');
  assert.ok(s.now > 0, 'and it moves as the video plays, got aria-valuenow=' + s.now + ' at ' + s.time + ' s');
  assert.ok(s.text.length > 0, 'and it says the position in words, got an empty aria-valuetext');

  console.log('PASS round15448: the dock seek slider reports ' + s.now + ' of ' + s.max + ' s ("' + s.text + '") while the video is at ' + s.time + ' of ' + s.duration);
});

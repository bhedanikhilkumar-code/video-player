// GUARD-BUDGET: 75 s - it boots the page, scrolls past the player to dock it, and settles twice; a 5 s default is far too short.
// Run: node tests/round15514-mini-dock-stays-docked.browser.cjs
// Round 15514 (w16): the dock measured the local video's own box to decide whether to stay docked, but a docked local file
// paints its box where the dock sits - so the dock's own position read as "the player is on screen" and the next scroll
// event undocked it. A one-pixel scroll took the dock away, and pressing Mute (which nudges the page) did the same and
// dropped keyboard focus to the page body.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });

  const dock = () => p.evaluate(() => {
    const d = document.getElementById('playerDock');
    const v = document.getElementById('lpVideo');
    const r = v ? v.getBoundingClientRect() : null;
    const a = document.activeElement;
    return {
      mini: !!d && d.classList.contains('is-mini'),
      videoBottom: r ? Math.round(r.bottom) : null,
      active: (a && (a.id || a.tagName)) || 'none',
      muteLabel: (document.getElementById('miniMute') || {}).getAttribute ? document.getElementById('miniMute').getAttribute('aria-label') : null,
    };
  });

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('a.mp4'), mk('b.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const top = await p.evaluate(() => document.getElementById('lpVideo').getBoundingClientRect().top + window.scrollY);
  await p.evaluate((y) => window.scrollTo(0, y + 1200), top);
  await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 8000 });
  await p.waitForTimeout(600);
  const docked = await dock();
  assert.ok(docked.mini, 'the dock comes up once the player is scrolled past, got ' + JSON.stringify(docked));

  // one pixel of scroll must not take it away
  await p.evaluate(() => window.scrollBy(0, 1));
  await p.waitForTimeout(700);
  const afterScroll = await dock();
  assert.ok(afterScroll.mini, 'the dock stays docked through a one-pixel scroll, got ' + JSON.stringify(afterScroll));

  // and the mute chip keeps both the dock and the keyboard focus
  const ready = await p.evaluate(() => { const e = document.getElementById('miniMute'); if (!e) return false; e.focus(); return document.activeElement === e; });
  assert.ok(ready, 'the dock has a mute chip that takes focus');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => { const e = document.getElementById('miniMute'); return !!e && /Unmute/.test(e.getAttribute('aria-label') || ''); }, null, { timeout: 15000 });
  await p.waitForTimeout(700);
  const afterMute = await dock();
  assert.ok(afterMute.mini, 'the dock is still docked after Mute, got ' + JSON.stringify(afterMute));
  assert.equal(afterMute.active, 'miniMute', 'and keyboard focus is still on the mute chip, got ' + JSON.stringify(afterMute));

  // the next Tab stays inside the dock instead of restarting at the top of the page
  await p.keyboard.press('Tab');
  const next = await p.evaluate(() => { const a = document.activeElement; const d = document.getElementById('playerDock'); return { active: (a && (a.id || a.tagName)) || 'none', inDock: !!(d && a && d.contains(a)) }; });
  assert.ok(next.inDock, 'the next Tab stays inside the dock, got ' + JSON.stringify(next));

  // and it is still a dock, not a pinned panel: back at the player it leaves again
  await p.evaluate((y) => window.scrollTo(0, Math.max(0, y - 300)), top);
  await p.waitForFunction(() => !document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 8000 });
  const gone = await dock();
  assert.ok(!gone.mini, 'the dock leaves again once the player is back on screen, got ' + JSON.stringify(gone));

  console.log('PASS round15514: the dock stays docked through a one-pixel scroll and through Mute, keyboard focus stays on the mute chip, and the dock leaves again at the player');
});

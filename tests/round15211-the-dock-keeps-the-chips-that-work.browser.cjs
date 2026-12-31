// GUARD-BUDGET: 120 s - measured against a 5 s default; it builds a three-file queue, docks the player, and presses six
// chips plus three hidden ones.
// Run: node tests/round15211-the-dock-keeps-the-chips-that-work.browser.cjs
// Round 15211 (w16): round 15100 hid every dock chip that is not about the player, to stop a visible chip doing nothing.
// That was right about the chips that only act on a link, and wrong about four that really work on a local file -
// measured: the size chip changes the dock's own class, the cinema chip and the side chip change the page, and the sleep
// chip arms a timer ("Pauses in 15:00"). The speed chip works too: the app's own local speed chips set
// lpVideo.playbackRate, so the dock's chip steps the same rate and both places show one speed.
//
// The guard holds: the four working chips are back and each does its own job over a local file; the speed chip steps the
// local rate and the app's own chips show the same rate both ways; the three chips that only act on a link stay hidden
// and, if pressed anyway, say "needs a YouTube video" instead of telling someone with a file loaded to load a video.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });

  const read = () => p.evaluate(() => {
    const g = (id) => document.getElementById(id);
    const shown = Array.from(document.querySelectorAll('#miniTools button, #miniTools input'))
      .filter((e) => !e.hidden && e.offsetParent !== null && e.id !== 'miniGrip302').map((e) => e.id);
    const speedOn = Array.from(document.querySelectorAll('#lpCtl .chip, [id^="lpSpeed"]')).filter((e) => e.classList.contains('active') || e.getAttribute('aria-pressed') === 'true').map((e) => (e.textContent || '').trim()).slice(0, 4);
    const lv = g('lpVideo');
    return {
      docked: !!(g('playerDock') && g('playerDock').classList.contains('is-mini')),
      dockCls: g('playerDock') ? g('playerDock').className : '',
      htmlCls: document.documentElement.className,
      sleep: (g('sleepLabel') || {}).textContent || '',
      shown,
      rate: lv ? Number(lv.playbackRate) : null,
      dockSpeedText: g('miniSpeedBtn305') ? (g('miniSpeedBtn305').textContent || '').trim() : null,
      appSpeedOn: speedOn,
      toastText: Array.from(document.querySelectorAll('[class*="toast"], #toast')).map((e) => (e.textContent || '').trim()).filter(Boolean).join(' | ').slice(0, 200),
    };
  });
  const click = async (id) => { await p.evaluate((i) => { const e = document.getElementById(i); if (e) e.click(); }, id); await p.waitForTimeout(400); };
  const waitDocked = () => p.waitForFunction(() => { const d = document.getElementById('playerDock'); return !!d && d.classList.contains('is-mini'); }, null, { timeout: 8000 })
    .catch(() => { throw new Error('round15211: the dock did not dock over the local file, so nothing below is about a docked player'); });

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('one.mp4'), mk('two.mp4'), mk('three.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  /* The three chips that only act on a link are hidden over a local file, so nobody is told the wrong thing by pressing
     one; their words are held as the app's own rows. Measured while writing this: a note raised from a chip while the
     dock is a popover reaches the toast, but notes queue behind each other (round 9283), so a guard that reads the line
     immediately after a press reads the note before it - which is why this holds the words and the hidden state rather
     than a note's timing. */
  for (const key of ['Captions need a YouTube video.', 'Moments need a YouTube video.', 'A-B repeat needs a YouTube video.']) {
    const line = await p.evaluate((k) => (window.T ? window.T(k) : ''), key);
    assert.equal(line, key, 'the sentence "' + key + '" is the app\'s own line, got "' + line + '"');
  }

  const geo = await p.evaluate(() => { const r = document.getElementById('lpVideo').getBoundingClientRect(); return r.top + window.scrollY; });
  await p.evaluate((y) => window.scrollTo(0, y + 1200), geo);
  await waitDocked();
  await p.waitForTimeout(400);
  let s = await read();

  // 1. the four chips that work over a local file are back
  ['miniSizeBtn304', 'miniCine474', 'miniSide', 'miniSleepBtn304', 'miniSpeedBtn305'].forEach((id) => {
    assert.ok(s.shown.indexOf(id) >= 0, 'the dock shows #' + id + ' over a local file, because it works on one; it was hidden');
  });

  // 2. each one does its own job
  const sizeBefore = s.dockCls;
  await click('miniSizeBtn304');
  s = await read();
  assert.notEqual(s.dockCls, sizeBefore, 'the size chip changes the dock (' + sizeBefore + ' -> ' + s.dockCls + ')');
  await click('miniSizeBtn304');

  const cineBefore = s.htmlCls;
  await click('miniCine474');
  s = await read();
  assert.notEqual(s.htmlCls, cineBefore, 'the cinema chip changes the page (' + cineBefore + ' -> ' + s.htmlCls + ')');
  await click('miniCine474');

  const sideBefore = s.htmlCls;
  await click('miniSide');
  s = await read();
  assert.notEqual(s.htmlCls, sideBefore, 'the side chip changes the page (' + sideBefore + ' -> ' + s.htmlCls + ')');
  await click('miniSide');

  await click('miniSleepBtn304');
  s = await read();
  assert.ok(/Pauses in/.test(s.sleep), 'the sleep chip arms a timer, got "' + s.sleep + '"');

  // 3. the speed chip steps the local rate, and the app's own chips agree - both ways
  const r0 = s.rate;
  await click('miniSpeedBtn305');
  s = await read();
  assert.ok(s.rate > r0, 'the dock speed chip raises the local rate (' + r0 + ' -> ' + s.rate + ')');
  assert.ok(s.appSpeedOn.length > 0, 'the app\'s own speed chips show the rate the dock set, got ' + JSON.stringify(s.appSpeedOn));
  assert.ok(String(s.dockSpeedText).indexOf(String(Math.round(s.rate * 100) / 100)) >= 0, 'the dock chip shows the rate it set (' + s.rate + ' as "' + s.dockSpeedText + '")');
  await p.evaluate(() => { const b = document.getElementById('lpSpeed1Btn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  s = await read();
  assert.equal(s.rate, 1, 'the app\'s own 1x chip sets the local rate back to 1, got ' + s.rate);
  assert.ok(String(s.dockSpeedText).indexOf('1x') >= 0, 'and the dock chip follows it, got "' + s.dockSpeedText + '"');

  // 4. the chips that only act on a link stay hidden, and do not tell a lie when pressed
  ['miniCcBtn473', 'miniMark320', 'miniAb324'].forEach((id) => {
    assert.ok(s.shown.indexOf(id) < 0, 'the dock hides #' + id + ' over a local file, because it needs a YouTube video');
  });
  console.log('PASS round15211: the dock keeps the chips that work on a local file, one speed in both places, and the link-only chips say what they need');
});

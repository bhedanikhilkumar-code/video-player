// Round 8823: the surfaces the app opens during playback take taps inside fullscreen.
//
// Measured before the fix, with a local file fullscreen on #lpVideo: the eye break, the daily limit card and the
// touch lock all painted over the video and none of them took a click. A tap in the middle fell through to the
// video and toggled play/pause behind the card, so "Skip rest" did nothing and the lock swallowed nothing at all.
// While an element is fullscreen the browser hit-tests only inside it, and all three surfaces were appended to
// document.body, outside it. The video now goes fullscreen inside #lpFullWrap, the wrapper that holds it, and the
// three surfaces live there while it is fullscreen - the rule the touch lock already used and aimed at the video,
// whose children are never rendered.
//
// Both orders are asserted, because a surface can be open when fullscreen starts as well as opened after it.
const assert = require('node:assert/strict');
const KEY = 'vp-stats.v1';
const seed = (p) => p.evaluate(({ KEY }) => {
  const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.dailyLimit = 30; pr.eyeRest = 20;
  localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  const st = JSON.parse(localStorage.getItem(KEY) || '{}');
  st.total = typeof st.total === 'number' ? st.total : 1900; st.plays = typeof st.plays === 'number' ? st.plays : 0;
  st.videos = st.videos || {}; st.days = st.days || {};
  const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  st.days[k] = 1900; localStorage.setItem(KEY, JSON.stringify(st));
}, { KEY });

const geo = (p) => p.evaluate(() => {
  const v = document.querySelector('#lpVideo'), f = document.fullscreenElement, r = v.getBoundingClientRect();
  return { fsEl: f ? (f.id || f.tagName) : null, iw: innerWidth, ih: innerHeight,
    vw: Math.round(r.width), vh: Math.round(r.height), paused: v.paused };
});
const chipBox = (p, sel, inner) => p.evaluate(({ sel, inner }) => {
  const host = document.querySelector(sel); if (!host) return null;
  const b = host.querySelector(inner), r = b.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2),
    parent: host.parentElement ? (host.parentElement.id || host.parentElement.tagName) : null,
    pop: host.matches(':popover-open'), hit: hit ? (hit.className || hit.id) : null };
}, { sel, inner });
const openBreak = (p) => p.evaluate(() => {
  const v = document.querySelector('#lpVideo'); if (v.paused) { try { v.play(); } catch (e) {} }
  for (let i = 0; i < 1300; i++) { window.__vpEyeTick268(); const o = document.getElementById('eyeOverlay268'); if (o && !o.hidden) return true; }
  return false;
});
const fullscreenOn = (p) => p.evaluate(() => document.getElementById('lpFullBtn').click());
const lock = (p, want) => p.evaluate((want) => {
  const b = document.getElementById('lockBtn');
  if (b.getAttribute('aria-pressed') !== String(want)) b.click();
}, want);

require('./round445-harness.cjs')(async ({ p, boot, pick, files, errors }) => {
  const ready = async () => {
    await boot(); await seed(p);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
    await pick([files[0]]); await p.waitForTimeout(600);
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 8; v.play(); });
    await p.waitForTimeout(300);
  };

  // The full-screen element is the wrapper, and the video still fills the screen.
  await ready();
  const before = await geo(p);
  await fullscreenOn(p); await p.waitForTimeout(700);
  const inFs = await geo(p);
  assert.equal(inFs.fsEl, 'lpFullWrap', `the wrapper is the full-screen element (${inFs.fsEl})`);
  assert.ok(inFs.vw === inFs.iw && inFs.vh === inFs.ih, `the video fills the screen (${inFs.vw}x${inFs.vh} in ${inFs.iw}x${inFs.ih})`);
  assert.equal(inFs.paused, false, 'and the file is still playing');

  // Order A, the surface opens after fullscreen: the touch lock swallows a tap instead of toggling playback.
  await lock(p, true); await p.waitForTimeout(400);
  await p.mouse.click(Math.round(inFs.iw / 2), Math.round(inFs.ih / 2)); await p.waitForTimeout(600);
  const locked = await geo(p);
  assert.equal(locked.paused, false, 'a tap in the middle with the lock on does not pause the file');
  const veil = await p.evaluate(() => { const v = document.querySelector('.vp-lock-veil');
    return v ? { parent: v.parentElement.id || v.parentElement.tagName, hit: (document.elementFromPoint(innerWidth / 2, innerHeight / 2) || {}).className } : null; });
  assert.equal(veil.parent, 'lpFullWrap', `the veil lives inside the full-screen element (${veil.parent})`);
  assert.ok(String(veil.hit).indexOf('vp-lock-veil') >= 0, `and it is what the tap lands on (${veil.hit})`);
  await lock(p, false); await p.waitForTimeout(300);

  // Order A, the eye break opens in fullscreen and its skip chip takes the click.
  assert.equal(await openBreak(p), true, 'the eye break opened');
  await p.waitForTimeout(400);
  const brk = await chipBox(p, '#eyeOverlay268', '.eyeSkip268');
  assert.equal(brk.parent, 'lpFullWrap', `the break lives inside the full-screen element (${brk.parent})`);
  assert.ok(String(brk.hit).indexOf('eyeSkip268') >= 0, `and its skip chip is what a tap lands on (${brk.hit})`);
  await p.mouse.click(brk.x, brk.y); await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => document.getElementById('eyeOverlay268').hidden), true, 'skip rest closed the break');
  assert.equal(await p.evaluate(() => document.querySelector('#lpVideo').paused), false, 'and the file carried on');

  // Leaving fullscreen gives the video back its own place.
  await p.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); });
  await p.waitForTimeout(500);
  const back = await geo(p);
  assert.equal(back.fsEl, null, 'no full-screen element after leaving');
  assert.ok(back.vw === before.vw && back.vh === before.vh, `the video is back at its own size (${before.vw}x${before.vh} -> ${back.vw}x${back.vh})`);

  // Order B, the surface is already open when fullscreen starts: the lock veil is moved in and still swallows taps.
  await lock(p, true); await p.waitForTimeout(300);
  await fullscreenOn(p); await p.waitForTimeout(700);
  const veilB = await p.evaluate(() => { const v = document.querySelector('.vp-lock-veil');
    return { parent: v.parentElement.id || v.parentElement.tagName, open: v.matches(':popover-open'), paused: document.querySelector('#lpVideo').paused }; });
  assert.equal(veilB.parent, 'lpFullWrap', `a veil that was already open moves inside the full-screen element (${veilB.parent})`);
  assert.equal(veilB.open, true, 'and stays open after the move');
  await p.mouse.click(640, 360); await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => document.querySelector('#lpVideo').paused), false, 'a tap in the middle still does not pause the file');
  await p.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); }); await p.waitForTimeout(400);
  await lock(p, false); await p.waitForTimeout(300);

  // Order B, the eye break is open and fullscreen starts: its skip chip still takes the click.
  assert.equal(await openBreak(p), true, 'the eye break opened again');
  await p.waitForTimeout(300);
  await fullscreenOn(p); await p.waitForTimeout(800);
  const brkB = await chipBox(p, '#eyeOverlay268', '.eyeSkip268');
  assert.equal(brkB.parent, 'lpFullWrap', `the open break moves inside the full-screen element (${brkB.parent})`);
  assert.equal(brkB.pop, true, 'and stays open after the move');
  assert.ok(String(brkB.hit).indexOf('eyeSkip268') >= 0, `its skip chip is what a tap lands on (${brkB.hit})`);
  await p.mouse.click(brkB.x, brkB.y); await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => document.getElementById('eyeOverlay268').hidden), true, 'skip rest closed the break in the second order too');
  await p.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); }); await p.waitForTimeout(400);

  // Order A, the daily limit card opens in fullscreen and its chip takes the click.
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); if (v.paused) v.play(); });
  await p.waitForTimeout(11500);
  await fullscreenOn(p); await p.waitForTimeout(800);
  const card = await chipBox(p, '#vpLimit', '[data-a="more"]');
  assert.ok(card, 'the daily limit card opened');
  assert.equal(card.parent, 'lpFullWrap', `the limit card lives inside the full-screen element (${card.parent})`);
  assert.ok(String(card.hit) === 'chip', `and its chip is what a tap lands on (${card.hit})`);
  await p.mouse.click(card.x, card.y); await p.waitForTimeout(800);
  assert.equal(await p.evaluate(() => !!document.getElementById('vpLimit')), false, '+15 min more closed the card');
  assert.ok((await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || ''))).indexOf('15 more minutes') >= 0, 'and said the time was added');

  // Order B, the limit card is open and fullscreen starts.
  await p.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); }); await p.waitForTimeout(400);
  await seed(p); await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]); await p.waitForTimeout(600);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 8; v.play(); });
  await p.waitForTimeout(11500);
  await fullscreenOn(p); await p.waitForTimeout(800);
  const cardB = await chipBox(p, '#vpLimit', '[data-a="more"]');
  assert.ok(cardB, 'the limit card opened in the second order');
  assert.equal(cardB.parent, 'lpFullWrap', `the open limit card moves inside the full-screen element (${cardB.parent})`);
  assert.equal(cardB.pop, true, 'and stays open after the move');
  await p.mouse.click(cardB.x, cardB.y); await p.waitForTimeout(800);
  assert.equal(await p.evaluate(() => !!document.getElementById('vpLimit')), false, 'the chip closes the card in the second order too');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS round 8823: the wrapper is the full-screen element, the video fills the screen, and the lock, the break and the limit card take taps in both orders');
});

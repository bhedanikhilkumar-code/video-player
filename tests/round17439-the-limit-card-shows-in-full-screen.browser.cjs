/* Round 17439 (downloader): the daily-limit card is displayed inside a full-screen element, in both orders.
   Measured on the base 2026-01-01 06:26-06:34 IST: the card carries popover="manual", the app only calls showPopover
   outside full screen (round 17300), and #vpLimit's own rule set position/size but no display - so the user-agent rule
   for a popover that is not open won and the card was display:none, 0x0, with the video paused behind it. */
const assert = require('assert');
const KEY = 'vp-stats.v1';
const seedOver = (p) => p.evaluate(({ KEY }) => {
  const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.dailyLimit = 30; pr.eyeRest = 0;
  localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  const st = JSON.parse(localStorage.getItem(KEY) || '{}');
  const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  st.total = 1900; st.plays = 0; st.videos = {}; st.days = {}; st.days[k] = 1900; localStorage.removeItem('vp-dlim-grant.v1');
  localStorage.setItem(KEY, JSON.stringify(st));
}, { KEY });
const cardState = (p) => p.evaluate(() => {
  const c = document.getElementById('vpLimit');
  if (!c) return { open: false };
  const b = c.querySelector('[data-a="more"]'); const r = b.getBoundingClientRect(); const cr = c.getBoundingClientRect();
  const cs = getComputedStyle(c); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { open: true, display: cs.display, card: [Math.round(cr.width), Math.round(cr.height)],
    chip: [Math.round(r.width), Math.round(r.height)],
    hit: hit ? (hit.className || hit.id || hit.tagName) : null,
    fsEl: document.fullscreenElement ? (document.fullscreenElement.id || document.fullscreenElement.tagName) : null };
});
require('./round445-harness.cjs')(async ({ p, boot, pick, files, errors }) => {
  const ready = async () => {
    await seedOver(p);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
    await pick([files[0]]); await p.waitForTimeout(600);
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 8; try { v.play(); } catch (e) {} });
  };
  const waitCard = async () => {
    for (let i = 0; i < 60; i++) { if (await p.evaluate(() => !!document.getElementById('vpLimit'))) return true; await p.waitForTimeout(250); }
    return false;
  };
  await boot();

  // Order A, the card opens outside full screen: it is displayed and its chip takes the tap.
  await ready();
  assert.equal(await waitCard(), true, 'the card opened outside full screen');
  const a = await cardState(p);
  assert.ok(a.card[0] > 0 && a.card[1] > 0, `the card has a box (${JSON.stringify(a.card)})`);
  assert.ok(String(a.hit).indexOf('chip') >= 0, `its chip is what a tap lands on outside full screen (${a.hit})`);
  await p.evaluate(() => document.querySelector('#vpLimit [data-a="more"]').click()); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => !!document.getElementById('vpLimit')), false, 'the answer closed the card');
  assert.ok(await p.evaluate(() => !!localStorage.getItem('vp-dlim-grant.v1')), 'and the extra time was granted');

  // Order A2, full screen first and then the card opens - the order a person actually meets.
  await ready();
  await p.evaluate(() => document.getElementById('lpFullBtn').click()); await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null), 'lpFullWrap', 'premise: the wrapper is full screen');
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); if (v.paused) { try { v.play(); } catch (e) {} } }); await p.waitForTimeout(400);
  console.log('A2 state:', JSON.stringify(await p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    return { paused: v.paused, rs: v.readyState, grant: localStorage.getItem('vp-dlim-grant.v1'),
      prefs: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').dailyLimit,
      stats: JSON.parse(localStorage.getItem('vp-stats.v1') || '{}').days, hidden: document.hidden }; })));
  const gotA2 = await waitCard();
  console.log('A2 card appeared:', gotA2);
  assert.equal(gotA2, true, 'the card opened inside full screen');
  const a2 = await cardState(p);
  assert.ok(a2.card[0] > 0 && a2.card[1] > 0, `the card inside full screen has a box (${JSON.stringify(a2.card)}, display ${a2.display})`);
  assert.ok(String(a2.hit).indexOf('chip') >= 0, `and its chip is what a tap lands on there (${a2.hit})`);

  // Order B, the card is open when full screen starts: it stays displayed and takes the tap.
  await ready();
  assert.equal(await waitCard(), true, 'the card opened again');
  await p.evaluate(() => document.getElementById('lpFullBtn').click()); await p.waitForTimeout(900);
  const b = await cardState(p);
  assert.equal(b.open, true, 'the card is still in the tree after full screen starts');
  assert.ok(b.card[0] > 0 && b.card[1] > 0, `it keeps its box when full screen starts (${JSON.stringify(b.card)}, display ${b.display})`);
  assert.ok(String(b.hit).indexOf('chip') >= 0, `and its chip is what a tap lands on then (${b.hit})`);
  await p.evaluate(() => document.querySelector('#vpLimit [data-a="more"]').click()); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => !!document.getElementById('vpLimit')), false, 'the answer closed the card in the second order too');

  await p.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); });
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS the daily-limit card is displayed and takes taps inside full screen, in both orders');
});


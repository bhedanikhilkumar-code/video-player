// Round 9870 (timers lane): the sleep timer with two tabs open. The store is shared, so the claim to read is what each
// tab does when the timer fires: the one that armed it must stop and say so, and the other must not be left holding a
// timer that fires again - one store, one end, one pause.
// Measured on the tip with tab A armed and playing and tab B open beside it: A counts down, the timer fires in A (its
// file paused, "Sleep timer finished - paused. Press Play to continue."), and the shared end is gone in both tabs, so B
// has nothing left to fire. What B's own card says while A counts is "Off" - recorded here as what the app does today,
// not asserted, because a future round that makes the second tab show the running timer should not have to fight this.
// Also measured, and the reason "one tab pauses while the other keeps playing" cannot happen: starting a video in one
// tab pauses the other with "Paused here - a video started in another tab."
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9870-a-sleep-timer-does-not-fire-twice-across-two-tabs.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, c, boot, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const p2 = await c.newPage();
  await p2.setViewportSize({ width: 390, height: 844 });
  await p2.goto(p.url());
  await p2.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await p2.waitForTimeout(400);

  const read = (pg) => pg.evaluate(() => ({
    label: (document.getElementById('sleepLabel') || {}).textContent,
    store: localStorage.getItem('vp-sleep-end.v1'),
    paused: document.querySelector('#lpVideo') ? document.querySelector('#lpVideo').paused : null,
    note: (document.getElementById('vpToast') || {}).textContent,
  }));

  // phase one: the two tabs cannot both play, so "one pauses while the other keeps playing" is not a state this app
  // can be in. Starting a video in B pauses A and says so in A.
  await p.locator('#lpFile').setInputFiles(files[0]);
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);
  await p2.locator('#lpFile').setInputFiles(files[0]);
  await p2.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p2.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(1200);
  const crossTab = { a: await read(p), b: await read(p2) };
  assert.equal(crossTab.b.paused, false, 'tab B is the one playing (' + JSON.stringify(crossTab) + ')');
  assert.equal(crossTab.a.paused, true, 'and tab A was paused by it rather than playing alongside (' + JSON.stringify(crossTab) + ')');
  assert.match(String(crossTab.a.note), /a video started in another tab/, 'and A says why (' + crossTab.a.note + ')');

  // phase two: one armed tab, one idle tab, and the timer fires once
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 18000)));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await p.locator('#lpFile').setInputFiles(files[0]);
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(1500);

  const armed = { a: await read(p), b: await read(p2) };
  assert.match(String(armed.a.label), /^Pauses in 0:\d\d/, 'tab A is counting the timer it armed (' + JSON.stringify(armed) + ')');
  assert.ok(Number(armed.a.store) > Date.now(), 'and its end is still ahead (' + armed.a.store + ')');
  assert.equal(armed.a.paused, false, 'and playing');
  assert.equal(armed.b.store, armed.a.store, 'tab B sees the same stored end, because the store is shared');

  await p.waitForFunction(() => !localStorage.getItem('vp-sleep-end.v1'), null, { timeout: 25000 });
  await p.waitForTimeout(800);
  const fired = { a: await read(p), b: await read(p2) };
  assert.equal(fired.a.store, null, 'the timer fired and cleared the shared end (' + JSON.stringify(fired) + ')');
  assert.equal(fired.a.paused, true, 'tab A stopped the file it was playing');
  assert.match(String(fired.a.label), /Sleep timer finished - paused/, 'and says what happened (' + fired.a.label + ')');
  assert.equal(fired.b.store, null, 'and tab B is not left holding a second timer to fire (' + JSON.stringify(fired.b) + ')');

  console.log('PASS a sleep timer fires once across two tabs: the tab that armed it stops and says so, and the shared end is gone for both');
});

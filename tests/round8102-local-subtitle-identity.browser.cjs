/* Round 8102 (w2): the own-subtitle store was keyed by "local:" + the identity object, and
   fileIdentity509() returns an object - so every local file shared one key, "local:[object Object]".
   A subtitle file loaded for one video stayed loaded for the next one: its cues painted over the
   wrong video and its chips claimed a file was loaded for it. Measured on the tree before the fix:
   with Opening.mp4 playing and a two-cue .srt loaded, the overlay read "First line" at 1.0 s;
   after switching to Middle.mp4, the overlay still read "First line" and the -0.5 s / +0.5 s chips
   were still showing for Middle.mp4. Switching back must give the first file its own cues again.
   The same test answers the other question: with nothing playing, is the picker reachable and does
   it say why? The chip is visible, it answers "Load a video first, then add its subtitle file." in
   the toast, and a file handed to the hidden input is not taken. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8102.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n\n2\n00:00:04,000 --> 00:00:08,000\nSecond line\n');
  const settle = async () => {
    await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && v.readyState >= 2; });
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { document.querySelector('#lpVideo').currentTime = 1.0; });
    await p.waitForTimeout(700);
  };
  const line = () => p.evaluate(() => { const o = document.getElementById('subOv314'); return o && !o.hidden ? o.textContent : ''; });
  // the overlay is hidden by an 800 ms watchdog and repainted on the next timeupdate, so a paused
  // read is a coin toss; every read below happens while the file is playing and polls for the line.
  const lineWhilePlaying = async (want) => {
    try { await p.waitForFunction((w) => { const o = document.getElementById('subOv314'); return o && !o.hidden && o.textContent === w; }, want, { timeout: 6000, polling: 100 }); return true; } catch (e) { return false; }
  };
  const chips = () => p.evaluate(() => [...document.querySelectorAll('#sub314Row button')].filter((b) => !b.hidden).map((b) => b.id));

  // 1. nothing playing
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8102a');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await p.waitForTimeout(600);
  const picker = await p.evaluate(() => { const b = document.getElementById('subUpBtn314'); return { found: !!b, visible: !!(b && (b.offsetParent || b.getClientRects().length)) }; });
  assert.equal(picker.visible, true, 'the subtitle picker chip is visible with nothing playing: ' + JSON.stringify(picker));
  await p.click('#subUpBtn314', { force: true });
  await p.waitForTimeout(350);
  const said = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t && !t.hidden ? t.textContent : ''; });
  assert.match(said, /Load a video first/, 'the chip says why it cannot open the picker: ' + JSON.stringify(said));
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(600);
  assert.equal(await line(), '', 'no subtitle is taken with nothing playing');
  assert.deepEqual(await chips(), ['subUpBtn314', 'subTopBtn329', 'subSizeBtn329'], 'and no subtitle chips appear for a file that was not accepted');

  // 2. two local files keep their own cues. The queue's own Next and Previous chips move between
  // them, so each file keeps the identity it was picked with (a fresh pick would stamp a new
  // modified time on the same bytes, which is a harness detail, not the user's path).
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8102b');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files);
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 1);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; v.play().catch(() => {}); });
  await p.waitForTimeout(700);
  const nameNow = () => p.evaluate(() => (window.__vpLocalQueue443.fileIdentity509() || {}).name || '');
  assert.equal(await nameNow(), 'Opening.mp4', 'the first file is playing');
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(900);
  await settle();
  assert.equal(await lineWhilePlaying('First line'), true, 'the first file paints its own cue');
  assert.ok((await chips()).includes('subBack314'), 'and shows the timing chips');

  await p.click('#lpNext');
  await p.waitForTimeout(1000);
  await settle();
  const second = { name: await nameNow(), chips: await chips() };
  assert.equal(second.name, 'Middle.mp4', 'the second file is playing: ' + JSON.stringify(second.name));
  let bled = '';
  for (let i = 0; i < 10; i++) { const now = await line(); if (now === 'First line') bled = now; await p.waitForTimeout(150); }
  assert.equal(bled, '', 'the second file never paints the first file\'s cue');
  assert.ok(!second.chips.includes('subBack314'), 'and does not claim a subtitle file of its own: ' + JSON.stringify(second.chips));

  await p.click('#lpPrev');
  await p.waitForTimeout(1000);
  await settle();
  assert.equal(await nameNow(), 'Opening.mp4', 'the first file is back');
  assert.equal(await lineWhilePlaying('First line'), true, 'and switching back gives the first file its cues again');

  console.log('Round 8102 local subtitle identity: the picker says why with nothing playing, and each local file keeps its own cues');
});

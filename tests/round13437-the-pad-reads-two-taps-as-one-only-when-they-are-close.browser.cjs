// Round 13437 (w17): two taps on the pad are one double tap only while they are close together.
//
// The pad skips 10 s back when a second tap lands on the same side within 350 ms (`now - lastTap < 350 && side === lastSide`).
// This measures that rule from both sides of the boundary with the app's clock pinned, so a skip is a number rather than a
// direction: the fixture holds the playhead where the trial puts it, a seek moves the held position, and release resumes.
//
// The two sides are chosen far from the boundary on purpose. A guard asserting anything between 300 and 400 ms would be
// measuring the box's jitter: the boundary was measured at 06:45 over 58 trials at about 350-380 ms of real gap, and two
// points in that measurement do not fit (a 305 ms trial that did not skip, a 402 ms one that did). The measurement is in
// the lane note; the guard only holds the rule on either side of it.
//
// The gap that matters is the one the page sees, not the one the probe asks for: two clicks cost 30-100 ms of their own, so
// the guard reads the pointerdown timestamps inside the page and asserts on those.
//
// The message line is sticky across trials - it keeps the last skip's sentence - so the seek is the measurement and the
// line is the confirmation. The no-skip case asserts the line is unchanged from what it was before the trial, not empty.
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');

const CLOSE = 300;   // under this the two taps must be one
const APART = 600;   // over this they must not

harness(async ({ p, boot }) => {
  await fake.install(p);
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=M7lc1UVf-VE');
  await p.click('#loadBtn');
  await p.waitForFunction(() => !!document.querySelector('#frameBox iframe'), null, { timeout: 25000 });
  await p.waitForTimeout(1500);
  const fr = fake.playerFrame(p);
  if (!fr) { console.log('SKIP the pad reads two taps as one only when they are close :: the fake player never mounted'); return; }

  await p.evaluate(() => {
    const pad = document.getElementById('gesturePad');
    if (pad) window.scrollBy({ top: pad.getBoundingClientRect().top - 180, behavior: 'instant' });
    window.__tapTimes = [];
    if (pad) pad.addEventListener('pointerdown', (e) => { window.__tapTimes.push(Math.round(e.timeStamp)); }, true);
  });
  await p.waitForTimeout(500);
  const pt = await p.evaluate(() => {
    const r = document.getElementById('gesturePad').getBoundingClientRect();
    return { x: Math.round(r.left + r.width * 0.2), y: Math.round(r.top + 40) };
  });
  const seek = () => p.evaluate(() => Number(document.getElementById('seek').value));
  const line = () => p.evaluate(() => (document.getElementById('gpMsg').textContent || '').trim());
  const drain = () => p.evaluate(() => window.__tapTimes.splice(0));

  // A trial: pin the clock, tap twice, read the page's own gap, the seek and the line, release.
  const trial = async (gapMs) => {
    await drain();
    await fr.evaluate((t) => window.__fakeHold(t), 30);
    await p.waitForTimeout(350);
    const from = await seek();
    const lineBefore = await line();
    await p.mouse.click(pt.x, pt.y);
    await p.waitForTimeout(gapMs);
    await p.mouse.click(pt.x, pt.y);
    await p.waitForTimeout(600);
    const to = await seek();
    const said = await line();
    const ts = await drain();
    await fr.evaluate(() => window.__fakeRelease());
    await p.waitForTimeout(250);
    return { actual: ts.length >= 2 ? ts[1] - ts[0] : null, from, to, delta: from - to, said, lineBefore };
  };

  // The requested gap is a lower bound; a trial whose measured gap lands outside its band is re-run rather than asserted,
  // and the guard says so by name if it cannot get a trial in band at all.
  const inBand = async (gapMs, lo, hi, tries = 6) => {
    for (let i = 0; i < tries; i++) {
      const t = await trial(gapMs);
      if (t.actual !== null && t.actual >= lo && t.actual <= hi) return t;
    }
    return null;
  };

  const close = await inBand(150, 120, CLOSE);
  assert.ok(close, 'the guard could not land a trial with both taps under ' + CLOSE + ' ms of real gap - it cannot vote on the rule');
  assert.equal(close.from, 30, 'the clock was pinned where the trial put it: ' + JSON.stringify(close));
  assert.equal(close.delta, 10, 'two taps ' + close.actual + ' ms apart are one double tap and skip 10 s back: ' + JSON.stringify(close));
  assert.match(close.said, /Back 10 seconds, now at 0:20/,
    'and the pad says what it did, in its own words: ' + JSON.stringify(close.said));

  const apart = await inBand(650, APART, 1400);
  assert.ok(apart, 'the guard could not land a trial with both taps over ' + APART + ' ms of real gap - it cannot vote on the rule');
  assert.equal(apart.from, 30, 'the clock was pinned where the second trial put it: ' + JSON.stringify(apart));
  assert.equal(apart.delta, 0, 'two taps ' + apart.actual + ' ms apart are two taps, not one: ' + JSON.stringify(apart));
  assert.equal(apart.said, apart.lineBefore,
    'and the line still says what it said before the trial - it is sticky across trials, so "unchanged" is the assertion: ' + JSON.stringify(apart));

  console.log('round 13437: PASS - two taps ' + close.actual + ' ms apart skip 10 s, two taps ' + apart.actual + ' ms apart do not');
}).catch((e) => { console.error('FAIL ' + (e && e.message ? e.message : e)); process.exit(1); });

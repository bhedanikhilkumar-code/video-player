// Round 10765 (w12): a pin that every rest exit agrees about what comes back, and what does not.
//
// The pause side of this seam went wrong three times in one evening (10763 and 10764) because each control added a pause
// without counting the players. The resume side has the same shape with fewer controls: three exits now decide
// independently when to bring playback back - the timed break's own end, its "I'm back", and the eye rest's exits - and
// what keeps them from disagreeing is that two of the three go through __vpResumePlayback346, which returns early while
// sleepPaused, and the eye rest carries the same guard itself. Nothing walked them together until this round.
//
// Two conflicts were looked for and could not be reached, and that is part of the finding: a break card ending underneath
// the eye overlay would restart the video behind a card asking the person to look away, but the eye tick only counts while
// something is playing and a break card pauses what it found, so the overlay cannot open over a running break; and the
// stall watch cannot reload under a rest because a pause clears the buffering clock it acts on.
//
// The eye rest's twenty-second end is the same call as its "Skip rest" (eyeClose268(true)), and round 10707 already pins
// that it resumes the file, so this walks the three exits that differ.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, pick, files }) => {
  const main = () => p.locator('#lpVideo').evaluate((v) => v.paused);
  const ref = () => p.locator('#lcVideo445').evaluate((v) => v.paused);
  const sleepSaid = () => p.evaluate(() => ((document.getElementById('sleepLabel') || {}).textContent || '').trim());
  const setD = (d) => p.evaluate((v) => { window.__d = v; }, d);
  const breakUp = () => p.evaluate(() => !!document.getElementById('vpBreak'));
  const eyeUp = () => p.evaluate(() => { const o = document.getElementById('eyeOverlay268'); return !!(o && !o.hidden); });

  const playBoth = async () => {
    await p.locator('#lpVideo').evaluate((v) => { v.volume = 0; return v.play(); }).catch(() => {});
    await p.locator('#lcVideo445').evaluate((v) => { v.volume = 0; return v.play(); }).catch(() => {});
    await p.waitForTimeout(250);
  };
  const openBreak = async () => {
    await p.evaluate(() => document.getElementById('takeBreakBtn301').click());
    await p.waitForTimeout(300);
    await p.fill('.vp-ask-in', '5');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(450);
  };
  const openEye = async () => {
    await p.evaluate(() => { for (let i = 0; i < 1210; i++) window.__vpEyeTick268(); });
    await p.waitForTimeout(200);
  };
  const sleepHolds = async () => {
    await p.evaluate(() => { document.getElementById('ctl-sleep').open = true; });
    await p.locator('#sleepMinutes').fill('1');
    await p.evaluate(() => document.getElementById('sleepStart').click());
    await p.waitForTimeout(300);
    await setD(90000);
    for (let i = 0; i < 20; i++) { if (/Sleep timer finished/.test(await sleepSaid())) break; await p.waitForTimeout(200); }
    assert.match(await sleepSaid(), /Sleep timer finished/, 'the sleep timer really fired while the rest was up');
  };
  // the break's own countdown ticks once a second, so the clock has to be given more than one
  const endBreakByClock = async () => { await setD(400000); await p.waitForTimeout(1300); };
  const imBack = async () => { await p.evaluate(() => document.getElementById('takeBreakBack301').click()); await p.waitForTimeout(500); };
  const skipRest = async () => { await p.evaluate(() => document.querySelector('.eyeSkip268').click()); await p.waitForTimeout(500); };
  const personPausedDuringBreak = async () => {
    await p.evaluate(() => document.getElementById('lpVideo').play());
    await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('lpVideo').pause());
    await p.waitForTimeout(300);
  };
  const nothingPlaying = async () => {
    await p.evaluate(() => { document.getElementById('lpVideo').pause(); document.getElementById('lcVideo445').pause(); });
    await p.waitForTimeout(300);
  };

  const cases = [
    { exit: "the break's own end", state: 'the sleep timer holding', open: openBreak, pre: sleepHolds, up: breakUp, close: endBreakByClock, want: true },
    { exit: '"I\'m back"', state: 'the sleep timer holding', open: openBreak, pre: sleepHolds, up: breakUp, close: imBack, want: true },
    { exit: '"Skip rest"', state: 'the sleep timer holding', open: openEye, pre: sleepHolds, up: eyeUp, close: skipRest, want: true },
    { exit: "the break's own end", state: 'the person pausing during the break', open: openBreak, pre: personPausedDuringBreak, up: breakUp, close: endBreakByClock, want: true },
    { exit: '"I\'m back"', state: 'the person pausing during the break', open: openBreak, pre: personPausedDuringBreak, up: breakUp, close: imBack, want: false },
    { exit: "the break's own end", state: 'nothing playing when the rest began', open: openBreak, before: nothingPlaying, up: breakUp, close: endBreakByClock, want: true },
  ];

  await boot();
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.eyeRest = 20; pr.lang = 'en';
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await boot();
  await pick(files.slice(0, 1));
  await p.locator('#localCompare445').evaluate((e) => { e.open = true; });
  await p.locator('#lcFile445').setInputFiles(files[1]);
  await p.waitForFunction(() => document.querySelector('#lcVideo445').readyState >= 2);
  await p.evaluate(() => { const real = Date.now.bind(Date); window.__d = 0; Date.now = () => real() + window.__d; });

  for (const c of cases) {
    const where = c.exit + ' with ' + c.state;
    await setD(0);
    await playBoth();
    if (c.before) await c.before();
    await c.open();
    assert.equal(await c.up(), true, where + ': the rest opened');
    if (c.pre) await c.pre();
    await c.close();
    assert.equal(await c.up(), false, where + ': the rest closed');
    assert.equal(await main(), c.want, where + ': the file ' + (c.want ? 'stayed paused' : 'came back'));
    assert.equal(await ref(), c.want, where + ': the reference video ' + (c.want ? 'stayed paused' : 'came back'));
  }

  console.log('PASS: the three rest exits agree - the sleep timer holding stops every resume, the person\'s own tap still starts what they stopped, and a rest that paused nothing starts nothing.');
}).catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });

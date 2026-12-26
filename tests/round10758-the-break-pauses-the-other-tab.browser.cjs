// Round 10758 (w12): the break paused the tab it was asked in, and the video had moved to the other one.
//
// This app pauses the tab you leave when a video starts in another one (round 450's "One tab at a time"), so two tabs are
// the ordinary way to watch: one playing on the second screen, one in front of you. Press Take a break in the tab you are
// in and the card promises "Rest a little - the video waits paused." while the other tab talks over the break. Round 10757
// put the break's end in vp-break301.v1, so every tab can now know a break is running; the tab that was already open just
// never looked. This is the same shape as the sleep timer (10754) and the alarm (10755): a stop that reaches one tab.
//
// Which tab the one-tab rule leaves playing is a race between two announcements, so this guard does not assume it: it waits
// until exactly one of the two is playing and asks for the break in the other one.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await harness(async ({ p }) => {
    const ctx = p.context();
    const origin = new URL(p.url()).origin;
    await fake.install(p);
    await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(500);

    const p2 = await ctx.newPage();
    await fake.install(p2);
    await p2.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p2.waitForTimeout(500);

    const play = async (pg) => {
      await pg.evaluate(() => {
        const inp = document.querySelector('#url, #linkInput, input[type="url"]');
        inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await pg.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
      await pg.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    };

    // two tabs with one video between them: the second is the one watching, and the first is the tab in front of the
    // person, paused the way the one-tab rule leaves it in ordinary use. It is paused explicitly here, because which tab
    // that rule leaves playing is a race between two announcements and this guard is about the break, not the race.
    await play(p);
    await play(p2);
    await p.evaluate(() => { if (window.__vpPauseForBreak) window.__vpPauseForBreak(); });
    await p.waitForTimeout(600);
    if (!(await p2.evaluate(() => window.__vpIsPlaying()))) await play(p2);
    await p.waitForTimeout(600);
    assert.equal(await p2.evaluate(() => window.__vpIsPlaying()), true, 'the second tab is the one playing');
    assert.equal(await p.evaluate(() => window.__vpIsPlaying()), false, 'the tab the break is asked in is not the one playing');
    const watch = p2, rest = p;

    // the break is asked for in the tab in front of the person, which is not the one playing
    await rest.evaluate(() => document.getElementById('takeBreakBtn301').click());
    await rest.waitForTimeout(400);
    await rest.fill('.vp-ask-in', '2');
    await rest.keyboard.press('Enter');
    await rest.waitForTimeout(900);
    const card = await rest.evaluate(() => { const c = document.getElementById('vpBreak'); return c ? c.querySelector('h3').textContent : null; });
    assert.match(String(card), /^Break time - (1:5\d|2:00)$/, 'the break counts down in the tab it was asked in (' + card + ')');

    // the tab that is actually playing hears about it
    let stopped = false;
    for (let i = 0; i < 16 && !stopped; i++) { await sleep(500); stopped = !(await watch.evaluate(() => window.__vpIsPlaying())); }
    assert.equal(stopped, true, 'the video playing in the other tab pauses for the break too');
    let said = '';
    for (let i = 0; i < 20; i++) {
      said = await watch.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
      if (/break started in another tab/.test(said)) break;
      await sleep(400);
    }
    assert.match(said, /break started in another tab/, 'and that tab says why it paused: ' + JSON.stringify(said));

    // the time the card promised arrives: the tab it paused carries on by itself
    await rest.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() + 3 * 60000; });
    let resumed = false;
    for (let i = 0; i < 24 && !resumed; i++) { await sleep(500); resumed = await watch.evaluate(() => window.__vpIsPlaying()); }
    assert.equal(resumed, true, 'when the break ends, the video it paused in the other tab carries on');

    console.log('PASS: a break asked for in one tab pauses the video playing in another, says why there, and carries on when the break ends.');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });

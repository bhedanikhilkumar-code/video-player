// Round 13087 (w12, timers lane): 13072's card wrote two of its three events before the condition that decides whether they
// happened. A sleep timer that ended with nothing playing was reported as a pause, and an alarm that rang with quiet hours
// off recorded both that quiet hours silenced it and that it rang.
//
// This guard asserts the sentences a person reads, not the event keys, and it asserts the pair: one ring never reads as
// both kept silent and rang. Every state is red on the tree 13072 shipped.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13087-the-timer-line-waits-for-the-fact.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    const ctx = p.context();
    await fake.install(p);
    // the alarm states need a clock at the alarm's own minute; the sleep states need real time, so the pin is opt-in per load
    await ctx.addInitScript(() => {
      if (localStorage.getItem('vp-test-pinned') !== '1') return;
      const fixed = new Date(2026, 11, 19, 6, 30, 20, 0).getTime();
      const Real = Date;
      class Pinned extends Real { constructor(...a) { if (a.length === 0) super(fixed); else super(...a); } static now() { return fixed; } }
      window.Date = Pinned;
    });
    const seed = (x) => p.evaluate((o) => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.removeItem('vp-away.v1'); localStorage.removeItem('vp-away-seen.v1');
      localStorage.setItem('vp-test-pinned', o && o.pinned ? '1' : '0');
      if (o && o.prefs) localStorage.setItem('vp-prefs.v1', JSON.stringify(o.prefs));
    }, x || {});
    const boot = async () => {
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    };
    // the card is what the load handler builds 900 ms after the page is up; calling the same function here shows the same
    // card without paying for a second page load on a loaded box, which is what made this guard cost 83 s at 4 runnable
    const showCard = async () => {
      await p.evaluate(() => { window.__vpAwayCard(); });
      await p.waitForFunction(() => !!document.getElementById('vpAway'), null, { timeout: 20000 });
    };
    const lines = () => p.evaluate(() => {
      const c = document.getElementById('vpAway');
      return c ? [].map.call(c.querySelectorAll('#vpAwayList li'), (li) => (li.textContent || '').replace(/\s+/g, ' ').trim()) : null;
    });
    const wrote = () => p.waitForFunction(() => {
      try { return JSON.parse(localStorage.getItem('vp-away.v1') || '[]').length > 0; } catch (e) { return false; }
    }, null, { timeout: 20000 });
    const armThenEnd = async () => {
      await p.evaluate(() => { document.querySelector('#sleepChips .chip[data-value="10"]').click(); });
      await p.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() + 11 * 60000; });
      await wrote();
    };
    const alarmSpent = async () => {
      for (let i = 0; i < 40; i++) {
        const spent = await p.evaluate(() => {
          try { return (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').alarm290 || {}).last === '2026-12-19'; } catch (e) { return false; }
        });
        if (spent) return true;
        await p.waitForTimeout(500);
      }
      return false;
    };

    // 1) a timer that ends with nothing playing must not say it paused the video
    await seed({});
    await boot();
    await armThenEnd();
    await showCard();
    const idle = await lines();
    assert.ok(idle && idle.length, 'the timer that ended is on the card (' + JSON.stringify(idle) + ')');
    const idleLine = idle.filter((t) => /sleep timer/i.test(t))[0] || '';
    assert.ok(idleLine, 'and it has a line about the sleep timer (' + JSON.stringify(idle) + ')');
    assert.doesNotMatch(idleLine, /paused the video/i, 'a timer that stopped nothing does not claim it paused the video (' + JSON.stringify(idleLine) + ')');
    assert.match(idleLine, /nothing was playing/i, 'it says what did happen instead (' + JSON.stringify(idleLine) + ')');

    // 2) a timer that does stop a playing video still says so
    await seed({});
    await boot();
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    await armThenEnd();
    await showCard();
    const played = await lines();
    const playedLine = (played || []).filter((t) => /sleep timer/i.test(t))[0] || '';
    assert.match(playedLine, /paused the video/i, 'a timer that stopped a playing video still says it paused it (' + JSON.stringify(playedLine) + ')');

    // 3) an alarm that rings with quiet hours off says it rang, and does not also say quiet hours kept it silent
    const alarm = { on: true, hh: 6, mm: 30, last: '', src: '', skip: '', days: [], vol: 0 };
    await seed({ pinned: true, prefs: { lang: 'en', quiet293: { on: false, from: 6, to: 7 }, alarm290: alarm } });
    await boot();
    assert.equal(await alarmSpent(), true, 'the alarm spends its day at its own minute');
    await showCard();
    const rang = await lines();
    assert.ok(rang && rang.some((t) => /alarm rang at/i.test(t)), 'the ring is on the card (' + JSON.stringify(rang) + ')');
    assert.equal(rang.some((t) => /quiet hours kept/i.test(t)), false, 'and the same ring does not also read as kept silent (' + JSON.stringify(rang) + ')');

    // 4) and the reverse: with quiet hours on, the alarm is kept silent and the card does not also say it rang
    await seed({ pinned: true, prefs: { lang: 'en', quiet293: { on: true, from: 6, to: 7 }, alarm290: alarm } });
    await boot();
    assert.equal(await alarmSpent(), true, 'the alarm spends its day under quiet hours too');
    await showCard();
    const kept = await lines();
    assert.ok(kept && kept.some((t) => /quiet hours kept/i.test(t)), 'the silenced alarm is on the card (' + JSON.stringify(kept) + ')');
    assert.equal(kept.some((t) => /alarm rang at/i.test(t)), false, 'one ring never reads as both kept silent and rang (' + JSON.stringify(kept) + ')');

    console.log('PASS the card says what the timer did: an idle timer ends, a playing one is paused, and one alarm never reads as both kept silent and rang');
  });
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });

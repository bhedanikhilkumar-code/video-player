// Round 13425 (w11): the shared week card counts the watching it has.
//
// The big number on "My week card" was the sum of the seven days after each one was floored to whole seconds, so a week
// whose watching was under a second drew "0 sec" directly over the words "watched in the last 7 days" - while the panel
// the picture is made from describes that same watching as "under a minute". Round 9606 put that rule on the panel, its
// chart, the calendar and both saved files, because "No watching" about a day holding 0.4 s was false; the shared card
// was the one surface it never reached.
//
// Measured on the base (baab6fc5) through the app's own path: one play (the app's own play counter) and 0.4 s of watching
// (the app's own accrual), the panel reads "Today: under a minute" and its chart "Wednesday, Dec 23 under a minute", and
// the card draws "0 sec" over "watched in the last 7 days".
// After: the card draws "under a minute" for that week, and still draws the whole seconds when it has them.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [], favs: [], later: [], qcur: 0,
        hist: [{ id: 'bbbbbbbbbbb', title: 'Beta', done: true }, { id: 'ccccccccccc', title: 'Gamma' }],
      }));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = 'en'; pr.upnextSecs = 0;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);

    // The card is a canvas: every string it draws is captured here, so the picture can be read as words.
    await p.evaluate(() => {
      window.__drawn = [];
      const orig = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (t) {
        try { window.__drawn.push(String(t)); } catch (e) {}
        return orig.apply(this, arguments);
      };
    });

    const watch = async (secs) => {
      await p.evaluate((d) => {
        window.__vpStatsAdd8825(d, 'dQw4w9WgXcQ');
        window.dispatchEvent(new Event('pagehide'));
      }, secs);
      await p.waitForTimeout(400);
    };
    const drawCard = async () => {
      const el = await p.$('#weekCardBtn');
      assert.ok(el, 'the stats card carries its week card chip');
      await el.evaluate((n) => n.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(200);
      await p.evaluate(() => { window.__drawn = []; });
      await el.click();
      await p.waitForTimeout(900);
      const drawn = await p.evaluate(() => window.__drawn.slice());
      const i = drawn.indexOf('watched in the last 7 days');
      assert.ok(i > 0, 'the card drew its window sentence: ' + JSON.stringify(drawn));
      return drawn[i - 1];
    };
    const today = () => p.evaluate(() => ((document.getElementById('statsToday') || {}).textContent || '').trim());

    // One play, and less than a second of watching: the app's own play counter and its own accrual, with the sub-second
    // delta a player's first tick carries.
    await p.evaluate(() => { window.__vpCountPlay7539('dQw4w9WgXcQ', true); });
    await watch(0.4);
    assert.match(await today(), /under a minute/,
      'the panel calls this state watching - "Today: under a minute" - and that is the fact the card has to agree with');

    const sub = await drawCard();
    assert.match(sub, /under a minute/,
      'the week card does not call a week it watched "0 sec" - the panel above it says "Today: under a minute" about the '
      + 'same watching. It drew: ' + JSON.stringify(sub));

    // And the whole seconds it does have still read as seconds, not as the new phrase.
    await watch(2.6);
    const whole = await drawCard();
    assert.match(whole, /^3 sec$/,
      'a week of whole seconds still draws its time: ' + JSON.stringify(whole));
  });
  console.log('round13425: the week card counts the watching it has');
})().catch((e) => { console.error('round13425 FAIL: ' + (e && e.message)); process.exit(1); });

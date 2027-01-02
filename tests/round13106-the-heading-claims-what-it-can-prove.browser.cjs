// Round 13106 (w12, timers lane): 13072's card was titled "While you were away", and the app cannot know that. It records an
// event whenever it happens and shows it on the next open, so a person who watched the sleep timer fire and reopened the app
// met a card about a minute they were sitting there watching.
//
// What the app can know is whether the tab was hidden at the moment of the write. This guard asserts the heading a person
// reads: neutral for a visible fire, "While you were away" only when every line shown was written hidden, and neutral for a
// mixed card - one visible line makes "away" false for the whole card.
//
// Headless Chromium reports a background tab as visible, so the hidden signal is supplied directly, which is the input the
// browser would give the page; the app's own handling is what is measured.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13106-the-heading-claims-what-it-can-prove.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const AWAY = 'While you were away';
const NEUTRAL = 'The timers did this';

(async () => {
  await harness(async ({ p }) => {
    const ctx = p.context();
    await ctx.addInitScript(() => {
      if (localStorage.getItem('vp-test-hidden') !== '1') return;
      Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
      Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true });
    });
    const seed = (x) => p.evaluate((o) => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.removeItem('vp-away.v1'); localStorage.removeItem('vp-away-seen.v1');
      localStorage.removeItem('vp-sleep-end.v1');
      localStorage.setItem('vp-test-hidden', o && o.hidden ? '1' : '0');
      if (o && o.away) localStorage.setItem('vp-away.v1', JSON.stringify(o.away));
    }, x || {});
    const boot = async () => {
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    };
    const armThenEnd = async () => {
      await p.evaluate(() => { document.querySelector('#sleepChips .chip[data-value="10"]').click(); });
      await p.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() + 11 * 60000; });
      await p.waitForFunction(() => {
        try { return JSON.parse(localStorage.getItem('vp-away.v1') || '[]').length > 0; } catch (e) { return false; }
      }, null, { timeout: 20000 });
    };
    const showCard = async () => {
      await p.evaluate(() => { window.__vpAwayCard(); });
      await p.waitForFunction(() => !!document.getElementById('vpAway'), null, { timeout: 20000 });
    };
    const card = () => p.evaluate(() => {
      const c = document.getElementById('vpAway');
      if (!c) return null;
      const h = c.querySelector('h3');
      return {
        title: h ? (h.textContent || '').trim() : '',
        lines: [].map.call(c.querySelectorAll('#vpAwayList li'), (li) => (li.textContent || '').replace(/\s+/g, ' ').trim()),
        labelled: c.getAttribute('aria-labelledby'),
        headingId: h ? h.id : ''
      };
    });
    const stored = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-away.v1') || '[]'); } catch (e) { return null; } });

    // 1) a timer that fires while the page is visible: the card says what the timers did, not that anyone was away
    await seed({});
    await boot();
    await armThenEnd();
    await showCard();
    const visible = await card();
    assert.ok(visible, 'the card is there');
    assert.equal(visible.title, NEUTRAL, 'a timer the person watched fire does not claim they were away (' + JSON.stringify(visible.title) + ')');
    assert.equal(visible.title === AWAY, false, 'and it is not the away heading (' + JSON.stringify(visible.title) + ')');
    assert.ok(visible.lines.length >= 1 && /\d{1,2}:\d{2}/.test(visible.lines[0]), 'the line and its time are still there (' + JSON.stringify(visible.lines) + ')');
    assert.equal(visible.labelled, visible.headingId, 'the heading it is announced by is the one it shows (' + JSON.stringify(visible) + ')');
    const wrote = await stored();
    assert.equal(wrote.length, 1, 'the timer wrote one event (' + JSON.stringify(wrote) + ')');
    assert.equal(wrote[0].h, 0, 'and recorded that the tab was visible when it was written (' + JSON.stringify(wrote[0]) + ')');

    // 2) the same timer with the tab hidden: the away heading is the truth there, and it is still said
    await seed({ hidden: true });
    await boot();
    await armThenEnd();
    await showCard();
    const hidden = await card();
    assert.equal(hidden.title, AWAY, 'a timer that fired while the tab was hidden is reported as while you were away (' + JSON.stringify(hidden.title) + ')');
    const wroteHidden = await stored();
    assert.equal(wroteHidden[0].h, 1, 'the write recorded that the tab was hidden (' + JSON.stringify(wroteHidden[0]) + ')');

    // 3) a mixed card claims nothing: one line written visible makes "away" false for the whole card
    const now = Date.now();
    await seed({ away: [{ k: 'sleep', ts: now - 60000, h: 1 }, { k: 'alarm', ts: now - 30000, h: 0 }] });
    await boot();
    await showCard();
    const mixed = await card();
    assert.equal(mixed.lines.length, 2, 'both lines are shown (' + JSON.stringify(mixed.lines) + ')');
    assert.equal(mixed.title, NEUTRAL, 'a card with one visible line does not claim anyone was away (' + JSON.stringify(mixed.title) + ')');

    console.log('PASS the heading claims what the record can prove: neutral for a watched timer, away only when every line was written hidden, and nothing for a mixed card');
  });
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });

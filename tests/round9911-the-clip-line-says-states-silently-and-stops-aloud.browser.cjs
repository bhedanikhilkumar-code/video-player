// Round 9911: the clip itinerary's status line carried a state and an answer on the same element.
//
// Measured first, with nothing running: loading the page said "No clips yet. Mark a start and end, then add a clip." and
// every video load said "Itinerary stopped." - a stop for a run that never happened. Both were announced, so the line
// interrupted a person twice about something they had not done. With a clip run it then said "Itinerary ready.", the
// playing line, and the stop.
//
// The split is by what the sentence is: a state ("No clips yet…", "Itinerary ready.") is read when the card is opened,
// not announced; an answer (the playing line, a stop that really stopped something, a refused range) is announced. And a
// stop is only said when there was a run to stop, so a video change no longer announces one.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const STATE = [/^No clips yet/, /^Itinerary ready\.$/];

require('./round538-harness.cjs')(async ({ p, c, boot, openSource, errors }) => {
  await p.addInitScript(() => {
    window.__ci9911 = [];
    const start = () => {
      const seen = {};
      new MutationObserver((ms) => {
        for (const m of ms) {
          const node = m.type === 'characterData' ? m.target : m.addedNodes[0];
          if (!node) continue;
          const el = document.getElementById('ciStatus500');
          if (!el || !(el === node || el.contains(node))) continue;
          const text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70);
          if (!text || seen.text === text) continue;
          seen.text = text;
          const live = el.getAttribute('aria-live');
          if (live === 'off') continue;
          window.__ci9911.push({ live: live || '(none)', text });
        }
      }).observe(document, { subtree: true, childList: true, characterData: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  });

  await boot();
  await p.waitForTimeout(4200);

  // A. Nothing running: the page load and a video load say nothing out loud.
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(2600);
  const quiet = await p.evaluate(() => window.__ci9911);
  assert.deepEqual(quiet, [], 'with nothing running, the clip line announces nothing (' + JSON.stringify(quiet) + ')');
  const stillSays = await p.evaluate(() => (document.getElementById('ciStatus500') || {}).textContent);
  assert.ok(/clips|Itinerary/.test(stillSays || ''), 'the line still carries its state for reading (' + JSON.stringify(stillSays) + ')');

  // B. A real run: the answers are announced, and the states are not.
  await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
  });
  const src = await openSource();
  await p.waitForTimeout(1000);
  const dur = (src && src.dur) || 1;
  await p.evaluate((d) => {
    document.getElementById('ciStart500').value = String((d * 0.2).toFixed(2));
    document.getElementById('ciEnd500').value = String((d * 0.8).toFixed(2));
  }, dur);
  await p.evaluate(() => document.getElementById('ciAdd500').click());
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('ciPlay500').click());
  await p.waitForTimeout(1400);
  await p.evaluate(() => document.getElementById('ciStop500').click());
  await p.waitForTimeout(900);

  const heard = await p.evaluate(() => window.__ci9911);
  const states = heard.filter((h) => STATE.some((re) => re.test(h.text)));
  assert.deepEqual(states, [], 'a state is not announced, even while a run is going (' + JSON.stringify(states) + ')');
  assert.equal(heard.filter((h) => /^Itinerary stopped\.$/.test(h.text)).length, 1, 'the stop is announced once (' + JSON.stringify(heard) + ')');
  assert.ok(heard.some((h) => /^Playing clip/.test(h.text)), 'the playing line is announced (' + JSON.stringify(heard) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS nothing running: 0 announcements; a run: ' + heard.length + ' announced (' + JSON.stringify(heard.map((h) => h.text)) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });

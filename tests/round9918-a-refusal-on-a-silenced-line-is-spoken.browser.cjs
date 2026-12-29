// Round 9918: the sleep timer's refusal was invisible.
//
// 9887 marked #sleepLabel aria-live="off" because it ticks - "Pauses in 12 min" changes every second, and a line that
// speaks every second is the stats-card defect in another card. That was right for the tick and wrong for the sentence
// the same line carries: tapping "Stop at end of video" with nothing loaded writes "Load a video first, then set this.",
// which is an answer to something the person just did, and a screen reader user got silence.
//
// The split is the one docs/guard-discipline.md rule 9 describes, per write: the refusal marks the region polite, and
// the next state write puts it back to a readout. The guard proves both halves - the refusal is announced once, and the
// tick that follows is not.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    window.__sl9918 = [];
    const el = document.getElementById('sleepLabel');
    const seen = { text: '' };
    new MutationObserver(() => {
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text || text === seen.text) return;
      seen.text = text;
      const live = el.getAttribute('aria-live');
      if (live === 'off') return;
      window.__sl9918.push({ text: text.slice(0, 60), live: live || '(none)' });
    }).observe(el, { subtree: true, childList: true, characterData: true });
  });

  // 1. the refusal: tap the chip with nothing loaded
  const has = await p.evaluate(() => !!document.getElementById('sleepEndBtn'));
  assert.equal(has, true, 'the sleep card is on the page');
  await p.evaluate(() => document.getElementById('sleepEndBtn').click());
  await p.waitForTimeout(600);
  const heard = await p.evaluate(() => window.__sl9918);
  assert.deepEqual(heard.map((h) => h.text), ['Load a video first, then set this.'],
    'the refusal is announced once (' + JSON.stringify(heard) + ')');

  // 2. the tick: a state write after it must stay silent
  await p.evaluate(() => { window.__sl9918 = []; });
  await p.evaluate(() => { const b = document.getElementById('sleep15Btn') || document.querySelector('#sleepChips .chip'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => window.__sl9918);
  assert.deepEqual(after, [], 'the state that follows is not announced (' + JSON.stringify(after) + ')');
  const line = await p.evaluate(() => ({ text: (document.getElementById('sleepLabel').textContent || '').trim(), live: document.getElementById('sleepLabel').getAttribute('aria-live') }));
  assert.ok(line.text.length > 0, 'the line still says what it holds (' + JSON.stringify(line) + ')');
  assert.equal(line.live, 'off', 'the line is a readout again after the refusal (' + line.live + ')');

  assert.deepEqual(errors, []);
  console.log('PASS refusal announced once (' + JSON.stringify(heard[0].text) + '); the state after it silent; line reads "' + line.text + '" with aria-live=' + line.live);
}).catch((e) => { console.error(e); process.exitCode = 1; });

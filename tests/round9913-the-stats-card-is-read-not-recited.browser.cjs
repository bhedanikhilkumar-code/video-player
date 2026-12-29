// Round 9913: the stats card recited itself over the video every ten seconds.
//
// Measured with one tab and nothing but a stub video playing: six announcing writes every ten seconds - statsTotal,
// statsToday, statsMonth, statsBest, statsHoursSum, statsInsight - because the stats store is written as watch time
// accrues and renderStats writes the card into role=status lines. A person listening to a video heard "12 sec watched ·
// 1 YouTube play · 1 YouTube video", "Today: 12 sec", "This month: 12 sec · December 2026", "Best day: Wed, Dec 16 ·
// 12 sec", the hours note and "Average per active day: 12 sec", again and again, with no second tab and no action.
//
// statsWeek was already marked aria-live="off" in 9887 and stayed quiet; the six that speak are a different set. They
// are readouts: read when the card is opened, never announced. So they carry aria-live="off" like statsWeek, and this
// guard also asserts they are still readable - a card that cannot be read is a different failure from one that talks.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const READOUTS = ['statsTotal', 'statsToday', 'statsMonth', 'statsBest', 'statsHoursSum', 'statsInsight'];

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    window.__st9913 = [];
    const liveOf = (n) => {
      let e = n.nodeType === 1 ? n : n.parentElement;
      while (e) {
        if (e.getAttribute && (e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert' || e.getAttribute('aria-live'))) return e;
        e = e.parentElement;
      }
      return null;
    };
    const seen = {};
    new MutationObserver((ms) => {
      for (const m of ms) {
        const node = m.type === 'characterData' ? m.target : m.addedNodes[0];
        if (!node) continue;
        const live = liveOf(node);
        if (!live) continue;
        const id = live.id || '';
        if (!/^stats/.test(id)) continue;
        const text = (live.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (!text || seen[id] === text) continue;
        seen[id] = text;
        if ((live.getAttribute('aria-live') || '') === 'off') continue;
        window.__st9913.push({ id, text });
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });

  await stub.mount(p, c, 'dQw4w9WgXcQ');
  // Two ten-second ticks of watch time, so the store is written at least twice under the guard.
  await p.waitForTimeout(25000);

  const heard = await p.evaluate(() => window.__st9913);
  assert.deepEqual(heard, [], 'the stats card announces nothing while a video plays (' + JSON.stringify(heard) + ')');

  const card = await p.evaluate((ids) => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    const box = document.getElementById('statsBox');
    return {
      boxHidden: box ? !!box.closest('[hidden]') : null,
      lines: ids.map((id) => {
        const e = document.getElementById(id);
        if (!e) return { id, missing: true };
        return { id, text: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60), live: e.getAttribute('aria-live'), role: e.getAttribute('role'), ariaHidden: e.getAttribute('aria-hidden') };
      }),
    };
  }, READOUTS);

  assert.equal(card.boxHidden, false, 'the stats card is on the page');
  const total = card.lines.find((l) => l.id === 'statsTotal');
  assert.ok(total && !total.missing && total.text.length > 0, 'the card still says what was watched (' + JSON.stringify(total) + ')');
  assert.match(total.text, /watched|No watching|sec|min|hr/, 'the total reads as watching time (' + JSON.stringify(total.text) + ')');
  for (const line of card.lines) {
    if (line.missing) continue;
    assert.equal(line.live, 'off', line.id + ' is a readout (' + line.live + ')');
    assert.notEqual(line.ariaHidden, 'true', line.id + ' is readable, not hidden from the tree');
  }

  assert.deepEqual(errors, []);
  console.log('PASS 25s of playback: 0 announcing writes from the stats card; the card still reads "' + total.text + '"');
}).catch((e) => { console.error(e); process.exitCode = 1; });

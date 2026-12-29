// Round 9887: the lines that shouted. With a player attached, three readouts were live regions that rewrote themselves
// while nothing was being asked: the sleep timer's countdown once a second, the storage size, and the week's watch time.
// A screen reader announces a polite live region every time its text changes, so a countdown armed for ten minutes said
// "Pauses in 9:59", "Pauses in 9:58" ... for ten minutes, over whatever the person was listening to.
//
// Measured on the tip before the change, ten seconds of nothing but playback with a ten-minute timer armed: sleepLabel
// 10 writes, dataSize 4, statsWeek 3. All three keep their role=status - the app's own rule reads that marker to know a
// card owns a line - and carry aria-live="off" now, which is what says "this is a readout, do not interrupt".
//
// The rule this holds: in ten seconds of playback, a live region that actually announces is written at most twice.
// A toast may speak, a card may answer a press; a clock may not tick into a person's ears.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(2500);
  await p.evaluate(() => { [...document.querySelectorAll('details')].forEach((d) => { d.open = true; }); });

  // Arm the timer, then listen for ten seconds.
  const armed = await p.evaluate(() => {
    const row = document.getElementById('sleepChips');
    const chips = [...row.querySelectorAll('button')];
    const b = chips.find((x) => /[0-9]/.test(x.textContent)) || chips[0];
    b.click();
    window.__rate9887 = {};
    const liveOf = (n) => { let e = n.nodeType === 1 ? n : n.parentElement; while (e) { if (e.getAttribute && (e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert' || e.getAttribute('aria-live'))) return e; e = e.parentElement; } return null; };
    const announces = (e) => (e.getAttribute('aria-live') || '') !== 'off';
    new MutationObserver((ms) => {
      for (const m of ms) {
        const node = m.type === 'characterData' ? m.target : m.addedNodes[0];
        if (!node) continue;
        const live = liveOf(node);
        if (!live || !announces(live)) continue;
        const id = live.id || live.tagName.toLowerCase();
        // Count a change of words, not a change of nodes: one toast is three mutations and one sentence.
        const text = (live.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70);
        window.__last9887 = window.__last9887 || {};
        if (window.__last9887[id] === text) return;
        window.__last9887[id] = text;
        window.__rate9887[id] = (window.__rate9887[id] || 0) + 1;
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    return b.textContent.trim();
  });
  assert.ok(armed, 'the sleep timer offers a chip to press');
  await p.waitForTimeout(10000);

  const rate = await p.evaluate(() => window.__rate9887);
  const loud = Object.entries(rate).filter(([, n]) => n > 2).sort((a, b) => b[1] - a[1]);
  assert.deepEqual(loud, [], 'in ten seconds of playback no live region is rewritten more than twice (' + JSON.stringify(loud) + ')');

  // The three readouts keep their marker and are marked as readouts.
  const marked = await p.evaluate(() => ['sleepLabel', 'dataSize', 'statsWeek'].map((id) => {
    const e = document.getElementById(id);
    return { id, role: e && e.getAttribute('role'), live: e && e.getAttribute('aria-live') };
  }));
  for (const m of marked) {
    assert.equal(m.role, 'status', m.id + ' keeps the marker the app reads (' + m.role + ')');
    assert.equal(m.live, 'off', m.id + ' is marked a readout, not an announcement (' + m.live + ')');
  }

  // The countdown is not dead: it still says what it says, it just does not say it out loud.
  const label = await p.evaluate(() => (document.getElementById('sleepLabel') || {}).textContent);
  assert.ok(/Pauses in \d+:\d\d/.test(label || ''), 'the countdown still counts (' + JSON.stringify(label) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS ten seconds of playback: ' + JSON.stringify(rate) + ', nothing above two writes, countdown still reading ' + JSON.stringify(label));
}).catch((e) => { console.error(e); process.exitCode = 1; });

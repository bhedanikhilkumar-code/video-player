// Round 8322 (worker 4): an idle page rewrote the DOM dozens of times a second, and never went quiet at all.
//
// After round 8321 removed the What's new rebuilds, the remaining churn was dozens of paint functions writing ARIA
// state and text onto controls that are hidden inside collapsed sections, unconditionally, on timers: vpLpStatsOv352
// aria-hidden x5, chapBtn306 aria-label x4, tnoteAdd306, tnoteTa306, chapPauseBtn307, chapShare410, noteSeekBtn315,
// miniAb324, finishTime269, qFinishTime292 - every target hidden, every write unconditional. #clearLinkBtn alone took
// three attribute writes and three text rewrites in three seconds from setInterval(paintClr, 800) whose values never
// changed, because the IDL setters do not go through setAttribute.
//
// Row 1: six idle seconds produce no DOM mutation at all.
// Row 2: the guard must not swallow a write that matters - typing a link shows Clear link, clicking it hides it again.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8322', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(2500); // let the startup burst finish

  const idle = await p.evaluate(() => new Promise((res) => {
    let total = 0; const kinds = {};
    const obs = new MutationObserver((l) => {
      total += l.length;
      for (const m of l) { const t = m.target; const k = (t && (t.id || String(t.className).slice(0, 16) || t.tagName)) + ':' + m.type; kinds[k] = (kinds[k] || 0) + 1; }
    });
    obs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { obs.disconnect(); res({ total, kinds: Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 6) }); }, 6000);
  }));
  assert.strictEqual(idle.total, 0, 'the idle page produced ' + idle.total + ' DOM mutations in six seconds: ' + JSON.stringify(idle.kinds));

  // Row 2: a write that changes a value still happens.
  await p.evaluate(() => { const i = document.getElementById('linkInput'); i.value = 'https://example.com/v'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(900);
  const shown = await p.evaluate(() => { const c = document.getElementById('clearLinkBtn'); return { hidden: c.hidden, text: c.textContent.trim(), vis: !!c.offsetParent }; });
  assert.strictEqual(shown.hidden, false, 'Clear link did not appear when the link box had a value');
  assert.strictEqual(shown.text, 'Clear link', 'Clear link lost its label: ' + JSON.stringify(shown.text));
  await p.click('#clearLinkBtn');
  await p.waitForTimeout(900);
  const cleared = await p.evaluate(() => { const c = document.getElementById('clearLinkBtn'); const i = document.getElementById('linkInput'); return { hidden: c.hidden, value: i.value }; });
  assert.strictEqual(cleared.value, '', 'Clear link did not clear the box');
  assert.strictEqual(cleared.hidden, true, 'Clear link stayed visible after clearing');

  console.log('PASS round8322: 0 DOM mutations in six idle seconds, and Clear link still shows, labels and clears correctly');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });

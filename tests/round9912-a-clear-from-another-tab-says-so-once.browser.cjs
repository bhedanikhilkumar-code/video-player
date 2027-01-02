// Round 9912: another tab could take the moments away and this tab said nothing.
//
// Measured with two tabs in one profile. An arrival - the other tab saving moments for the video this tab is showing -
// repaints the list and announces nothing about it, which is right: the person did not act, and a running commentary of
// another window's saves would talk over the video. A clear - the other tab emptying the store - drops this tab's list
// back to its empty state and announced nothing at all, so the moments a person was reading disappeared in silence.
//
// The clear speaks once now, in the app's own words, and only when the moments this tab was showing are gone. The guard
// names the stats lines the repaint already writes, so a future arrival announcement (or a second clear sentence) fails
// it rather than sliding in as background noise.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const VIDEO = 'dQw4w9WgXcQ';
const CLEAR = /Moments cleared in another tab/;

require('./round538-harness.cjs')(async ({ p, c, boot, origin, errors }) => {
  await boot();
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
  });
  await stub.mount(p, c, VIDEO);
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    window.__xt9912 = [];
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
        if ((live.getAttribute('aria-live') || '') === 'off') continue;
        const id = live.id || live.tagName.toLowerCase();
        const text = (live.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70);
        // One toast is three mutations and one sentence: the same text written again is the same announcement.
        if (!text || seen[id] === text) continue;
        seen[id] = text;
        window.__xt9912.push({ id, text });
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });

  const rows = () => p.evaluate(() => (document.getElementById('markList') || { children: [] }).children.length);
  const before = await rows();

  const other = await c.newPage();
  await other.goto(origin);
  await other.waitForTimeout(2500);

  // 1. An arrival from the other tab: the list changes and nothing is said about the moments.
  await other.evaluate((id) => localStorage.setItem('vp-marks.v1', JSON.stringify({ [id]: [{ t: 5 }, { t: 10 }, { t: 15 }, { t: 20 }, { t: 25 }, { t: 30 }] })), VIDEO);
  await other.waitForTimeout(1500);
  const arrived = await rows();
  assert.ok(arrived > before, 'the other tab\'s moments reached this list (' + before + ' -> ' + arrived + ')');
  const onArrival = await p.evaluate(() => window.__xt9912);
  assert.deepEqual(onArrival.filter((a) => CLEAR.test(a.text)), [], 'an arrival says nothing about a clear (' + JSON.stringify(onArrival) + ')');

  // 2. A clear from the other tab: the list empties and the tab says so, once.
  await p.evaluate(() => { window.__xt9912 = []; });
  await other.evaluate(() => localStorage.setItem('vp-marks.v1', JSON.stringify({})));
  await other.waitForTimeout(1500);
  const cleared = await rows();
  assert.ok(cleared < arrived, 'the clear emptied this list (' + arrived + ' -> ' + cleared + ')');
  const said = (await p.evaluate(() => window.__xt9912)).filter((a) => CLEAR.test(a.text));
  assert.equal(said.length, 1, 'the clear is said exactly once (' + JSON.stringify(said) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS arrival quiet (' + arrived + ' rows, no clear sentence); clear said once (' + JSON.stringify(said[0].text) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });

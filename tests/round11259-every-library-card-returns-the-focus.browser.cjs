// Round 11259 (w16): round 11237 fixed the calendar card closing onto the page body, and the same shape is in five
// more cards in the library: the Import-a-history-file card, the bin, Tidy up, the storage check, the recap, the
// select-videos card and the weekly recap. Each one hides its panel while the Close chip inside it holds the focus, so the person lands on
// BODY and the next Tab starts at the top of the document. The paste card and round 3516's frame viewer already give
// the focus back; this test walks the rest and requires the same of every one of them.
const assert = require('node:assert/strict');

const CARDS = [
  { name: 'import a history file', btn: 'hxBtn', panel: 'hxPanel', close: 'hxClose' },
  { name: 'the bin', btn: 'binBtn', panel: 'binPanel', close: 'binClose' },
  { name: 'tidy up', btn: 'tidyBtn', panel: 'tidyPanel', close: null },
  { name: 'the storage check', btn: 'storChkBtn', panel: 'storChkPanel', close: null },
  { name: 'the recap', btn: 'recapBtn', panel: 'recapPanel', close: null },
  { name: 'select videos', btn: 'selBtn', panel: 'selPanel', close: 'selDone' },
  { name: 'the weekly recap', btn: 'wrecapBtn', panel: 'wrecapPanel', close: null },
];

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
  await p.waitForTimeout(300);

  const failures = [];
  for (const card of CARDS) {
    const opened = await p.evaluate((c) => {
      const btn = document.getElementById(c.btn);
      if (!btn || !btn.getClientRects().length) return 'the toggle is not on screen';
      btn.click();
      const panel = document.getElementById(c.panel);
      if (!panel || panel.hidden) return 'the card did not open';
      return true;
    }, card);
    if (opened !== true) { failures.push(card.name + ': ' + opened); continue; }

    const focused = await p.evaluate((c) => {
      const panel = document.getElementById(c.panel);
      const close = c.close ? document.getElementById(c.close)
        : (() => { const bs = [...panel.querySelectorAll('button')]; return bs[bs.length - 1]; })();
      if (!close) return 'no Close control in the card';
      close.focus();
      return document.activeElement === close ? true : 'the Close control cannot hold the focus';
    }, card);
    if (focused !== true) { failures.push(card.name + ': ' + focused); continue; }

    await p.evaluate((c) => {
      const panel = document.getElementById(c.panel);
      const close = c.close ? document.getElementById(c.close)
        : (() => { const bs = [...panel.querySelectorAll('button')]; return bs[bs.length - 1]; })();
      close.click();
    }, card);
    await p.waitForTimeout(120);

    const after = await p.evaluate((c) => {
      const a = document.activeElement;
      const btn = document.getElementById(c.btn);
      return {
        id: a ? a.id : null, tag: a ? a.tagName : null, onScreen: !!(a && a.getClientRects().length),
        hidden: document.getElementById(c.panel).hidden, expanded: btn ? btn.getAttribute('aria-expanded') : null,
      };
    }, card);
    if (after.hidden !== true) failures.push(card.name + ': the card did not close');
    else if (after.id !== card.btn) failures.push(card.name + ': closing it left the focus on ' + JSON.stringify(after));
  }

  assert.deepEqual(failures, [], 'every library card gives the focus back to its own toggle: ' + JSON.stringify(failures));
  console.log('PASS every library card gives the focus back to its own toggle');
});

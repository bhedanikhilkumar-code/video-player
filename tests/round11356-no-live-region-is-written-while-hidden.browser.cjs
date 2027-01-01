// Round 11356 (w16): a live region that is written while it is hidden is a sentence nobody hears.
//
// The app speaks through role="status", role="alert" and aria-live regions. A write into one of them only reaches a
// screen reader while that region is on screen and not display:none - a note written into a closed card is silence,
// however correct the text is. This guard watches every such region on the page, records each write with whether the
// region was visible at that moment, walks the ordinary actions a person takes across the library and help cards, and
// fails on any write that landed while its region was hidden.
//
// It is a guard rather than a fix: the walk found no hidden write on the day it was written, and its job is to keep it
// that way when a card grows a status line or a background path starts writing into a closed one.
const assert = require('node:assert/strict');

const INSTALL = () => {
  window.__liveWrites = window.__liveWrites || [];
  const sel = '[role="status"],[role="alert"],[aria-live]';
  document.querySelectorAll(sel).forEach((el) => {
    if (el.__liveObs) return;
    el.__liveObs = 1;
    new MutationObserver(() => {
      const cs = getComputedStyle(el);
      const visible = !!(el.getClientRects().length) && cs.visibility !== 'hidden' && cs.display !== 'none';
      window.__liveWrites.push({ id: el.id || null, text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 110), visible });
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });
};

const STEPS = ['hxBtn', 'binBtn', 'tidyBtn', 'storChkBtn', 'recapBtn', 'wrecapBtn', 'selBtn', 'calBtn',
  'histUnwBtn', 'favUnwBtn', 'laterUnwBtn', 'shuffleQueueBtn', 'repeatQueueBtn', 'autoNextBtn'];

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const q = ['dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk'].map((id, i) => ({ id, title: 'Video ' + String.fromCharCode(65 + i) }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: q, favs: q, queue: q, later: q }));
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.goalRing = true; pr.goalMin = 15;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { ['library', 'help'].forEach((s) => { try { window.vpExpandSection && window.vpExpandSection(s); } catch (e) {} }); });
  await p.waitForTimeout(300);

  await p.evaluate(INSTALL);
  const regions = await p.evaluate(() => document.querySelectorAll('[role="status"],[role="alert"],[aria-live]').length);

  for (const id of STEPS) {
    await p.evaluate((id) => {
      const b = document.getElementById(id);
      if (b && b.getClientRects().length) b.click();
      const panel = b && b.parentNode && b.parentNode.querySelector('.pl-paste');
      if (panel && !panel.hidden) { const c = [...panel.querySelectorAll('button')].pop(); if (c) c.click(); }
    }, id);
    await p.waitForTimeout(200);
    await p.evaluate(INSTALL);
  }
  await p.waitForTimeout(600);

  const result = await p.evaluate(() => {
    const w = window.__liveWrites || [];
    return { total: w.length, hidden: w.filter((x) => !x.visible && x.text), sample: w.slice(0, 4) };
  });
  assert.equal(regions > 20, true, 'the walk watches the page\'s live regions: ' + regions);
  assert.deepEqual(result.hidden, [], 'no live region was written while hidden: ' + JSON.stringify(result.hidden).slice(0, 500));
  assert.equal(result.total > 0, true, 'the walk made the app speak at least once, so the guard is measuring something: ' + JSON.stringify(result));
  console.log('PASS no live region was written while hidden (' + regions + ' regions watched, ' + result.total + ' writes)');
});

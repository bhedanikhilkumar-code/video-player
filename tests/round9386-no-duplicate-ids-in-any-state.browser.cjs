// Round 9386: no duplicate ids, and no id reference pointing at nothing or at more than one element, in every state a
// person can reach. Round 9385 found the app can create a duplicate at runtime (a second #vpToast), and a duplicate id
// is a bug wherever it happens: getElementById and querySelector('#x') take the first match, and a label's for= or an
// aria-labelledby pointing at a duplicate describes the wrong control.
// The probe is proved able to fail at the end of the run: a duplicate is planted and the same scan has to report it.
const assert = require('node:assert/strict');
// Round 11274 (worker 19): the fixture is built when the box does not have it. Before this, a box whose /tmp had been
// reset failed here with a TimeoutError on readyState - which read as the store never recovering, the opposite of what
// this guard proves. tests/soak-fixture.cjs says why it exists.
const A = require('./soak-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const scan = () => p.evaluate(() => {
    const counts = {};
    document.querySelectorAll('[id]').forEach(el => { (counts[el.id] = counts[el.id] || []).push(el.tagName.toLowerCase()); });
    const dupes = Object.keys(counts).filter(k => counts[k].length > 1).map(k => k + ' x' + counts[k].length + ' (' + counts[k].slice(0, 3).join(',') + ')');
    const badRefs = [];
    ['for', 'aria-labelledby', 'aria-controls', 'aria-describedby', 'aria-owns'].forEach(a => {
      document.querySelectorAll('[' + a + ']').forEach(el => {
        (el.getAttribute(a) || '').split(/\s+/).filter(Boolean).forEach(id => {
          const m = document.querySelectorAll('#' + CSS.escape(id)).length;
          if (m !== 1) badRefs.push(el.tagName.toLowerCase() + '#' + (el.id || '') + '[' + a + '=' + id + '] matches ' + m);
        });
      });
    });
    return { ids: document.querySelectorAll('[id]').length, dupes: dupes, badRefs: badRefs };
  });
  const check = async (state) => {
    const r = await scan();
    assert.ok(r.ids > 1000, 'the page really is built in state ' + state + ' (' + r.ids + ' ids)');
    assert.deepEqual(r.dupes, [], 'no id appears twice in state ' + state + ': ' + JSON.stringify(r.dupes));
    assert.deepEqual(r.badRefs, [], 'every id reference points at exactly one element in state ' + state + ': ' + JSON.stringify(r.badRefs.slice(0, 6)));
    return r;
  };
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800);
  const states = [];
  states.push(['bare load', (await check('bare load')).ids]);
  await p.locator('#lpFile').setInputFiles(A);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  states.push(['local file open', (await check('local file open')).ids]);
  await p.goto(p.url().split('?')[0] + '?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch((e) => { throw new Error('round9386-no-duplicate-ids-in-any-state: the app never reached its ready flag within its timeout - every state this guard walks is read from the booted app, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.waitForTimeout(2500);
  states.push(['deep-linked video', (await check('deep-linked video')).ids]);
  // a library with rows, and a burst of notes - the state that produced round 9385's duplicate
  await p.evaluate(() => {
    const now = Date.now(), hist = {};
    /* The shelf's keys are `file:<name>|<size>|<modified>` since round 16288, and the reader deletes every key that is not -
       measured on the tip 2026-01-01 04:53 IST: this seed wrote plain `clip0.mp4` keys, the reader wrote the cleaned map back,
       and the store was empty after the reload ("stored": 0) so the guard measured a library it had never filled. With the
       shape below the store keeps all six and #lpRecsList505 paints six rows (04:55 IST). */
    for (let i = 0; i < 6; i++) hist['file:clip' + i + '.mp4|12345|' + (now - i * 1000)] = { p: i + 1, t: now - i * 1000, d: 120 };
    try { localStorage.setItem('vp-lphist.v1', JSON.stringify(hist)); } catch (e) {}
  });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(1200);
  const rows = await p.evaluate(() => document.querySelectorAll('#lpRecsList505 li, #lhHist li').length);
  assert.ok(rows >= 1, 'the library really has rows in it (' + rows + ')');
  const toastEls = await p.evaluate(() => { for (let i = 0; i < 5; i++) window.toast('burst note ' + i, 1200); return document.querySelectorAll('#vpToast').length; });
  assert.equal(toastEls, 1, 'a burst of notes still leaves one note element (' + toastEls + ')');
  states.push(['library rows (' + rows + ') and a note burst', (await check('library rows and a note burst')).ids]);
  // the panels a person opens
  const opened = await p.evaluate(() => {
    const tried = [];
    // the real openers: every <details> in the settings and help cards, plus the panels behind a summary
    document.querySelectorAll('details:not([open]) > summary').forEach(s => { if (tried.length < 40) { s.click(); tried.push(s.id || s.textContent.trim().slice(0, 14)); } });
    ['settingsH', 'help'].forEach(id => { const b = document.getElementById(id); if (b && b.tagName === 'SUMMARY') b.click(); });
    return tried.length;
  });
  await p.waitForTimeout(900);
  const visiblePanels = await p.evaluate(() => Array.from(document.querySelectorAll('details[open], .sheet.open, [role="dialog"]')).length);
  states.push(['settings and help details opened (' + opened + ', ' + visiblePanels + ' visible)', (await check('settings and help open')).ids]);
  await p.evaluate(() => { const b = document.querySelector('#langBtn, [data-lang], #langPick360'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  states.push(['after a language switch', (await check('after a language switch')).ids]);
  // the probe has to be able to fail: plant a duplicate of an id that already exists
  const planted = await p.evaluate(() => {
    const host = document.createElement('div'); host.id = 'vpToast'; host.textContent = 'planted';
    document.body.appendChild(host);
    return document.querySelectorAll('#vpToast').length;
  });
  assert.equal(planted, 2, 'the planted duplicate is in the document (' + planted + ')');
  const plantedScan = await scan();
  assert.ok(plantedScan.dupes.some(d => d.startsWith('vpToast x2')), 'the scan reports a planted duplicate (' + JSON.stringify(plantedScan.dupes) + ')');
  await p.evaluate(() => { const h = document.querySelectorAll('#vpToast'); if (h.length > 1) h[h.length - 1].remove(); });
  console.log('PASS no duplicate ids and no broken id references in ' + states.length + ' states :: ' + JSON.stringify(states) + ' :: and the scan catches a planted duplicate');
}).catch(e => { console.error(e); process.exitCode = 1; });

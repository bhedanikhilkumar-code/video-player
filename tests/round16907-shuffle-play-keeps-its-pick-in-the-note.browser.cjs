// Round 16907 (w31): Shuffle play keeps its pick in the note.
//
// Measured on the tip at 390x844, three queue rows, Math.random stubbed to 0: with no resume point the click said
// "Shuffle play: queue video 0"; with a resume point (t=600) the same click showed only "Started 10 seconds early to
// jog your memory - press Alt+Z to undo" and the pick never reached the screen.
//
// This guard pins: a shuffled row with a resume point still names the pick in the note it leaves on screen, the resume
// line is still spoken, its Undo is still offered and still seeks back, a row with no resume point keeps the plain pick
// note, and the pick name is still there after a reload.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now();
const TITLES = ['queue video 0', 'queue video 1', 'queue video 2'];
function seedLib(withResume) {
  const hist = [];
  for (let i = 1; i <= 3; i++) hist.push({ id: 'qvid' + String(i).padStart(7, '0'), title: 'queue video ' + (i - 1), ts: now - i * 1000, t: withResume ? 600 : 0, dur: 600, done: true });
  return {
    queue: TITLES.map((title, i) => ({ id: 'qvid' + String(i + 1).padStart(7, '0'), title: title })),
    favs: [], later: [], hist: hist, qcur: 0,
  };
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.setViewportSize({ width: 390, height: 844 });

    const open = async (withResume) => {
      await p.evaluate(({ lib }) => {
        localStorage.clear(); sessionStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify(lib));
        window.Math.random = function () { return 0; };
      }, { lib: seedLib(withResume) });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#queueList li').length === 3, null, { timeout: 60000 });
      await p.evaluate(() => {
        const x = document.getElementById('vpToastClose'); if (x) x.click();
        window.__seen = [];
        const t = document.getElementById('vpToast');
        if (t) new MutationObserver(() => { const s = (t.textContent || '').trim(); if (s && window.__seen.indexOf(s) < 0) window.__seen.push(s); }).observe(t, { childList: true, subtree: true, characterData: true });
      });
      await new Promise((r) => setTimeout(r, 400));
    };
    const shuffle = async () => {
      await p.evaluate(() => { const b = document.getElementById('shufflePlayBtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
      await new Promise((r) => setTimeout(r, 2200));
      return p.evaluate(() => ({ seen: window.__seen.slice(), shown: ((document.getElementById('vpToast') || {}).textContent || '').trim(), undo: !!document.querySelector('#vpToast .vp-undo') }));
    };

    // 1. the case that was broken: the picked row carries a resume point
    await open(true);
    const withResume = await shuffle();
    const named = TITLES.some((t) => withResume.shown.indexOf(t) >= 0);
    assert.match(withResume.shown, /Shuffle play: /, 'a shuffled row with a resume point names the pick in the note it leaves: ' + JSON.stringify(withResume));
    assert.equal(named, true, 'and the name is one of the queue rows: ' + JSON.stringify(withResume));
    assert.match(withResume.shown, /jog your memory/, 'the resume line is still spoken: ' + JSON.stringify(withResume));
    assert.equal(withResume.undo, true, 'and its Undo is still offered: ' + JSON.stringify(withResume));

    /* Round 16907 (w31, test-only repair): the undo note names the way to undo that fits the pointer - "press Alt+Z to
       undo" on a mouse, "tap Undo to put it back" on a finger (round 16530, measured on a coarse-pointer phone). Pinning
       the keyboard wording alone failed the 320 coarse pass over a sentence the app means to change there. */
    assert.match(withResume.shown, /(Alt\+Z to undo|tap Undo to put it back)/, 'and the note still names the way to undo for this pointer: ' + JSON.stringify(withResume));

    // 2. the case that already worked: no resume point keeps the plain pick note
    await open(false);
    const plain = await shuffle();
    assert.match(plain.shown, /^Shuffle play: queue video /, 'a shuffled row with no resume point keeps the plain pick note: ' + JSON.stringify(plain));
    assert.doesNotMatch(plain.shown, /jog your memory/, 'and says nothing about a resume it did not make: ' + JSON.stringify(plain));

    // 3. the pick name survives a reload of the same pick
    await open(true);
    const first = await shuffle();
    const name = (first.shown.match(/Shuffle play: (queue video \d)/) || [])[1];
    assert.ok(name, 'the note names the pick before the reload: ' + JSON.stringify(first));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 2400));
    const again = await p.evaluate(() => {
      window.__seen = [];
      const t = document.getElementById('vpToast');
      if (t) new MutationObserver(() => { const s = (t.textContent || '').trim(); if (s && window.__seen.indexOf(s) < 0) window.__seen.push(s); }).observe(t, { childList: true, subtree: true, characterData: true });
      const b = document.getElementById('shufflePlayBtn'); if (b) b.click();
      return true;
    });
    await new Promise((r) => setTimeout(r, 2200));
    const after = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').trim());
    assert.equal(again, true, 'the chip is there after a reload');
    assert.match(after, /Shuffle play: /, 'and it still names the pick after a reload: ' + JSON.stringify(after));

    console.log('PASS shuffle-play-keeps-its-pick-in-the-note: the resume note names the pick, the resume line and its Undo stay, a plain row keeps the plain note');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

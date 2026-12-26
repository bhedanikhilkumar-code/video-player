/* Round 14220 (w12): the note's own promises - its bar runs, and a late Alt+Z says so.
 *
 * Two promises on the same note, both measured false on the base:
 *   - the thin bar along the note's bottom edge is meant to run for exactly as long as the note lives (round 173). Sampled
 *     every 500 ms for 16 s after a queue removal, the note never carried vp-drain and its ::before stayed at scaleX(0) - the
 *     bar never appeared - because the class was only ever added on the queue's own repaint path, not where a note is painted.
 *   - the note advertises "Undo (Alt+Z)", and once the note had gone Alt+Z did nothing at all: the handler returned unless a
 *     note was showing, so a person one second late got silence instead of an answer.
 *
 * This guard drives both, and keeps the live case intact: with the note up, Alt+Z still undoes. */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }, { id: 'bbbbbbbbbbb', title: 'Beta' }], favs: [], later: [], hist: [] }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(400);
    const reveal = () => p.evaluate(() => {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const c = document.getElementById('controls');
      if (c) { c.hidden = false; c.removeAttribute('hidden'); c.style.display = 'flex'; }
    });
    await reveal();
    const note = () => p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const cs = getComputedStyle(t);
      return { shown: t.classList.contains('show'), drain: t.classList.contains('vp-drain'),
               tms: cs.getPropertyValue('--tms').trim(),
               dur: getComputedStyle(t, '::before').animationDuration,
               tf: getComputedStyle(t, '::before').transform,
               text: (t.textContent || '').replace(/\s+/g, ' ').trim(), undo: !!t.querySelector('.vp-undo') };
    });
    const queue = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.map((x) => x.id); } catch (e) { return []; } });
    const remove = () => p.locator('#queueList').locator('button', { hasText: /^Remove$/ }).first().click();

    // 1: the bar runs, and it runs for the note's own life
    await remove();
    await p.waitForTimeout(300);
    const painted = await note();
    assert.equal(painted.shown, true, 'the note is up');
    assert.equal(painted.undo, true, 'and it offers an Undo');
    assert.equal(painted.drain, true, 'the note carries the bar that says how long it lives: ' + JSON.stringify(painted));
    const secs = (v) => { const m = /([0-9.]+)\s*(ms|s)/.exec(v || ''); return m ? Number(m[1]) / (m[2] === 'ms' ? 1000 : 1) : null; };
    assert.equal(secs(painted.dur), secs(painted.tms), 'and the bar runs for exactly the note\'s own time (' + painted.dur + ' vs ' + painted.tms + ')');
    await p.waitForTimeout(1800);
    const mid = await note();
    assert.equal(mid.shown, true, 'the note is still up two seconds in');
    const scale = (m) => { const v = /matrix\(([-0-9.]+),/.exec(m || ''); return v ? Number(v[1]) : null; };
    const s = scale(mid.tf);
    assert.ok(s !== null && s > 0.4 && s < 0.98, 'and its bar has visibly drained, not stayed full or empty: ' + mid.tf);

    // 2: the note goes, and a late Alt+Z answers instead of doing nothing
    await p.waitForTimeout(9500);
    const gone = await note();
    assert.equal(gone.undo, false, 'the undo offer has gone by now: ' + JSON.stringify(gone));
    assert.equal(/Removed from queue/.test(gone.text), false, 'and the removal note is not the one on the line: ' + JSON.stringify(gone.text));
    const before = await queue();
    await p.keyboard.press('Alt+z');
    let late = null;
    for (let i = 0; i < 25; i++) {
      late = await note();
      if (/Too late to undo/i.test(late.text)) break;
      await p.waitForTimeout(200);
    }
    assert.match(late.text, /Too late to undo/i, 'a late Alt+Z says the offer has gone rather than nothing: ' + JSON.stringify(late.text));
    assert.deepEqual(await queue(), before, 'and nothing was restored by it');

    // 3: with the note up, Alt+Z still undoes
    await p.evaluate(() => { const t = document.getElementById('vpToast'); t.classList.remove('show'); });
    await p.waitForTimeout(300);
    await remove();
    await p.waitForTimeout(400);
    const live = await note();
    assert.equal(live.undo, true, 'a fresh note with an Undo is up');
    const removedIds = await queue();
    await p.keyboard.press('Alt+z');
    await p.waitForTimeout(700);
    const afterLive = await queue();
    assert.equal(afterLive.length, removedIds.length + 1, 'Alt+Z on a live note still puts the row back: ' + JSON.stringify(afterLive) + ' was ' + JSON.stringify(removedIds));
    const said = await note();
    assert.equal(/Too late to undo/i.test(said.text), false, 'and it does not say the offer had gone: ' + JSON.stringify(said.text));

    console.log('PASS the note\'s bar runs for its own life, a late Alt+Z says the offer has gone and restores nothing, and a live Alt+Z still undoes');
  });
})();

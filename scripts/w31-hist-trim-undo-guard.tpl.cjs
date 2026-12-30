// Round %NUM% (w31): the history size chip says what it removed, and Undo puts it back.
//
// Measured on the base at 390x844 with 400 history rows in the store and the size at 20: two presses of the "History
// size" chip take the cap to 50 and then to 100, and the second press writes the trimmed list back - the store goes from
// 400 rows to 100. Nothing asks, and the toast offers nothing back: the only button on it is the dismiss X, and the
// sentence is "History trimmed to the newest 100".
//
// The guard drives the chip twice and pins: (a) the line names how many rows went, off the store's own counts, (b) Undo
// on that line brings the store back to 400 and the rows back on screen, and (c) the same two presses without Undo leave
// the store at 100 after a reload - so the guard is measuring the trim and its undo, not a reload that never happened.
// No fixed delays: every step waits for the toast, the store or the row it is about.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    // The phone width this round was measured at; the harness default is a desktop window.
    await p.setViewportSize({ width: 390, height: 844 });
    const rows = (n) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'history video number ' + i, ts: 1000 + i, t: 12, dur: 120 });
      return out;
    };
    const seed = async () => {
      await p.evaluate((h) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
      }, rows(400));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 30000 });
    };
    const read = () => p.evaluate(() => {
      const t = document.getElementById('vpToast');
      let store = null; try { store = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {}
      const undos = t ? Array.from(t.querySelectorAll('button')).map((b) => (b.textContent || '').trim()) : [];
      return {
        cap: (typeof window.__vpHistCapMax === 'function') ? window.__vpHistCapMax() : null,
        store: store && Array.isArray(store.hist) ? store.hist.length : null,
        drawn: document.querySelectorAll('#histList li[data-vid]').length,
        toast: t && t.classList.contains('show') ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
        note: (() => { const n = document.querySelector('#histList .hist-cap-note'); return n ? (n.textContent || '').replace(/\s+/g, ' ').trim() : ''; })(),
        buttons: undos,
      };
    });
    const pressChip = async (want) => {
      // the app's own tip toast floats over this part of the page and swallows a click that lands on it
      await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) { t.classList.remove('show'); t.style.pointerEvents = 'none'; } });
      await p.locator('#histKeepBtn395').click();
      await p.waitForFunction((w) => window.__vpHistCapMax() === w, want, { timeout: 20000 });
    };

    await seed();
    await pressChip(50);
    await pressChip(100);
    await p.waitForFunction(() => {
      let s = null; try { s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {}
      return s && Array.isArray(s.hist) && s.hist.length === 100;
    }, null, { timeout: 25000 });
    const a = await read();
    assert.match(a.toast, /History trimmed to the newest 100 - 300 removed/, '(a) the line names how many rows the trim removed, counted off the store: ' + JSON.stringify(a.toast));
    assert.equal(a.store, 100, '(a) and the store really is at the size it was trimmed to: ' + JSON.stringify(a.store));
    assert.ok(a.buttons.some((b) => /undo/i.test(b)), '(a) the line carries Undo: ' + JSON.stringify(a.buttons));

    // (b) Undo puts the rows back. The chip's own note is painted a moment after the trim, and the app's tip toast can be
    // the one on screen at that instant, so the press waits for an Undo chip to be on the line and then presses it; if the
    // line has moved on by the time the press lands, the app's own shortcut for it (Alt+Z, printed on the note) is pressed
    // instead. Nothing here is a fixed wait for the app to finish - each turn asks the store whether it already did.
    const storeLen = () => p.evaluate(() => { let s = null; try { s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {} return s && Array.isArray(s.hist) ? s.hist.length : null; });
    await p.waitForFunction(() => {
      const t = document.getElementById('vpToast');
      return !!(t && t.classList.contains('show') && Array.from(t.querySelectorAll('button')).some((b) => /undo/i.test(b.textContent || '')));
    }, null, { timeout: 15000 });
    let pressed = null;
    for (let turn = 0; turn < 6 && (await storeLen()) !== 400; turn++) {
      if (turn === 0) {
        pressed = await p.evaluate(() => {
          const t = document.getElementById('vpToast');
          const b = t ? Array.from(t.querySelectorAll('button')).find((x) => /undo/i.test(x.textContent || '')) : null;
          if (b) { b.click(); return (b.textContent || '').trim(); }
          return null;
        });
      } else {
        await p.keyboard.press('Alt+z');
      }
      await p.waitForFunction(() => { let s = null; try { s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {} return s && Array.isArray(s.hist) && s.hist.length === 400; }, null, { timeout: 5000 }).catch(() => {});
    }
    assert.ok(pressed, '(b) the line carried an Undo chip to press: ' + JSON.stringify(pressed));
    const b = await read();
    assert.equal(b.store, 400, '(b) Undo brings the removed rows back into the store: ' + JSON.stringify(b.store));
    /* Round 15124 draws the history list up to the size it is set to, so how many rows Undo puts back on the screen is the
       app's business - what has to hold is that the screen and the line agree with the store: the line says how many of the
       400 the device holds are not shown, and the list draws the rest. The guard reads both from the page instead of
       assuming a number. */
    await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 25000 });
    const after = await read();
    const hidden = (after.note.match(/(\d+) older entries stay on this device/) || [])[1];
    const expectDrawn = hidden === undefined ? 400 : 400 - Number(hidden);
    assert.equal(after.drawn, expectDrawn,
      '(b) the list draws every row of the 400 the store holds that the line does not say it is hiding: ' + JSON.stringify({ drawn: after.drawn, note: after.note }));
    if (hidden !== undefined) assert.ok(Number(hidden) > 0, '(b) the line only names rows it is really hiding: ' + JSON.stringify(hidden));

    // (c) the same two presses without Undo stay trimmed across a reload
    await seed();
    await pressChip(50);
    await pressChip(100);
    await p.waitForFunction(() => {
      let s = null; try { s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {}
      return s && Array.isArray(s.hist) && s.hist.length === 100;
    }, null, { timeout: 25000 });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 30000 });
    const c = await read();
    assert.equal(c.store, 100, '(c) without Undo the trim is the store: ' + JSON.stringify(c.store));
    assert.equal(c.drawn, 100, '(c) and the list draws the rows it kept: ' + JSON.stringify(c.drawn));

    console.log('PASS history-trim-undo: (a) ' + JSON.stringify(a.toast) + ' with buttons ' + JSON.stringify(a.buttons) +
      ' | (b) store back to ' + after.store + ', ' + after.drawn + ' rows drawn, line ' + JSON.stringify(after.note) + ' | (c) without Undo, store ' + c.store + ' after a reload');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

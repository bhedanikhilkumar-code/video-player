// Round 13020 (w2): the queue's Clear watched names the lock, not an empty queue.
//
// Clear watched keeps pinned rows and removes the unpinned ones before the playing video. With every row before the playing
// one pinned it kept them all, counted nothing, and answered "No watched videos before the current one." - with two watched
// rows on screen. Its four siblings in that card already name the pin (Clear upcoming, Keep next 10, Drop Shorts, Drop 30+
// min); this was the last one that did not. The playing row is real: a queue of three, the third loaded through the player.
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  await boot();

  const seed = async (queue) => {
    await p.evaluate(({ q }) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q, favs: [], later: [], hist: [] }));
      var e = document.getElementById('libError'); if (e) e.textContent = '';
      var t = document.getElementById('vpToast'); if (t) t.textContent = '';
    }, { q: queue });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) {
      await p.locator('#library .sec-toggle').click();
    }
    await p.waitForTimeout(200);
    await fake.install(p);
  };

  const load = async (id) => {
    await p.evaluate((vid) => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=' + vid;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }, id);
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    await p.waitForTimeout(600);
  };

  const press = async (sel) => {
    await p.evaluate(() => {
      var e = document.getElementById('libError'); if (e) e.textContent = '';
      var t = document.getElementById('vpToast'); if (t) t.textContent = '';
      window.__notes13020 = [];
      var grab = function () {
        var el = document.getElementById('vpToast');
        var x = el ? el.textContent : '';
        if (x && window.__notes13020.indexOf(x) < 0) window.__notes13020.push(x);
      };
      new MutationObserver(grab).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    // Round 16282 (lane w27): the chip sits far down the library card, and a locator click scrolls it to the nearest
    // edge, where the queue head's own sticky row covers the point and another chip (#qSkipWBtn) takes the click.
    // Measured at 1200x900: elementFromPoint at the chip's own centre answers the chip itself once it is scrolled to
    // the middle of the viewport. The press is dispatched on the element, which is what a tap on it does.
    await p.evaluate((s) => { const b = document.querySelector(s); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } }, sel);
    await p.waitForTimeout(700);
    return p.evaluate(() => ({
      line: (document.getElementById('libError') || {}).textContent || '',
      notes: window.__notes13020 || [],
    }));
  };

  const queueNow = () => p.evaluate(() => {
    var lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return (lib.queue || []).map(function (x) { return x.id; });
  });

  const PINNED_BEFORE = 'Only pinned videos before this one - pinned rows stay.';

  // A. the two rows before the playing one are both locked.
  await seed([{ id: 'aaaaaaaaaaa', title: 'One', pin: true }, { id: 'bbbbbbbbbbb', title: 'Two', pin: true }, { id: 'ccccccccccc', title: 'Three' }]);
  await load('ccccccccccc');
  const a = await press('#clearPlayedBtn');
  assert.notEqual(a.line, 'No watched videos before the current one.',
    'the chip does not say nothing played before the current video while two watched rows sit above it: ' + JSON.stringify(a));
  assert.equal(a.line, PINNED_BEFORE, 'it names the lock instead: ' + JSON.stringify(a));
  const aq = await queueNow();
  assert.deepEqual(aq, ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'], 'and both locked rows are still there: ' + JSON.stringify(aq));

  // B. control: unpinned rows before the playing one are still cleared, and the chip says what it cleared.
  await seed([{ id: 'ddddddddddd', title: 'Four' }, { id: 'eeeeeeeeeee', title: 'Five' }, { id: 'ccccccccccc', title: 'Three' }]);
  await load('ccccccccccc');
  const b = await press('#clearPlayedBtn');
  assert.ok(b.notes.some(function (x) { return /2 watched videos removed/.test(x); }),
    'two unpinned watched rows are still removed and counted: ' + JSON.stringify(b));
  const bq = await queueNow();
  assert.deepEqual(bq, ['ccccccccccc'], 'and only the playing row is left: ' + JSON.stringify(bq));

  // C. control: with nothing at all before the playing row the real message still says so.
  await seed([{ id: 'ccccccccccc', title: 'Three' }]);
  await load('ccccccccccc');
  const c = await press('#clearPlayedBtn');
  assert.equal(c.line, 'No watched videos before the current one.', 'the empty-queue sentence is still the one for an empty queue: ' + JSON.stringify(c));

  console.log('PASS the queue Clear watched names the lock instead of an empty queue');
}).catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

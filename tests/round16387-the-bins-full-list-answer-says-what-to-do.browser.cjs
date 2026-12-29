// Round w27 (lane w27, library bin): the refusal for a full list says what to do about it.
//
// Measured on 798c909f7 with 50 videos in Watch later and a "Zebra gone" row in the bin:
//
//   Restore   later stays 50, the row stays in the bin
//             note: "Watch later is full (50 videos)."
//
// The add paths answer the same state with "Remove one first." - the one step the person can take - and the bin left it
// out, so the row sat there with nothing to do next. The guard holds the bin's answer to the app's own sentence, and
// checks the case that works beside it: one place free, and the row comes back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const laterOf = (n) => { const l = []; for (let i = 0; i < n; i++) l.push({ id: vid('l', i), title: 'Later ' + i, dur: 600, ts: Date.now() }); return l; };
  const seed = async (laterLen) => {
    await p.evaluate(({ laterLen }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      const later = [];
      for (let i = 0; i < laterLen; i++) later.push({ id: ('l' + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Later ' + i, dur: 600, ts: Date.now() });
      const favs = [{ id: ('f1abcdefghijklmnop').slice(0, 11), title: 'Fav mango', dur: 600 }];
      const bin = [{ list: 'later', item: { id: ('z1abcdefghijklmnop').slice(0, 11), title: 'Zebra gone', dur: 600 }, at: Date.now() - 3600 * 1000 }];
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs, later, hist: [], playlists: [] }));
      localStorage.setItem('vp-bin.v1', JSON.stringify(bin));
    }, { laterLen });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b && document.getElementById('binPanel').hidden) b.click(); });
    await p.waitForTimeout(800);
  };
  const state = () => p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const notes = [];
    document.querySelectorAll('body *').forEach((el) => {
      if (el.children.length) return;
      const t = txt(el);
      if (!t || t.length > 200 || !drawn(el)) return;
      if (/Watch later is full|Restored/i.test(t)) notes.push(t);
    });
    const lib = (() => { try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { later: (l.later || []).length }; } catch (e) { return { later: -1 }; } })();
    return { notes, later: lib.later, binRows: Array.from(document.querySelectorAll('#binList .bin-row')).filter(drawn).length };
  });
  const restore = async () => {
    const pressed = await p.evaluate(() => {
      const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const row = Array.from(document.querySelectorAll('#binList .bin-row')).filter(drawn).find((r) => /Zebra/.test(r.textContent || ''));
      if (!row) return 'no row';
      const b = Array.from(row.querySelectorAll('button')).find((x) => /restore/i.test(x.getAttribute('aria-label') || x.textContent || ''));
      if (!b) return 'no chip';
      b.click();
      return 'clicked';
    });
    assert.equal(pressed, 'clicked', 'the bin offers Restore on the row: ' + pressed);
    let seen = null;
    for (let i = 0; i < 20; i++) {
      await p.waitForTimeout(250);
      const s = await state();
      if (s.notes.length) { seen = s; break; }
    }
    return seen || (await state());
  };

  // A: Watch later is full - the answer names the cap and the way out, and the row stays.
  await seed(50);
  const a = await restore();
  console.log('A full list: ' + JSON.stringify(a));
  const noteA = a.notes.join(' | ');
  assert.equal(a.later, 50, 'nothing went in: ' + JSON.stringify(a.later));
  assert.equal(a.binRows, 1, 'and the row is still in the bin: ' + JSON.stringify(a.binRows));
  assert.match(noteA, /Watch later is full \(50 videos\)/i, 'the note names the cap: ' + JSON.stringify(noteA));
  assert.match(noteA, /Remove one first/i, 'and says what to do about it: ' + JSON.stringify(noteA));

  // B: one place free - the row comes back and the note says so, with no cap in it.
  await seed(49);
  const b = await restore();
  console.log('B one place free: ' + JSON.stringify(b));
  const noteB = b.notes.join(' | ');
  assert.equal(b.later, 50, 'the row went into Watch later: ' + JSON.stringify(b.later));
  assert.equal(b.binRows, 0, 'and left the bin: ' + JSON.stringify(b.binRows));
  assert.equal(/is full/i.test(noteB), false, 'nothing is full here: ' + JSON.stringify(noteB));
  assert.match(noteB, /Restored/i, 'and the note says it came back: ' + JSON.stringify(noteB));
});

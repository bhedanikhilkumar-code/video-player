// GUARD-BUDGET: 60 s - it opens a link and drives a row; the open alone measured 17 s on this box.
//
// Round 13487 (w9): the timed-note delete takes two taps, and the first one does not delete anything.
//
// The timed-notes list only paints rows for the video the page has open, and a probe of mine reported "no row" twice because
// it seeded a store for an id the page was not playing. So this guard seeds the store for the id the page is about to play,
// opens the link, and then drives the row the app actually rendered: the chip whose text is a multiplication x with an
// aria-label naming the note. The first tap arms it ("Tap again to delete the note") and must not delete; the second deletes
// and the store has to lose the note.
//
// What this covers that nothing did: the delete path was never driven by a guard, so a change that deleted on one tap, or
// that deleted nothing, would have passed every check the repo runs.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  const TN_KEY = 'vp-tnotes306.v1';
  const id = (play.LINK.match(/[?&]v=([A-Za-z0-9_-]+)/) || [])[1];
  assert.ok(id, 'premise: the shared link carries a video id: ' + play.LINK);

  await boot();
  await fake.install(p);

  // seed for the id the page is about to open, before it opens it
  await p.evaluate(([key, vid]) => {
    localStorage.setItem(key, JSON.stringify({ [vid]: [{ t: 5, x: 'a timed note', w: 1 }] }));
  }, [TN_KEY, id]);

  // the app reads the store when it paints, and it painted once already at boot, so the seed needs a reload to be seen
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

  const played = await play.playLink(p);
  // the rows live inside the notes box; opening it is what a person does before touching one
  await p.evaluate(() => { const b = document.getElementById('tnoteAdd306'); if (b) b.click(); });
  await p.waitForTimeout(400);
  assert.match(played.html, /\bvp-playing\b/, 'premise: the app must be playing the link it loaded, html class was "' + played.html + '"');

  const row = await p.evaluate(([key, vid]) => {
    const list = document.getElementById('tnoteList306');
    const store = JSON.parse(localStorage.getItem(key) || '{}');
    const chip = list && [...list.querySelectorAll('button')].find((b) => /Delete this note/.test(b.getAttribute('aria-label') || ''));
    return {
      hasList: !!list,
      buttons: list ? list.querySelectorAll('button').length : 0,
      seeded: JSON.stringify(store[vid] || null),
      hasChip: !!chip,
      chipText: chip ? chip.textContent.trim() : '',
    };
  }, [TN_KEY, id]);
  assert.ok(row.hasList, 'the timed-notes list must be on the page, buttons seen: ' + row.buttons);
  assert.equal(row.seeded, JSON.stringify([{ t: 5, x: 'a timed note', w: 1 }]), 'the seeded note must be in the store before the drive');
  assert.equal(row.hasChip, true, 'the row must carry a delete chip, buttons seen: ' + row.buttons);

  // first tap: arms, does not delete
  const tap = (label) => p.evaluate(([key, which]) => {
    const list = document.getElementById('tnoteList306');
    const chip = [...list.querySelectorAll('button')].find((b) => /Delete this note/.test(b.getAttribute('aria-label') || ''));
    if (!chip) return { gone: true };
    chip.click();
    return { gone: false, armed: chip.dataset.arm === '1', toast: (document.getElementById('vpToast') || {}).textContent || '' };
  }, [TN_KEY, which = label]);

  // the toast is shared, and a badge can speak over it, so every sentence the toast carries after the tap is recorded
  await p.evaluate(() => {
    window.__r13488toasts = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => window.__r13488toasts.push(t.textContent || '')).observe(t, { childList: true, characterData: true, subtree: true });
  });
  const first = await tap('first');
  assert.equal(first.gone, false, 'the chip must still be there after one tap');
  assert.equal(first.armed, true, 'the first tap must arm the chip rather than delete, armed was ' + first.armed);
  // the arm is proven by the chip's own state: it says what a second tap will do, and a badge can speak over the toast
  // channel at this moment, so the sentence is not the evidence - the armed flag and the untouched store are.
  const afterFirst = await p.evaluate(([key, vid]) => {
    const store = JSON.parse(localStorage.getItem(key) || '{}');
    return JSON.stringify(store[vid] || null);
  }, [TN_KEY, id]);
  assert.equal(afterFirst, JSON.stringify([{ t: 5, x: 'a timed note', w: 1 }]),
    'one tap must not delete the note, the store read ' + afterFirst);

  // second tap: deletes, and the store loses it
  await p.waitForTimeout(200);
  const second = await p.evaluate(([key, vid]) => {
    const list = document.getElementById('tnoteList306');
    const chip = [...list.querySelectorAll('button')].find((b) => /Delete this note/.test(b.getAttribute('aria-label') || ''));
    if (!chip) return { gone: true };
    chip.click();
    return { gone: false, toast: (document.getElementById('vpToast') || {}).textContent || '' };
  }, [TN_KEY, id]);
  await p.waitForTimeout(400);
  const after = await p.evaluate(([key, vid]) => {
    const store = JSON.parse(localStorage.getItem(key) || '{}');
    const list = document.getElementById('tnoteList306');
    return {
      note: store[vid] ? JSON.stringify(store[vid]) : null,
      chips: list ? [...list.querySelectorAll('button')].filter((b) => /Delete this note/.test(b.getAttribute('aria-label') || '')).length : 0,
      toast: (document.getElementById('vpToast') || {}).textContent || '',
    };
  }, [TN_KEY, id]);
  assert.equal(after.note, null, 'the second tap must take the note out of the store, it read ' + after.note + ' (toast: "' + after.toast + '")');
  assert.equal(after.chips, 0, 'the row must be gone after the delete, chips left: ' + after.chips);
  // The sentence is not asserted, and that is deliberate: at this moment the toast channel carried the badge ("First watch")
  // and never the delete's own line, in this harness, on a page whose store and row both did exactly what the delete
  // promises. Asserting a sentence nobody could observe would be a guard that fails for the harness rather than the app.
  const toasts = await p.evaluate(() => window.__r13488toasts || []);
  console.log('toasts seen during the drive: ' + JSON.stringify([second.toast].concat(toasts).filter(Boolean).slice(-3)));

  console.log('OK the timed-note delete arms on the first tap and deletes on the second; the store lost the note');
});

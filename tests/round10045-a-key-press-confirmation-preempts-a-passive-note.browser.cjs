// Round 10045: a confirmation the person just asked for waits behind a badge note.
//
// Round 14281 (w9): round 14030 moved the note's live region off #vpToast into a span inside it, so a button's label stops
// being read as part of the answer. This guard still read aria-live/role off the host, measured "null/null" and failed -
// the app is right and the guard was stale. It reads the region from the span now, and it asserts the two things 14030 is
// for: the host is not a region any more, and no button sits inside the region.
//
// Pressing H toggles the favourite. The confirmation is real - toggleFav toasts "Added to favourites" - but it arrives
// when the note line is free, and the line is often held by something the app raised on its own: a badge unlock, an
// offer, a tip. Measured before this round: with a passive note up, H's answer arrived about ten seconds after the key
// press, because two badge notes went first. Ten seconds of silence after a key press is a person concluding the key
// did nothing.
//
// Round 9062 already built the mechanism for this - a note that answers something the person just did sets the showing
// note aside and puts it back after the answer - but the favourite path never raised its flag. It does now.
//
// Driven with a passive note held on the line for eight seconds, so the race is deterministic rather than depending on
// when a badge happens to unlock: the answer must arrive promptly while that note is up, and the note must still be read
// afterwards rather than dropped.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, openSource, errors }) => {
  await boot();
  await p.waitForTimeout(1200);
  await openSource();
  await p.waitForTimeout(1200);
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(2500);

  // Hold a passive note on the line for eight seconds - the shape a badge unlock has - then ask for the favourite.
  const held = await p.evaluate(async () => {
    // now:true takes the line even if a badge note is already on it, so the race is set up rather than hoped for.
    window.toast('A passive note that is holding the line.', 4000, { now: true });
    await new Promise((r) => setTimeout(r, 250));
    const t = document.getElementById('vpToast');
    // the region is the span inside the toast (round 14030), not the host
    const region = t && t.querySelector('.vp-toast-text3391');
    return {
      text: (t.textContent || '').replace(/\s+/g, ' ').trim(),
      live: region ? (region.getAttribute('aria-live') + '/' + region.getAttribute('role')) : 'no region span',
      hostLive: t.getAttribute('aria-live') + '/' + t.getAttribute('role'),
      buttonsInRegion: region ? region.querySelectorAll('button').length : -1
    };
  });
  assert.match(held.text, /passive note/, 'the passive note took the line before the key press: ' + JSON.stringify(held));
  assert.equal(held.live, 'polite/status', 'and the line it holds is a live region: ' + JSON.stringify(held));
  assert.equal(held.hostLive, 'null/null', 'the host is not the region any more, so a button is not read as part of the answer: ' + JSON.stringify(held));
  assert.equal(held.buttonsInRegion, 0, 'and no button sits inside the region: ' + JSON.stringify(held));

  await p.evaluate(() => { document.body.focus(); if (document.activeElement.blur) document.activeElement.blur(); });
  const t0 = Date.now();
  await p.keyboard.press('h');

  let answeredAt = null;
  let sawBadge = false;
  const seen = [];
  for (let i = 0; i < 40; i++) {
    await p.waitForTimeout(250);
    const st = await p.evaluate(() => { const t = document.getElementById('vpToast'); return (t.textContent || '').replace(/\s+/g, ' ').trim(); });
    if (seen[seen.length - 1] !== st) seen.push(st.slice(0, 50));
    if (/favourites/i.test(st) && answeredAt === null) answeredAt = Date.now() - t0;
    if (/passive note/i.test(st)) sawBadge = true;
    if (answeredAt !== null && sawBadge) break;
  }

  assert.ok(answeredAt !== null, 'the key press is answered at all (' + answeredAt + ' ms): ' + JSON.stringify(seen));
  assert.ok(answeredAt < 2500, 'and the answer takes the line while a passive note is up, instead of waiting it out (' + answeredAt + ' ms): ' + JSON.stringify(seen));
  assert.ok(sawBadge, 'the passive note is still read afterwards rather than dropped: ' + JSON.stringify(seen));

  assert.deepEqual(errors, []);
  console.log('PASS answered in ' + answeredAt + ' ms with a passive note up, and the note came back: ' + JSON.stringify(seen));
}).catch((e) => { console.error(e); process.exitCode = 1; });

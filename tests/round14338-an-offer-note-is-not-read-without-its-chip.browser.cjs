// Round 14338 (w9-notes): a note that carried an offer chip is never read back without it, and a plain note still comes back.
//
// Round 14281 made the note an answer cuts come back, words and all. That exposed this: an offer note (the shape the app uses
// for Low-end mode, battery saver and Data saver - a sentence plus a "Turn on" chip classed vp-offer) came back as the
// sentence alone. Measured on 98d1fb14: ["Added to favourites: Stub video","🏆 Badge unlocked: First watch","This phone may
// run smoother in Low-end mode (lighter effects).Turn on"] with no chip on the last line - the person reads an offer with
// nothing to press, and the chip's own _displaced had already handed the offer back, so the same sentence arrives again
// with its chip on the next visit. An offer note is not restored now; the chip's hand-back is what brings it back.
//
// Two phases in one guard, because fixing one without breaking the other is the whole point: the offer note must not come
// back as bare words, and the plain passive note must still come back with its words (the round10045 case).
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const OFFER = 'This phone may run smoother in Low-end mode (lighter effects).';
const PASSIVE = 'A passive note that is holding the line.';

require('./round538-harness.cjs')(async ({ p, c, boot, openSource, errors }) => {
  const seen = [];
  const watch = async (ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      await p.waitForTimeout(250);
      const st = await p.evaluate(() => {
        const t = document.getElementById('vpToast');
        return {
          text: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
          chip: !!(t && t.querySelector('.vp-offer'))
        };
      });
      const key = st.text.slice(0, 70) + '|chip=' + st.chip;
      if (seen[seen.length - 1] !== key) seen.push(key);
    }
  };

  await boot();
  await p.waitForTimeout(1200);
  await openSource();
  await p.waitForTimeout(1200);
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(2500);

  // phase 1: an offer note, cut by an answer
  const made = await p.evaluate(async (offer) => {
    window.toast(offer, 12000, { now: true });
    await new Promise((r) => setTimeout(r, 250));
    const t = document.getElementById('vpToast');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip vp-undo vp-offer'; b.textContent = 'Turn on';
    window.__displaced14338 = 0;
    b._displaced = function () { window.__displaced14338++; };
    t.appendChild(b);
    return { text: (t.textContent || '').replace(/\s+/g, ' ').trim(), chip: !!t.querySelector('.vp-offer') };
  }, OFFER);
  assert.ok(made.chip, 'the offer note went up with its chip: ' + JSON.stringify(made));
  await p.evaluate(() => { document.body.focus(); if (document.activeElement.blur) document.activeElement.blur(); });
  await p.keyboard.press('h');
  await watch(7000);
  const offerBack = seen.filter((s) => s.indexOf(OFFER.slice(0, 30)) >= 0);
  const offerBackBare = offerBack.filter((s) => /chip=false$/.test(s));
  console.log('offer phase seen: ' + JSON.stringify(seen));
  assert.equal(offerBackBare.length, 0, 'the offer sentence never comes back without its chip: ' + JSON.stringify(seen));
  assert.equal(await p.evaluate(() => window.__displaced14338 || 0), 1, 'and the chip was handed back to the app, which is what re-offers it with the chip');

  // phase 2: a plain passive note must still come back with its words
  seen.length = 0;
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [], queue: [] })));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true);
  await p.waitForTimeout(1000);
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(2000);
  // the first page left the video a favourite, so this page's H would remove it and carry a live Undo, which is never cut;
  // the library is cleared before this phase so the answer is the same kind of answer as phase 1's
  await p.evaluate(async (passive) => {
    window.toast(passive, 4000, { now: true });
    await new Promise((r) => setTimeout(r, 250));
  }, PASSIVE);
  // the same set-aside path the favourite key takes, driven by the flag the pick paths set (window.__vpPickAnswer9062),
  // because this page's favourite state is not what is under test here and a toggle would answer the other way
  await p.evaluate(() => {
    window.__vpPickAnswer9062 = true;
    window.toast('Saved to the queue', 2200);
    window.__vpPickAnswer9062 = false;
  });
  await watch(9000);
  console.log('passive phase seen: ' + JSON.stringify(seen));
  assert.ok(seen.some((s) => s.indexOf(PASSIVE.slice(0, 30)) >= 0), 'a plain passive note still comes back after the answer: ' + JSON.stringify(seen));

  assert.deepEqual(errors, []);
  console.log('PASS an offer note is not read back without its chip, and a plain note still comes back');
}).catch((e) => { console.error(e); process.exitCode = 1; });

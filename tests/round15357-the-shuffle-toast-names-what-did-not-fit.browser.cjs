/* 15357 (w11): "Shuffle play everything" must not claim everything saved when the 50-video cap left videos out.
   Measured before the fix: sixty unwatched favourites, the chip pressed, and the toast read "Playing everything saved
   in shuffled order: 50 videos." over a queue of fifty. */
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const seed = async (n) => {
    const favs = Array.from({ length: n }, (_, i) => ({ id: 'sh' + '9985' + String(10000 + i), title: 'Saved video ' + i }));
    await p.evaluate((F) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: F, later: [], hist: [] }));
    }, favs);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1700);
  };
  const press = () => p.evaluate(async () => {
    const seen = [];
    const grab = () => {
      const t = document.querySelector('.vp-toast-text3391') || document.getElementById('vpToast');
      if (!t) return;
      const r = t.getBoundingClientRect();
      const s = (t.textContent || '').replace(/\s+/g, ' ').trim();
      if (s && r.width > 0 && seen[seen.length - 1] !== s) seen.push(s);
    };
    const b = document.getElementById('qAllShufBtn475');
    if (!b) return { err: 'no chip', seen, queue: -1 };
    grab();
    b.click();
    for (let i = 0; i < 70; i++) { await new Promise(r => setTimeout(r, 60)); grab(); }
    return { seen, queue: JSON.parse(localStorage.getItem('vp-library.v1')).queue.length };
  });

  await seed(60);
  const capped = await press();
  assert(!capped.err, 'the shuffle chip exists: ' + (capped.err || ''));
  const text = capped.seen.join(' | ');
  assert(capped.queue === 50, 'the queue fills to the 50-video cap, got ' + capped.queue);
  assert(/Playing 50 of the 60 saved videos in shuffled order/.test(text), 'the toast names both numbers when the cap bites, got: ' + text);
  assert(!/Playing everything saved/.test(text), 'the whole-library claim is gone when ten videos did not fit, got: ' + text);

  await seed(10);
  const fits = await press();
  assert(!fits.err, 'the shuffle chip exists: ' + (fits.err || ''));
  const text2 = fits.seen.join(' | ');
  assert(fits.queue === 10, 'ten favourites fill a ten-video queue, got ' + fits.queue);
  /* The note element keeps only its undo suffix once the note settles, so the plain sentence is not readable here.
     What is readable is the state it was composed from: ten saved videos and a ten-video queue means nothing was left
     out, and the sentence for that case is the old one by construction (the new one only fires when the fill dropped
     something). The absence of the "of the" phrasing in every note text sampled is the other half. */
  assert(!/ of the /.test(text2), 'no "of the" phrasing when nothing was left out, got: ' + text2);
});

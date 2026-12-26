// Round 13222 (w9): the moments card says what each control does, in Hindi as well as in English.
//
// The card's Hindi rows were translations of the English words rather than sentences a Hindi speaker would say. The worst
// was "Loop to moment", which read "लूप से क्षण" - a loop FROM the moment, the opposite of what the chip does; "Copy as
// chapters" used "चैप्टर" while the chip beside it in the same card used "अध्याय" for the same thing, so the card named one
// idea two ways; "Save all as text file" read "सब टेक्स्ट फ़ाइल" - "all text file"; and the heading "Saved moments" read
// "सेव किए पल", which is missing the गए that makes it "moments that were saved".
//
// What this guard asserts is the sentence a person meets, in both languages: the exact words on each control, and that the
// two chapter controls in one card use one word for chapters. It drives the card the way a person reaches it - a saved video
// with a moment on it, the panel scrolled into view, then the labels read off the page - not a string table.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';

const EN = {
  heading: 'Saved moments',
  add: '🔖 Save this moment',
  loop: '🔖 Loop to moment',
  chapters: '🎬 Copy as chapters',
  textFile: 'Save all as text file',
  chaptersFromCard: '💾 Save chapters as moments',
};
const HI = {
  heading: 'सेव किए गए पल',
  add: '🔖 यह पल सेव करें',
  loop: '🔖 इस पल तक दोहराएं',
  chapters: '🎬 अध्याय के रूप में कॉपी करें',
  textFile: 'सब कुछ टेक्स्ट फ़ाइल में सेव करें',
  chaptersFromCard: '💾 अध्यायों को पलों में सेव करें',
};

const read = (p) => p.evaluate(() => {
  const t = (id) => {
    const e = document.getElementById(id);
    return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null;
  };
  const card = document.getElementById('ctl-marks');
  if (card && card.scrollIntoView) card.scrollIntoView({ block: 'center' });
  return {
    heading: t('marksH'),
    add: t('markAddBtn'),
    loop: t('abMarkBtn'),
    chapters: t('markChapBtn'),
    textFile: t('markTxtBtn'),
    chaptersFromCard: t('chapMomentsBtn307'),
  };
});

const seed = (p, lang) => p.evaluate(([A, lang]) => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, langPick360: true, lowFxHinted: true }));
  localStorage.setItem('vp-library.v1', JSON.stringify({
    queue: [{ id: A, title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [],
  }));
  localStorage.setItem('vp-marks.v1', JSON.stringify({ [A]: [{ t: 5, name: 'intro' }] }));
}, [A, lang]);

test(async ({ p, boot }) => {
  await seed(p, 'en');
  await boot();
  await p.waitForTimeout(900);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(1500);
  await p.waitForSelector('#markAddBtn', { timeout: 30000 });

  const en = await read(p);
  for (const [k, want] of Object.entries(EN)) {
    assert.equal(en[k], want, 'the English card still says what it acts on: ' + k);
  }

  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.lang = 'hi';
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(1200);
  await p.waitForSelector('#markAddBtn', { timeout: 30000 });

  const hi = await read(p);
  for (const [k, want] of Object.entries(HI)) {
    assert.equal(hi[k], want, 'the Hindi card says what it acts on, in words a Hindi speaker would use: ' + k);
  }

  // One card, one word for chapters: the two controls that act on chapters have to agree.
  const word = 'अध्याय';
  assert.ok(hi.chapters.includes(word) && hi.chaptersFromCard.includes(word),
    'both chapter controls in the card name chapters the same way');
  assert.ok(!/लूप से/.test(hi.loop),
    'the loop chip does not say it loops from the moment - it loops until it');
  assert.ok(hi.loop.includes('दोहरा'),
    'the loop chip names the action it takes');

  console.log('EN', JSON.stringify(en));
  console.log('HI', JSON.stringify(hi));
});

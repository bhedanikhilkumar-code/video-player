// Round 13339 (w3-storage): the card says which remembered videos this device holds nothing else about.
//
// The six per-video stores never lose a row when a video leaves every list, so the size card from 13245 counts bytes for
// videos a person deleted. Before anything is ever deleted for that reason, the card has to be able to say how many there
// are and what they take - and it has to be right about what "nothing else" means. This round only counts: it says what
// CAN be forgotten, it deletes nothing, and the guard proves that by reading the six stores back byte for byte.
//
// The kept side is the side that matters. A preview that under-counts is a nuisance; one that over-counts is the thing that
// later deletes somebody's note. So the guard seeds five remembered videos that are in no list at all and are each held by a
// different store - a note, a star rating, a recycle-bin entry, a saved moment, and one in a list - and requires every one of
// them to be counted as kept, with only the sixth counted as forgettable.
//
// GUARD-BUDGET: 120 s - one boot, one press, one read.
const assert = require('node:assert/strict');

const IN_LIST = 'shelfAA0001', NOTE = 'shelfBB0002', NONE = 'shelfCC0003';
const RATED = 'shelfDD0004', BINNED = 'shelfEE0005', MOMENT = 'shelfFF0006';
const SIX = ['vp-vmem.v1', 'vp-abmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1', 'vp-speedmem.v1'];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ inList, note, none, rated, binned, moment }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    // Five held by something other than the six, one held by nothing at all.
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [{ id: inList, title: 'kept in history', t: 1 }] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [note]: 'the thing I wanted to remember' }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ [rated]: 5 }));
    // The bin holds a removed list item, not a video: {item, list, at}, and a row of any other shape is dropped at load
    // (rounds 9439 and 9418). Seeding {id, title} here taught the guard that a store which silently drops rows is not a
    // store that holds anything.
    localStorage.setItem('vp-bin.v1', JSON.stringify([{ item: { id: binned, title: 'deleted by mistake' }, list: 'later', at: Date.now() }]));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [moment]: [{ t: 12, label: 'the good bit' }] }));
    // Six remembered videos, one row each, in six different stores.
    localStorage.setItem('vp-rotmem.v1', JSON.stringify({ [inList]: 90 }));
    localStorage.setItem('vp-rotmem.v1.o', JSON.stringify([inList]));
    localStorage.setItem('vp-speedmem.v1', JSON.stringify({ [note]: 1.5 }));
    localStorage.setItem('vp-speedmem.v1.o', JSON.stringify([note]));
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ [none]: 1.3 }));
    localStorage.setItem('vp-zoommem.v1.o', JSON.stringify([none]));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ [rated]: { speed: 2, vol: 0.5, ts: 1 } }));
    localStorage.setItem('vp-abmem.v1', JSON.stringify({ [binned]: { a: 5, b: 10 } }));
    localStorage.setItem('vp-abmem.v1.o', JSON.stringify([binned]));
    localStorage.setItem('vp-picmem.v1', JSON.stringify({ [moment]: { b: 1, c: 1, s: 1 } }));
    localStorage.setItem('vp-picmem.v1.o', JSON.stringify([moment]));
  }, { inList: IN_LIST, note: NOTE, none: NONE, rated: RATED, binned: BINNED, moment: MOMENT });
  await boot();
  await p.waitForTimeout(1200);

  const before = await p.evaluate(({ six }) => six.map((k) => localStorage.getItem(k) + '|' + localStorage.getItem(k + '.o')).join('~'), { six: SIX });

  const pressed = await p.evaluate(() => {
    const b = document.querySelector('.vp-not-kept');
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(pressed, 'clicked', 'the card can say which remembered videos this device holds nothing else about: ' + JSON.stringify(pressed));
  await p.waitForTimeout(800);

  const said = await p.evaluate(() => {
    const el = document.getElementById('vpToast');
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  assert.ok(/1 remembered video/.test(said), 'and it counts exactly the one that nothing else holds: ' + JSON.stringify(said));
  assert.ok(/can be forgotten/.test(said), 'and says it CAN be forgotten, so a press that deleted nothing does not read as done: ' + JSON.stringify(said));
  assert.ok(!/forgot(?!ten)|removed|deleted|freed/i.test(said), 'and does not claim anything was deleted: ' + JSON.stringify(said));
  assert.ok(/take|takes/.test(said), 'and says what it takes, not only how many: ' + JSON.stringify(said));

  const after = await p.evaluate(({ six }) => six.map((k) => localStorage.getItem(k) + '|' + localStorage.getItem(k + '.o')).join('~'), { six: SIX });
  assert.equal(after, before, 'and counting deletes nothing: ' + JSON.stringify(after).slice(0, 200));

  // The five the device still holds something about are all still held, and none of them was counted.
  const held = await p.evaluate(({ inList, note, rated, binned, moment }) => {
    const has = (k, id) => (localStorage.getItem(k) || '').indexOf(id) >= 0;
    return {
      lib: has('vp-library.v1', inList), note: has('vp-notes.v1', note), rate: has('vp-rate.v1', rated),
      bin: has('vp-bin.v1', binned), moment: has('vp-marks.v1', moment),
    };
  }, { inList: IN_LIST, note: NOTE, rated: RATED, binned: BINNED, moment: MOMENT });
  assert.ok(held.lib && held.note && held.rate && held.bin && held.moment,
    'every video another store still holds is kept: ' + JSON.stringify(held));

  assert.deepEqual(errors, []);
  console.log('PASS the card counts the remembered videos this device holds nothing else about, says they can be forgotten, and deletes nothing');
}).catch((e) => { console.error(e); process.exitCode = 1; });

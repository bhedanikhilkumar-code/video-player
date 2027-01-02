// Round 13928 (queue lane): the Continue watching Queue all chip answered every refusal with one sentence that named two
// causes joined by an "or" - "they are all queued (or the queue is full)" - so a queue with room was told it might be full
// and a full queue was told the videos were already in it. The chip now counts both reasons and names the true one, or
// both with their counts, so this guard drives the real chip in each of the three states.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const A = { id: 'AAAAAAAAAAA', title: 'Half one', dur: 600, t: 120 };
  const B = { id: 'BBBBBBBBBBB', title: 'Half two', dur: 600, t: 120 };
  const filler = [];
  for (let i = 0; i < 49; i++) filler.push({ id: 'C'.repeat(8) + i.toString(36).padStart(3, '0'), title: 'Q' + i });

  async function run(seed, label) {
    await p.evaluate((seed) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
      localStorage.setItem('vp-library.v1', JSON.stringify(seed));
    }, seed);
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
    const out = await p.evaluate(async () => {
      const b = document.getElementById('contQueueBtn');
      if (!b) return { said: 'no chip', queue: -1 };
      b.click();
      await new Promise(r => setTimeout(r, 800));
      const t = document.getElementById('vpToast');
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { said: (t ? t.textContent : '').trim().slice(0, 200), queue: (lib.queue || []).length };
    });
    console.log(label + ': ' + JSON.stringify(out));
    assert.notEqual(out.said, 'no chip', 'the card offers Queue all: ' + label);
    return out;
  }

  // A: the only half-watched video is already queued and the queue has room - the queue is not full, and saying it might be
  // was the false half of the old sentence.
  const a = await run({ queue: [{ id: A.id, title: A.title }], favs: [], later: [], hist: [A] }, 'A queued, queue has room');
  assert.match(a.said, /Already in the queue - nothing new was added\./, 'a queue with room says the row is already in it: ' + JSON.stringify(a.said));
  assert.doesNotMatch(a.said, /queue is full|left out|holds 50/, 'and does not offer a full queue as a reason: ' + JSON.stringify(a.said));
  assert.equal(a.queue, 1, 'nothing reached the queue: ' + JSON.stringify(a.queue));

  // B: the queue is full at 50 and the one half-watched video is not in it - the cap is the reason, and the count of what it
  // kept out belongs in the sentence.
  const b = await run({ queue: filler.concat([{ id: 'D'.repeat(11), title: 'Q49' }]), favs: [], later: [], hist: [A] }, 'B queue full, row not queued');
  assert.match(b.said, /1 left out - the queue holds 50 videos\./, 'a full queue names the cap and how many it left out: ' + JSON.stringify(b.said));
  assert.doesNotMatch(b.said, /already in the queue|all queued/, 'and does not claim the row is already in the queue: ' + JSON.stringify(b.said));
  assert.equal(b.queue, 50, 'the queue stays at its cap: ' + JSON.stringify(b.queue));

  // C: both reasons at once - one half-watched row already queued, another kept out by the cap. Neither count may be dropped.
  const c = await run({ queue: filler.concat([{ id: A.id, title: A.title }]), favs: [], later: [], hist: [A, B] }, 'C both reasons');
  assert.match(c.said, /1 already in the queue, 1 left out - the queue holds 50 videos\./, 'both reasons are named with their counts: ' + JSON.stringify(c.said));
  assert.equal(c.queue, 50, 'the queue stays at its cap: ' + JSON.stringify(c.queue));
});

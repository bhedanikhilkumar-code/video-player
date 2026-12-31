// Round 13250 (w11): the queue's channel sort keeps half of round 5656's promise. It moves the rows it cannot name to the
// end and says nothing about them, and its direction is a closure variable while the order it applied is saved - so after
// a reload the queue is still sorted Z to A and the chip reads "Sort by channel", unable to say what order the person is
// looking at. The rating chip beside it does neither: it names the pile it left behind and remembers its direction.
//
// The guard drives a queue of four rows, two with a channel and two without, and asserts in this order on purpose: the
// remembered direction first, because that is the half a future reader will not believe, then the sentence about the rows
// with no channel.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const QUEUE = [
  { id: 'aaaaaaaaaaa', title: 'Alpha one' },
  { id: 'bbbbbbbbbbb', title: 'Zeta two' },
  { id: 'ccccccccccc', title: 'No channel three' },
  { id: 'ddddddddddd', title: 'No channel four' },
];
const CHANNELS = { aaaaaaaaaaa: 'Zeta channel', bbbbbbbbbbb: 'Alpha channel' };

test(async ({ p, boot }) => {
  // The harness boots a fresh profile, so the library is seeded after that first load and read by the next one.
  // The channel names are planted after that load instead: the app rebuilds its in-memory map from the store when a
  // storage event for it arrives, which is the path another tab takes when a channel is learned there.
  await boot();
  await p.waitForTimeout(1500);
  await p.evaluate((queue) => {
    localStorage.clear();
    const vid = (x) => ({ id: x.id, title: x.title, name: x.title });
    localStorage.setItem('vp-library.v1', JSON.stringify({ videos: queue.map(vid), queue: queue.map(vid), qcur: null, later: [], favs: [], hist: [] }));
  }, QUEUE);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2200);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  await p.evaluate((channels) => {
    localStorage.setItem('vp-chanmap.v1', JSON.stringify(channels));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-chanmap.v1', newValue: JSON.stringify(channels) }));
  }, CHANNELS);
  await p.waitForTimeout(400);

  const chip = async () => p.evaluate(() => {
    const b = document.getElementById('sortChanQueueBtn294');
    return b ? b.textContent : null;
  });
  const line = async () => p.evaluate(() => {
    const e = document.getElementById('libError');
    return e && !e.hidden ? e.textContent : '';
  });
  const press = async () => {
    const b = await p.$('#sortChanQueueBtn294');
    assert.ok(b, 'the queue has a Sort by channel chip');
    await b.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(300);
    await b.click();
    await p.waitForTimeout(600);
  };

  assert.equal(await chip(), 'Sort by channel', 'before any sort the chip offers the action');
  await press();
  // The sentence is read here and asserted after the reload: the reload clears the line, and the direction below is
  // asserted first on purpose - that is the half a future reader will not believe.
  const said = await line();

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1800);
  assert.equal(await chip(), 'Sort: channels A to Z',
    'the direction is remembered across a reload, because the queue order it applied is remembered too - the chip cannot say "Sort by channel" over a queue that is already sorted');
  assert.ok(/2 videos with no channel stayed at the end/.test(said),
    'the sort names the rows it could not order and left at the end - it said: "' + said + '"');

  await press();
  assert.equal(await chip(), 'Sort: channels Z to A', 'the second press applies Z to A and the chip says so');
  const order = await p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id).join(','); } catch (e) { return 'unreadable'; }
  });
  assert.equal(order, 'aaaaaaaaaaa,bbbbbbbbbbb,ccccccccccc,ddddddddddd',
    'Z to A puts Zeta channel first, Alpha channel after it, and leaves the rows with no channel at the end: ' + order);
  console.log('round 13250: the channel sort remembers its direction and names the rows it left at the end');
});

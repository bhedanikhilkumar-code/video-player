const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3514: the stage's title is its dialog description, which a screen reader reads once when the stage
// opens. Pressing next or previous changes that title, but the dialog does not reopen, so nothing is announced:
// a screen reader user skipped through a queue with no idea which file was playing. The stage says the new
// title through a polite status region, and stays quiet on open so the dialog is not announced twice.

await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
await p.goto('http://localhost:8538/?cb=r3514', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
await p.setInputFiles('#lpFile', [fx.clip('sample.mp4', 5), fx.clip('long.mp4', 20), fx.clip('second-file.mp4', 5)]);
await p.waitForTimeout(2000);
await p.evaluate(() => { const b = document.getElementById('carBtn287'); b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.focus(); b.click(); });
await p.waitForTimeout(900);

const region = () => p.evaluate(() => {
  const ov = document.getElementById('vpCar287');
  const el = ov.querySelector('#carNow287');
  if (!el) return null;
  const s = getComputedStyle(el);
  const b = el.getBoundingClientRect();
  return {
    text: (el.textContent || '').trim(),
    role: el.getAttribute('role'),
    live: el.getAttribute('aria-live'),
    hidden: b.width <= 1 && b.height <= 1,
    clipped: s.clipPath && s.clipPath !== 'none',
    title: (ov.querySelector('.car-title').textContent || '').trim(),
  };
});

const open = await region();
assert.ok(open, 'the stage has no status region for the title it changes');
assert.equal(open.role, 'status', 'the stage\'s title region is not a status: ' + open.role);
assert.equal(open.live, 'polite', 'the stage\'s title region is not polite: ' + open.live);
assert.ok(open.hidden && open.clipped, 'the stage\'s title region takes up space on screen');
assert.equal(open.text, '', 'the stage announces its title on open, on top of the dialog description: ' + open.text);

await p.evaluate(() => document.querySelector('#vpCar287 .car-next').click());
await p.waitForTimeout(1500);
const afterNext = await region();
assert.equal(afterNext.title, 'long.mp4', 'the stage title did not follow the queue: ' + afterNext.title);
assert.ok(afterNext.text.includes('long.mp4'), 'pressing next changed the title to ' + afterNext.title + ' but announced "' + afterNext.text + '"');
assert.ok(!afterNext.text.includes('sample.mp4'), 'the announcement still names the previous file: ' + afterNext.text);

await p.evaluate(() => document.querySelector('#vpCar287 .car-prev').click());
await p.waitForTimeout(1500);
const afterPrev = await region();
assert.equal(afterPrev.title, 'sample.mp4', 'the stage title did not follow the queue back: ' + afterPrev.title);
assert.ok(afterPrev.text.includes('sample.mp4'), 'pressing previous announced "' + afterPrev.text + '"');

assert.deepEqual(errors, []);
console.log('PASS: the car stage announces the file it switches to ("' + afterNext.text + '"), stays quiet on open, and its region takes no space.');
});

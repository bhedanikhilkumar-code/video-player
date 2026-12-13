// Round 9175: one writer per style on the app's own subtitle line.
//
// 9174 found two controls writing the overlay's place - the on-top button and the position chips - and
// whichever painted last won, so a chosen "High" was gone after a reload. That is a shape, not an
// accident: any second writer on any style of #subOv314 will behave the same way, and it will be found
// the same way, by a reader noticing their choice did not stick.
//
// This is the static half: every style property written on the overlay, in the source, must have one
// writer, or be declared here with a reason. Behaviour pins cover what each writer does; this one covers
// the arrival of a second one. The function name it prints is the nearest one above the write, so it is
// a place to look rather than proof of ownership - the property and the count are the finding.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const PROPS = ['top', 'bottom', 'fontFamily', 'fontSize', 'background', 'textShadow', 'backgroundImage', 'color'];
// A style written from more than one place, with the reason the two cannot disagree.
const MULTI = {
  // none: every property of the overlay has a single owner today
};

const writers = {};
for (const m of src.matchAll(/\.style\.([A-Za-z]+)\s*=/g)) {
  const prop = m[1];
  if (!PROPS.includes(prop)) continue;
  // The overlay is named near the write: its id, or the helper that owns the place.
  const back = src.slice(Math.max(0, m.index - 1500), m.index);
  if (!/subOv314|__vpSubPlaceOwn/.test(back)) continue;
  // Two writes to one property inside the same function are one owner, not two.
  const owner = /(?:function\s+([A-Za-z0-9_]+)|window\.([A-Za-z0-9_]+)\s*=\s*function)[^]*$/.exec(back);
  const who = owner ? (owner[1] || owner[2]) : '(top level)';
  (writers[prop] = writers[prop] || new Set()).add(who);
}
const shared = Object.keys(writers).filter((p) => writers[p].size > 1 && !(p in MULTI));
assert.deepEqual(shared, [], 'style properties of the own subtitle line with more than one writer: ' + JSON.stringify(shared.map((p) => p + ' <- ' + Array.from(writers[p]).join(', '))));
assert.ok(Object.keys(writers).length >= 4, 'the overlay\'s writers were found (' + Object.keys(writers).join(', ') + ')');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(300);

  // The place is owned by one function, so every control that moves the line asks it.
  const owned = await p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const before = ov.getAttribute('style') || '';
    document.querySelectorAll('#lpSubPos356 button')[2].click();
    const after = ov.getAttribute('style') || '';
    return { changed: before !== after, hasFn: typeof window.__vpSubPlaceOwn === 'function' };
  });
  assert.ok(owned.hasFn, 'the place has one owner');
  assert.ok(owned.changed, 'and the chips still reach the line through it');

  assert.deepEqual(errors, []);
  console.log('PASS one writer per style on the own subtitle line (' + Object.keys(writers).join(', ') + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });

// Round 8218: the feature band is sticky, so anything the browser scrolls into view - a control reached by
// keyboard focus, an anchor jump, or any code bringing a row into view - was parked underneath it. The
// timed-note delete chip landed under the band's "Downloader" link, so a click at the chip hit the band:
// the control was visible and unreachable. This was found as a permanently red neighbour (round466 failed
// on clean main for exactly this reason), which is why it is fixed in the product rather than worked around
// in that test.
// The test proves reachability the way a person would: the row is brought into view by the click itself, and
// the element under the chip's centre must be the chip, not the band. It also keeps the round466 flow green
// by deleting a note with two presses on that chip.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const note = (x) => [{ t: 5, x }];
  await p.evaluate((n) => localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ dQw4w9WgXcQ: n })), note('mine'));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true);
  await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.locator('#controls').waitFor({ state: 'visible' });
  await p.waitForFunction(() => document.querySelectorAll('#tnoteList306 button.chip').length >= 2, null, { timeout: 8000 });

  // 1. the band's height is reserved for scrolling. Round 8219 moved the reserve from an inline style on
  // <html> (which this page's own style writer wiped) to a stylesheet rule reading --nav-clearance, so the
  // assertion reads the computed value rather than the inline property.
  const reserve = await p.evaluate(() => {
    const band = document.getElementById('featBand');
    return { pad: getComputedStyle(document.documentElement).scrollPaddingTop, bandH: Math.round(band.getBoundingClientRect().height) };
  });
  assert.match(reserve.pad, /^\d+(\.\d+)?px$/, 'scroll padding is a length, not auto: ' + JSON.stringify(reserve));
  assert.ok(parseFloat(reserve.pad) > reserve.bandH, 'the reserve is larger than the band itself: ' + JSON.stringify(reserve));

  // 2. the chip is reachable: what sits under its centre is the chip, not the band
  const dl = p.locator('#tnoteList306 button.chip').nth(1);
  await dl.scrollIntoViewIfNeeded();
  await p.waitForTimeout(200);
  const hit = await p.evaluate(() => {
    const c = document.querySelectorAll('#tnoteList306 button.chip')[1];
    const r = c.getBoundingClientRect();
    const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const band = document.getElementById('featBand').getBoundingClientRect();
    return { chipTop: Math.round(r.top), bandBottom: Math.round(band.bottom), inBand: !!(h && document.getElementById('featBand').contains(h)), isChip: h === c };
  });
  assert.equal(hit.isChip, true, 'the chip itself is under its own centre, not the band: ' + JSON.stringify(hit));
  assert.ok(hit.chipTop >= hit.bandBottom, 'and it sits below the band: ' + JSON.stringify(hit));

  // 3. the round466 flow still works through that chip: two presses delete the note
  await dl.click(); await dl.click();
  const left = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-tnotes306.v1') || '{}').dQw4w9WgXcQ || []).length);
  assert.equal(left, 0, 'two presses on the chip deleted the note: ' + left);
  assert.deepEqual(errors, []);
  console.log('PASS a control scrolled into view clears the sticky band and can be clicked');
}).catch(e => { console.error(e); process.exitCode = 1; });

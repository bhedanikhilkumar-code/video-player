// Round 8219: round 8218 stopped the sticky feature band from parking scrolled-to controls underneath it by
// writing scroll-padding-top as an inline style on <html>. Probing that fix found the reserve gone: something
// in this page rewrites the <html> style attribute wholesale (it carries --vp-kb, --nav-clearance and the rest),
// so the inline property was wiped within the same load and a resize event could not put it back. The app
// already maintains --nav-clearance for exactly this clearance - it is what [id] scroll-margin-top reads - so
// scroll padding is now a stylesheet rule reading that variable, which the writer cannot wipe.
// This test drives the two things the probe showed: the value is there, and it is still there after the style
// writer has run (two seconds in and after a video load), with the chip reachable from a block:"start" scroll -
// the scroll that used to put it under the band.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const rows = []; for (let i = 0; i < 5; i++) rows.push({ url: 'https://example.test/r' + i + '.mp4', title: 'Row ' + i, kind: 'video', t: 10 + i });
  await p.evaluate((r) => localStorage.setItem('vp-dl-hist', JSON.stringify(r)), rows);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(300);

  const read = () => p.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    return { pad: cs.scrollPaddingTop, clearance: cs.getPropertyValue('--nav-clearance').trim(), bandH: Math.round(document.getElementById('featBand').getBoundingClientRect().height) };
  });

  // 1. the reserve is in force and comes from the variable the app already keeps
  const first = await read();
  assert.match(first.pad, /^\d+(\.\d+)?px$/, 'scroll padding is a length, not auto: ' + JSON.stringify(first));
  assert.ok(parseFloat(first.pad) >= first.bandH, 'the reserve covers the band: ' + JSON.stringify(first));
  assert.equal(first.pad, first.clearance, 'and it is the app own nav clearance, not a second number: ' + JSON.stringify(first));

  // 2. it survives the style writer: two seconds in, and after a video load
  await p.waitForTimeout(2000);
  const later = await read();
  assert.equal(later.pad, first.pad, 'the reserve is still there two seconds in: ' + JSON.stringify(later));
  await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.locator('#controls').waitFor({ state: 'visible' });
  await p.waitForTimeout(600);
  const afterLoad = await read();
  assert.match(afterLoad.pad, /^\d+(\.\d+)?px$/, 'and after a video load, when the writer has run: ' + JSON.stringify(afterLoad));
  assert.ok(parseFloat(afterLoad.pad) >= afterLoad.bandH, 'still covering the band after the load: ' + JSON.stringify(afterLoad));

  // 3. a block:"start" scroll leaves the row below the band instead of under it
  const sel = '#dlHist li button';
  // behavior:'instant' so the app's smooth scrolling cannot leave the row mid-flight when it is measured
  await p.evaluate((s) => document.querySelectorAll(s)[2].scrollIntoView({ block: 'start', behavior: 'instant' }), sel);
  await p.waitForTimeout(400);
  const hit = await p.evaluate((s) => {
    const c = document.querySelectorAll(s)[2];
    const r = c.getBoundingClientRect();
    const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const band = document.getElementById('featBand').getBoundingClientRect();
    return { top: Math.round(r.top), bandBottom: Math.round(band.bottom), inBand: !!(h && document.getElementById('featBand').contains(h)), isRow: h === c };
  }, sel);
  assert.equal(hit.inBand, false, 'the row does not land inside the band: ' + JSON.stringify(hit));
  assert.equal(hit.isRow, true, 'and the row itself is under its own centre: ' + JSON.stringify(hit));
  assert.deepEqual(errors, []);
  console.log('PASS scroll padding comes from the nav clearance and survives the style writer');
}).catch(e => { console.error(e); process.exitCode = 1; });

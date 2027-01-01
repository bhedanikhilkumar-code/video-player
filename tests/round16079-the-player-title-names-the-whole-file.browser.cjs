// GUARD-BUDGET: 150 s - one boot, two files loaded in turn, two widths
/* Round 16079 (lane w17): the player's title answers a hover with the whole name it is showing. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./local-fixture.cjs')();
const DIR = '/tmp/w17-namehead';
const LONG = fs.readdirSync(DIR).filter(f => f.length > 100)[0];
const SHORT = fs.readdirSync(DIR).filter(f => f.length < 40)[0];

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], qcur: null, hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(500);

  const read = () => p.evaluate(() => {
    const el = document.querySelector('.vp-name-head');
    if (!el) return { missing: true };
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      text: (el.textContent || '').trim(),
      textLen: (el.textContent || '').trim().length,
      title: el.getAttribute('title'),
      titleLen: (el.getAttribute('title') || '').length,
      aria: el.getAttribute('aria-label'),
      clipped: el.scrollWidth > el.clientWidth + 2,
      h: Math.round(r.height),
      ws: cs.whiteSpace, ov: cs.overflow, ell: cs.textOverflow
    };
  });

  assert.ok(LONG && SHORT, `the two fixture files are there (${LONG} / ${SHORT})`);

  await p.setInputFiles('#lpFile', DIR + '/' + LONG, { timeout: 15000 });
  await p.waitForTimeout(2000);
  const a = await read();
  assert.ok(!a.missing, 'the player heading is on the page after a file loads');
  assert.equal(a.title, LONG, `the heading answers a hover with the whole 186-character name (${a.titleLen} characters)`);
  assert.equal(a.titleLen, a.textLen, 'the title is the name the heading shows, in full');
  assert.equal(a.aria, null, 'no aria-label was added - the heading text is already the name for a reader');
  assert.ok(a.clipped, `the heading still shows one cut line, so the layout and the clamp did not change (scroll ${a.clipped})`);
  assert.ok(a.h <= 40, `the heading is still a single line high (${a.h} px)`);
  assert.equal(a.ws, 'nowrap', `the heading still does not wrap (${a.ws})`);
  assert.equal(a.ell, 'ellipsis', `the heading still ends in an ellipsis (${a.ell})`);

  // the title follows the name: the heading's text changes, the title changes with it
  await p.evaluate(() => {
    const el = document.querySelector('.vp-name-head');
    if (el) el.textContent = 'song.mp4';
  });
  await p.waitForTimeout(400);
  const b = await read();
  assert.ok(!b.missing, 'the player heading is still there after its text changed');
  assert.equal(b.title, 'song.mp4', `when the name changes the title follows it (${b.titleLen} characters)`);
  assert.equal(b.titleLen, b.textLen, 'the title is the whole second name');

  await p.setViewportSize({ width: 390, height: 900 });
  await p.waitForTimeout(900);
  const c = await read();
  assert.equal(c.title, SHORT, 'at 390 px the title is still the whole name');
  assert.equal(c.aria, null, 'at 390 px still no aria-label');

  console.log('NAMEHEAD ' + JSON.stringify({ long: a, short: b, at390: c }).slice(0, 1000));
});

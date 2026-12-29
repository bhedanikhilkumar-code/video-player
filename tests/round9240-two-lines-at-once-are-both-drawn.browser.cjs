// Round 9240: when two subtitle cues cover the same moment, the own-subtitle bar draws both lines.
//
// A subtitle file can put two cues at the same second - a speaker change, a song line over a line of dialogue. The
// browser's <track> path stacks both; the app's own bar kept only the last cue it found and dropped the other without
// a word. The bar draws every cue that covers the moment now, in the file's order, and it has no height of its own, so
// it grows: this test measures the painted height against the two lines' own line heights at every caption size, and
// checks nothing is clipped, the caption background is still the caption's, and the place setting still moves it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9240-'));
  const two = path.join(dir, 'two.vtt');
  const one = path.join(dir, 'one.vtt');
  fs.writeFileSync(two, 'WEBVTT\n\n00:00:01.000 --> 00:00:06.000\nfirst line\n\n00:00:02.000 --> 00:00:05.000\nsecond line\n');
  fs.writeFileSync(one, 'WEBVTT\n\n00:00:01.000 --> 00:00:06.000\nonly line\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(600);

  const measure = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314'), cs = getComputedStyle(ov);
    const lh = parseFloat(cs.lineHeight) || 0;
    return {
      text: (ov.hidden ? '' : ov.textContent) || '',
      client: ov.clientHeight, scroll: ov.scrollHeight, lh: Math.round(lh),
      lines: lh ? Math.round((ov.clientHeight - 12) / lh) : 0,
      fs: cs.fontSize, bg: cs.backgroundColor, bottom: ov.style.bottom, top: ov.style.top,
      edge: (() => { const r = ov.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; })(),
      dock: (() => { const d = document.getElementById('playerDock'); if (!d) return null; const r = d.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; })(),
    };
  });
  const at = async (t) => { await p.evaluate((t) => { document.getElementById('lpVideo').currentTime = t; }, t); await p.waitForTimeout(800); return measure(); };

  await p.setInputFiles('#subFile314', two); await p.waitForTimeout(1300);

  const both = await at(3);
  assert.equal(both.text, 'first line\nsecond line', 'both lines are drawn, in the file order (' + JSON.stringify(both) + ')');
  assert.ok(both.scroll <= both.client, 'and nothing is clipped (' + JSON.stringify(both) + ')');
  assert.ok(both.client >= both.lh * 2, 'the bar is tall enough for two lines (' + JSON.stringify(both) + ')');
  assert.ok(both.edge.top >= both.dock.top, 'the two-line bar stays inside the player frame (' + JSON.stringify(both) + ')');

  const early = await at(1.5);
  assert.equal(early.text, 'first line', 'before the second cue starts, only the first line (' + JSON.stringify(early) + ')');
  assert.ok(early.client < both.client, 'and the bar is one line tall there (' + JSON.stringify([early, both]) + ')');
  assert.equal(early.edge.bottom, both.edge.bottom, 'the bar grows upward from a fixed bottom edge (' + JSON.stringify([early.edge, both.edge]) + ')');
  const late = await at(5.5);
  assert.equal(late.text, 'first line', 'after the second cue ends, the line that still covers the moment (' + JSON.stringify(late) + ')');

  // every caption size still holds two lines without clipping, and the size still changes the type
  const sizes = {};
  for (const s of ['s', 'm', 'l']) {
    await p.evaluate((s) => window.__vpSubSizeOwn(s), s);
    const m = await at(3);
    sizes[s] = m;
    assert.equal(m.text, 'first line\nsecond line', 'both lines at size ' + s + ' (' + JSON.stringify(m) + ')');
    assert.ok(m.scroll <= m.client, 'no clipping at size ' + s + ' (' + JSON.stringify(m) + ')');
    assert.ok(m.client >= m.lh * 2, 'room for two lines at size ' + s + ' (' + JSON.stringify(m) + ')');
  }
  assert.ok(parseFloat(sizes.s.fs) < parseFloat(sizes.m.fs) && parseFloat(sizes.m.fs) < parseFloat(sizes.l.fs),
    'the three sizes are still three sizes (' + JSON.stringify([sizes.s.fs, sizes.m.fs, sizes.l.fs]) + ')');
  assert.match(sizes.m.bg, /rgba?\(10, 10, 18/, 'the caption background still applies to the two-line bar (' + JSON.stringify(sizes.m) + ')');

  // the place setting still moves it, and moving it does not clip
  const before = await at(3);
  await p.evaluate(() => { window.__vpSubPos356 = 'up'; window.__vpSubPlaceOwn(); });
  await p.waitForTimeout(400);
  const up = await measure();
  assert.equal(up.bottom, '15%', 'the place setting still moves the bar (' + JSON.stringify(up) + ')');
  assert.ok(up.scroll <= up.client, 'and the moved bar still holds both lines (' + JSON.stringify(up) + ')');
  assert.ok(up.client === before.client, 'the move did not change the height (' + JSON.stringify([before, up]) + ')');

  // a one-line file is still one line tall
  await p.evaluate(() => { window.__vpSubPos356 = ''; window.__vpSubPlaceOwn(); });
  await p.setInputFiles('#subFile314', one); await p.waitForTimeout(1300);
  const single = await at(3);
  assert.equal(single.text, 'only line', 'a single line file draws one line (' + JSON.stringify(single) + ')');
  assert.ok(single.client < both.client, 'and its bar is shorter than the two-line bar (' + JSON.stringify([single, both]) + ')');

  console.log('PASS both=' + JSON.stringify(both) + ' sizes=' + JSON.stringify({ s: sizes.s.client, m: sizes.m.client, l: sizes.l.client }) + ' up=' + JSON.stringify(up) + ' single=' + JSON.stringify(single));
});

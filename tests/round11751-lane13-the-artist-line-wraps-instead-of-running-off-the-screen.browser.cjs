// Run with: node tests/round11751-lane13-the-artist-line-wraps-instead-of-running-off-the-screen.browser.cjs
//
// Round 11751 (lane 13): a long artist or album name wraps on the song surface instead of running off the screen.
//
// The artist and album line had no wrapping rule while the title above it did. Measured at 390 wide with a seventy
// character artist name: the line was 700px of text in a 320px box and the whole surface scrolled sideways, so the text
// and the controls beside it were pushed off a phone screen.
const assert = require('node:assert/strict');
const wav = require('./round799-sqrt-fixture.cjs');

function ss(n) { return [(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127]; }
function frame(id, b) { const n = b.length; return [...Buffer.from(id), (n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255, 0, 0, ...b]; }
const fr = [...frame('TIT2', [3, ...Buffer.from('Kesariya')]), ...frame('TPE1', [3, ...Buffer.from('A'.repeat(70))])];
const tagBytes = [...Buffer.from('ID3'), 3, 0, 0, ...ss(fr.length), ...fr];

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate((tb) => {
    const o = window.fetch;
    window.fetch = function (u) {
      const v = document.getElementById('lpVideo');
      if (String(u) === (v.currentSrc || v.getAttribute('src') || '')) return Promise.resolve(new Response(new Blob([new Uint8Array(tb)], { type: 'audio/mpeg' })));
      return o.apply(this, arguments);
    };
  }, tagBytes);
  await p.locator('#lpFile').setInputFiles(wav('mono'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(900);

  const s = await p.evaluate(() => {
    const b = document.getElementById('lpAudioFs'), sub = document.getElementById('lpAudioFsSub');
    return {
      text: sub.textContent.slice(0, 8),
      subOverflow: sub.scrollWidth > sub.clientWidth + 1,
      boxOverflowX: b.scrollWidth > b.clientWidth + 2,
      subH: Math.round(sub.getBoundingClientRect().height)
    };
  });
  assert.match(s.text, /^A+$/, 'the long artist name is the line being tested');
  assert.equal(s.subOverflow, false, 'the line wraps instead of running past its box');
  assert.equal(s.boxOverflowX, false, 'and the surface does not scroll sideways');
  assert.ok(s.subH > 23, 'it takes more than one line, which is the wrapping: ' + s.subH);

  assert.deepEqual(errors, []);
  console.log('PASS a long artist name wraps on the song surface and nothing runs off the screen.');
}).catch((e) => { console.error(e); process.exitCode = 1; });

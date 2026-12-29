// Round 9525 (w2): the three workbenches that build their own style tag still drew the opaque line.
//
// Round 9524 gave .r239-card and .lp-workbench the app's translucent hairline, but three workbenches inject their own
// <style> with an id selector - #playbackCues509, #captionClips501, #frameArchive496 - and an id rule outranks a class
// rule, so they kept the opaque --hairline (rgb 230,226,227 light, 59,52,56 dark) while the workbenches around them
// drew a glass edge. Same deck, two kinds of card.
//
// All three live inside the local player's control block (#lpCtl), which stays hidden until a file is loaded, so the
// test loads the two-second fixture and opens the section before it reads a colour: a measurement inside a hidden
// subtree is not a measurement of what a person sees.
const assert = require('node:assert/strict');
const path = require('node:path');

const IDS = ['playbackCues509', 'captionClips501', 'frameArchive496'];
const OPAQUE = 'rgb(230, 226, 227)';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForTimeout(1800);
  // Open the player's own section if it is folded, so the three cards are on a surface a person can see.
  await p.evaluate(() => {
    const s = document.getElementById('lp');
    if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(600);

  const read = (id) => p.evaluate((i) => {
    const el = document.getElementById(i);
    if (!el) return null;
    const c = getComputedStyle(el).borderTopColor;
    const m = c.match(/rgba?\(([^)]+)\)/);
    const parts = m ? m[1].split(',').map((x) => x.trim()) : [];
    return { colour: c, alpha: parts.length === 4 ? Number(parts[3]) : 1, rendered: !!el.offsetParent };
  }, id);
  const theme = async (t) => { await p.evaluate((v) => document.documentElement.setAttribute('data-theme', v), t); await p.waitForTimeout(300); };

  await theme('light');
  const light = {};
  for (const id of IDS) {
    const r = await read(id);
    assert.ok(r, id + ' is on the page');
    assert.ok(r.rendered, id + ' is on a surface a person can see, not inside a folded section');
    assert.notEqual(r.colour, OPAQUE, 'light: ' + id + ' draws a translucent line, not the opaque hairline');
    assert.ok(r.alpha < 1, 'light: ' + id + ' line is translucent (' + r.colour + ')');
    light[id] = r.colour;
  }

  await theme('dark');
  for (const id of IDS) {
    const r = await read(id);
    assert.ok(r.alpha < 1, 'dark: ' + id + ' line is translucent (' + r.colour + ')');
    assert.notEqual(r.colour, light[id], 'dark: ' + id + ' line changes with the theme');
  }

  await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
  await p.waitForTimeout(300);
  for (const id of IDS) {
    const r = await read(id);
    assert.equal(r.alpha, 1, 'high contrast: ' + id + ' keeps a solid line (' + r.colour + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the three self-styling workbenches draw the same translucent line as the rest of the deck');
}).catch((e) => { console.error(e); process.exitCode = 1; });

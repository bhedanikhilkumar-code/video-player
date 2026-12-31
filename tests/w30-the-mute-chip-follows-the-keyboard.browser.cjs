// GUARD-BUDGET: 120 s - one boot and one local file; measured ~20 s on this box 2026-12-27
// Round w30 (mute chip): the mute chip's state follows the keyboard, or it says "Mute" while the sound is off.
//
// Measured on main: a local file playing, #muteBtn reading "Mute" / aria-pressed="false", sound on. Pressing "m" muted the
// file and the chip kept reading "Mute" / aria-pressed="false" - a screen reader was told the button is not pressed while
// the audio was off, and the press the label promises ("Mute") would turn the sound back on. The chip's own click handler
// already paints itself for a local file; the keyboard path never did. The volume keys have the mirror of the same hole:
// they set muted=false directly, so a chip left saying "Unmute" stays saying it after the sound comes back.
//
// The guard holds: after "m" the chip is pressed and says Unmute, after the second "m" it is unpressed and says Mute, and
// after ArrowUp unmutes a muted file the chip says Mute again - each time against the element's own muted flag.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', async (route) => { const u = route.request().url(); if (u.startsWith(origin)) return route.continue(); return route.abort(); });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; }); });
    await p.setInputFiles('#lpFile', path.join(root, 'tests/fixtures/w17-two-seconds.mp4'));
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState > 0; }, null, { timeout: 30000 });
    await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.currentTime = 0; try { await v.play(); } catch (e) {} });
    await p.waitForTimeout(900);
    const state = () => p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      const b = document.getElementById('muteBtn');
      const m = document.getElementById('miniMute');
      return { muted: !!v.muted, playing: !v.paused, pressed: b.getAttribute('aria-pressed'), label: (b.textContent || '').trim(), mini: m ? m.getAttribute('aria-pressed') : 'none' };
    });
    const start = await state();
    console.log('start ' + JSON.stringify(start));
    assert.equal(start.muted, false, 'the file starts with sound on: ' + JSON.stringify(start));
    // The chip carries no pressed state at all on the base (aria-pressed is null), so the start is only required not to claim
    // that the sound is off; what this round holds is that every change made by a key leaves a truthful state behind.
    assert.ok(start.pressed === null || start.pressed === 'false', 'the chip does not claim the sound is off: ' + JSON.stringify(start));
    assert.ok(/Mute/.test(start.label) && !/Unmute/.test(start.label), 'the chip says Mute: ' + JSON.stringify(start));

    await p.evaluate(() => document.body.focus());
    await p.keyboard.press('m');
    await p.waitForTimeout(600);
    const mutedByKey = await state();
    console.log('after m ' + JSON.stringify(mutedByKey));
    assert.equal(mutedByKey.muted, true, 'the "m" key really muted the file: ' + JSON.stringify(mutedByKey));
    assert.equal(mutedByKey.pressed, 'true', 'the chip is pressed while the sound is off: ' + JSON.stringify(mutedByKey));
    assert.ok(/Unmute/.test(mutedByKey.label), 'the chip says what the next press does: ' + JSON.stringify(mutedByKey));

    await p.keyboard.press('m');
    await p.waitForTimeout(600);
    const back = await state();
    console.log('after second m ' + JSON.stringify(back));
    assert.equal(back.muted, false, 'the second "m" brought the sound back: ' + JSON.stringify(back));
    assert.equal(back.pressed, 'false', 'the chip is unpressed again: ' + JSON.stringify(back));
    assert.ok(/Mute/.test(back.label) && !/Unmute/.test(back.label), 'the chip says Mute again: ' + JSON.stringify(back));

    // the other direction: mute with the chip, then unmute with the volume key
    await p.evaluate(() => document.getElementById('muteBtn').click());
    await p.waitForTimeout(500);
    const mutedByChip = await state();
    console.log('after chip ' + JSON.stringify(mutedByChip));
    assert.equal(mutedByChip.muted, true, 'the chip muted the file: ' + JSON.stringify(mutedByChip));
    await p.evaluate(() => document.body.focus());
    await p.keyboard.press('ArrowUp');
    await p.waitForTimeout(600);
    const afterArrow = await state();
    console.log('after ArrowUp ' + JSON.stringify(afterArrow));
    assert.equal(afterArrow.muted, false, 'ArrowUp brought the sound back: ' + JSON.stringify(afterArrow));
    assert.equal(afterArrow.pressed, 'false', 'the chip no longer claims the sound is off: ' + JSON.stringify(afterArrow));
    console.log('PASS the mute chip follows the keyboard');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

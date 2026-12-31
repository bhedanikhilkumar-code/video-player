// Run with: node tests/round12966-lane13-the-status-pill-is-as-wide-as-what-it-says.test.cjs
//
// Round 12966 (lane 13): the gesture status pill fills the card's width - 756px on a desktop - for a one-line message, so it
// reads as a banner across the card rather than a status attached to the gesture.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 1280, height: 900 });
  await boot();
  await p.waitForTimeout(1500);
  await fake.install(p);
  await p.evaluate(() => { const i = document.querySelector('#url, #linkInput, input[type="url"]'); i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.locator('#loadBtn').first().click();
  await fake.waitForCommand(p, 'setVolume', 20000);
  await p.waitForTimeout(1200);

  await p.evaluate(() => {
    const pad = document.getElementById('gesturePad'); const r = pad.getBoundingClientRect();
    const x = r.left + r.width * 0.15, y = r.top + r.height / 2;
    const d = () => pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y }));
    const u = () => pad.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y }));
    d(); u(); setTimeout(() => { d(); u(); }, 60);
  });
  await p.waitForTimeout(450);

  const r = await p.evaluate(() => {
    const m = document.getElementById('gpMsg');
    const sec = m.closest('section');
    const mb = m.getBoundingClientRect(), sb = sec.getBoundingClientRect();
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + getComputedStyle(m).font;
    probe.textContent = m.textContent;
    document.body.appendChild(probe);
    const textW = probe.getBoundingClientRect().width;
    probe.remove();
    return { text: m.textContent, w: Math.round(mb.width), secW: Math.round(sb.width), textW: Math.round(textW), pad: getComputedStyle(m).paddingLeft };
  });

  assert.ok(r.text.length > 5, 'premise: the pill is showing a message: ' + r.text);
  assert.ok(r.w < r.secW - 20, 'the pill is as wide as what it says, not as wide as the card: pill ' + r.w + 'px, card ' + r.secW + 'px');
  assert.ok(r.w >= r.textW, 'and it is not narrower than its own text: pill ' + r.w + 'px, text ' + r.textW + 'px');
  assert.ok(r.w <= r.textW + 40, 'with only its padding around the text: pill ' + r.w + 'px, text ' + r.textW + 'px, padding ' + r.pad);

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the status pill is ' + r.w + 'px for ' + r.textW + 'px of text, in a ' + r.secW + 'px card');
}).catch((e) => { console.error(e); process.exitCode = 1; });

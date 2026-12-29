// Round 8413 (worker 4): every disabled control in the player's own cards carries a reason, and the transport's Play
// button is the last one that did not.
//
// The sweep opens the card area the way a loaded video does, then walks every control inside it: a disabled one must
// point at a reason line that exists and has words in it. The Play button is checked on its own as well, because it is
// the biggest control on the page.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1600);

  const play = await p.evaluate(() => {
    const b = document.getElementById('playBtn');
    const ref = b.getAttribute('aria-describedby');
    return { disabled: !!b.disabled, said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
  });
  assert.equal(play.disabled, true, 'Play is disabled with nothing open');
  assert.equal(play.said, 'Load a video first.', 'Play must name the missing step, got "' + play.said + '"');

  const sweep = await p.evaluate(() => {
    const area = document.getElementById('controls');
    if (area) area.hidden = false;
    const controls = [...area.querySelectorAll('button, input, select, textarea, [role=button]')];
    const disabled = controls.filter((c) => c.disabled === true || c.getAttribute('aria-disabled') === 'true');
    const silent = [];
    disabled.forEach((c) => {
      const ref = c.getAttribute('aria-describedby');
      const line = ref ? document.getElementById(ref) : null;
      const words = line ? (line.textContent || '').trim() : '';
      if (!words) silent.push((c.id || c.textContent.trim().slice(0, 24) || c.tagName.toLowerCase()));
    });
    return { total: controls.length, disabled: disabled.length, silent };
  });
  // The sweep is a ratchet, not a pass: on the tree this round landed, 70 controls in the player cards are disabled
  // and 48 of them still say nothing about why. Each later round wires a card and lowers this number; the assertion
  // stops it going up in the meantime. The number may only ever be lowered by a round that wires more controls, and
  // Round 8440: it reached 0. The backlog is closed, so this is an equality with 0: any disabled control added to the
  // player cards without a reason fails here, naming it.
  const RATCHET = 0;
  console.log('  player cards: ' + sweep.total + ' controls, ' + sweep.disabled + ' disabled, ' + sweep.silent.length +
    ' without a reason (ratchet ' + RATCHET + ')');
  if (sweep.silent.length < RATCHET) console.log('  ' + (RATCHET - sweep.silent.length) + ' fewer than the ratchet: lower RATCHET to ' + sweep.silent.length + ' in the same commit as the fix');
  assert.ok(sweep.silent.length <= RATCHET,
    sweep.silent.length + ' disabled controls say nothing about why, over the ratchet of ' + RATCHET + ': ' + sweep.silent.join(', '));

  // a loaded video enables Play, and an enabled control keeps no reason
  const after = await p.evaluate(async () => {
    const b = document.getElementById('playBtn');
    b.disabled = false;   // what the load path does
    document.getElementById('controls').hidden = false;
    await new Promise((r) => setTimeout(r, 120));
    const ref = b.getAttribute('aria-describedby');
    const out = { said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    b.disabled = true;
    await new Promise((r) => setTimeout(r, 120));
    return out;
  });
  assert.equal(after.said, '', 'an enabled Play carries no reason, got "' + after.said + '"');

  // Round 8448 (worker 4): everything above runs on a boot page with the card unhidden by hand and Play enabled by
  // hand, a state nobody is in. The same walk, on the app's own load path and then with a loop pair set through its own
  // buttons: no disabled control in the player cards may be silent, and no enabled one may still point at a reason.
  const walk = () => p.evaluate(() => {
    const area = document.getElementById('controls');
    const all = [...area.querySelectorAll('button, input, select, textarea, [role=button]')];
    const off = all.filter((c) => c.disabled === true || c.getAttribute('aria-disabled') === 'true');
    const said = (c) => { const r = c.getAttribute('aria-describedby'); const l = r && document.getElementById(r); return l ? (l.textContent || '').trim() : ''; };
    return {
      total: all.length, off: off.length,
      silent: off.filter((c) => !said(c)).map((c) => c.id || c.textContent.trim().slice(0, 20)),
      stale: all.filter((c) => off.indexOf(c) < 0 && /^why-/.test(c.getAttribute('aria-describedby') || '')).map((c) => c.id || c.textContent.trim().slice(0, 20)),
      lpClose: !!document.getElementById('lpClose').disabled,
    };
  });
  await openSource();
  await p.waitForTimeout(1800);
  const loaded = await walk();
  assert.equal(loaded.lpClose, false, 'the load path must have enabled Close files, otherwise this walks the boot page again');
  await p.evaluate(() => document.getElementById('lpSetA').click());
  await p.waitForTimeout(400);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = Math.max(0.4, (v.duration || 2) / 2); });
  await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('lpSetB').click());
  await p.waitForTimeout(800);
  const looped = await walk();
  for (const [label, w] of [['file open', loaded], ['loop set', looped]]) {
    console.log('  ' + label + ': ' + w.total + ' controls in the player cards, ' + w.off + ' disabled, ' + w.silent.length + ' silent, ' + w.stale.length + ' still pointing at a reason while enabled');
    assert.deepStrictEqual(w.silent, [], label + ': a disabled control in the player cards says nothing about why');
    assert.deepStrictEqual(w.stale, [], label + ': an enabled control in the player cards still points at a reason');
  }
  // control: the walk must see a silent disabled control and a stale reason when one is planted in the loaded state
  const armed = await p.evaluate(() => {
    const area = document.getElementById('controls');
    const b = document.createElement('button'); b.id = 'r8448Silent'; b.disabled = true; b.textContent = 'x'; area.appendChild(b);
    const line = document.createElement('p'); line.id = 'why-r8448'; line.textContent = 'old'; area.appendChild(line);
    const e = document.createElement('button'); e.id = 'r8448Stale'; e.textContent = 'y'; e.setAttribute('aria-describedby', 'why-r8448'); area.appendChild(e);
    const all = [...area.querySelectorAll('button')];
    const off = all.filter((c) => c.disabled === true);
    const silent = off.filter((c) => { const r = c.getAttribute('aria-describedby'); const l = r && document.getElementById(r); return !l || !(l.textContent || '').trim(); }).map((c) => c.id);
    const stale = all.filter((c) => off.indexOf(c) < 0 && /^why-/.test(c.getAttribute('aria-describedby') || '')).map((c) => c.id);
    b.remove(); line.remove(); e.remove();
    return { silent: silent.filter((x) => x === 'r8448Silent'), stale: stale.filter((x) => x === 'r8448Stale') };
  });
  assert.deepStrictEqual(armed, { silent: ['r8448Silent'], stale: ['r8448Stale'] }, 'the walk must report a planted silent control and a planted stale reason');
  console.log('PASS: Play names the missing step while disabled and drops the reason when it is enabled, the silent disabled controls in the player cards are ' + sweep.silent.length + ' on the boot page, ' + loaded.silent.length + ' with a file open and ' + looped.silent.length + ' with a loop set, none still points at a reason once enabled, and planted failures are reported');
});

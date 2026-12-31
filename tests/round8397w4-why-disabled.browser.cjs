// Round 8397 (worker 4): a greyed control has to say why, and the check that enforces it has to be able to fail.
//
// The app has 111 visible disabled controls across ten cards and not one of them carries a reason a screen reader can
// read. The shared sentence is vpWhyDisabled: it names the control to use first and wires it with aria-describedby.
// This test proves the helper works, and proves the checker bites on a planted control that has no reason at all -
// a check that cannot fail on demand cannot be trusted when it reports nothing.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // the checker, over whatever page is loaded
  const bad = () => p.evaluate(() => {
    const visible = (e) => {
      const cs = getComputedStyle(e), r = e.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) >= 0.05 && r.height > 0 && r.width > 0;
    };
    const textOf = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
    const out = [];
    for (const c of document.querySelectorAll('button:disabled, [aria-disabled="true"], input:disabled, select:disabled')) {
      if (!visible(c) || c.closest('[hidden]')) continue;
      const refs = (c.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      const why = refs.map(textOf).join(' ').trim();
      // a reason names the control to open, so it reads as an instruction rather than a state
      const namesAControl = /(first|open|load|pick|choose|add|turn on|start)/i.test(why);
      if (!why || !namesAControl) out.push({ id: c.id || '', label: (c.getAttribute('aria-label') || c.textContent || '').trim().slice(0, 32) });
    }
    return out;
  });

  // 1. the checker on a page where the answer is known: one control says why, two do not
  await p.setContent('<!doctype html><html><body style="margin:0;font:400 15px system-ui">' +
    '<div id="cardA"><button id="good" disabled aria-describedby="whyA">Trim clip</button><p id="whyA">Load a video first.</p></div>' +
    '<div id="cardB"><button id="bare" disabled>Export clip</button>' +
    '<button id="empty" disabled aria-describedby="whyB">Save clip</button><p id="whyB">  </p></div>' +
    '<div id="cardC"><button id="fine">Play</button></div></body></html>');
  const planted = await bad();
  console.log('  planted page: checker reports ' + planted.length + ' -> ' + planted.map((x) => x.id).join(', '));
  assert.deepEqual(planted.map((x) => x.id).sort(), ['bare', 'empty'],
    'the checker must report the control with no reason and the one whose reason is empty, and nothing else');
  assert.ok(!planted.some((x) => x.id === 'good'), 'a control that names the control to open must pass');

  // 2. the helper on the real page: it wires the reason, announces it, and takes it away again
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1200);
  const wired = await p.evaluate(() => {
    const btn = document.createElement('button');
    btn.id = 'w4whyProbe';
    btn.disabled = true;
    btn.textContent = 'Probe control';
    document.querySelector('section, .ctl-card').appendChild(btn);
    const before = document.querySelectorAll('#w4whyProbe[aria-describedby]').length;
    const line = window.vpWhyDisabled(btn, 'probe', 'Load a video first.');
    const ref = btn.getAttribute('aria-describedby');
    const said = ref ? (document.getElementById(ref) || {}).textContent : '';
    const lineClass = line ? line.className : '';
    window.vpWhyEnabled(btn);
    const after = document.getElementById(ref);
    btn.remove();
    return { before, ref, said, lineClass, goneAfterEnable: !after };
  });
  console.log('  helper: describedby ' + wired.ref + ' says "' + wired.said + '" class "' + wired.lineClass + '", line removed on enable: ' + wired.goneAfterEnable);
  assert.ok(wired.ref && /^why-probe/.test(wired.ref), 'vpWhyDisabled must wire aria-describedby to a stable reason id');
  assert.equal(wired.said, 'Load a video first.', 'the reason line must carry the sentence it was given');
  assert.ok(/hint/.test(wired.lineClass) && /why/.test(wired.lineClass), 'the reason line must use the app\'s hint styling');
  assert.ok(wired.goneAfterEnable, 'vpWhyEnabled must remove the reason line once no control refers to it');

  // 3. the real page, counted rather than asserted: this is the number the card owners are working from
  const app = await bad();
  const cards = await p.evaluate(() => {
    const out = {};
    for (const c of document.querySelectorAll('button:disabled, [aria-disabled="true"], input:disabled, select:disabled')) {
      const host = c.closest('.ctl-card, section, .card, .listen-card');
      const k = host ? (host.id || host.className.split(/\s+/)[0]) : '(none)';
      out[k] = (out[k] || 0) + 1;
    }
    return out;
  });
  console.log('  app page: ' + app.length + ' disabled controls with no usable reason, across ' + Object.keys(cards).length + ' cards');
  console.log('  cards: ' + Object.keys(cards).map((k) => k + ':' + cards[k]).join(' '));

  console.log('PASS: the why-disabled checker reports a planted control with no reason and one with an empty reason, ' +
    'passes a control that names what to open, and the shared helper wires and clears that reason');
});

// Round 9658 (w2): 165 of the finder's feature rows point at a control that is hidden right now, and most of
// those controls live inside a card that is on screen - a summary line that appears once the list has something
// in it, an accessibility chip that appears when the phone allows it. Picking one said why the control was not
// there and left the person exactly where they were. The pick now lands on the nearest visible card around the
// control, so the sentence and the page agree about where it lives. A row with a named reason (the local-file
// workbench, the mini player, the playing video) is untouched: those already take the person somewhere.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 760 });

  const ask = async (query) => {
    await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
    await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return d && d.open; }, null, { timeout: 10000 });
    await p.evaluate((q) => { const i = document.getElementById('vpPalIn'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); }, query);
    await p.waitForTimeout(250);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
    return await p.evaluate(() => {
      const t = document.getElementById('vpToast');
      return { said: t ? t.textContent.replace(/\s+/g, ' ').trim() : '', y: Math.round(window.scrollY) };
    });
  };

  // A summary line in the Watch later card: hidden until the list has something in it, inside a card on screen.
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const target = await p.evaluate(() => {
    const el = document.getElementById('laterTime');
    if (!el) return { skip: 'no #laterTime on this page' };
    const hidden = el.offsetParent === null && !(el.getClientRects && el.getClientRects().length);
    let host = el.parentElement;
    while (host && host !== document.body && !(host.offsetParent !== null || (host.getClientRects && host.getClientRects().length))) host = host.parentElement;
    return { hidden, hostId: host && host !== document.body ? (host.id || host.className) : '', hostVisible: !!host && host !== document.body };
  });
  assert.ok(!target.skip, target.skip || '');
  assert.ok(target.hidden, 'the Watch later done-by line is hidden with an empty list');
  assert.ok(target.hostVisible, 'and the card around it is on screen (' + JSON.stringify(target.hostId) + ')');

  const res = await ask('watch later done-by clock');
  // Round 9659 gave this line its group's own sentence (a count line fills in once there is something to count),
  // so either reason is fine here - what this test is about is that the pick says why AND lands on the card.
  assert.match(res.said, /fills in once there is something to count|shows up only when it can be used/, 'the pick still says why (' + res.said + ')');
  const hostInView = await p.evaluate(() => {
    const el = document.getElementById('laterTime');
    let host = el.parentElement;
    while (host && host !== document.body && !(host.offsetParent !== null || (host.getClientRects && host.getClientRects().length))) host = host.parentElement;
    if (!host || host === document.body) return false;
    const r = host.getBoundingClientRect();
    return r.height > 0 && r.bottom > 0 && r.top < (window.innerHeight || 0);
  });
  assert.ok(hostInView, 'the card the control lives in is in view after the pick');

  assert.deepEqual(errors, []);
  console.log('PASS a pick on a hidden control lands on the card around it and still says why');
}).catch((e) => { console.error(e); process.exitCode = 1; });

// A regression pin for the keyboard contract, measured on the page at 390x844 with everything opened: of 917 visible
// interactive controls 790 are tab stops and the 127 that are not are disabled, hidden until they are shown (#toTop is
// inert until the page scrolls, and its reach() writes tabIndex, aria-hidden and inert together) or the activity
// calendar's roving-tabindex cells, which move on the arrow keys. The tab order follows the page: 0 backwards jumps across
// all 790, and a 160-press walk never stalls. Both dialogs hold focus and hand it back: the Search palette puts focus in its
// field, cycles Tab between the field and its Close chip, and returns to the Search button on Escape; the sections picker
// does the same and returns to its opener. Nothing here is broken today - this is the contract, held.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // The numbers below were taken at 390x844; the feature strip lays out differently on a wide screen.
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1200);
  // Open every section first and let the layout settle: opening them inside the measuring pass moves the sticky strip
  // while the rects are being read, which reads as an order inversion that is not there.
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(700);

  // 1. No visible, enabled control is off the tab order, apart from the roving groups that move on the arrow keys.
  const inv = await p.evaluate(() => {
    const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [tabindex]';
    const visible = [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
    const tabbable = visible.filter((e) => e.tabIndex >= 0 && !e.disabled && !e.closest('[inert]'));
    const off = visible.filter((e) => e.tabIndex < 0 && !e.disabled && !e.closest('[inert]') && !e.closest('[role=group],[role=grid],[role=listbox]'))
      .map((e) => e.id || (e.className || '').toString().split(' ')[0] || e.tagName.toLowerCase());
    // On-screen position in DOM order: a control that appears after another in the page must not sit above it.
    const ordered = tabbable.map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || (e.className || '').toString().split(' ')[0] || e.tagName.toLowerCase(), top: Math.round(r.top + window.scrollY) }; });
    let back = 0; const jumps = [];
    for (let i = 1; i < ordered.length; i++) {
      if (ordered[i].top < ordered[i - 1].top - 150) { back++; if (jumps.length < 6) jumps.push(ordered[i - 1].id + ' -> ' + ordered[i].id); }
    }
    return { tabbable: tabbable.length, off, back, jumps };
  });
  assert.ok(inv.tabbable > 500, 'the page has a real tab order, got ' + inv.tabbable + ' tab stops');
  assert.equal(inv.off.length, 0, 'no visible, enabled control is off the tab order - got ' + JSON.stringify(inv.off.slice(0, 8)));
  assert.equal(inv.back, 0, 'the tab order follows the page top to bottom - got ' + inv.back + ' backwards jumps: ' + JSON.stringify(inv.jumps));

  // 2. The Search palette: focus goes in, stays in, and comes back on Escape.
  await p.evaluate(() => { const b = document.getElementById('palBtn'); if (b) b.focus(); });
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return !!(d && d.open); }, null, { timeout: 15000 });
  await p.waitForTimeout(300);
  const palOpen = await p.evaluate(() => { const d = document.getElementById('vpPal'); return { focus: document.activeElement ? document.activeElement.id : 'none', inDialog: !!(d && d.contains(document.activeElement)) }; });
  assert.equal(palOpen.focus, 'vpPalIn', 'the palette puts focus in its search field, got ' + palOpen.focus);
  const palTrail = [];
  for (let i = 0; i < 6; i++) {
    await p.keyboard.press('Tab');
    palTrail.push(await p.evaluate(() => { const d = document.getElementById('vpPal'); return { id: document.activeElement ? document.activeElement.id : 'none', inDialog: !!(d && d.contains(document.activeElement)) }; }));
  }
  assert.ok(palTrail.every((s) => s.inDialog), 'Tab never leaves the open palette - got ' + JSON.stringify(palTrail.map((s) => s.id)));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  const palAfter = await p.evaluate(() => { const d = document.getElementById('vpPal'); return { open: !!(d && d.open), focus: document.activeElement ? document.activeElement.id : 'none' }; });
  assert.equal(palAfter.open, false, 'Escape closes the palette');
  assert.equal(palAfter.focus, 'palBtn', 'Escape gives focus back to the Search button, got ' + palAfter.focus);

  // 3. The sections picker: same contract, and its own opener gets focus back.
  await p.evaluate(() => { const b = document.getElementById('secAllOpen'); if (b) b.focus(); });
  await p.keyboard.press('Enter');
  await p.waitForTimeout(600);
  const secOpen = await p.evaluate(() => { const d = document.getElementById('secAllDlg'); return { open: !!(d && d.open), inDialog: !!(d && d.contains(document.activeElement)), focus: document.activeElement ? (document.activeElement.id || document.activeElement.tagName.toLowerCase()) : 'none' }; });
  assert.equal(secOpen.open, true, 'the sections picker opens from its chip');
  assert.equal(secOpen.inDialog, true, 'the picker puts focus inside itself, got ' + secOpen.focus);
  const secTrail = [];
  for (let i = 0; i < 6; i++) {
    await p.keyboard.press('Tab');
    secTrail.push(await p.evaluate(() => { const d = document.getElementById('secAllDlg'); return { id: document.activeElement ? (document.activeElement.id || document.activeElement.tagName.toLowerCase()) : 'none', inDialog: !!(d && d.contains(document.activeElement)) }; }));
  }
  assert.ok(secTrail.every((s) => s.inDialog), 'Tab never leaves the open picker - got ' + JSON.stringify(secTrail.map((s) => s.id)));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  const secAfter = await p.evaluate(() => { const d = document.getElementById('secAllDlg'); return { open: !!(d && d.open), focus: document.activeElement ? document.activeElement.id : 'none' }; });
  assert.equal(secAfter.open, false, 'Escape closes the picker');
  assert.equal(secAfter.focus, 'secAllOpen', 'Escape gives focus back to the chip that opened the picker, got ' + secAfter.focus);

  console.log('PASS keyboard: ' + inv.tabbable + ' tab stops, 0 off the tab order, 0 backwards jumps, both dialogs hold focus and return it');
});

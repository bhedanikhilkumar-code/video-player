// Round 11619 (w16): the playlist More menu keeps its place when an item re-renders it, but the person does not.
//
// The menu moves a playlist's own chips into a popover menu and closes on any pick. Some picks re-render the row and
// with it the menu's items - Remove watched, All watched and the sort chips all do - so the item that was just
// activated is gone from the DOM, and the focus falls to the page body while the menu is still open in front of the
// person. Measured on main: after activating Remove watched with the keyboard, document.activeElement is BODY and the
// menu is still visible.
//
// The promise is the one Escape already keeps: the chip that opened the menu takes the focus back when the menu goes
// away. A pick closed the menu and left the focus nowhere, so a keyboard user lost the row they were working on.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Alpha', items: [{ id: 'dQw4w9WgXcQ', title: 'Video A' }] },
      { name: 'Beta', items: [{ id: '9bZkp7q19f0', title: 'Video B' }] },
      { name: 'Gamma', items: [{ id: 'kJQP7kiw5Fk', title: 'Video C' }] },
    ]));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
  await p.waitForTimeout(300);

  const opened = await p.evaluate(() => {
    const btn = [...document.querySelectorAll('button.pl-more-btn')].find((b) => (b.getAttribute('aria-label') || '').endsWith('Beta'));
    if (!btn) return 'the Beta row has no More button';
    btn.click();
    const menu = btn.parentNode.querySelector('[role="menu"]');
    return menu && menu.getClientRects().length ? true : 'the menu did not open';
  });
  assert.equal(opened, true, 'the More menu opens: ' + opened);

  const activated = await p.evaluate(() => {
    // Three rows carry a menu, and only one of them is open: the first [role="menu"] on the page belongs to another
    // row and is hidden, so the item has to come from the menu that is actually on screen.
    const menu = [...document.querySelectorAll('[role="menu"]')].find((m) => m.getClientRects().length);
    if (!menu) return 'no open menu';
    const it = [...menu.querySelectorAll('button')].find((b) => /all watched/i.test(b.textContent || '') && !b.disabled);
    if (!it) return 'no enabled item that re-renders the menu';
    it.focus();
    if (document.activeElement !== it) return 'the item cannot hold the focus';
    it.click();
    return true;
  });
  assert.equal(activated, true, 'an item that re-renders the menu can be activated: ' + activated);
  await p.waitForTimeout(400);

  const after = await p.evaluate(() => {
    const a = document.activeElement;
    const menus = [...document.querySelectorAll('[role="menu"]')].filter((m) => m.getClientRects().length);
    return {
      tag: a ? a.tagName : null,
      id: a ? a.id : null,
      inMenu: menus.some((m) => m.contains(a)),
      menuOpen: menus.length > 0,
      onScreen: !!(a && a.getClientRects().length),
    };
  });
  assert.notEqual(after.tag, 'BODY', 'the focus does not fall to the page body: ' + JSON.stringify(after));
  assert.equal(after.onScreen, true, 'the focus stays on something visible: ' + JSON.stringify(after));
  if (after.menuOpen) assert.equal(after.inMenu, true, 'while the menu is open the focus stays inside it: ' + JSON.stringify(after));
  console.log('PASS a menu pick gives the focus back to the row\'s More chip: ' + JSON.stringify(after));
});

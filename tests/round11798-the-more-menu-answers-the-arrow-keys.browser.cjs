// Round 11798 (w16): the playlist More menu calls itself a menu and does not answer the arrow keys.
//
// The menu carries role="menu" and every chip in it carries role="menuitem". A person using a screen reader in forms
// mode, or a keyboard alone, is told it is a menu - and a menu moves between its items with the arrow keys. This one
// answers only Tab: measured on main, with the first item focused, ArrowDown leaves the focus where it was. Escape does
// work, and gives the focus back to the chip that opened the menu, so the menu's other promise is kept.
//
// The guard asks for the three moves a menu owes its role: ArrowDown to the next item, ArrowUp back, and Escape out to
// the chip that opened it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Beta', items: [{ id: '9bZkp7q19f0', title: 'Video B' }] }]));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
  await p.waitForTimeout(300);

  const opened = await p.evaluate(() => {
    const btn = [...document.querySelectorAll('button.pl-more-btn')][0];
    if (!btn) return 'no More button';
    btn.focus();
    btn.click();
    const menu = [...document.querySelectorAll('[role="menu"]')].find((m) => m.getClientRects().length);
    if (!menu) return 'the menu did not open';
    const items = [...menu.querySelectorAll('[role="menuitem"]')];
    if (items.length < 3) return 'the menu has too few items to walk: ' + items.length;
    return { role: menu.getAttribute('role'), items: items.length };
  });
  assert.equal(typeof opened, 'object', 'the menu opens with items in it: ' + JSON.stringify(opened));

  const where = () => p.evaluate(() => {
    const menu = [...document.querySelectorAll('[role="menu"]')].find((m) => m.getClientRects().length);
    const items = menu ? [...menu.querySelectorAll('[role="menuitem"]')] : [];
    const a = document.activeElement;
    return { index: items.indexOf(a), tag: a ? a.tagName : null, label: a ? a.getAttribute('aria-label') : null, menuOpen: !!menu, count: items.length };
  });

  // ArrowDown from the chip that opened the menu enters the menu.
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(120);
  const first = await where();
  assert.equal(first.index, 0, 'ArrowDown on the closed-in chip enters the menu at its first item: ' + JSON.stringify(first));

  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(120);
  const second = await where();
  assert.equal(second.index, 1, 'ArrowDown moves to the next item: ' + JSON.stringify(second));

  await p.keyboard.press('ArrowUp');
  await p.waitForTimeout(120);
  const back = await where();
  assert.equal(back.index, 0, 'ArrowUp comes back: ' + JSON.stringify(back));

  await p.keyboard.press('Escape');
  await p.waitForTimeout(150);
  const out = await p.evaluate(() => ({ tag: document.activeElement.tagName, label: document.activeElement.getAttribute('aria-label'), menuOpen: [...document.querySelectorAll('[role="menu"]')].some((m) => m.getClientRects().length) }));
  assert.equal(out.menuOpen, false, 'Escape closes the menu: ' + JSON.stringify(out));
  assert.equal(out.label, 'More actions: Beta', 'Escape gives the focus back to the chip that opened it: ' + JSON.stringify(out));
  console.log('PASS the More menu answers the arrow keys and Escape');
});

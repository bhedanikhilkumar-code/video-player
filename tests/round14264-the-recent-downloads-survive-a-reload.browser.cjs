// Round 14264 (downloader): the recent-downloads card survives a reload, keeps its order, and clear really clears.
//
// The card is the only record of what a person downloaded, and it is fed from one key (vp-dl-hist) through one cleaner that five readers
// share (8210). Nothing had driven it from the page: that a seeded history draws in the order it was written, that a reload keeps it, and
// that Clear empties the stored key rather than only hiding the card. Measured on 2026-12-25 - it all holds - and this guard is here so it
// keeps holding, because a card that only looks cleared is the same lie as a shelf that only looks emptied.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const rows = [{ url: 'https://vimeo.com/one', title: 'One' }, { url: 'https://vimeo.com/two', title: 'Two' },
                { url: 'https://vimeo.com/three', title: 'Three' }];
  // seeded once, not on every navigation: the marker keeps a reload from putting back the history the guard just cleared, which
  // would measure the seed rather than the app
  await p.addInitScript((r) => {
    try {
      if (!localStorage.getItem('seeded14264')) {
        localStorage.setItem('vp-dl-hist', JSON.stringify(r));
        localStorage.setItem('seeded14264', '1');
      }
    } catch (e) {}
  }, rows);
  await boot();
  await p.waitForTimeout(1500);

  const read = () => p.evaluate(() => ({
    hidden: document.getElementById('dlHistWrap') ? document.getElementById('dlHistWrap').hidden : null,
    items: [...document.querySelectorAll('#dlHist li, #dlHist article, #dlHist .dl-hist-row')].map((x) => x.textContent.trim()),
    clearShown: !(document.getElementById('dlHistClear') || {}).hidden,
    copyShown: !(document.getElementById('dlHistCopy') || {}).hidden,
    stored: (() => { try { return localStorage.getItem('vp-dl-hist'); } catch (e) { return null; } })(),
  }));

  const first = await read();
  if (first.hidden) throw new Error('a history with three rows must be shown: ' + JSON.stringify(first));
  if (first.items.length !== 3) throw new Error('three rows were stored and the card must draw three: ' + JSON.stringify(first.items));
  if (!/One/.test(first.items[0]) || !/Two/.test(first.items[1]) || !/Three/.test(first.items[2])) {
    throw new Error('the card must keep the order the rows were written in: ' + JSON.stringify(first.items));
  }
  if (!first.clearShown || !first.copyShown) throw new Error('a history with rows must offer Clear and Copy: ' + JSON.stringify(first));

  // a reload is the whole promise: the card is the only record, and it lives in the page's own storage
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 90000 });
  await p.waitForTimeout(1200);
  const second = await read();
  if (second.items.length !== 3 || !/One/.test(second.items[0]) || !/Three/.test(second.items[2])) {
    throw new Error('the history must survive a reload, in the same order: ' + JSON.stringify(second.items));
  }

  // clear: the card goes, and so does what is stored
  await p.evaluate(() => { const b = document.getElementById('dlHistClear'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(600);
  const confirmText = await p.evaluate(() => {
    const dialogs = [...document.querySelectorAll('[role=dialog], dialog, .modal, .vp-modal, .confirm')]
      .filter((d) => d.offsetParent !== null || d.tagName === 'DIALOG');
    const buttons = dialogs.length ? [...dialogs[dialogs.length - 1].querySelectorAll('button')]
      : [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
    const b = buttons.find((x) => /Clear|Remove|Delete|OK|Yes/i.test(x.textContent.trim()));
    if (!b) return null;
    b.click();
    return b.textContent.trim();
  });
  if (!confirmText) throw new Error('clearing the history must ask first, and the ask was not on the page');
  await p.waitForTimeout(1500);
  const third = await read();
  if (!third.hidden) throw new Error('a cleared history must hide the card: ' + JSON.stringify(third));
  if (third.items.length) throw new Error('and draw no rows: ' + JSON.stringify(third.items));
  if (third.stored && third.stored !== '[]' && third.stored !== 'null') {
    throw new Error('and really clear what is stored, not only what is drawn: ' + JSON.stringify(third.stored));
  }

  // and it stays cleared across a reload
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 90000 });
  await p.waitForTimeout(1000);
  const fourth = await read();
  if (!fourth.hidden) throw new Error('a cleared history must stay cleared after a reload: ' + JSON.stringify(fourth));

  console.log('PASS the recent-downloads card keeps three rows in order across a reload, and Clear empties the card and the store: '
    + JSON.stringify({ first: first.items, afterClear: third.stored }));
});

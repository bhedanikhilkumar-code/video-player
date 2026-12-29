// Run: node tests/round10079-the-new-playlist-from-the-mini-player-leaves-no-row.browser.cjs
// Round 10079: plRowCreate - the "Create" chip inside the add-to-playlist popover - pushes the new playlist and reads
// savePlaylists()'s verdict only to decide whether to announce it. On a refusal the row stayed in the list, so the card
// showed a playlist the store did not hold and a reload lost it. Driven through the mini player's own chip, which is the
// entry point a person uses while watching: load a video, scroll so the player docks, tap the folder chip.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'One' }], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const fill = () => p.evaluate(() => {
    const sizes = [256 * 1024, 64 * 1024, 16 * 1024, 4096, 1024, 256, 64, 16, 4, 1];
    let n = 0, full = false;
    for (const sz of sizes) { for (let i = 0; i < 400; i++) { try { localStorage.setItem('filler' + (n++), 'x'.repeat(sz)); } catch (e) { full = sz <= 1; break; } } }
    try { localStorage.setItem('filler-last', 'x'); localStorage.removeItem('filler-last'); full = false; } catch (e) { full = true; }
    return { full, keys: n };
  });
  const unfill = () => p.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('filler')).forEach(k => localStorage.removeItem(k)); });
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  const onCard = () => p.evaluate(() => {
    const box = document.getElementById('plList'); if (!box) return [];
    return Array.prototype.slice.call(box.querySelectorAll('*')).filter(e => e.children.length === 0 && /Fresh/.test(e.textContent || '')).map(e => (e.textContent || '').trim());
  });
  const toastText = () => p.evaluate(() => ((document.querySelector('#vpToast.show .vp-toast-text3391') || {}).textContent || '').trim());
  // load a video and scroll so the player docks: only then is the mini player's folder chip on screen
  const dock = async () => {
    await p.evaluate(() => { document.getElementById('linkInput').value = 'https://youtu.be/aaaaaaaaaaa'; });
    await p.click('#loadBtn');
    await p.waitForTimeout(1200);
    await p.evaluate(() => window.scrollTo(0, 3000));
    await p.waitForTimeout(700);
  };
  const openPopover = async () => {
    // the chip's own click, not a pointer sequence: the popover closes on an outside pointerdown, and a synthetic
    // pointer pair reads as one
    await p.evaluate(() => { const b = document.getElementById('miniPl477'); if (b) b.click(); });
    await p.waitForTimeout(500);
    return p.evaluate(() => document.querySelectorAll('.pl-pop-new input').length);
  };
  const create = async name => p.evaluate(n => {
    const inp = document.querySelector('.pl-pop-new input'); if (!inp) return 'no input';
    inp.value = n;
    const btn = Array.prototype.slice.call(document.querySelectorAll('.pl-pop-new .chip')).filter(b => /Create/.test(b.textContent))[0];
    if (!btn) return 'no create chip';
    btn.click(); return 'clicked';
  }, name);

  await dock();
  // the popover first, then fill the store: filling first stops the chip from opening it, which is a different defect
  // than the one this round is about and would make the test prove the wrong thing
  assert.equal(await openPopover(), 1, 'the mini player chip opens the add-to-playlist popover');
  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));
  assert.equal(await create('Fresh'), 'clicked', 'the popover offers its Create chip');
  await p.waitForTimeout(500);
  const afterRefusal = await onCard();
  assert.equal(afterRefusal.length, 0, 'the card shows no playlist the store did not take: ' + JSON.stringify(afterRefusal));
  assert.deepEqual(await stored(), [], 'and the store holds none');
  assert.match(await toastText(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await toastText()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await onCard(), afterRefusal, 'the card after the refusal matches what a reload shows');

  await unfill();
  await dock();
  assert.equal(await openPopover(), 1, 'the same chip with room again');
  assert.equal(await create('Fresh'), 'clicked', 'creates the playlist');
  await p.waitForTimeout(500);
  assert.deepEqual(await stored(), ['Fresh'], 'the playlist is in the device store: ' + JSON.stringify(await stored()));
  assert.ok((await onCard()).length > 0, 'and the card shows it');

  assert.deepEqual(errors, []);
  console.log('PASS a refused Create leaves no playlist row, and the card matches a reload');
}).catch(e => { console.error(e); process.exitCode = 1; });

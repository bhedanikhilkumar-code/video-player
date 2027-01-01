// Round 14083 (w19): clearing the download history asks first, because its undo does not survive a reload.
// Measured before this round: Clear emptied three download-history rows on the click with no question; the undo it offers
// works in the session, but clear, reload, and the history is empty with Alt+Z doing nothing.
const R = __dirname + '/';
const assert = require('node:assert/strict');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const seed = async () => {
    await boot();
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      const rows = [
        { url: 'https://youtu.be/aaaaaaaaaaa', kind: 'mp4', t: Date.now() - 3000, title: 'One' },
        { url: 'https://youtu.be/bbbbbbbbbbb', kind: 'mp4', t: Date.now() - 2000, title: 'Two' },
        { url: 'https://youtu.be/ccccccccccc', kind: 'mp3', t: Date.now() - 1000, title: 'Three' },
      ];
      localStorage.setItem('vp-dl-hist', JSON.stringify(rows));
    });
    await boot();
    await p.waitForTimeout(900);
  };
  const rows = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-dl-hist') || '[]')).length; } catch (e) { return -1; } });
  const ask = () => p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const box = [...document.querySelectorAll('dialog,[role=dialog],.sheet,.modal,[class*=confirm],#vpAskBg')].filter(vis)[0];
    return box ? box.textContent.trim().slice(0, 120) : null;
  });
  const press = (label) => p.evaluate((lbl) => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const box = [...document.querySelectorAll('dialog,[role=dialog],.sheet,.modal,[class*=confirm],#vpAskBg')].filter(vis)[0];
    if (!box) return 'no box';
    const b = [...box.querySelectorAll('button')].filter(vis).find((x) => new RegExp('^' + lbl + '$', 'i').test((x.textContent || '').trim()));
    if (!b) return 'no ' + lbl;
    b.click(); return 'pressed ' + lbl;
  }, label);
  // The toast advertises the keyboard shortcut, so the guard uses it: the undo is
  // a chip inside a toast that expires, and a click that races the toast is not
  // the path a person takes. Presence is polled on its own, 200 ms up to 3 s.
  const undoOffered = async () => {
    for (let i = 0; i < 15; i += 1) {
      const seen = await p.evaluate(() => {
        const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
        return [...document.querySelectorAll('[class*=toast],[class*=vp-drain],.chip,button,a')].filter(vis)
          .some((x) => /undo/i.test(x.textContent || ''));
      });
      if (seen) return true;
      await p.waitForTimeout(200);
    }
    return false;
  };
  const undoViaKey = async () => {
    await p.keyboard.press('Alt+KeyZ');
    await p.waitForTimeout(300);
  };

  await seed();
  assert.equal(await rows(), 3, 'three download-history rows before the clear');

  await p.evaluate(() => { const b = document.getElementById('dlHistClear'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(700);
  const asked = await ask();
  assert.ok(asked, 'clearing the download history asks first: ' + JSON.stringify(asked));
  assert.ok(/download history/i.test(asked), 'and it names the list: ' + asked);
  await press('cancel');
  await p.waitForTimeout(600);
  assert.equal(await rows(), 3, 'Cancel leaves the history as it was');

  await p.evaluate(() => { const b = document.getElementById('dlHistClear'); if (b) b.click(); });
  await p.waitForTimeout(600);
  await press('clear');
  await p.waitForTimeout(900);
  assert.equal(await rows(), 0, 'confirming clears it');
  const undoOfferedNow = await undoOffered();
  assert.ok(undoOfferedNow, 'the undo is still offered after a confirmed clear');
  await undoViaKey();
  await p.waitForTimeout(1200);
  assert.equal(await rows(), 3, 'and it puts the three rows back');

  // the question is the safety, so it is still there after a reload - the undo is not
  await seed();
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = document.getElementById('dlHistClear'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const afterReload = await ask();
  assert.ok(afterReload, 'the question is asked after a reload too: ' + JSON.stringify(afterReload));
  await press('cancel');
  await p.waitForTimeout(600);
  assert.equal(await rows(), 3, 'and Cancel still leaves the history alone after a reload');

  console.log('PASS clear-dlhist asked=' + JSON.stringify(asked) + ' afterReload=' + JSON.stringify(afterReload));
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });

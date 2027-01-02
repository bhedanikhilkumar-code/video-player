// Round 9781 (w2): the "Dust off favourites" card had no status line at all, and the one thing it could say - a refusal,
// "The queue is full at 50 videos. Remove some first." - went to a toast that faded. It is the one card the rule Main set
// flags: a card that can speak through a toast must own a line the check can see.
//
// The test fills the queue to its cap, asks the card to queue its picks, and reads the line. The queue length is read
// beside it, so a card that said "the queue is full" while the queue had room would fail.
const assert = require('node:assert/strict');

const mk = (k, t, d) => ({ id: ('f' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: d, ts: Date.now() - k * 60000 });

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, {
    queue: Array.from({ length: 50 }, (_, i) => ({ id: ('q' + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: 'queued ' + i })),
    hist: [],
    favs: [mk(1, 'first favourite', 100), mk(2, 'second favourite', 120)],
    later: [],
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const c = document.getElementById('dustCard'); if (c && !c.open) c.open = true; });
  await p.waitForTimeout(400);

  const line = () => p.evaluate(() => {
    const e = document.getElementById('dustMsg');
    return e ? { text: (e.textContent || '').replace(/\s+/g, ' ').trim(), hidden: !!e.hidden } : null;
  });
  const queueLength = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}') || {}).queue.length; } catch (e) { return -1; } });

  assert.notEqual(await line(), null, 'the card owns a line the check can see');
  assert.deepEqual(await line(), { text: '', hidden: true }, 'and it says nothing before anything is asked of it');
  assert.equal(await queueLength(), 50, 'the queue is at its cap, which is what the refusal is about');

  const clicked = await p.evaluate(() => {
    const b = document.getElementById('dustAll');
    if (!b || b.hidden) return false;
    b.click();
    return true;
  });
  assert.equal(clicked, true, 'the card offers to queue its picks');
  await p.waitForTimeout(600);
  assert.deepEqual(await line(), { text: 'The queue is full at 50 videos. Remove some first.', hidden: false }, 'a full queue is said in the card, not in a toast');
  assert.equal(await queueLength(), 50, 'and nothing was added');

  assert.deepEqual(errors, []);
  console.log('PASS the dust card answers in its own line');
}).catch((e) => { console.error(e); process.exitCode = 1; });

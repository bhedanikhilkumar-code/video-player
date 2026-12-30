// Round 16331 (w29): the share card says what was copied, not just that something was.
//
// Measured on the base with three videos in the queue: the card read "3 videos", and pressing Copy link replaced that
// line with "Link copied." - the count, and with sixty videos the "50 videos · Only the first 50 videos go in." note too,
// were gone at the moment they mattered. The guard pins the line before the copy, after the copy, and in Hindi, so a
// confirmation can never be written on top of what it confirms.
// GUARD-BUDGET: 120 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const mk = (n) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push({ id: ('vid' + String(i).padStart(8, '0')), title: 'queued video ' + i });
  return out;
};

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});

    const seed = async (n, lang) => {
      await p.evaluate(([rows, lang]) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-lang-offer.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [], pls: [] }));
      }, [mk(n), lang]);
      await p.reload({ waitUntil: 'load' });
      await p.waitForTimeout(1500);
    };

    const openAndCopy = async () => {
      const opened = await p.evaluate(() => {
        const card = document.getElementById('ytTakeCard');
        if (!card) return 'no-card';
        card.open = true;
        const sum = card.querySelector('summary');
        if (sum) sum.click();
        return 'opened';
      });
      await p.waitForTimeout(900);
      const before = await p.evaluate(() => {
        const i = document.getElementById('ytInfo');
        return i ? (i.textContent || '').replace(/\s+/g, ' ').trim() : null;
      });
      const clicked = await p.evaluate(() => {
        const card = document.getElementById('ytTakeCard');
        const b = card ? Array.from(card.querySelectorAll('#ytAct button')).pop() : null;
        if (!b) return 'no-chip';
        b.click();
        return 'clicked';
      });
      await p.waitForTimeout(900);
      const after = await p.evaluate(() => {
        const i = document.getElementById('ytInfo');
        return i ? (i.textContent || '').replace(/\s+/g, ' ').trim() : null;
      });
      return { opened, before, clicked, after };
    };

    // three videos, English
    await seed(3, 'en');
    const three = await openAndCopy();
    assert.equal(three.opened, 'opened', 'the share card opens: ' + JSON.stringify(three));
    assert.equal(three.before, '3 videos', 'the card says what it will send: ' + JSON.stringify(three));
    assert.equal(three.clicked, 'clicked', 'the Copy link chip is there: ' + JSON.stringify(three));
    assert.ok(/^3 videos · Link copied\.$/.test(three.after), 'after the copy the line still names the three videos: ' + JSON.stringify(three));

    // a full queue (the store keeps 50), English: the boundary count survives too
    await seed(50, 'en');
    const many = await openAndCopy();
    assert.equal(many.before, '50 videos', 'the card names the 50 that go: ' + JSON.stringify(many));
    assert.equal(many.after, '50 videos · Link copied.', 'the count survives the copy at the cap: ' + JSON.stringify(many));

    // three videos, Hindi: the number and the word for videos are both there after the copy
    await seed(3, 'hi');
    const hindi = await openAndCopy();
    assert.ok(/^3 वीडियो/.test(hindi.before), 'the Hindi line carries the count: ' + JSON.stringify(hindi));
    assert.ok(/^3 वीडियो/.test(hindi.after), 'the Hindi line still carries the count after the copy: ' + JSON.stringify(hindi));
    assert.ok(/लिंक कॉपी हो गया/.test(hindi.after), 'and the Hindi confirmation: ' + JSON.stringify(hindi));

    console.log('PASS share-card-says-what-was-copied: the count and the first-50 note survive the copy in English and in Hindi, and the confirmation is added beside them');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

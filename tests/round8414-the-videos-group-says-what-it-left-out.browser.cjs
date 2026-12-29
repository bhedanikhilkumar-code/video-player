// The "Your videos" group shows at most six matches and the slice said nothing about the rest, so a person
// whose video was the seventh match saw five others and no word that theirs had matched too. The group
// caption now says how many matched and where the rest are.
// Round 8414.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const seed = async (titles) => {
    const hist = titles.map((t, i) => ({ id: 'vid' + String(i + 1).padStart(8, '0'), title: t, t: i + 1 }));
    await p.evaluate((h) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: h, favs: [], later: [], queue: [] }));
    }, hist);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
    await p.locator('#palBtn').click();
    await p.locator('#vpPalIn').waitFor({ state: 'visible' });
    await p.waitForTimeout(300);
  };
  const look = async (q) => {
    await p.fill('#vpPalIn', q);
    await p.waitForTimeout(450);
    return p.evaluate(() => {
      const g = [...document.querySelectorAll('#vpPalList [role="group"]')].find((x) => x.getAttribute('aria-label') === 'Your videos');
      const cap = g ? g.querySelector('.vp-pal-grp') : null;
      const sub = cap ? cap.querySelector('.vp-pal-grpsub') : null;
      return {
        rows: g ? [...g.querySelectorAll('.vp-pal-item')].map((d) => (d.textContent || '').trim()) : [],
        sub: sub ? sub.textContent.trim() : null,
        live: (document.getElementById('vpPalLive') || {}).textContent || '',
      };
    });
  };
  const close = async () => { await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.close(); }); await p.waitForTimeout(150); };

  // 1. Eight matches, six shown: the group says so, and says where the rest are.
  await seed(['Kitchen one', 'Kitchen two', 'Kitchen three', 'Kitchen four', 'Kitchen five', 'Kitchen six', 'Kitchen seven', 'Kitchen eight']);
  const many = await look('kitchen');
  assert.equal(many.rows.length, 6, 'six rows are shown (' + many.rows.length + ')');
  assert.equal(many.sub, '6 of 8 match - the rest are in the library.', 'and the caption says how many matched (' + many.sub + ')');
  assert.equal(many.rows.length, 6, 'the seventh match is not silently pretending to be there (' + JSON.stringify(many.rows) + ')');
  await close();

  // 2. Two matches: nothing was left out, so nothing is said.
  await seed(['Kitchen one', 'Garden two']);
  const few = await look('kitchen');
  assert.equal(few.rows.length, 1, 'one row matches (' + few.rows.length + ')');
  assert.equal(few.sub, null, 'and no "left out" line appears when nothing was (' + few.sub + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the videos group says how many matched when it cannot show them all');
}).catch((e) => { console.error(e); process.exitCode = 1; });

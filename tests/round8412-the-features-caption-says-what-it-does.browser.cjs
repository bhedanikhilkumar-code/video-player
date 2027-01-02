// 236 of the feature rows read like commands ("Rename a video") but every one of them only takes you to
// the control. Rewording 236 translated labels to say so costs more than it buys; the group caption says
// it once, in the three languages the page already speaks.
// Round 8412.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const SENTENCE = 'Takes you to the control.';
  const boot = async (lang) => {
    await p.evaluate((l) => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l })), lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(650);
    await p.locator('#palBtn').click();
    await p.locator('#vpPalIn').waitFor({ state: 'visible' });
    await p.waitForTimeout(350);
  };
  const caps = () => p.evaluate(() => [...document.querySelectorAll('#vpPalList .vp-pal-grp')].map((g) => ({
    text: g.textContent.trim(),
    label: g.firstChild ? g.firstChild.textContent.trim() : '',
    sub: g.querySelector('.vp-pal-grpsub') ? g.querySelector('.vp-pal-grpsub').textContent.trim() : null,
    h: Math.round(g.getBoundingClientRect().height),
  })));

  // 1. The Features caption carries the sentence; no other caption does.
  await boot('en');
  let c = await caps();
  const feat = c.find((x) => x.label === 'Features');
  assert.ok(feat, 'the Features caption is there (' + JSON.stringify(c.map((x) => x.label)) + ')');
  assert.equal(feat.sub, SENTENCE, 'and it says what a row in the group does (' + feat.sub + ')');
  for (const other of c.filter((x) => x.label !== 'Features')) {
    assert.equal(other.sub, null, 'the ' + other.label + ' caption stays a plain label (' + other.sub + ')');
  }

  // 2. It is translated, not English in every language.
  for (const lang of ['hi', 'gu']) {
    await boot(lang);
    const cc = await caps();
    // Round 8990: this read the last caption, which was the Features one only while Features happened to be
    // the last group. Round 9215 added the Cards group of page headings, and in Hindi that group now sits
    // after Features, so the position found a caption with no sentence and the pin went red on main while
    // the app was doing exactly what it should. The caption is found by its own name now.
    const featName = await p.evaluate(() => window.T('Features'));
    const f = cc.find((x) => x.label === featName);
    assert.ok(f, lang + ': the Features caption is in the list (' + JSON.stringify(cc.map((x) => x.label)) + ')');
    const sub = f.sub || '';
    assert.ok(sub.length > 0, lang + ': the caption carries a sentence (' + JSON.stringify(cc.map((x) => x.sub)) + ')');
    assert.notEqual(sub, SENTENCE, lang + ': and it is in the page\'s language, not English (' + sub + ')');
    assert.equal(sub, await p.evaluate(() => window.T('Takes you to the control.')), lang + ': it is the translated string (' + sub + ')');
  }

  // 3. At the narrowest width the palette is used at, the line does not crowd the list: the caption grows
  //    by two lines at most, and the group's first row is still fully visible once the caption is in view.
  await boot('en');
  await p.evaluate(() => { const ov = document.getElementById('vpPal'); ov.style.width = '160px'; ov.style.maxWidth = '160px'; });
  await p.waitForTimeout(250);
  const narrow = await p.evaluate(() => {
    const list = document.getElementById('vpPalList');
    const feat = [...document.querySelectorAll('#vpPalList .vp-pal-grp')].find((g) => (g.firstChild ? g.firstChild.textContent.trim() : '') === 'Features');
    const grp = [...document.querySelectorAll('#vpPalList [role="group"]')].find((g) => g.getAttribute('aria-label') === 'Features');
    feat.scrollIntoView({ block: 'start' });
    const row = grp.querySelector('.vp-pal-item');
    const lr = list.getBoundingClientRect(), rr = row.getBoundingClientRect(), fr = feat.getBoundingClientRect();
    return { capH: Math.round(fr.height), rowTop: Math.round(rr.top - lr.top), rowBottom: Math.round(rr.bottom - lr.top), listH: Math.round(lr.height) };
  });
  assert.ok(narrow.capH <= 60, 'the caption stays two lines of sentence at 160px (' + narrow.capH + 'px)');
  assert.ok(narrow.rowTop >= 0 && narrow.rowBottom <= narrow.listH,
    'and the first row of the group is still fully visible below it (' + JSON.stringify(narrow) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Features caption says what a row in it does, in every language, without crowding the list');
}).catch((e) => { console.error(e); process.exitCode = 1; });

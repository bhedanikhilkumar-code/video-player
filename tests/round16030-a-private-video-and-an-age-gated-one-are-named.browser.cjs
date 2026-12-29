// GUARD-BUDGET: 75 s - one boot, three lookups answered by the server's own codes: private, age-restricted, and one the
// extractor did not name.
// Round 16030 (downloader): a private video and an age-restricted one are named as what they are.
//
// Measured 2026-12-29: both arrived as extract_failed, whose sentence names both causes ("the link may be private, or the site
// may block the free server") - so on a private link the site was wrongly blamed, and on an age-gated one the link was. The
// server now answers private_video and age_restricted from the extractor's own words, and the card names that cause. A failure
// the extractor does not name keeps today's sentence, and that is the control: it must not change.
//
// Mutation: drop the two new rows from the card's ERR table and both cases fall back to "Something went wrong. Please try again."
const assert = require('node:assert/strict');

const PRIVATE = 'This video is private, so the free server cannot download it. Ask the owner for access, or try another link.';
const AGE = 'This video is age-restricted, and the free server cannot sign in, so it cannot download it. Try another link.';
const UNKNOWN = 'Could not get a video from this link. The link may be private, or the site may block the free server - try another link.';

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  let answer = { code: 'private_video', message: 'This video is private, so the free server cannot download it.' };
  await p.route(API + '/**', route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (url.endsWith('/tasks') && method === 'POST') {
      return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: answer }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  const look = async (a, want) => {
    answer = a;
    await p.evaluate(() => { const e = document.getElementById('dlError'); if (e) e.textContent = ''; });
    await p.locator('#dlUrl').fill('https://fixture.example/clip');
    await p.locator('#dlInfoBtn').click();
    await p.waitForFunction((said) => ((document.getElementById('dlError') || {}).textContent || '').indexOf(said) >= 0,
      want, { timeout: 15000 }).catch(() => {});
    const err = await p.evaluate(() => ((document.getElementById('dlError') || {}).textContent || '').trim());
    console.log(a.code + ' -> ' + JSON.stringify(err));
    return err;
  };

  assert.equal(await look({ code: 'private_video', message: 'This video is private.' }, PRIVATE), PRIVATE,
    'a private video is called private, and the site is not blamed for it');
  assert.equal(await look({ code: 'age_restricted', message: 'This video is age-restricted.' }, AGE), AGE,
    'an age-gated video is called age-restricted, and the link is not called private');
  // the control: a failure the extractor does not name keeps the sentence it has today
  assert.equal(await look({ code: 'extract_failed', message: 'The media request failed.' }, UNKNOWN), UNKNOWN,
    'a failure nobody named keeps the honest both-causes sentence');
  console.log('PASS private, age-restricted and unnamed each say what they are');
}).catch(error => { console.error(error); process.exitCode = 1; });

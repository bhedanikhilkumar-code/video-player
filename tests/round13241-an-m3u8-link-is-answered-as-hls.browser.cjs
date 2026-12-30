// Round 13241 (core lane): an .m3u8 address is answered as an HLS stream, not blamed on the site.
//
// The local card's Play a direct link row hands any http address to the video element. An .m3u8 address is an HLS playlist:
// Safari and iOS play it, Chrome and Firefox have no HLS engine, and the row then said "This link would not play here - the
// site may not allow playing on other pages" - blaming the host for a gap in the browser. Measured here: a browser that says
// outright it cannot play the type is refused before anything is handed over, and an HLS source that fails to load gets the
// HLS sentence rather than the site one. A plain .mp4 link keeps the old sentence.
//
// canPlayType is not trusted beyond the empty answer: headless Chrome 159 answers "maybe" for
// application/vnd.apple.mpegurl while having no HLS engine at all, which is why the element's own error is the other half.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const HLS = 'https://example.test/stream.m3u8';
const SITE = 'This link would not play here - the site may not allow playing on other pages. Try the Downloader below instead.';
const REFUSAL = 'This browser cannot play .m3u8 (HLS) streams. Safari and iOS can play them; Chrome and Firefox cannot without an HLS engine this app does not include.';

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.waitForSelector('#lpLinkIn303', { timeout: 30000 });

  const play = async (url) => {
    await p.evaluate((u) => {
      const i = document.getElementById('lpLinkIn303');
      i.value = u; i.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('lpLinkGo303').click();
    }, url);
  };
  const row = () => p.evaluate(() => ({
    msg: document.getElementById('lpLinkMsg303').textContent,
    src: document.getElementById('lpVideo').getAttribute('src') || '',
  }));

  // 1. a browser that answers nothing to the HLS type: refused before anything reaches the element.
  await p.evaluate(() => { document.getElementById('lpVideo').canPlayType = function () { return ''; }; });
  await play(HLS);
  await p.waitForTimeout(600);
  const refused = await row();
  assert.equal(refused.msg, REFUSAL, 'the row names the real reason: ' + JSON.stringify(refused.msg));
  assert.equal(refused.src, '', 'and nothing was handed to the element: ' + JSON.stringify(refused.src));

  // 2. this browser as it is ("maybe" and no engine): the address is handed over, the element fails, and the row still
  //    names HLS rather than blaming the site.
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); delete v.canPlayType; });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.waitForSelector('#lpLinkIn303', { timeout: 30000 });
  await play(HLS);
  await p.waitForTimeout(3000);
  const failed = await row();
  assert.equal(failed.msg, REFUSAL, 'an HLS source that fails is named as HLS, not as the site: ' + JSON.stringify(failed.msg));
  assert.ok(failed.src.indexOf(HLS) === 0, 'and it was handed to the element first: ' + JSON.stringify(failed.src));

  // 3. a plain media link keeps the old sentence.
  await play('https://example.test/clip.mp4');
  await p.waitForTimeout(3000);
  const plain = await row();
  assert.equal(plain.msg, SITE, 'a .mp4 link that fails still gets the site sentence: ' + JSON.stringify(plain.msg));

  console.log('PASS an .m3u8 link is refused where the browser says it cannot play HLS, and named as HLS where it fails to');
}).catch((e) => { console.error(e); process.exitCode = 1; });

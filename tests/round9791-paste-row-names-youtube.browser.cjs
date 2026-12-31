// Round 9791 (w2): the sheet promised "a video link" for a paste that only takes YouTube links.
//
// Round 9789 made the paste path say what happened: a link the player cannot use now answers "That is not a YouTube link.
// The Downloader below can save videos from other sites." The sheet's own row still promised the wider thing -
// "<b>Ctrl+V</b>: paste a video link anywhere on the page" - so the app's help offered a gesture it refuses, and the
// refusal it now gives contradicts the sheet one card apart. The player parses youtube.com, youtu.be and
// youtube-nocookie.com and nothing else (`parseVideoId`), so the sheet row has to say YouTube, in all three languages.
const test = require('./round538-harness.cjs');

test(async ({ p, origin }) => {
  const read = async () => (await p.locator('#sc13').textContent()).replace(/\s+/g, ' ').trim();
  const boot = async () => {
    await p.goto(origin + '/?cb=9791', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  };
  const setLang = async (lang) => {
    await p.evaluate((l) => {
      const raw = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      raw.lang = l;
      raw.langPick360 = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(raw));
    }, lang);
    await boot();
  };

  await boot();
  const en = await read();
  const seen = { en };
  for (const l of ['hi', 'gu']) {
    await setLang(l);
    seen[l] = await read();
  }
  if (process.env.VP_SC_REPORT) console.log('SC13 ' + JSON.stringify(seen, null, 1));

  // the promise the handler keeps: YouTube only, and the row must say so.
  if (!/YouTube/.test(en)) {
    throw new Error('the Ctrl+V row still promises a video link of any kind: ' + JSON.stringify(en));
  }
  for (const l of ['hi', 'gu']) {
    if (!/YouTube/.test(seen[l])) {
      throw new Error('the Ctrl+V row does not name YouTube in ' + l + ': ' + JSON.stringify(seen[l]));
    }
    // and it must be translated, not left in English.
    if (/paste a video link|on the page/i.test(seen[l])) {
      throw new Error('the Ctrl+V row is still English in ' + l + ': ' + JSON.stringify(seen[l]));
    }
  }
  console.log('PASS the Ctrl+V row promises what the paste handler takes, in three languages');
});

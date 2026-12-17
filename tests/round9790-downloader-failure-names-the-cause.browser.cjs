// Round 9790 (w2): the downloader told a person their public link was not public.
//
// Measured against the real free server (vp-downloader.onrender.com), 2026-12-16:
//   TikTok      https://www.tiktok.com/@scout2015/video/6718335390845095173  -> done, 11 formats
//   SoundCloud  https://soundcloud.com/forss/flickermood                     -> done, 2 formats
//   TED         https://www.ted.com/talks/bill_gates_the_next_outbreak_we_re_not_ready -> done, 14 formats
//   Streamable  https://streamable.com/moo                                   -> done, 1 format
//   Vimeo       https://vimeo.com/76979871                                   -> error extract_failed
//   Vimeo       https://vimeo.com/999999999 (does not exist)                 -> error extract_failed
//
// So the four sites the panel names as examples do work, and a public Vimeo link fails with the same code as a link that
// is not there at all. The app maps that one code to "Could not get a video from this link. The link must be public." -
// a cause it cannot know, and a false one for the public Vimeo link: Vimeo blocks the free server, which the panel's own
// hint and FAQ already say ("Some sites (such as Vimeo and Facebook) block free servers"). A person is told to make a
// public link public.
//
// The server's own message for that code is "The media request failed. Try another supported link." This test stubs the
// two responses that measurement observed and asserts the sentence the app shows names both possible causes instead of
// asserting one, and that the same failure in Hindi is not left in English.
const test = require('./round538-harness.cjs');

test(async ({ p, origin }) => {
  const API = 'https://vp-downloader.onrender.com';
  const VIMEO = 'https://vimeo.com/76979871';

  const stub = async () => {
    await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
    await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't9790' }) }));
    await p.route(API + '/tasks/t9790', (r) => r.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'error', error: { code: 'extract_failed', message: 'The media request failed. Try another supported link.' } }),
    }));
  };

  const lookupFails = async () => {
    await p.locator('#dlUrl').fill(VIMEO);
    await p.locator('#dlInfoBtn').click();
    await p.waitForFunction(() => {
      const e = document.getElementById('dlError');
      return !!e && !e.hidden && e.textContent.trim().length > 0;
    }, null, { timeout: 30000 });
    return (await p.locator('#dlError').textContent()).trim();
  };

  await stub();
  const en = await lookupFails();
  if (process.env.VP_DL_REPORT) console.log('DL_ERROR_EN ' + JSON.stringify(en));

  // the false claim: a public Vimeo link was reported as not public.
  if (/must be public/i.test(en)) {
    throw new Error('the downloader still tells a person their public link is not public: ' + JSON.stringify(en));
  }
  // what it has to say instead: the two causes this code really covers, and what to do next.
  if (!/private/i.test(en) || !/block/i.test(en)) {
    throw new Error('the failure sentence names neither cause (a private link, a site that blocks the free server): ' + JSON.stringify(en));
  }
  if (!/another link/i.test(en)) {
    throw new Error('the failure sentence offers no next step: ' + JSON.stringify(en));
  }

  // the same failure in Hindi must not stay English.
  await p.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    raw.lang = 'hi';
    raw.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(raw));
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await stub();
  const hi = await lookupFails();
  if (process.env.VP_DL_REPORT) console.log('DL_ERROR_HI ' + JSON.stringify(hi));
  if (/[A-Za-z]{4,}/.test(hi.replace(/Vimeo|Facebook|YouTube/g, ''))) {
    throw new Error('the failure sentence is still English in Hindi: ' + JSON.stringify(hi));
  }

  console.log('PASS the downloader names both causes of a failed lookup, and says it in Hindi');
});

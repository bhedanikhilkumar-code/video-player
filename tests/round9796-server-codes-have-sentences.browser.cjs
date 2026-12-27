// Round 9796 (w2): a TED talk - a site this panel names as an example - came back as "Something went wrong."
//
// Measured against the real free server, 2026-12-16, running the actual download (not just the lookup):
//   tiktok      kind video  -> done, .mp4, video/mp4
//   soundcloud  kind video  -> done, .m4a
//   soundcloud  kind mp3    -> done, .mp3, audio/mpeg
//   ted         kind video  -> error `too_large` "Download exceeded the free server limit."
//   streamable  kind audio  -> done, .mp4
//   bad kind                -> 400 `bad_kind` "Invalid download kind."
//
// The app maps the server's error codes through its own ERR table and falls back to "Something went wrong. Please try
// again." for anything it does not know. `too_large` is not in that table, so the one thing a person can actually hit -
// a long video on a site the panel advertises - gets the sentence that says nothing. `bad_kind` is missing too; it is not
// reachable from the panel's own buttons, but a code the server sends with no sentence is the same gap.
//
// The stubs below are the two responses the measurement observed. The real server is a free box that sleeps, so this is
// pinned as a stub on purpose; the measurement is in the lane note.
const test = require('./round538-harness.cjs');

test(async ({ p }) => {
  const API = 'https://vp-downloader.onrender.com';
  const GENERIC = 'Something went wrong. Please try again.';

  const stubInfoError = async (body) => {
    await p.unrouteAll({ behavior: 'ignoreErrors' });
    await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
    await p.route(API + '/tasks', (r) => r.fulfill({ status: body.status, contentType: 'application/json', body: JSON.stringify(body.json) }));
  };
  const readError = async () => {
    await p.locator('#dlUrl').fill('https://www.ted.com/talks/bill_gates_the_next_outbreak_we_re_not_ready');
    await p.locator('#dlInfoBtn').click();
    await p.waitForFunction(() => {
      const e = document.getElementById('dlError');
      return !!e && !e.hidden && e.textContent.trim().length > 0;
    }, null, { timeout: 30000 });
    const t = (await p.locator('#dlError').textContent()).trim();
    // Round 15336 (downloader lane): this reset cleared the line by hiding it as well as emptying it, and showErr never
    // sets hidden - the app writes the next sentence into an element the guard itself had hidden, so the second case
    // waited thirty seconds for a line that was there all along (measured: the first case answers 'That video is too
    // large for the free server. Try a shorter video.' and the second never gets past this). A guard clears the words
    // and leaves the app's own visibility alone.
    await p.evaluate(() => { const e = document.getElementById('dlError'); e.textContent = ''; });
    return t;
  };

  // the reachable one: a download the free server refuses for its size.
  await stubInfoError({ status: 200, json: { id: 't9796a' } });
  await p.route(API + '/tasks/t9796a', (r) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ status: 'error', error: { code: 'too_large', message: 'Download exceeded the free server limit.' } }),
  }));
  const tooLarge = await readError();
  if (process.env.VP_DL_REPORT) console.log('TOO_LARGE ' + JSON.stringify(tooLarge));

  // the same gap one code over.
  await stubInfoError({ status: 400, json: { error: { code: 'bad_kind', message: 'Invalid download kind.' } } });
  const badKind = await readError();
  if (process.env.VP_DL_REPORT) console.log('BAD_KIND ' + JSON.stringify(badKind));

  if (tooLarge === GENERIC || tooLarge === '') {
    throw new Error('a download the free server refused for its size says only that something went wrong: ' + JSON.stringify(tooLarge));
  }
  if (!/large|size|limit/i.test(tooLarge)) {
    throw new Error('the too_large sentence does not name the size limit: ' + JSON.stringify(tooLarge));
  }
  if (!/shorter|trim|From|part|MP3/i.test(tooLarge)) {
    throw new Error('the too_large sentence offers no next step: ' + JSON.stringify(tooLarge));
  }
  if (badKind === GENERIC || badKind === '') {
    throw new Error('a code the server sends has no sentence of its own: ' + JSON.stringify(badKind));
  }

  console.log('PASS every code the real server was measured sending has a sentence of its own');
});

// Round 11934 (w2): a task the free server no longer has was reported as a broken connection.
//
// Measured against the live server, 2026-12-18: GET /tasks/5faebb590b484ac2ba8c5cbedd1bfe19 (a task it finished earlier
// tonight) answers
//   HTTP/2 404, content-type: text/html; charset=utf-8, body "<!doctype html><html lang=en><title>404 Not Found</title>"
// so the app's r.json() threw a SyntaxError with no code. The poll loop counted that as a dropped connection, asked the
// same dead id ten more times, and then said "Could not reach the server. Check your connection or try again in a minute
// (the free server may be asleep)." The connection was working the whole time and the task was not coming back.
//
// This guard stubs exactly what the server answered and holds both halves: the person is told the server no longer has
// the task, and the app stops asking. Red on the build before this round: 11 GETs to the dead id and the connection line.
const test = require('./round538-harness.cjs');

test(async ({ p }) => {
  const API = 'https://vp-downloader.onrender.com';
  const LINK = 'https://soundcloud.com/forss/flickermood';

  let gets = 0;
  const stub = async () => {
    gets = 0;
    await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
    await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't11934' }) }));
    await p.route(API + '/tasks/t11934', (r) => {
      gets++;
      return r.fulfill({
        status: 404,
        contentType: 'text/html; charset=utf-8',
        body: '<!doctype html>\n<html lang=en>\n<title>404 Not Found</title>\n<h1>Not Found</h1>\n',
      });
    });
  };

  const lookup = async () => {
    await p.locator('#dlUrl').fill(LINK);
    await p.locator('#dlInfoBtn').click();
    await p.waitForFunction(() => {
      const e = document.getElementById('dlError');
      return !!e && !e.hidden && e.textContent.trim().length > 0;
    }, null, { timeout: 90000 });
    return (await p.locator('#dlError').textContent()).trim();
  };

  await stub();
  const en = await lookup();
  if (process.env.VP_DL_REPORT) console.log('DL_LOST_EN ' + JSON.stringify(en) + ' gets=' + gets);

  if (/check your connection/i.test(en)) {
    throw new Error('a 404 for a task the server no longer holds is still reported as a connection problem: ' + JSON.stringify(en));
  }
  if (!/restarted|no longer has/i.test(en)) {
    throw new Error('the sentence does not say the server no longer has the task: ' + JSON.stringify(en));
  }
  if (!/again/i.test(en)) {
    throw new Error('the sentence offers no next step: ' + JSON.stringify(en));
  }
  if (gets > 2) {
    throw new Error('the app kept asking for a task the server said it does not have: ' + gets + ' GETs');
  }

  // the same state in Hindi must not stay English.
  await p.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    raw.lang = 'hi';
    raw.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(raw));
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await stub();
  const hi = await lookup();
  if (process.env.VP_DL_REPORT) console.log('DL_LOST_HI ' + JSON.stringify(hi) + ' gets=' + gets);
  if (/[A-Za-z]{4,}/.test(hi.replace(/SoundCloud|YouTube|Vimeo|Facebook|TikTok|TED|Streamable/g, ''))) {
    throw new Error('the lost-task sentence is still English in Hindi: ' + JSON.stringify(hi));
  }

  console.log('PASS a task the free server no longer has is named, not blamed on the connection, and is not re-asked');
});

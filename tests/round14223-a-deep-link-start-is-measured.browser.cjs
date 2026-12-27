// Round 14223 (w29): the stub player ignored the start= the app puts in its embed address, so every "opens at 0:05"
// claim was unmeasurable on this box.
//
// Measured on the base (14185) at 390x780: opening ?v=dQw4w9WgXcQ&from=90 and sampling the app's own clock for fifteen
// seconds read 0:09, 0:12, 0:14, 0:17, 0:19, 0:22 - the video played from the beginning. The app was not at fault: it puts
// the moment in the embed address (app-1: "if (startSec != null) clip += \"&start=\" + startSec"), and the stub player
// reads no address at all, so it answered 0 however the page asked. A guard written on that answer would have reported a
// defect in the app that does not exist.
//
// Two phases, read on the app's own clock (#timeLabel), which is the number a person watches:
//   deep link   ?from=90 opens at 1:30, because the stub now starts at the start= in its address
//   plain open  the same page with no from= opens at the beginning, so the first phase is not the stub always starting late
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  const open = async (url) => {
    const c2 = await c.browser().newContext({ serviceWorkers: 'block' });
    // the catch-all goes FIRST: playwright matches routes in reverse registration order, so a catch-all registered last
    // aborts the stub's own youtube requests and the player never mounts at all
    await c2.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await c2.route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: stub.HTML }));
    await c2.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: stub.HTML }));
    const p2 = await c2.newPage();
    await p2.goto(url, { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p2.waitForTimeout(3000);
    const got = await p2.evaluate(() => {
      const label = (document.getElementById('timeLabel') || {}).textContent || '';
      const m = /(\d+):(\d\d) \/ (\d+):(\d\d)/.exec(label);
      return { label, seconds: m ? Number(m[1]) * 60 + Number(m[2]) : null, duration: m ? Number(m[3]) * 60 + Number(m[4]) : null };
    });
    await c2.close();
    return got;
  };

  await boot();
  const plain = await open(origin + '/?v=dQw4w9WgXcQ');
  console.log('plain  ' + JSON.stringify(plain));
  assert.ok(plain.seconds !== null && plain.duration > 60, 'the premise: the player mounted and reported a length, got ' + JSON.stringify(plain));
  assert.ok(plain.seconds < 20, 'the premise: a page opened with no from= starts at the beginning, got ' + JSON.stringify(plain));

  const deep = await open(origin + '/?v=dQw4w9WgXcQ&from=90');
  console.log('from=90 ' + JSON.stringify(deep));
  assert.ok(deep.seconds !== null, 'the player mounted on the deep link too, got ' + JSON.stringify(deep));
  assert.ok(deep.seconds >= 85 && deep.seconds <= 100, 'a ?from=90 link opens the video at 1:30, and the clock reads ' + deep.label);

  console.log('PASS a ?from=90 link opens at 1:30 on the app\'s own clock, and a plain open still starts at the beginning');
});

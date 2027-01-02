/* Round 9998 (w2): the download line said it was downloading while the free server was still asleep.

   The lookup path has said what it is doing since the six-second line was added: "Waking up the free server. This can
   take up to a minute, please wait.", and since Round 9707 that line expires at the minute it names. The download
   button never got either line. It sets "Downloading..." and a 3% bar the moment it is pressed, before the start
   request has been answered, and nothing in the path changes that sentence until the task id comes back.

   Measured with a start request that never answers, the way a sleeping server behaves: at 0 s, at 7 s and at 63 s the
   line read "Downloading..." with the bar at 3% and no spinner. A person who pressed Download on a cold server was
   told a download was running when nothing had been asked for yet, for as long as the server took.

   The download path now arms the same two lines the lookup path arms, from the same place, and clears them when real
   progress arrives: at six seconds the line says the server is being woken, at sixty it says the wait is longer than
   the minute it named, and the first progress report puts "Downloading... N%" back and keeps it there.

   What this test cannot see: how long the real server takes to wake, or whether the person reads the line. It drives
   the slowest case the card has - a start request that never answers - and then lets the task start, which is the case
   where the wake lines must get out of the way of the real progress line. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const held = { start: null };
  // Round 16934 (w29): the card's route comes from tests/fixtures/dl-route.cjs - it answers the downloader's /health
  // probe too, which a **/tasks**-only route left to a network the test box does not have.
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) { body = ''; }
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u === '/tasks/d1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 40 }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    // The download start: held until the test lets it through, so the card waits exactly as it does on a cold server.
    held.start = route;
  });
  await p.clock.install();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  const read = () => p.evaluate(() => ({
    line: document.getElementById('dlStatus').textContent.trim(),
    spin: !!document.querySelector('#dlStatus .dl-spin'),
  }));

  await p.locator('#dlVideoBtn').click();
  await p.clock.runFor(7000);
  const early = await read();
  assert.match(early.line, /up to a minute/, 'at about 7 seconds the download line should say the server is being woken, got: ' + early.line);
  assert.equal(early.spin, true, 'the waking line should carry the spinner, so the card reads as working');

  await p.clock.runFor(56000);
  const late = await read();
  assert.ok(!/up to a minute/.test(late.line), 'at about 63 seconds the download line still promises a minute: ' + late.line);
  assert.match(late.line, /taking longer than a minute/, 'the line after the minute should say the wait is longer, got: ' + late.line);

  // The server answers, the task starts and reports progress: the wake lines must give the line back and stay away.
  assert.ok(held.start, 'the download start request should have been made');
  await held.start.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
  // The task's first progress report arrives over the network, not on the page's clock, so this waits in Node's own
  // time for the line to change rather than assuming a fake-clock tick is enough: a loaded box answered the poll late
  // on one run of this guard and the read came back before the report did.
  const until = async (re, ms) => {
    const end = Date.now() + ms;
    let last = '';
    while (Date.now() < end) {
      last = (await read()).line;
      if (re.test(last)) return last;
      await new Promise(r => setTimeout(r, 200));
    }
    return last;
  };
  const movingLine = await until(/Downloading\.\.\. 40%/, 15000);
  assert.match(movingLine, /Downloading\.\.\. 40%/, 'real progress should put the download line back, got: ' + movingLine);
  await p.clock.runFor(70000);
  const settled = await read();
  assert.match(settled.line, /Downloading\.\.\. 40%/, 'the wake lines should not come back over a running download, got: ' + settled.line);

  assert.deepEqual(errors, []);
  console.log('PASS the download line says the server is being woken, and gives the line back when it is');
});

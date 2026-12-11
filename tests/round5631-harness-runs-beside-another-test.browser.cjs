// The browser harness served the app on one fixed port, 8538. Two test runs on the same
// machine therefore fought over it, and the second one died with EADDRINUSE before it had
// tested anything - a crash that reads exactly like a red suite, so a lane running beside
// another lane could report a failing build that had never run. The port is still taken
// when it is free; when another process already holds it, the harness asks the kernel for
// a free port and serves the app there.
// Round 5631.
const assert = require('node:assert/strict');
const net = require('node:net');

let ran = false;
async function withPortTaken() {
  if (ran) return;
  ran = true;
  await require('./round538-harness.cjs')(async ({ p, errors, boot, origin }) => {
    assert.ok(origin && !/localhost:8538$/.test(origin),
      'the harness served the app on a port of its own while another process held 8538 (' + origin + ')');
    await boot();
    assert.equal(await p.evaluate(() => !!document.getElementById('libSearch')), true,
      'the app booted on that port, so the test behind it really ran');
    assert.deepEqual(errors, []);
    console.log('PASS the browser harness runs while another process holds its usual port');
  });
}

// Occupy the port the way a second test run does. If something else already holds it, the
// condition this test needs is already true.
const blocker = net.createServer();
let started = false;
const go = () => { if (started) return; started = true; withPortTaken().then(() => blocker.close(), (e) => { console.error(e); process.exit(1); }); };
blocker.once('error', go);
blocker.listen(8538, go);

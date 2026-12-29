// The second browser harness - the one the queue sort tests run on - served the app on the
// fixed port 8443, the same way the main harness held 8538. Two runs on one machine fought
// over it and the second died with EADDRINUSE before it tested anything, which reads exactly
// like a red suite: the sort tests looked broken whenever another lane was running beside
// them. The port is still taken when it is free; when another process already holds it the
// harness asks the kernel for a free port and serves the app there.
// Round 5632.
const assert = require('node:assert/strict');
const net = require('node:net');

let ran = false;
async function withPortTaken() {
  if (ran) return;
  ran = true;
  await require('./round445-harness.cjs')(async ({ p, errors, boot, origin }) => {
    assert.ok(origin && !/localhost:8443$/.test(origin),
      'the sort harness served the app on a port of its own while another process held 8443 (' + origin + ')');
    await boot();
    assert.equal(await p.evaluate(() => !!document.getElementById('libSearch')), true,
      'the app booted on that port, so the sort tests behind it really ran');
    assert.deepEqual(errors, []);
    console.log('PASS the sort harness runs while another process holds its usual port');
  });
}

const blocker = net.createServer();
let started = false;
const go = () => { if (started) return; started = true; withPortTaken().then(() => blocker.close(), (e) => { console.error(e); process.exit(1); }); };
blocker.once('error', go);
blocker.listen(8443, go);

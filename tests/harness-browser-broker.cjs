// Worker 8 (round 14956): one browser per run, shared by the guards of that run.
//
// A guard here spends 1.16 s of its 12 s floor launching its own chrome (measured). This broker starts one browser and
// hands out its endpoint; every guard still opens its own context, so each test keeps a fresh page and clean storage -
// what is shared is the process, not the state. It exits on its own after five idle minutes so it cannot outlive the
// run that started it, and a guard that cannot reach it launches its own browser exactly as before.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const STATE = process.env.VP_HARNESS_BROKER || path.join(require('os').tmpdir(), 'vp-harness-broker-' + (process.getuid ? process.getuid() : 'u') + '.json');
const IDLE_MS = Number(process.env.VP_HARNESS_BROKER_IDLE_MS || 5 * 60 * 1000);
(async () => {
  const server = await chromium.launchServer({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  fs.writeFileSync(STATE, JSON.stringify({ wsEndpoint: server.wsEndpoint(), pid: process.pid, started: Date.now() }));
  // the guards touch STATE when they connect; this process must not, or it would keep its own idle timer alive forever
  setInterval(() => {
    let age = 0;
    try { age = Date.now() - fs.statSync(STATE).mtimeMs; } catch (e) { age = IDLE_MS; }
    if (age > IDLE_MS) { try { fs.unlinkSync(STATE); } catch (e) {} ; process.exit(0); }
  }, 30000);
  const stop = async () => { try { fs.unlinkSync(STATE); } catch (e) {} ; try { await server.close(); } catch (e) {} ; process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
})().catch(() => process.exit(1));

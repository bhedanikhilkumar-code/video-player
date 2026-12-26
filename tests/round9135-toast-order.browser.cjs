// Round 9135: the toast queue keeps its order, and a refusal is not queued behind a confirmation.
//
// Measured by hand tonight and sound, which is exactly why it needs a test: a surface measured once in a session is
// free to rot. The markers are made up here, so nothing in this file holds a copy of the app's words - what is asserted
// is the order, the takeover and the dwell.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const tag = 'q' + Date.now().toString(36);
  const R = 'refusal-' + tag, A1 = 'first-' + tag, A2 = 'second-' + tag, A3 = 'third-' + tag;

  const sample = async (fire, ms) => p.evaluate(async ({ fire, ms }) => {
    const t0 = performance.now();
    const log = [];
    let last = null;
    // The toast element is created on the first toast, so it is looked up on every read rather than held.
    const record = () => { const el = document.getElementById('vpToast'); const t = el ? (el.textContent || '').trim() : ''; if (t !== last) { log.push({ t: t, at: Math.round(performance.now() - t0) }); last = t; } };
    record();
    if (fire === 'refusalThenActions') {
      window.toastFail9064(fire && window.__r9135); window.toast(window.__a1_9135); window.toast(window.__a2_9135); window.toast(window.__a3_9135);
    } else if (fire === 'actionThenRefusal') {
      window.toast(window.__a1_9135); window.toastFail9064(window.__r9135);
    } else if (fire === 'refusalThenOne') {
      window.toastFail9064(window.__r9135); window.toast(window.__a1_9135);
    }
    while (performance.now() - t0 < ms) { record(); await new Promise((r) => setTimeout(r, 100)); }
    return log;
  }, { fire, ms });

  await p.evaluate(({ R, A1, A2, A3 }) => { window.__r9135 = R; window.__a1_9135 = A1; window.__a2_9135 = A2; window.__a3_9135 = A3; }, { R, A1, A2, A3 });

  // 1. A refusal, then three actions: the refusal takes the screen, then each action in the order it happened, and none
  //    is dropped.
  const seq = (await sample('refusalThenActions', 12000)).filter((e) => /-q/.test(e.t) || e.t === '');
  const texts = seq.map((e) => e.t).filter((t) => t);
  assert.deepEqual(texts, [R, A1, A2, A3], 'the queue keeps its order and drops nothing (' + JSON.stringify(seq) + ')');

  // 2. An action, then a refusal: the refusal takes the screen immediately rather than waiting behind the confirmation.
  const takeover = await sample('actionThenRefusal', 1200);
  const sawRefusal = takeover.find((e) => e.t === R);
  assert.ok(sawRefusal, 'a refusal arriving after an action shows at once (' + JSON.stringify(takeover) + ')');
  assert.ok(sawRefusal.at < 500, 'and it does not wait behind the action (' + JSON.stringify(takeover) + ')');

  // 3. A refusal, then one action: the action waits out the refusal's dwell and then shows - it is delayed, not lost.
  const dwell = await sample('refusalThenOne', 10000);
  const a1 = dwell.find((e) => e.t === A1);
  assert.ok(a1, 'an action that arrives during a refusal still shows (' + JSON.stringify(dwell) + ')');
  assert.ok(a1.at > 1000, 'it waits for the refusal to finish rather than replacing it (' + JSON.stringify(dwell) + ')');
  assert.ok(a1.at < 8000, 'and it is not swallowed by a queue that never drains (' + JSON.stringify(dwell) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS toast order: ' + JSON.stringify({ sequence: texts.length, takeoverAt: sawRefusal.at, actionAt: a1.at }));
}).catch((e) => { console.error(e); process.exitCode = 1; });

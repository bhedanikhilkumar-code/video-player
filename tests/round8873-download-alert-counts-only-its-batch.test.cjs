// Exercise the real sequential queue with deterministic per-row outcomes.
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const html = require('./page-source.cjs')();
// Round 13551 (w9-notes): the function moved into the bundle and lost its two-space indent, so this slice found
// nothing and the guard failed on its own scaffolding (start >= 0 && end > start && init) rather than on the queue.
const start = html.indexOf('function qNext() {');
const end = html.indexOf('  // Round 204 new: one chip retries', start);
const init = html.split('\n').find(l => l.startsWith('  var Q = [], qRun = false, qSeq = 0,'));
assert.ok(start >= 0 && end > start && init);
const jobs = [], alerts = [], snapshots = [];
const env = { $(){}, window:{__vpDlQDrained355(done, failed){alerts.push([done, failed]);}},
  qRender(){snapshots.push(Array.from(env.Q, item=>[item.id,item.status]));},
  runTask(body){return new Promise((resolve,reject)=>jobs.push({body,resolve,reject}));},
  histAdd(){}, ERR:{}, API:'/',
  // Round 8720: this fake DOM had no getElementById, and the slice of qNext it evaluates calls
  // document.getElementById("dl") on the line that decides whether to raise a toast. The test died with a bare
  // TypeError before one assertion ran, so CI counted a script that never said what it checked. The method returns
  // null here - the code guards it - and every other missing document member now throws with its own name, so the
  // next person reads what is absent instead of a stack inside the slice.
  document:new Proxy({body:{appendChild(){}},createElement(){return{click(){},remove(){}};},getElementById(){return null;},
    hidden:false,visibilityState:'visible'},
    {get(t,k){if(k in t) return t[k];
      return function(){throw new Error('the fake DOM in this test has no document.'+String(k)+'(); add it to the stub in round8873 before the slice uses it');};}}),
  // Round 9061 gave qNext a line-of-text helper for the alert it raises; the slice does not carry it, and
  // the assertions here are about which batch the alert counts, not about its wording.
  queueLine9061(){}, queueResult9061(){},
  // Round 13551 (w9-notes): the queue gained a per-row line (round 12974), a paused flag (11946), a per-batch result
  // map, qSrWith and the app's T()/hostOf() helpers since this guard was written, and the success path appends a
  // hidden frame with setTimeout - without a timer in the sandbox that handler threw, the row landed in the error path
  // instead, and the drain never saw a finished row. None of these is what this guard asserts about.
  qSr(){}, qSrWith(){}, T(s){return s;}, hostOf(u){return String(u);}, qCameBack922:0, qPaused11946:false,
  batchResults8873:new Map(), qSeq:0, qWrap:null, dlQ:null, statusEl:{textContent:''},
  setTimeout(){return 0;}, clearTimeout(){}, setInterval(){return 0;}, clearInterval(){} };
vm.runInNewContext(init+'\n'+html.slice(start,end),env);
const row = id => ({id, title:String(id), body:{url:String(id)}, status:'waiting'});
const finish = async ok => {
  const job = jobs.shift(); assert.ok(job);
  if (ok) job.resolve({file:'result.mp4'}); else job.reject({code:'net'});
  await new Promise(resolve=>setImmediate(resolve));
};
(async()=>{
  const stale = row(1); env.Q.push(stale); env.qNext(); await finish(false);
  assert.deepEqual(alerts, [], 'a failure-only batch does not change the alert policy');
  const currentFail = row(2), currentDone = row(3);
  env.Q.push(currentFail,currentDone); env.qNext(); await finish(false);
  assert.deepEqual(snapshots.at(-1), [[1,'error'],[2,'error'],[3,'running']], 'two failed rows stay distinct while the next is running');
  assert.deepEqual(alerts, [], 'no completion alert while another row is downloading');
  await finish(true);
  assert.deepEqual(alerts, [[1,1]], 'a retained failure from an earlier batch must not be counted');
  const retry = row(4), other = row(5); env.Q.push(retry,other); env.qNext(); await finish(false);
  retry.status='waiting'; await finish(true); await finish(true);
  assert.deepEqual(alerts, [[1,1],[2,0]], 'a successful retry replaces its earlier error in this batch');
  console.log('PASS queue alert counts only the final outcomes from its own batch');
})().catch(error=>{console.error(error);process.exitCode=1;});

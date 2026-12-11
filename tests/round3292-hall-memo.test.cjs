const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').split('// WAV-SAMPLES555 START')[1].split('// WAV-SAMPLES555 END')[0];
function freshCtx(){const ctx={window:{},setTimeout,DataView,Array,Object,JSON,Math,Number,String,BigInt,RegExp,Error,Promise,Int8Array,Uint8Array,Float32Array,Float64Array,ArrayBuffer,Map,Set,WeakMap,console,Blob,Intl,Infinity,NaN,parseInt,parseFloat,isFinite,Date,Symbol,TypeError};vm.createContext(ctx);vm.runInContext(code,ctx);return ctx;}
const fixture=require('./round708-atom-forests.test.cjs');
// Round 3490: the gate runs four node shards at the same time on one shared runner, so a fixed
// wall-clock budget measured the host rather than the code - the same commit that scans in about
// 4s here failed the 8s budget on the busy gate host. A short fixed workload calibrates the host:
// it takes about 16ms on a single-core box, the box where the K24,24 scan takes about 4s. The
// budgets below scale with that factor, so a slower host gets proportionally more time while a
// per-window recompute (44s here, eleven times the fixed cost) still fails on any host.
function hostScale(){const t=process.hrtime.bigint();let x=0;for(let i=0;i<3e6;i++)x=(x*31+i)%1000003;const ms=Number(process.hrtime.bigint()-t)/1e6;return Math.max(1,ms/16);}
function budget(ms){return Math.round(ms*hostScale());}
// The K24,24 scan is the expensive one, so both tests that need it share a single scan and a single
// context: the gate script did it twice, which is most of its wall time.
let shared=null;
function largeScan(){if(!shared){const ctx=freshCtx(),V=ctx.window.VPWavSamples555;const started=Date.now();shared=V.scan(new Blob([fixture.largeTree()])).then((result)=>({V,result,elapsed:Date.now()-started}));}return shared;}

test('large K24,24 scan: per-graph hall analysis computed once, well under the browser budget',async()=>{
  const {elapsed,result}=await largeScan();
  const limit=budget(8000);
  assert.equal(result.jointProfileAtomCoatomRootedForests.left.maxForests,String(49n*25n**46n));
  assert.ok(elapsed<limit,'K24,24 scan took '+elapsed+'ms against a '+limit+'ms budget on this host; the discovery card waits 8000ms');
});

test('repeat scan of the same bytes stays correct and fast',async()=>{
  const ctx=freshCtx(),V=ctx.window.VPWavSamples555;
  const bytes=fixture();
  const first=await V.scan(new Blob([bytes]));
  const started=Date.now();
  const second=await V.scan(new Blob([fixture()]));
  const limit=budget(8000);
  assert.ok(Date.now()-started<limit,'small rescan took '+(Date.now()-started)+'ms against a '+limit+'ms budget');
  assert.deepEqual(JSON.parse(JSON.stringify(second.jointProfileAtomCoatomRootedForests)),JSON.parse(JSON.stringify(first.jointProfileAtomCoatomRootedForests)));
});

test('distinct graphs never share memoized analysis',async()=>{
  const {V,result:b}=await largeScan();
  const a=await V.scan(new Blob([fixture.dense()]));
  assert.notEqual(a.jointProfileAtomCoatomRootedForests.left.maxForests,b.jointProfileAtomCoatomRootedForests.left.maxForests);
  assert.equal(b.jointProfileAtomCoatomRootedForests.left.maxForests,String(49n*25n**46n));
});

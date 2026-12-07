const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').split('// WAV-SAMPLES555 START')[1].split('// WAV-SAMPLES555 END')[0];
function freshCtx(){const ctx={window:{},setTimeout,DataView,Array,Object,JSON,Math,Number,String,BigInt,RegExp,Error,Promise,Int8Array,Uint8Array,Float32Array,Float64Array,ArrayBuffer,Map,Set,WeakMap,console,Blob,Intl,Infinity,NaN,parseInt,parseFloat,isFinite,Date,Symbol,TypeError};vm.createContext(ctx);vm.runInContext(code,ctx);return ctx;}
const fixture=require('./round708-atom-forests.test.cjs');

test('large K24,24 scan: per-graph hall analysis computed once, well under the browser budget',async()=>{
  const ctx=freshCtx(),V=ctx.window.VPWavSamples555;
  const started=Date.now();
  const result=await V.scan(new Blob([fixture.largeTree()]));
  const elapsed=Date.now()-started;
  assert.equal(result.jointProfileAtomCoatomRootedForests.left.maxForests,String(49n*25n**46n));
  assert.ok(elapsed<8000,'K24,24 scan took '+elapsed+'ms; the discovery card waits 8000ms');
});

test('repeat scan of the same bytes stays correct and fast',async()=>{
  const ctx=freshCtx(),V=ctx.window.VPWavSamples555;
  const bytes=fixture();
  const first=await V.scan(new Blob([bytes]));
  const started=Date.now();
  const second=await V.scan(new Blob([fixture()]));
  assert.ok(Date.now()-started<8000,'small rescan took too long');
  assert.deepEqual(JSON.parse(JSON.stringify(second.jointProfileAtomCoatomRootedForests)),JSON.parse(JSON.stringify(first.jointProfileAtomCoatomRootedForests)));
});

test('distinct graphs never share memoized analysis',async()=>{
  const ctx=freshCtx(),V=ctx.window.VPWavSamples555;
  const a=await V.scan(new Blob([fixture.dense()]));
  const b=await V.scan(new Blob([fixture.largeTree()]));
  assert.notEqual(a.jointProfileAtomCoatomRootedForests.left.maxForests,b.jointProfileAtomCoatomRootedForests.left.maxForests);
  assert.equal(b.jointProfileAtomCoatomRootedForests.left.maxForests,String(49n*25n**46n));
});

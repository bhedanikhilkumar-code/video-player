const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=require('./page-source.cjs')().split('// WAV-SAMPLES555 START')[1].split('// WAV-SAMPLES555 END')[0];
function freshCtx(){const ctx={window:{},setTimeout,DataView,Array,Object,JSON,Math,Number,String,BigInt,RegExp,Error,Promise,Int8Array,Uint8Array,Float32Array,Float64Array,ArrayBuffer,Map,Set,WeakMap,console,Blob,Intl,Infinity,NaN,parseInt,parseFloat,isFinite,Date,Symbol,TypeError};vm.createContext(ctx);vm.runInContext(code,ctx);return ctx;}
const fixture=require('./round708-atom-forests.test.cjs');
function matrix(n,cell){return Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>!!cell(i,j)));}
function subsets(n){const out=[];for(let mask=0;mask<1<<n;mask++){const s=[];for(let i=0;i<n;i++)if(mask&(1<<i))s.push(i);out.push(s);}return out;}
function countMatches(V){let calls=0;const original=V.matchingWitness719;V.matchingWitness719=function(){calls++;return original.apply(this,arguments);};return ()=>calls;}
const plain=o=>JSON.parse(JSON.stringify(o));

// Round 7514: the width closure used to match every request again. Eight callers per graph ask it for
// the same subsets, so the K24,24 scan made 900136 width requests for 2328 distinct subsets. A cached
// subset must not reach the matching engine a second time.
test('a repeated width request is matched once',()=>{
  const V=freshCtx().window.VPWavSamples555;
  const n=24,implied=matrix(n,(i,j)=>i!==j&&(i+j)%3===0);
  const width=V.hallSubsetWidth776(implied);
  const all=Array.from({length:n},(_,i)=>i);
  const first=width(all);
  assert.equal(first,0,'the diagonal-free K24,24 relation has a perfect matching, so its width is 0');
  const matches=countMatches(V);
  for(let i=0;i<200;i++)assert.equal(width(all),first);
  assert.equal(matches(),0,'the same 24 bundle subset was matched '+matches()+' more times');
});

test('an equal matrix reuses the cached widths and keeps every subset value',()=>{
  const V=freshCtx().window.VPWavSamples555;
  const n=6,cell=(i,j)=>i!==j&&(i*2+j)%3!==0;
  const a=V.hallSubsetWidth776(matrix(n,cell)),b=V.hallSubsetWidth776(matrix(n,cell));
  const all=subsets(n),first=all.map(s=>a(s));
  assert.equal(a([]),0,'an empty subset has width 0');
  assert.deepEqual(all.filter(s=>s.length===1).map(s=>a(s)),[1,1,1,1,1,1],'one bundle is never comparable with itself');
  const matches=countMatches(V);
  const second=all.map(s=>b(s));
  assert.deepEqual(second,first);
  assert.equal(matches(),0,'an equal matrix was matched '+matches()+' more times');
});

test('a different matrix never inherits a cached width',()=>{
  const V=freshCtx().window.VPWavSamples555;
  const n=5,empty=matrix(n,()=>false),full=matrix(n,(i,j)=>i!==j),all=Array.from({length:n},(_,i)=>i);
  assert.equal(V.hallSubsetWidth776(empty)(all),n,'an edgeless relation has width n');
  assert.equal(V.hallSubsetWidth776(full)(all),0,'a complete relation is fully matched, so its width is 0');
  assert.equal(V.hallSubsetWidth776(empty)(all),n,'the edgeless matrix still answers n after the complete one');
  assert.equal(V.hallSubsetWidth776(empty)([0,1]),2);
  assert.equal(V.hallSubsetWidth776(full)([0,1]),0);
});

test('a cached width never hides an invalid subset',()=>{
  const V=freshCtx().window.VPWavSamples555;
  const n=4,width=V.hallSubsetWidth776(matrix(n,(i,j)=>i!==j)),all=Array.from({length:n},(_,i)=>i);
  width(all);
  const isRangeError=e=>e&&e.name==='RangeError'&&/Invalid width subset/.test(e.message);
  assert.throws(()=>width([0,0]),isRangeError);
  assert.throws(()=>width([0,n]),isRangeError);
  assert.throws(()=>width([-1]),isRangeError);
  assert.throws(()=>width([1.5]),isRangeError);
  assert.throws(()=>width(['1']),isRangeError);
  assert.throws(()=>width([NaN]),isRangeError);
  // Round 17387 (w13): this compared width(all) with itself, so it held whether or not the rejected calls had poisoned
  // the cache - the line written to prove "still answers" proved nothing. A fresh context answers the same subset, and
  // the cached one has to agree with it.
  const freshWidth=freshCtx().window.VPWavSamples555.hallSubsetWidth776(matrix(n,(i,j)=>i!==j));
  const answered=width(all),expected=freshWidth(all);
  assert.equal(answered,expected,'the cached subset still answers after the rejected calls, and answers what a fresh context answers ('+answered+' vs '+expected+')');
});

test('scans in one context agree with a fresh context, so the cache does not cross files',async()=>{
  const ctx=freshCtx(),V=ctx.window.VPWavSamples555;
  const first=await V.scan(new Blob([fixture()]));
  const again=await V.scan(new Blob([fixture()]));
  assert.deepEqual(plain(again.jointProfileAtomCoatomAntichainTriples),plain(first.jointProfileAtomCoatomAntichainTriples));
  const fresh=await freshCtx().window.VPWavSamples555.scan(new Blob([fixture.dense()]));
  const warm=await V.scan(new Blob([fixture.dense()]));
  assert.deepEqual(plain(warm.jointProfileAtomCoatomAntichainTriples),plain(fresh.jointProfileAtomCoatomAntichainTriples));
  assert.deepEqual(plain(warm.jointProfileAtomCoatomHallWidth),plain(fresh.jointProfileAtomCoatomHallWidth));
});

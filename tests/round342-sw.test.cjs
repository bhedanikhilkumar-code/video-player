// Run with node tests/round342-sw.test.cjs. Service-worker fetch regressions.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
async function run(code,status,hit){
 const handlers={},saved=[],pending=[];
 const cache={match:async()=>hit?new Response('saved',{status:200}):undefined,put:async(k,v)=>saved.push(k),keys:async()=>[]};
 const ctx={self:{addEventListener:(n,f)=>handlers[n]=f,skipWaiting(){},clients:{claim(){}}},caches:{open:async()=>cache,match:cache.match,keys:async()=>[]},location:{origin:'https://test.local'},URL,Response,Promise,setTimeout,clearTimeout,fetch:async()=>new Response(status===200?'<!doctype html><script src="app-1.deadbeef.js"></script>':'server down',{status,headers:{'content-type':'text/html'}})};
 vm.runInNewContext(code,ctx);let result;
 handlers.fetch({request:{method:'GET',url:'https://test.local/',mode:'navigate'},waitUntil:p=>pending.push(p),respondWith:p=>result=p});
 const res=await result;await Promise.all(pending);return {status:res.status,body:await res.text(),saved};
}
(async()=>{const code=fs.readFileSync('sw.js','utf8');
 assert.equal((await run(code,503,true)).body,'saved','503 navigation must open saved app');
 assert.equal((await run(code,404,true)).body,'saved','404 must not replace saved shell');
 assert.equal((await run(code,503,false)).status,503,'with no saved copy keep honest server error');
 const ok=await run(code,200,true);assert.equal(ok.body,'<!doctype html><script src="app-1.deadbeef.js"></script>');// Round 13468: 13185 writes a second entry into the shell cache on every navigation - TOOK_PATH, the moment this device
// took the copy it is running - so counting the cache puts by hand stopped measuring what it meant to measure. The
// assertion now names the marker and counts the shell beside it, which is the property it always wanted: one copy of the
// shell, plus the record 13185 keeps next to it.
const TOOK = /var TOOK_PATH = "([^"]+)"/.exec(code)[1];
assert.equal(ok.saved.filter(function(k){ return k !== TOOK; }).length,1,'the shell is saved once, beside the marker 13185 writes: '+JSON.stringify(ok.saved.map(function(k){ return typeof k === 'string' ? k : 'request'; })));
assert.equal(ok.saved.filter(function(k){ return k === TOOK; }).length,1,'and the marker 13185 writes is the other entry: '+JSON.stringify(ok.saved));
 console.log('round342 shell HTTP-failure fallback OK');
})().catch(e=>{console.error(e);process.exitCode=1});

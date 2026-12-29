/* Round (w6): the import stored a per-file memory whose every field the cleaner refused as an empty object and counted it
   as restored - "Per-file memories restored: 2." for a file whose second memory carried nothing readable. The row is
   refused now and the line says how many it could not read. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const ID=(p,i)=>(p+i.toString(36)+'abcdefghijklmnop').slice(0,11);
const mkFile=(name,vmem)=>{
  const d={app:'video-player',version:2,queue:[],favourites:[],later:[],playlists:[],moments:{},notes:{},lyrics:{},lyricSync:{},practiceLoops:{},history:[],stats:{},channels:[],chanSpeeds:{},chanQuals:{},chanVols:{},chanCcs:{},ratings:{},dlHistory:[],bin:[],settings:{prefs:{lang:'en'}},unreadable:false};
  if (vmem !== undefined) d.settings.vmem=vmem;
  const f='/tmp/vm-'+name+'.json'; fs.writeFileSync(f, JSON.stringify(d)); return f;};
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const run=async(file)=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));});
    const p=await ctx.newPage();p.setDefaultTimeout(20000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1200);
    await p.setInputFiles('#libImportFile',file); await p.waitForTimeout(2000);
    await p.evaluate(()=>{const d=document.getElementById('vpAskBg'); if(!d)return; const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent)); if(b)b.click();});
    await p.waitForFunction(()=>{const m=document.getElementById('libBackupMsg'); const t=m?(m.innerText||'').trim():''; return t && !/Reloading to apply/.test(t);},null,{timeout:15000}).catch(()=>{});
    await p.waitForTimeout(400);
    const line=await p.evaluate(()=>{const m=document.getElementById('libBackupMsg'); return m?(m.innerText||'').replace(/\s+/g,' ').trim():'';});
    const stored=await p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('vp-vmem.v1')||'{}');}catch(e){return null;}});
    await ctx.close();
    return {line, stored};
  };
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+d); fail++; } };
  try{
    const mixed = mkFile('mixed', {[ID('v',1)]:{speed:1.25}, [ID('v',2)]:{speed:'fast'}});
    const r1 = await run(mixed);
    check('the line counts only the memory that carried something', /Per-file memories restored: 1\./.test(r1.line) && !/Per-file memories restored: 2\./.test(r1.line), r1.line.slice(0,220));
    check('the line names the one it could not read', /could not be read: 1 memory\./.test(r1.line), r1.line.slice(0,220));
    check('the empty entry is not stored', r1.stored && Object.keys(r1.stored).length === 1 && Object.keys(r1.stored)[0] === ID('v',1), JSON.stringify(r1.stored).slice(0,160));

    const allGood = mkFile('good', {[ID('v',3)]:{speed:1.25}, [ID('v',4)]:{vol:80}});
    const r2 = await run(allGood);
    check('a file whose memories all read keeps the plain count', /Per-file memories restored: 2\./.test(r2.line) && !/could not be read/.test(r2.line), r2.line.slice(0,220));
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});

/* Round (w6): the line a backup import leaves for the reload it forces is written before the settings sentence is added, so
   the reload brings the line back without it - a settings-only backup switched the app to Hindi and the card then said
   "Imported 0 queued, 0 favourites and 0 playlists" with nothing about the settings it had just applied. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const base={app:'hd-video-player',version:2,queue:[],favourites:[],later:[],playlists:[],moments:{},notes:{},lyrics:{},
  lyricSync:{},practiceLoops:{},history:[],stats:{},channels:[],chanSpeeds:{},chanQuals:{},chanVols:{},chanCcs:{},
  ratings:{},dlHistory:[],bin:[],unreadable:false};
const only='/tmp/setline-only.json';
const rows='/tmp/setline-rows.json';
fs.writeFileSync(only, JSON.stringify(Object.assign({},base,{settings:{prefs:{lang:'en',dlAlert355:true}}})));
fs.writeFileSync(rows, JSON.stringify(Object.assign({},base,{queue:[{id:'imp1abcdefg',title:'Imported queue row'}]})));
(async()=>{
  const srv=http.createServer((q,r)=>{try{const p=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',p.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(p));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port)));
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const run=async(file)=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));
      if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],favs:[],later:[],queue:[{id:'own1abcdefg',title:'My own row'}]}));});
    const p=await ctx.newPage(); p.setDefaultTimeout(20000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1200);
    await p.setInputFiles('#libImportFile',file);
    await p.waitForFunction(()=>{const d=document.getElementById('vpAskBg');return !!(d&&!d.hidden);},null,{timeout:8000}).catch(()=>{});
    await p.evaluate(()=>{const d=document.getElementById('vpAskBg'); if(!d)return; const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent)); if(b)b.click();});
    await p.waitForTimeout(500);
    const rec=await p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('vp-lastrestore.v1')||'null');}catch(e){return null;}}).catch(()=>null);
    await p.waitForTimeout(3500);
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000}).catch(()=>{});
    await p.waitForTimeout(1200);
    const after=await p.evaluate(()=>({
      lang:(()=>{try{return JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').lang||'';}catch(e){return 'x';}})(),
      line:((document.getElementById('libBackupMsg')||{}).innerText||'').replace(/\s+/g,' ').trim(),
      q:(()=>{try{return (JSON.parse(localStorage.getItem('vp-library.v1')||'{}').queue||[]).map(r=>r.title);}catch(e){return [];}})()}));
    await ctx.close();
    return {stored:(rec&&rec.line)||'',after};
  };
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+String(d).slice(0,240)); fail++; } };
  try{
    const A=await run(only);
    check('the import still applies the settings', A.after.lang==='en', A.after.lang);
    check('the line that survives the reload names the settings', /Settings restored\./.test(A.stored), A.stored);
    check('and the card says it after the reload', /Settings restored\./.test(A.after.line), A.after.line);
    check('the surviving line does not claim it is still reloading', !/Reloading to apply/.test(A.stored), A.stored);
    check('the surviving line still says what the import carried', /0 queued/.test(A.stored), A.stored);
    const B=await run(rows);
    check('a rows import still lands the row', B.after.q.join('|')==='My own row|Imported queue row', B.after.q.join('|'));
    check('a rows import claims no settings', !/Settings restored\./.test(B.stored), B.stored);
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});

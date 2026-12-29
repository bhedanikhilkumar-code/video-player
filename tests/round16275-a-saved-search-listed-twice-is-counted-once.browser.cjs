/* Round (w6): a backup carrying the same saved search twice promised "Saved searches +2", restored one and left both
   rows in the store. The dialog, the result line and the store now say one number. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const mkFile=(name,rows)=>{
  const d={app:'video-player',version:2,queue:[],favourites:[],later:[],playlists:[],moments:{},notes:{},lyrics:{},lyricSync:{},practiceLoops:{},history:[],stats:{},channels:[],chanSpeeds:{},chanQuals:{},chanVols:{},chanCcs:{},ratings:{},dlHistory:[],bin:[],settings:{prefs:{lang:'en'}},unreadable:false};
  if (rows !== undefined) d.settings['vp-saved-searches.v1']=rows;
  const f='/tmp/ssd-'+name+'.json'; fs.writeFileSync(f, JSON.stringify(d)); return f;};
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
    const dlg=await p.evaluate(()=>{const d=document.getElementById('vpAskBg'); return d&&!d.hidden?d.textContent.replace(/\s+/g,' ').trim():'';});
    await p.evaluate(()=>{const d=document.getElementById('vpAskBg'); if(!d)return; const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent)); if(b)b.click();});
    await p.waitForFunction(()=>{const m=document.getElementById('libBackupMsg'); const t=m?(m.innerText||'').trim():''; return t && !/Reloading to apply/.test(t);},null,{timeout:15000}).catch(()=>{});
    await p.waitForTimeout(400);
    const line=await p.evaluate(()=>{const m=document.getElementById('libBackupMsg'); return m?(m.innerText||'').replace(/\s+/g,' ').trim():'';});
    const stored=await p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('vp-saved-searches.v1')||'null');}catch(e){return 'unparseable';}});
    await ctx.close();
    return {dlg, line, stored};
  };
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+d); fail++; } };
  try{
    const dup = mkFile('dup', ['cats','cats']);
    const r1 = await run(dup);
    check('the dialog counts the search once', /Saved searches \+1\b/.test(r1.dlg) && !/Saved searches \+2\b/.test(r1.dlg), r1.dlg.slice(0,200));
    check('the line counts it once', /Saved searches restored: 1\./.test(r1.line), r1.line.slice(0,220));
    check('the store holds it once', Array.isArray(r1.stored) && r1.stored.length === 1 && r1.stored[0] === 'cats', JSON.stringify(r1.stored));

    const two = mkFile('two', ['cats','dogs']);
    const r2 = await run(two);
    check('two different searches are still two', /Saved searches \+2\b/.test(r2.dlg) && /Saved searches restored: 2\./.test(r2.line) && Array.isArray(r2.stored) && r2.stored.length === 2, r2.dlg.slice(0,120) + ' | ' + r2.line.slice(0,160));
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});

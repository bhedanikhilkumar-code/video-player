/* Round 15090 (w6): the line a restore leaves behind names the stores it filled - notes, lyrics, positions, lists - and never
   the settings it applied. A person reading "Notes restored: 1." cannot tell that their theme, captions and speed came back
   too. Three cases: three settings change, one setting changes, and a file that changes none. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const FILE='/tmp/fixture-30s.mp4';
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required']});
  const mk=async()=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));
      if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],favs:[],queue:[],later:[]}));});
    const p=await ctx.newPage();p.setDefaultTimeout(20000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1200);
    return {ctx,p};
  };
  const note=(p)=>p.evaluate(()=>{const n=document.getElementById('noteBox'); if(!n)return false; n.value='RESTORE NOTE'; n.dispatchEvent(new Event('input',{bubbles:true})); return true;});
  const exportTo=async(p,out)=>{await p.evaluate(()=>{const b=document.getElementById('libCopyBackup'); if(b)b.click();}); await p.waitForTimeout(1200); fs.writeFileSync(out,await p.evaluate(async()=>await navigator.clipboard.readText()));};
  const importLine=async(q,file)=>{
    await q.setInputFiles('#libImportFile',file); await q.waitForTimeout(2200);
    const dlg=await q.evaluate(()=>{const d=document.getElementById('vpAskBg'); return d&&!d.hidden?d.textContent.replace(/\s+/g,' ').trim():'';});
    await q.evaluate(()=>{const d=document.getElementById('vpAskBg'); if(!d)return; const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent)); if(b)b.click();});
    await q.waitForTimeout(3200);
    const rec=await q.evaluate(()=>{try{return JSON.parse(localStorage.getItem('vp-lastrestore.v1')||'null');}catch(e){return null;}});
    return {dlg, line:String((rec&&(rec.line||rec.text))||'')};
  };
  let fail=0;
  const check=(name,cond,detail)=>{ if(cond) console.log('PASS '+name); else { console.log('FAIL '+name+' :: '+detail); fail++; } };
  try{
    // case A: three settings
    let A=await mk(), p=A.p;
    await p.evaluate(()=>{document.getElementById('themeBtn').click();});
    await p.evaluate(()=>{const b=document.getElementById('ccBtn'); if(b)b.click();});
    await p.evaluate(()=>{const c=document.getElementById('speedChips'); if(c){const b=[...c.querySelectorAll('button')].find(x=>/1\.5/.test(x.textContent)); if(b)b.click();}});
    await p.waitForTimeout(500);
    await note(p); await p.waitForTimeout(600);
    await exportTo(p,'/tmp/gs-A.json'); await A.ctx.close();
    let B=await mk(), q=B.p;
    const rA=await importLine(q,'/tmp/gs-A.json');
    check('three settings are named with their count', /Settings restored: 3 \((Theme, Captions, Speed|Theme, Captions|.*Theme.*Captions.*Speed.*)\)/.test(rA.line), rA.line);
    await B.ctx.close();

    // case B: one setting
    A=await mk(); p=A.p;
    await p.evaluate(()=>{document.getElementById('themeBtn').click();});
    await p.waitForTimeout(400);
    await note(p); await p.waitForTimeout(600);
    await exportTo(p,'/tmp/gs-B.json'); await A.ctx.close();
    B=await mk(); q=B.p;
    const rB=await importLine(q,'/tmp/gs-B.json');
    check('one setting is named as one', /Settings restored: 1 \(Theme\)/.test(rB.line), rB.line);
    await B.ctx.close();

    // case C: no setting changes
    A=await mk(); p=A.p;
    await note(p); await p.waitForTimeout(700);
    await exportTo(p,'/tmp/gs-C.json'); await A.ctx.close();
    B=await mk(); q=B.p;
    const rC=await importLine(q,'/tmp/gs-C.json');
    check('a file that changes no setting says nothing about settings', !/Settings restored/.test(rC.line), rC.line);
    await B.ctx.close();
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all three cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});

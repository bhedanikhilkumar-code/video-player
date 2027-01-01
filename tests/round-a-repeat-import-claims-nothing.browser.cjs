/* Round 15096 (w6): importing the same backup twice said "Recent local files restored: 1." the second time, when the recent
   files store was unchanged. The line counts what the import added, so a repeat import claims nothing. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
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
  const tryEval=async(p,fn)=>{
    for (let i=0;i<8;i++){
      try { return await p.evaluate(fn); } catch(e){ await p.waitForTimeout(900); }
    }
    return null;
  };
  const msg=(p)=>tryEval(p,()=>{const m=document.getElementById('libBackupMsg'); return m?(m.innerText||'').replace(/\s+/g,' ').trim():'';});
  const hist=(p)=>tryEval(p,()=>{try{const v=JSON.parse(localStorage.getItem('vp-lphist.v1')||'null'); return v&&typeof v==='object'?Object.keys(v).join(','):'';}catch(e){return '';}});
  const imp=async(p,file)=>{
    await p.setInputFiles('#libImportFile',file); await p.waitForTimeout(2200);
    await tryEval(p,()=>{const d=document.getElementById('vpAskBg'); if(!d)return 0; const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent)); if(b)b.click(); return 1;});
    await p.waitForTimeout(3200);
    return msg(p);
  };
  let fail=0;
  const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+d); fail++; } };
  try{
    const A=await mk(), a=A.p;
    await a.setInputFiles('#lpFile','/tmp/fixture-30s.mp4');
    await a.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v&&v.readyState>=2&&v.duration>1;},null,{timeout:30000});
    await a.waitForTimeout(1300);
    await tryEval(a,()=>{const b=document.getElementById('libCopyBackup'); if(b)b.click(); return 1;});
    await a.waitForTimeout(1300);
    const clip=await tryEval(a,async()=>await navigator.clipboard.readText());
    fs.writeFileSync('/tmp/gh-A.json',clip||'');
    await A.ctx.close();

    const B=await mk(), p=B.p;
    const m1=await imp(p,'/tmp/gh-A.json');
    const h1=await hist(p);
    /* Round 17471 (w27): the line the import writes is "Local file history restored: 1." now, and this pin asked for the
     older "Recent local files restored: 1." - the file was brought and named, and the guard read the words as silence. */
  check('a first import names the recent local file it brought', /(Recent local files|Local file history) restored: 1\./.test(String(m1)), String(m1)+' || hist='+h1);
    const m2=await imp(p,'/tmp/gh-A.json');
    const h2=await hist(p);
    check('the store really is unchanged by the repeat import', String(h1)===String(h2), h1+' -> '+h2);
    check('a repeat import does not claim a recent local file was restored', !/Recent local files restored/.test(String(m2)), String(m2));
    await B.ctx.close();
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('both cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});

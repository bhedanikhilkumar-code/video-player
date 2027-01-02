/* Round 15391 (w6): the import reloads to apply settings and closes the open file; the line that comes back must say so. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd(), OUT='/tmp/fc-bk.json';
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
  const tryEval=async(p,fn)=>{for(let i=0;i<10;i++){try{return await p.evaluate(fn);}catch(e){await p.waitForTimeout(800);}}return null;};
  try{
    const A=await mk(), a=A.p;
    await a.evaluate(()=>{const v=document.getElementById('miniVol'); v.value='37'; v.dispatchEvent(new Event('input',{bubbles:true})); v.dispatchEvent(new Event('change',{bubbles:true}));});
    await a.waitForTimeout(500);
    await a.evaluate(()=>{const b=document.getElementById('libCopyBackup'); if(b)b.click();}); await a.waitForTimeout(1300);
    fs.writeFileSync(OUT,await a.evaluate(async()=>await navigator.clipboard.readText()));
    await A.ctx.close();
    const B=await mk(), p=B.p;
    await p.setInputFiles('#lpFile','/tmp/fixture-30s.mp4');
    await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v&&v.readyState>=2&&v.duration>1;},null,{timeout:30000});
    await p.evaluate(async()=>{const v=document.getElementById('lpVideo'); try{await v.play();}catch(e){} await new Promise(r=>setTimeout(r,900));});
    const wasOpen=await p.evaluate(()=>{const v=document.getElementById('lpVideo'); return !!(v&&String(v.src||'').length>0);});
    if(!wasOpen){ console.log('FAIL no file was open before the import'); process.exit(1); }
    await p.setInputFiles('#libImportFile',OUT); await p.waitForTimeout(2200);
    await p.evaluate(()=>{const d=document.getElementById('vpAskBg'); if(!d)return; const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent)); if(b)b.click();});
    let line='';
    for (let i=0;i<30;i++){ await p.waitForTimeout(150);
      try { const t=await p.evaluate(()=>{const m=document.getElementById('libBackupMsg'); return m?m.textContent.replace(/\s+/g,' ').trim():'';}); if(t) line=t; } catch(e){}
      if (/closed when the settings were applied/.test(line)) break; }
    if (!/closed when the settings were applied/.test(line)) { console.log('FAIL the restored line does not say the open file closed :: '+String(line).slice(0,240)); process.exit(1); }
    console.log('PASS the restored line says the open file closed :: '+String(line).slice(0,240));
    await B.ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});

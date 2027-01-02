/* Round 15373 (w6): the record of the last restore must name the file it came from, not only what came back. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const OUT='/tmp/gl-lrname.json';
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
  const tryEval=async(p,fn)=>{for(let i=0;i<8;i++){try{return await p.evaluate(fn);}catch(e){await p.waitForTimeout(900);}}return null;};
  try{
    const A=await mk(), a=A.p;
    await a.setInputFiles('#lpFile','/tmp/fixture-30s.mp4');
    await a.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v&&v.readyState>=2&&v.duration>1;},null,{timeout:30000});
    await a.waitForTimeout(1100);
    await tryEval(a,()=>{const b=document.getElementById('libCopyBackup'); if(b)b.click(); return 1;});
    await a.waitForTimeout(1300);
    const clip=await tryEval(a,async()=>await navigator.clipboard.readText());
    fs.writeFileSync(OUT,clip||'');
    await A.ctx.close();
    const B=await mk(), p=B.p;
    await p.setInputFiles('#libImportFile',OUT); await p.waitForTimeout(2200);
    await tryEval(p,()=>{const d=document.getElementById('vpAskBg'); if(!d)return 0; const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent)); if(b)b.click(); return 1;});
    await p.waitForTimeout(3400);
    const rec=await tryEval(p,()=>{try{const r=JSON.parse(localStorage.getItem('vp-lastrestore.v1')||'null'); return r?{text:String(r.text||''),line:String(r.line||''),file:String(r.file||'')}:null;}catch(e){return null;}});
    const name=path.basename(OUT);
    const text=rec?((rec.text||'')+' '+(rec.line||'')+' '+(rec.file||'')):'';
    if(!rec){ console.log('FAIL the last restore left no record at all'); process.exit(1); }
    if(text.indexOf(name)<0){ console.log('FAIL the record of the last restore does not name the file it came from :: '+JSON.stringify(rec).slice(0,300)); process.exit(1); }
    console.log('PASS the record of the last restore names the file it came from :: '+JSON.stringify(rec).slice(0,240));
    await B.ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});

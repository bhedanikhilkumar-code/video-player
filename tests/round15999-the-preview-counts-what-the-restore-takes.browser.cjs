/* Round 15999 (w6): the import preview must promise only the rows the restore will take, and the restore line must name a
   section it could not read at all. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const ID=(p,i)=>(p+i.toString(36)+'abcdefghijklmnop').slice(0,11);
const mkFile=(name,notes)=>{const d={app:'video-player',version:2,queue:[{id:ID('q',1),title:'Queue alpha'}],favourites:[],later:[],playlists:[],moments:{},notes,lyrics:{},lyricSync:{},practiceLoops:{},history:[],stats:{},channels:[],chanSpeeds:{},chanQuals:{},chanVols:{},chanCcs:{},ratings:{},dlHistory:[],bin:[],settings:{prefs:{lang:'en'}},unreadable:false};
  const f='/tmp/pc-'+name+'.json'; fs.writeFileSync(f, JSON.stringify(d)); return f;};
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
  const run=async(file)=>{
    const B=await mk(), p=B.p;
    await p.setInputFiles('#libImportFile',file); await p.waitForTimeout(2000);
    const dlg=await p.evaluate(()=>{const d=document.getElementById('vpAskBg'); return d&&!d.hidden?d.textContent.replace(/\s+/g,' ').trim():'';});
    await p.evaluate(()=>{const d=document.getElementById('vpAskBg'); if(!d)return; const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent)); if(b)b.click();});
    await p.waitForFunction(()=>{const m=document.getElementById('libBackupMsg'); const t=m?(m.textContent||'').trim():''; return t && !/Reloading to apply/.test(t);},null,{timeout:12000}).catch(()=>{});
    await p.waitForTimeout(400);
    const line=await p.evaluate(()=>{const m=document.getElementById('libBackupMsg'); return m?m.textContent.replace(/\s+/g,' ').trim():'';});
    const notes=await p.evaluate(()=>{try{return Object.keys(JSON.parse(localStorage.getItem('vp-notes.v1')||'{}')).length;}catch(e){return -1;}});
    await B.ctx.close();
    return {dlg,line,notes};
  };
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+d); fail++; } };
  try{
    const broken = mkFile('broken', {'bad id!':'x', [ID('n',1)]:'good note'});
    const r1 = await run(broken);
    check('the preview promises one note, the one the restore takes', /Notes \+1\b/.test(r1.dlg) && !/Notes \+2\b/.test(r1.dlg), r1.dlg.slice(0,200));
    check('the restore takes that one note', r1.notes === 1 && /Notes restored: 1\./.test(r1.line), JSON.stringify({notes:r1.notes, line:r1.line.slice(0,200)}));

    const wrongtype = mkFile('wrongtype', 'not-an-object');
    const r2 = await run(wrongtype);
    check('a section it cannot read is named', /Could not be read and was skipped: Notes/.test(r2.line), r2.line.slice(0,220));

    const momFile = mkFile('moments', {});
    const mj = JSON.parse(fs.readFileSync(momFile, 'utf8'));
    mj.moments = {[ID('m',1)]:[{t:5,label:'Good moment'},{t:'bad',label:'Broken'}]};
    fs.writeFileSync(momFile, JSON.stringify(mj));
    const r4 = await run(momFile);
    check('the preview promises one moment, the one the restore keeps', /Moments \+1\b/.test(r4.dlg) && !/Moments \+2\b/.test(r4.dlg), r4.dlg.slice(0,200));

    const oldBin = mkFile('oldbin', {});
    const ob = JSON.parse(fs.readFileSync(oldBin, 'utf8'));
    ob.bin = [{item:{id:ID('b',1),title:'Old bin row'}, list:'favs', at: Date.now()-40*86400000}];
    fs.writeFileSync(oldBin, JSON.stringify(ob));
    const r3 = await run(oldBin);
    check('a bin row the 30-day window refuses is named', /bin keeps 30 days: 1/.test(r3.line), r3.line.slice(0,240));
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});

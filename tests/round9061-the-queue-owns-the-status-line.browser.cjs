const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
// Round 9061: the card's status line belonged to the interactive flow, so while the queue ran it still showed the last
// interactive result - typically "Done! Your download will start: ..." from the row that had just finished - over a row
// that said "Downloading 45%". The queue now owns the line while it runs and says where it is in the list, which the
// interactive line never does; when the list drains it says the queue's own result once, using the same two sentences
// the drained-queue notification already uses. No new sentence was authored: every piece has a hi/gu row already, and
// the queue's line is told apart by the position it carries.
// The test drives two real queued downloads through a stubbed server, samples the line against the rows throughout the
// run (so "Done!" over a downloading row cannot pass unnoticed), and asserts the exact translated text in all three
// languages - the running line, the position, and the result.
const API='https://vp-downloader.onrender.com';
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
function row(en,which){
  if(which==='en')return en;
  const m=html.match(new RegExp('"'+en.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'":"?(?:\\s*)\\["([^"]*)", "([^"]*)"\\]'));
  assert.ok(m,'index.html has a translation row for: '+en);
  const raw=which==='gu'?m[2]:m[1];
  try{return JSON.parse('"'+raw+'"');}catch(e){return raw;}
}
require('./round538-harness.cjs')(async({p,boot,errors})=>{
  // The app saves a finished download by appending an anchor and clicking it; in the test the file does not exist,
  // so the click navigated and reloaded the page, which emptied the in-memory queue. Blocking download-anchor clicks
  // keeps the test about the status line.
  await p.addInitScript(()=>{const c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.hasAttribute('download'))return;return c.apply(this,arguments);};});
  let ids=0;
  await p.route(API+'/**',async r=>{
    const u=new URL(r.request().url());
    if(u.pathname==='/tasks'){ids++;return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:'t'+ids})});}
    const m=u.pathname.match(/^\/tasks\/t(\d+)$/);
    if(m){
      const n=Number(m[1]);
      if(!globalThis['poll'+n])globalThis['poll'+n]=0;
      globalThis['poll'+n]++;
      if(globalThis['poll'+n]<2)return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({status:'running',progress:40})});
      return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({status:'done',file:'/f'+n+'.mp4',name:'file'+n+'.mp4'})});
    }
    return r.fulfill({status:200,contentType:'application/json',body:'{}'});
  });
  await boot();
  if(await p.locator('#dl').evaluate(e=>e.classList.contains('sec-collapsed')))await p.locator('#dl .sec-toggle').click();
  const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
    const rows=[].slice.call(document.querySelectorAll('#dlQ .dl-q-item .st')).map(e=>(e.textContent||'').trim());
    return {status:t('dlStatus'),rows:rows};});
  const lang=async l=>{
    if((await p.evaluate(()=>document.documentElement.lang))===l)return;
    await p.locator('#langBtn').click();
    await p.waitForFunction(x=>document.documentElement.lang===x&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',l,{timeout:15000});
  };
  const clearFin=async()=>{const b=await p.evaluate(()=>{const e=document.getElementById('dlQClearFin');if(!e||e.hidden)return false;e.click();return true;});if(b)await p.waitForTimeout(300);};
  const queue=async urls=>{await p.fill('#dlUrl',urls.join(' '));await p.evaluate(()=>document.getElementById('dlQAllBtn').click());await p.waitForTimeout(400);};
  // Sample the line against the rows for the whole run: a finished sentence over a downloading row must never appear.
  let bad=[];
  const watch=async(ms)=>{const t0=Date.now();while(Date.now()-t0<ms){const s=await st();
    const downloading=s.rows.some(r=>/Downloading/.test(r));
    if(downloading&&/finished|Done!/i.test(s.status))bad.push(s.status+' | '+s.rows.join(', '));
    if(/downloads finished|finished,/.test(s.status)&&downloading)bad.push('result over a running row: '+s.status);
    await p.waitForTimeout(120);}};
  const runOne=async(langCode)=>{
    await lang(langCode);
    const dl=row('Downloading ',langCode), run2=dl+'2 / 2';
    const result=row('{done} downloads finished.',langCode).replace('{done}','2');
    await queue(['https://example.com/a.mp4','https://example.com/b.mp4']);
    await p.waitForFunction(r=>new RegExp('^'+r+'\\d+ / \\d+$').test(((document.getElementById('dlStatus')||{}).textContent||'').trim()),dl,{timeout:20000});
    await watch(2500);
    await p.waitForFunction(r=>((document.getElementById('dlStatus')||{}).textContent||'').trim()===r,run2,{timeout:20000});
    await watch(1500);
    await p.waitForFunction(r=>((document.getElementById('dlStatus')||{}).textContent||'').trim()===r,result,{timeout:25000});
    const s=await st();
    assert.equal(s.status,result,'the drained queue states its own result in '+langCode+' ('+s.status+')');
    assert.deepEqual(bad,[],'the line never reads as finished while a row is downloading ('+bad.join(' ; ')+')');
    await clearFin();
  };
  await runOne('en');
  await runOne('hi');
  await runOne('gu');
  console.log('round 9061 ok, console errors:',errors.length);
});

const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3382: a text input or select that shares a row with a chip was 2-8px shorter than that chip, because
// the app's inputs bottom out at a 40px minimum while chips are 44 and 48. The inputs that sit in such a row
// are now raised to the height of the chip beside them, so each row reads as one row. Nothing is restyled
// app-wide: only the inputs named below move, and none of them drops below 40px.
const audit=async(w)=>{
 await p.setViewportSize({width:w,height:900});await p.waitForTimeout(600);
 return p.evaluate(()=>{
  for(const d of document.querySelectorAll('details'))if(d.id)d.open=true;
  const vis=el=>{const s=getComputedStyle(el);const b=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&!el.hidden&&b.width>0;};
  const rows=[],bad=[];
  const seen=new Set();
  for(const inp of document.querySelectorAll('input,select,textarea')){
   if(!vis(inp))continue;const t=(inp.type||'').toLowerCase();
   if(['checkbox','radio','range','file','color','hidden','button','submit'].includes(t))continue;
   let par=inp.parentElement,row=null;
   while(par&&par!==document.body){const cs=getComputedStyle(par);if(cs.display==='flex'&&par.querySelector('.chip')){row=par;break;}par=par.parentElement;}
   if(!row)continue;
   const chips=[...row.querySelectorAll('.chip')].filter(c=>c!==inp&&vis(c));
   if(!chips.length)continue;
   const ih=+inp.getBoundingClientRect().height.toFixed(1);
   const ch=Math.max(...chips.map(c=>c.getBoundingClientRect().height));
   if(ch<40)continue;                       // deliberately small chips are not this row pattern
   if(ih>80)continue;                       // multi-line boxes (textareas) are not one-line rows
   rows.push({id:inp.id||inp.tagName,ih,ch:+ch.toFixed(1)});
   if(ih<40)bad.push((inp.id||inp.tagName)+' is '+ih+'px, under 40');
   if(ih<ch-1)bad.push((inp.id||inp.tagName)+' is '+ih+'px beside a '+ch.toFixed(1)+'px chip');
  }
  return {rows,bad};
 });
};
const seen=[];
for(const w of [320,390,768]){
 const a=await audit(w);
 assert.deepEqual(a.bad,[],'at '+w+'px every input that shares a row with a chip is the height of that chip ('+a.bad.join('; ')+')');
 assert.ok(a.rows.length>=10,'the audit reaches the input rows at '+w+'px ('+a.rows.length+')');
 seen.push(w+'px: '+a.rows.length+' rows, '+a.rows.map(r=>r.id+'='+r.ih).join(' '));
}
assert.deepEqual(errors,[]);
console.log('PASS every input that shares a row with a chip is level with it ('+seen.join(' | ')+')');
});

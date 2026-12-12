import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import http from 'node:http';
const module=await fs.readFile(new URL('./case-workspace.mjs',import.meta.url));
const html=`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:14px sans-serif;margin:12px;overflow-wrap:anywhere}button,input,textarea,select{margin:4px;padding:8px;max-width:100%}nav{display:flex;flex-wrap:wrap}form{display:grid}article{border:1px solid #ddd;padding:8px}</style><main><div id="consent"></div><div id="workspace"></div></main><script type="module">
import {mountCaseWorkspace,mountOfferConsent} from '/case-workspace.mjs';
const id='00000000-0000-4000-8000-000000000033',intake='00000000-0000-4000-8000-000000000044',number='TEST-1234567890ABCDEF12345678';
const r={id,intake_id:intake,number,subject:'Sentetik dosya',mode:'TEST',status:'OPEN',amount_cents:1234,currency:'EUR',payment_reference:'pi_fixture',paid_at:'2026-01-01T00:00:00Z',opened_at:'2026-01-01T00:00:00Z',timeline:[{event:'OPENED',summary:'Sentetik açılış',occurred_at:'2026-01-01T00:00:00Z'}],submissions:[]};
let calls=[],accepted=0,failFirst=true;
const api={caseList:async()=>[{id,intake_id:intake,case_number:number,subject:r.subject,mode:r.mode,status:r.status}],caseDetail:async v=>v===id?structuredClone(r):null,caseAccept:async(...a)=>{accepted++;return a[0]===intake&&a[1]===1&&a[2]===1234&&a[3]===true;},caseSubmit:async(caseId,submission,kind,title,body)=>{calls.push({caseId,submission,kind,title,body});if(failFirst){failFirst=false;throw Error('fixture retry');}r.submissions.push({id:submission,sender:'CUSTOMER',kind,title,body,created_at:'2026-01-01T00:00:00Z'});return submission;}};
const w=mountCaseWorkspace(document.querySelector('#workspace'),api);
mountOfferConsent(document.querySelector('#consent'),{id:intake,phase:'FORM_READY',version:1,amount_cents:1234},api);
window.fixture={w,r,calls,getAccepted:()=>accepted,intake};await w.load();
</script></html>`;
const server=http.createServer((req,res)=>{if(req.url==='/case-workspace.mjs'){res.setHeader('content-type','text/javascript');res.end(module);}else{res.setHeader('content-type','text/html; charset=utf-8');res.end(html);}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const host='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
try{
 for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:393,height:873}]]){
  const ctx=await browser.newContext({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'});await ctx.route('**/*',r=>new URL(r.request().url()).origin===host?r.continue():r.abort());
  const p=await ctx.newPage();p.on('dialog',d=>d.accept());const errors=[];p.on('pageerror',e=>errors.push(String(e.message)));
  await p.goto(host);await p.getByRole('button',{name:'Dosyayı aç'}).waitFor();
  const consent=p.getByRole('button',{name:'Onayla ve ödeme aşamasına geç'});
  assert(!(await consent.isEnabled()));await p.getByRole('checkbox').check();await consent.click();await p.getByText('Teklif onayınız kaydedildi.',{exact:false}).waitFor();assert.equal(await p.evaluate(()=>fixture.getAccepted()),1);
  await p.getByRole('button',{name:'Dosyayı aç'}).click();await p.getByRole('heading',{name:'TEST — Başvuru sonucu'}).waitFor();assert(await p.getByText('TEST-1234567890ABCDEF12345678',{exact:true}).isVisible());
  const nav=p.getByRole('navigation',{name:'Kişisel dosya sekmeleri'});assert.equal(await nav.getByRole('button').count(),7);
  const tab=label=>nav.getByRole('button',{name:label,exact:true}).click();
  await tab('Evraklar');await p.getByLabel('Konu',{exact:true}).fill('Belge taslağı');await p.getByLabel('İçerik').fill('Sentetik belge');
  await tab('Talep ve işlemler');await p.getByLabel('Konu',{exact:true}).fill('Talep taslağı');await p.getByLabel('İçerik').fill('Sentetik talep');
  await tab('Evraklar');assert.equal(await p.getByLabel('İçerik').inputValue(),'Sentetik belge');
  await tab('Talep ve işlemler');assert.equal(await p.getByLabel('İçerik').inputValue(),'Sentetik talep');
  await p.getByRole('button',{name:'Dosyaya gönder'}).click();await p.getByText('Gönderim doğrulanamadı.',{exact:false}).waitFor();await p.getByRole('button',{name:'Dosyaya gönder'}).click();await p.getByText('Alındı referansı:',{exact:false}).waitFor();
  const calls=await p.evaluate(()=>fixture.calls);assert.equal(calls.length,2);assert.equal(calls[0].submission,calls[1].submission);assert.equal(calls[0].kind,'REQUEST');
  await tab('Safahat');assert(await p.getByText('Sentetik açılış').isVisible());
  await tab('Ödeme bilgileri');assert(await p.getByText('Gerçek tahsilat değildir.').isVisible());
  assert.equal(await p.evaluate(()=>fixture.w.openResultForApplication('00000000-0000-4000-8000-000000000099')),false);
  assert(await p.getByText('Ödeme ve dosya açılışı henüz doğrulanmadı.').isVisible());
  assert.equal(await p.evaluate(()=>fixture.w.openResultForApplication(fixture.intake)),true);
  await p.evaluate(async()=>{fixture.r.status='CLOSED';await fixture.w.open(fixture.r.id,'documents');});assert(await p.getByText('Dosya kapalı; yeni gönderim yapılamaz.').isVisible());assert.equal(await p.getByRole('button',{name:'Dosyaya gönder'}).count(),0);
  await p.evaluate(()=>fixture.w.clear());assert.equal(await p.getByRole('navigation',{name:'Kişisel dosya sekmeleri'}).count(),0);assert.equal(await p.getByText('Sentetik dosya',{exact:true}).count(),0);
  assert.equal(errors.length,0,JSON.stringify(errors));console.log('PASS '+name+' consent, test receipt, seven tabs, per-tab drafts, idempotent retry, status, closed case, logout');
  await ctx.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}

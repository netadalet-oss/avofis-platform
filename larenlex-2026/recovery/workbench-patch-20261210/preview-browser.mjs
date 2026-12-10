import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const out=process.env.LLX_TEST_OUTPUT;
assert(out);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const results=[];
const token='SENTETIK TEST — İı Şş Ğğ Üü Öö Çç';
try {
 for(const [name,host,viewport] of [
  ['desktop','https://larenlex-is-platformu-kullanim-rehberi-oak0e1kxy.vercel.app',{width:1440,height:1000}],
  ['mobile','https://larenlex-is-platformu-kullanim-rehberi-oak0e1kxy.vercel.app',{width:390,height:844}]
 ]){
  const ctx=await browser.newContext({viewport,acceptDownloads:true,isMobile:name==='mobile',hasTouch:name==='mobile'});
  // Only public read requests are permitted; no signups, mutations or real client data.
  await ctx.route('**/*',route=>['GET','HEAD','OPTIONS'].includes(route.request().method())?route.continue():route.abort());
  const page=await ctx.newPage(); page.setDefaultTimeout(25000);
  page.on('dialog',d=>d.accept());
  try {
   const home=await page.goto(host+'/',{waitUntil:'domcontentloaded'});
   assert.equal(home.status(),200);
   const forms=await page.goto(host+'/formlar',{waitUntil:'domcontentloaded'});
   assert.equal(forms.status(),200);
   await page.waitForFunction(()=>document.querySelectorAll('#service option').length===555);
   const services=await page.locator('#service option').evaluateAll(nodes=>nodes.map(n=>n.value).filter(Boolean));
   assert.equal(services.length,554);assert.equal(new Set(services).size,554);
   // Find a genuine public form with a candidate slot and a CSV control in the same service.
   // Keep the search bounded and deterministic. No guessed service IDs.
   let selected=null;
   for(const id of services.slice(0,40)){
    await page.locator('#search').fill(id);
    await page.locator('#service').selectOption(id);
    await page.waitForFunction(()=>document.querySelector('#serviceStats').textContent.includes('form kaydı'));
    const f=await page.locator('#form option').evaluateAll(nodes=>nodes.filter(n=>n.value&&/· [1-9][0-9]* alan/.test(n.textContent)).map(n=>n.value));
    if(!f.length)continue;
    await page.locator('#form').selectOption(f[0]);
    await page.waitForFunction(()=>document.querySelector('#sourceStatus').textContent.startsWith('SHA-256 doğrulandı:'));
    const controls=await page.locator('#control option').evaluateAll(nodes=>nodes.map(n=>n.value).filter(p=>/\.csv$/i.test(p)));
    for(const c of controls.slice(0,8)){
     await page.locator('#control').selectOption(c);
     await page.waitForFunction(()=>document.querySelector('#controlPanel').textContent.includes('SHA-256 doğrulandı'));
     const count=await page.locator('#controlPanel select').count();
     if(count){selected={id,path:f[0],control:c};break;}
    }
    if(selected)break;
   }
   assert(selected,'no form with candidate field and CSV control found');
   assert(await page.locator('#fields textarea').count()>0);
   const original=await page.locator('#original').textContent();
   assert.equal(await page.locator('#preview').inputValue(),original);
   await page.locator('#fields textarea').first().fill(token);
   await page.locator('#prepare').click();
   assert((await page.locator('#preview').inputValue()).includes(token));
   assert.equal(await page.locator('#original').textContent(),original);
   const before=await page.locator('#preview').inputValue();
   await page.locator('#search').fill('NO_MATCH_LLX_SYNTHETIC_20261210');
   assert.equal(await page.locator('#service').inputValue(),selected.id);
   assert.equal(await page.locator('#preview').inputValue(),before);
   assert(await page.locator('#service option:checked').textContent().then(s=>s.includes('seçili; arama dışında')));
   await page.locator('#search').fill(selected.id);
   await page.locator('#controlPanel select').first().selectOption('OBSERVED');
   assert.equal(await page.locator('#controlPanel select').first().inputValue(),'OBSERVED');
   assert(await page.locator('#save').isDisabled());
   assert(await page.locator('#list').isDisabled());
   assert(await page.locator('#logout').isDisabled());
   const files={};
   for(const [button,ext] of [['pdf','pdf'],['docx','docx'],['json','json']]){
    const download=page.waitForEvent('download',{timeout:45000});
    await page.locator('#'+button).click();
    const d=await download;
    const dest=join(out,name+'.'+ext);await d.saveAs(dest);
    const bytes=await readFile(dest);assert(bytes.length>100,ext);
    files[ext]={bytes:bytes.length,path:dest};
    if(ext==='pdf')assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    if(ext==='docx')assert.equal(bytes.subarray(0,2).toString(),'PK');
    if(ext==='json'){
     const data=JSON.parse(bytes.toString('utf8'));
     assert.equal(data.service,selected.id);assert.equal(data.path,selected.path);
     assert.equal(data.legalApproved,false);assert.equal(data.submitted,false);
     assert.equal(Object.values(data.values)[0],token);
     assert.equal(data.states[selected.control]['1'],'OBSERVED');
    }
   }
   await page.locator('#local').setInputFiles(files.json.path);
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Yerel taslak doğrulanarak açıldı.'));
   assert((await page.locator('#preview').inputValue()).includes(token));
   await page.locator('#control').selectOption(selected.control);
   await page.waitForFunction(()=>document.querySelector('#controlPanel select')?.value==='OBSERVED');
   await page.locator('#clear').click();
   await page.waitForFunction(()=>document.querySelector('#preview').value===document.querySelector('#original').textContent);
   // Explicitly check quarantined original: cannot open or export it.
   await page.locator('#search').fill('P4/294');
   await page.locator('#service').selectOption('P4/294');
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('#form option')).some(o=>o.textContent.includes('özgün dosya eksik')));
   const missing=await page.locator('#form option').evaluateAll(nodes=>nodes.find(n=>n.textContent.includes('özgün dosya eksik'))?.value);
   assert(missing);
   await page.locator('#form').selectOption(missing);
   await page.waitForFunction(()=>document.querySelector('#sourceStatus').textContent.includes('Karantina'));
   assert(await page.locator('#pdf').isDisabled());assert(await page.locator('#docx').isDisabled());
   await page.locator('#search').fill('P1/511');
   await page.locator('#service').selectOption('P1/511');
   await page.waitForFunction(()=>document.querySelectorAll('#refs a').length>0);
   const links=await page.locator('#refs a').evaluateAll(nodes=>nodes.map(a=>({href:a.href,target:a.target,rel:a.rel})));
   assert(links.length>0);
   for(const a of links){assert.equal(new URL(a.href).protocol,'https:');assert.equal(a.target,'_blank');assert(a.rel.includes('noopener')&&a.rel.includes('noreferrer'));}
   assert((await page.locator('#refs').textContent()).includes('doğrulama açık'));
   results.push({selectionPreserved:true,sourceLinks:links.length,name,host,viewport,services:554,form: true,control:true,pdfBytes:files.pdf.bytes,docxBytes:files.docx.bytes,jsonBytes:files.json.bytes,localRestore:true,anonymousWriteDisabled:true,quarantine:true});
   console.log(JSON.stringify(results.at(-1)));
  }finally{await ctx.close();}
 }
 await writeFile(join(out,'browser-acceptance.json'),JSON.stringify(results,null,2));
}finally{await browser.close();}

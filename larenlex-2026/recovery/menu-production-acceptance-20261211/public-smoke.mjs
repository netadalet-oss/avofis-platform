import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const modules=[{"id":"M01","label":"Genel bilgi ve destek","internal":false},{"id":"M02","label":"Hukuk araştırması ve kaynak talebi","internal":false},{"id":"M03","label":"Hizmet ve yetki kapsamı","internal":false},{"id":"M04","label":"Yeni hizmet başvurusu","internal":false},{"id":"M05","label":"Hesap ve temsil bilgileri","internal":false},{"id":"M06","label":"Teklif ve fiyat bilgisi talebi","internal":false},{"id":"M07","label":"Sözleşme ve değişiklik talebi","internal":false},{"id":"M08","label":"Fatura ve ödeme hakkında soru","internal":false},{"id":"M09","label":"Dosya ve evrak talebi","internal":false},{"id":"M10","label":"Randevu ve iş planı","internal":false},{"id":"M11","label":"Teslim ve revizyon talebi","internal":false},{"id":"M12","label":"İletişim ve bildirim talebi","internal":false},{"id":"M13","label":"Uzman incelemesi talebi","internal":false},{"id":"M16","label":"Uzman, partner ve tercüman talebi","internal":false},{"id":"M17","label":"Kurum işlemi hakkında bilgi","internal":false},{"id":"M18","label":"Sınır ötesi işlem ve temsil","internal":false},{"id":"M19","label":"Göç, eğitim, çalışma ve aile","internal":false},{"id":"M20","label":"Ticaret, ithalat ve ihracat","internal":false},{"id":"M21","label":"Dil ve çeviri talebi","internal":false},{"id":"M22","label":"Gizlilik ve veri hakları talebi","internal":false},{"id":"M24","label":"Teknik destek ve mobil erişim","internal":false}];
const browser=await chromium.launch({headless:true});
try{
 for(const [host,name,viewport] of [["https://avofis.com","desktop",{width:1440,height:900}],["https://www.avofis.com","mobile",{width:393,height:873}]]){
  const ctx=await browser.newContext({viewport,isMobile:name==="mobile",hasTouch:name==="mobile"});
  await ctx.route("**/*",route=>["GET","HEAD","OPTIONS"].includes(route.request().method())?route.continue():route.abort());
  const page=await ctx.newPage();page.setDefaultTimeout(25000);
  assert.equal((await page.goto(host+"/",{waitUntil:"domcontentloaded"})).status(),200);
  const nav=page.locator("#avofis-operation-nav");await nav.waitFor();assert.deepEqual(await nav.locator("a").evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href"))),["/hizmet-merkezi","/hizmet-katalogu","/basvuru","/formlar","/dosyalarim"]);
  await nav.locator("a[href='/hizmet-merkezi']").click();await page.locator("#service-topics").waitFor();
  assert.deepEqual(await page.locator("#service-topics a").evaluateAll(nodes=>nodes.map(a=>({href:a.getAttribute("href"),label:a.textContent}))),modules.map(m=>({href:"/basvuru?module="+m.id,label:m.label})));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"navigation overflow");
  for(const m of modules){const r=await page.goto(host+"/basvuru?module="+m.id,{waitUntil:"domcontentloaded"});assert.equal(r.status(),200);await page.waitForFunction(code=>document.querySelector("#module")?.value===code,m.id);assert.equal(await page.locator("h1").textContent(),m.label);assert.equal(await page.locator("#submit-panel").isVisible(),false);}
  assert.equal((await page.goto(host+"/formlar",{waitUntil:"domcontentloaded"})).status(),200);await page.waitForFunction(()=>document.querySelectorAll("#service option").length===555);assert.equal(await page.locator("#save").isDisabled(),true);assert.equal(await page.locator("#metrics,#serviceStats").count(),0);
  assert.equal((await page.goto(host+"/dosyalarim",{waitUntil:"domcontentloaded"})).status(),200);await page.waitForFunction(()=>document.querySelector("h1")?.textContent==="Başvurularım");assert.equal(await page.locator("#list-panel").isVisible(),false);
  console.log(JSON.stringify({host,name,publicTopics:21,publicServices:554,anonymousPrivateWrites:false,productionWrites:0}));
  await ctx.close();
 }
}finally{await browser.close();}

import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const modules=[{"id":"M01","label":"Genel bilgi ve destek","internal":false},{"id":"M02","label":"Hukuk araştırması ve kaynak talebi","internal":false},{"id":"M03","label":"Hizmet ve yetki kapsamı","internal":false},{"id":"M04","label":"Yeni hizmet başvurusu","internal":false},{"id":"M05","label":"Hesap ve temsil bilgileri","internal":false},{"id":"M06","label":"Teklif ve fiyat bilgisi talebi","internal":false},{"id":"M07","label":"Sözleşme ve değişiklik talebi","internal":false},{"id":"M08","label":"Fatura ve ödeme hakkında soru","internal":false},{"id":"M09","label":"Dosya ve evrak talebi","internal":false},{"id":"M10","label":"Randevu ve iş planı","internal":false},{"id":"M11","label":"Teslim ve revizyon talebi","internal":false},{"id":"M12","label":"İletişim ve bildirim talebi","internal":false},{"id":"M13","label":"Uzman incelemesi talebi","internal":false},{"id":"M16","label":"Uzman, partner ve tercüman talebi","internal":false},{"id":"M17","label":"Kurum işlemi hakkında bilgi","internal":false},{"id":"M18","label":"Sınır ötesi işlem ve temsil","internal":false},{"id":"M19","label":"Göç, eğitim, çalışma ve aile","internal":false},{"id":"M20","label":"Ticaret, ithalat ve ihracat","internal":false},{"id":"M21","label":"Dil ve çeviri talebi","internal":false},{"id":"M22","label":"Gizlilik ve veri hakları talebi","internal":false},{"id":"M24","label":"Teknik destek ve mobil erişim","internal":false}];
const publicHost="https://larenlex-is-platformu-kullanim-rehberi-kpjjfr0mp.vercel.app", adminHost="https://avofis-platform-admin-67dml23wp-netadalet-oss-projects.vercel.app";
const routes=["/","/dashboard","/cases","/guest-intake","/cms","/audit","/settings","/users","/roles","/media","/forum","/statutes","/careers","/notifications","/analytics","/menus"];
const browser=await chromium.launch({headless:true});
try{
 for(const [name,viewport] of [["desktop",{width:1440,height:900}],["mobile",{width:393,height:873}]]){
  const ctx=await browser.newContext({viewport,isMobile:name==="mobile",hasTouch:name==="mobile"});
  await ctx.route("**/*",route=>["GET","HEAD","OPTIONS"].includes(route.request().method())?route.continue():route.abort());
  const page=await ctx.newPage();page.setDefaultTimeout(25000);
  assert.equal((await page.goto(publicHost+"/",{waitUntil:"domcontentloaded"})).status(),200);
  const nav=page.locator("#avofis-operation-nav");await nav.waitFor();assert.equal(await nav.locator("a").count(),4);
  await nav.locator("a[href='/hizmet-merkezi']").click();await page.locator("#service-topics").waitFor();
  const links=await page.locator("#service-topics a").evaluateAll(nodes=>nodes.map(a=>({href:a.getAttribute("href"),label:a.textContent})));
  assert.deepEqual(links,modules.map(m=>({href:"/basvuru?module="+m.id,label:m.label})));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"navigation overflow");
  for(const m of modules){
   const response=await page.goto(publicHost+"/basvuru?module="+m.id,{waitUntil:"domcontentloaded"});assert.equal(response.status(),200);
   await page.waitForFunction(code=>document.querySelector("#module")?.value===code,m.id);
   assert.equal(await page.locator("h1").textContent(),m.label);
   assert.equal(await page.locator("#submit-panel").isVisible(),false);
  }
  assert.equal((await page.goto(publicHost+"/dosyalarim",{waitUntil:"domcontentloaded"})).status(),200);
  await page.waitForFunction(()=>document.querySelector("h1")?.textContent==="Başvurularım");assert.equal(await page.locator("#list-panel").isVisible(),false);
  if(process.env.AVOFIS_SCOPE==="public"){console.log(JSON.stringify({name,publicTopics:21,internalTopics:0,trackingRequiresLogin:true,productionWrites:0}));await ctx.close();continue;}
  for(const r of routes){
   const res=await page.goto(adminHost+r,{waitUntil:"domcontentloaded"});assert.equal(res.status(),200);
   await page.waitForURL(u=>u.pathname==="/auth/login"||u.pathname==="/login");
   try{await page.locator("input[type=password]").waitFor({state:"visible"});}catch(e){console.error("Unauthenticated admin route:",r,"login path:",new URL(page.url()).pathname,"title:",await page.title(),"body:",(await page.locator("body").innerText()).slice(0,350));throw e;}
   assert.equal(await page.locator("input[type=password]").count(),1);
   assert.equal(await page.getByText("İç işlem notu (müşteriye görünmez)").count(),0);
   if(r==="/guest-intake")assert.equal(new URL(page.url()).searchParams.get("next"),r);
  }
  console.log(JSON.stringify({name,publicTopics:21,internalTopics:0,adminProtectedRoutes:routes.length,trackingRequiresLogin:true,productionWrites:0}));
  await ctx.close();
 }
 if(process.env.AVOFIS_SCOPE==="public")process.exitCode=0;
 else {
 // Test client-side admin navigation with an isolated, mocked session; never send a synthetic token to a real provider.
 const ctx=await browser.newContext({viewport:{width:1440,height:900}});
 const uid="00000000-0000-4000-8000-000000000033",email="synthetic@example.invalid",now=Math.floor(Date.now()/1000);
 const enc=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
 const token=enc({alg:"HS256",typ:"JWT"})+"."+enc({sub:uid,role:"authenticated",aal:"aal2",amr:[{method:"password",timestamp:now},{method:"totp",timestamp:now}],exp:now+3600,iat:now})+".synthetic";
 const user={id:uid,email,email_confirmed_at:"2026-01-01T00:00:00Z",created_at:"2026-01-01T00:00:00Z",is_anonymous:false,app_metadata:{},user_metadata:{},aud:"authenticated",factors:[]};
 await ctx.addInitScript(({token,user,now})=>{localStorage.setItem("sb-akigckpsktdxudumiwvm-auth-token",JSON.stringify({access_token:token,refresh_token:"synthetic-no-real-token",token_type:"bearer",expires_at:now+3600,expires_in:3600,user}));},{token,user,now});
 await ctx.route("https://*.supabase.co/**",async route=>{
  const req=route.request(),u=new URL(req.url()),cors={"Access-Control-Allow-Origin":adminHost,"Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"GET,HEAD,POST,OPTIONS","Access-Control-Expose-Headers":"content-range"};
  if(req.method()==="OPTIONS")return route.fulfill({status:204,headers:cors});
  if(u.pathname==="/auth/v1/user")return route.fulfill({status:200,headers:cors,contentType:"application/json",body:JSON.stringify(user)});
  if(u.pathname==="/rest/v1/profiles"&&req.method()==="GET")return route.fulfill({status:200,headers:cors,contentType:"application/json",body:JSON.stringify({id:uid,role:"admin"})});
  if(req.method()==="HEAD")return route.fulfill({status:200,headers:{...cors,"content-range":"*/0"},body:""});
  if(req.method()==="GET"&&u.pathname.startsWith("/rest/v1/"))return route.fulfill({status:200,headers:cors,contentType:"application/json",body:"[]"});
  if(req.method()==="POST"&&u.pathname==="/rest/v1/rpc/avofis_guest_admin_list")return route.fulfill({status:200,headers:cors,contentType:"application/json",body:"[]"});
  return route.abort();
 });
 const p=await ctx.newPage();await p.goto(adminHost+"/",{waitUntil:"domcontentloaded"});
 await p.getByRole("heading",{name:"AVOfis yönetim merkezi"}).waitFor({timeout:30000});
 const sections=["users","roles","media","forum","statutes","careers","notifications","analytics","menus"];
 for(const id of sections){await p.goto(adminHost+"/"+id,{waitUntil:"domcontentloaded"});await p.getByRole("link",{name:"İlgili hazırlık bilgilerini aç ve kaydet"}).waitFor();assert.equal(await p.getByRole("link",{name:"İlgili hazırlık bilgilerini aç ve kaydet"}).getAttribute("href"),"/settings#admin_"+id);}
 console.log("PASS: nine authenticated navigation pages rendered with synthetic AAL2 session; no real authentication or writes");
 await ctx.close();
 }
}finally{await browser.close();}

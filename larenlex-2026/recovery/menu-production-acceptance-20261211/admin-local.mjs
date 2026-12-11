import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const host="http://127.0.0.1:3001";
const routes=["/","/dashboard","/cases","/guest-intake","/cms","/audit","/settings","/users","/roles","/media","/forum","/statutes","/careers","/notifications","/analytics","/menus"];
const browser=await chromium.launch({headless:true});
try{
 for(const [name,viewport] of [["desktop",{width:1440,height:900}],["mobile",{width:393,height:873}]]){
  const ctx=await browser.newContext({viewport,isMobile:name==="mobile",hasTouch:name==="mobile"});
  await ctx.route("https://*.supabase.co/**",r=>r.abort());
  const p=await ctx.newPage();p.setDefaultTimeout(25000);
  for(const r of routes){
   assert.equal((await p.goto(host+r,{waitUntil:"domcontentloaded"})).status(),200);
   await p.waitForURL(u=>u.pathname==="/auth/login"||u.pathname==="/login");
   await p.locator("input[type=password]").waitFor({state:"visible"});
   if(r==="/guest-intake")assert.equal(new URL(p.url()).searchParams.get("next"),r);
   assert.equal(await p.getByText("İç işlem notu (müşteriye görünmez)").count(),0);
  }
  console.log(name+": "+routes.length+" protected routes return to application login");
  await ctx.close();
 }
 const uid="00000000-0000-4000-8000-000000000033",email="synthetic@example.invalid",now=Math.floor(Date.now()/1000);
 const enc=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
 const user={id:uid,email,email_confirmed_at:"2026-01-01T00:00:00Z",created_at:"2026-01-01T00:00:00Z",is_anonymous:false,app_metadata:{provider:"email",providers:["email"]},user_metadata:{},aud:"authenticated",role:"authenticated",identities:[],factors:[{id:"00000000-0000-4000-8000-000000000034",factor_type:"totp",status:"verified",friendly_name:"Synthetic fixture",created_at:"2026-01-01T00:00:00Z",updated_at:"2026-01-01T00:00:00Z"}]};
 for(const [role,aal] of [["admin","aal2"],["customer","aal2"],["admin","aal1"]]){
  const ctx=await browser.newContext({viewport:{width:1440,height:900}});
  const token=enc({alg:"HS256",typ:"JWT"})+"."+enc({sub:uid,aud:"authenticated",role:"authenticated",email,iss:"https://akigckpsktdxudumiwvm.supabase.co/auth/v1",session_id:"00000000-0000-4000-8000-000000000035",is_anonymous:false,aal,amr:[{method:"password",timestamp:now},...(aal==="aal2"?[{method:"totp",timestamp:now}]:[])],exp:now+3600,iat:now})+"."+Buffer.alloc(32,7).toString("base64url");
  await ctx.addInitScript(({token,user,now})=>{localStorage.setItem("sb-akigckpsktdxudumiwvm-auth-token",JSON.stringify({access_token:token,refresh_token:"synthetic-no-real-token",token_type:"bearer",expires_at:now+3600,expires_in:3600,user}));},{token,user,now});
  const records={jobs:[],topics:[],media_assets:[]};let writes=0;
  const rid="00000000-0000-4000-8000-000000000044",intake={id:rid,owner_id:"00000000-0000-4000-8000-000000000055",created_at:"2026-01-01T00:00:00Z",updated_at:"2026-01-01T00:00:00Z",module_code:"M04",country:"NL",service_reference:"",subject:"Synthetic offer request",request_text:"Synthetic request text",state:"RECEIVED",customer_message:"",revision:1};
  let flow={phase:"RECEIVED",offer_version:0,user_code:null,amount_cents:null,decision:"",form_labels:[],form_answers:null,messages:[],notices:[]};
  await ctx.route("https://*.supabase.co/**",async route=>{
   const req=route.request(),u=new URL(req.url()),cors={"Access-Control-Allow-Origin":host,"Access-Control-Allow-Headers":req.headers()["access-control-request-headers"]||"apikey,authorization,content-type,accept,x-client-info,prefer,range,x-supabase-api-version","Access-Control-Allow-Methods":"GET,HEAD,POST,PATCH,OPTIONS","Access-Control-Expose-Headers":"content-range"}; console.log("fixture",req.method(),u.pathname);
   if(req.method()==="OPTIONS")return route.fulfill({status:204,headers:cors});
   const json=data=>route.fulfill({status:200,headers:cors,contentType:"application/json",body:JSON.stringify(data)});
   if(u.pathname==="/auth/v1/user")return json(user);
   if(u.pathname==="/rest/v1/profiles"&&req.method()==="GET")return json([{id:uid,role}]);
   if(req.method()==="HEAD")return route.fulfill({status:200,headers:{...cors,"content-range":"*/0"},body:""});
   const table=u.pathname.split("/").pop();
   if(Object.hasOwn(records,table)){
    if(req.method()==="GET")return json(records[table]);
    if(req.method()==="POST"||req.method()==="PATCH"){
     assert.equal(role,"admin");assert.equal(aal,"aal2");const body=req.postDataJSON();
     assert(!("id" in body));assert(!("office_id" in body));
     if(req.method()==="POST"){const row={id:"00000000-0000-4000-8000-0000000000"+String(++writes).padStart(2,"0"),created_at:"2026-01-01T00:00:00Z",...body};records[table].push(row);return json(row);}
     assert(u.searchParams.get("id")?.startsWith("eq."));const row=records[table].find(x=>"eq."+x.id===u.searchParams.get("id"));assert(row);
     for(const [k,v] of Object.entries(body)){assert.equal(u.searchParams.get(k),"eq."+row[k]);row[k]=v;}writes++;return json(row);
    }
   }
   if(u.pathname==="/rest/v1/avofis_intake"&&req.method()==="GET")return json(u.searchParams.has("id")?intake:[intake]);
   if(u.pathname==="/rest/v1/avofis_intake_work"&&req.method()==="GET")return json([]);
   if(u.pathname==="/rest/v1/rpc/avofis_offer_admin_read"){assert.equal(role,"admin");assert.equal(aal,"aal2");assert.equal(req.postDataJSON().p_id,rid);return json(flow);}
   if(u.pathname==="/rest/v1/rpc/avofis_offer_decide"){assert.equal(role,"admin");assert.equal(aal,"aal2");const b=req.postDataJSON();assert.equal(b.p_id,rid);assert.equal(b.p_revision,1);assert.equal(b.p_reason,"Synthetic positive decision");assert.equal(b.p_amount,1234);assert.deepEqual(b.p_fields,["Fixture name","Fixture information"]);assert.equal(b.p_accept,true);flow={...flow,phase:"OFFERED",offer_version:1,user_code:"USR-"+"A".repeat(24),amount_cents:b.p_amount,decision:b.p_reason,form_labels:b.p_fields,messages:[{sender:"CUSTOMER",body:"Synthetic additional message",created_at:"2026-01-01T00:00:00Z"}],notices:[{event:"OFFER",channel:"email",status:"PENDING",created_at:"2026-01-01T00:00:00Z"}]};return json({phase:"OFFERED"});}
   if(u.pathname==="/rest/v1/rpc/avofis_offer_admin_reply"){assert.equal(role,"admin");assert.equal(aal,"aal2");const b=req.postDataJSON();assert.equal(b.p_id,rid);assert.equal(b.p_body,"Synthetic reply");flow.messages.push({sender:"ADMIN",body:b.p_body,created_at:"2026-01-01T00:00:00Z"});return json(true);}
   if(req.method()==="GET"&&u.pathname.startsWith("/rest/v1/"))return json([]);
   if(req.method()==="POST"&&u.pathname==="/rest/v1/rpc/avofis_guest_admin_list")return json([]);
   return route.abort();
  });
  const p=await ctx.newPage();p.on("console",m=>{if(m.type()==="error")console.log("browser error",m.text().slice(0,200));});p.on("requestfailed",r=>console.log("request failed",new URL(r.url()).pathname,r.failure()?.errorText));await p.goto(host+"/",{waitUntil:"domcontentloaded"});
  if(role==="customer"){await p.getByText("Erişim reddedildi",{exact:true}).waitFor();console.log("Non-admin denied");}
  else if(aal==="aal1"){await p.getByRole("heading",{name:"Yönetici güvenliği · MFA"}).waitFor();assert.equal(await p.getByRole("heading",{name:"AVOfis yönetim merkezi"}).count(),0);console.log("AAL1 cannot access admin navigation");}
  else{
   try{await p.getByRole("heading",{name:"AVOfis yönetim merkezi"}).waitFor({timeout:30000});}catch(e){console.log("fixture route",new URL(p.url()).pathname,"body",(await p.locator("body").innerText()).slice(0,400));throw e;}
   const sections=["users","roles","media","forum","statutes","careers","notifications","analytics","menus"];
   for(const id of sections){await p.goto(host+"/"+id,{waitUntil:"domcontentloaded"});const link=p.getByRole("link",{name:"İlgili hazırlık bilgilerini aç ve kaydet"});await link.waitFor();assert.equal(await link.getAttribute("href"),"/settings#admin_"+id);}
   console.log("Nine admin sections rendered with synthetic AAL2 identity");
   await p.goto(host+"/careers");const jobs=p.getByRole("article").filter({has:p.getByRole("heading",{name:"İç ilan kayıtları"})});
   await jobs.getByRole("button",{name:"Yeni iç kayıt"}).click();await jobs.getByLabel("İlan başlığı").fill("Synthetic vacancy");await jobs.getByLabel("Açıklama").fill("Synthetic description, not a real vacancy");await jobs.getByRole("button",{name:"Kaydet",exact:true}).click();
   await jobs.getByText("İç kayıt kaydedildi. Kamuya yayın yapılmadı.").waitFor();await jobs.getByText("Synthetic vacancy",{exact:true}).waitFor();await jobs.getByRole("button",{name:"Düzenle",exact:true}).click();await jobs.getByLabel("İlan başlığı").fill("Edited synthetic vacancy");await jobs.getByRole("button",{name:"Kaydet",exact:true}).click();await jobs.getByText("İç kayıt kaydedildi. Kamuya yayın yapılmadı.").waitFor();await jobs.locator("strong").filter({hasText:"Edited synthetic vacancy"}).waitFor();
   await p.goto(host+"/forum");const topics=p.getByRole("article").filter({has:p.getByRole("heading",{name:"Forum konu kayıtları"})});await topics.getByRole("button",{name:"Yeni iç kayıt"}).click();await topics.getByLabel("Konu başlığı").fill("Synthetic forum topic");await topics.getByRole("button",{name:"Kaydet",exact:true}).click();await topics.getByText("İç kayıt kaydedildi. Kamuya yayın yapılmadı.").waitFor();await topics.locator("strong").filter({hasText:"Synthetic forum topic"}).waitFor();assert.equal(records.topics[0].created_by,uid);
   await p.goto(host+"/media");const media=p.getByRole("article").filter({has:p.getByRole("heading",{name:"Medya referansları"})});await media.getByRole("button",{name:"Yeni iç kayıt"}).click();await media.getByLabel("Dosya adı").fill("Synthetic reference");await media.getByLabel("Gizli bilgi içermeyen HTTPS adresi").fill("https://example.invalid/test.pdf");await media.getByRole("button",{name:"Kaydet",exact:true}).click();await media.getByText("İç kayıt kaydedildi. Kamuya yayın yapılmadı.").waitFor();await media.locator("strong").filter({hasText:"Synthetic reference"}).waitFor();assert.equal(writes,4);
   await p.goto(host+"/audit");await p.getByLabel("Denetim alanı").selectOption("content");await p.getByText("Yönetim denetim izi",{exact:true}).waitFor();
   console.log("PASS: internal job create/edit with optimistic guard, forum topic and media reference create; audit switch; mocked writes only");
   p.on("dialog",d=>d.accept());await p.goto(host+"/cases");await p.getByRole("button",{name:"Synthetic offer request",exact:false}).click();await p.getByRole("heading",{name:"Ön değerlendirme, teklif ve müşteri iletişimi"}).waitFor();
   await p.getByLabel("Kısa karar açıklaması veya ret gerekçesi").fill("Synthetic positive decision");await p.getByLabel("Toplam ücret teklifi (EUR)").fill("12.34");await p.getByLabel("Kişiye özel form alanları (her satır bir soru veya bilgi alanı)").fill("Fixture name\nFixture information");await p.getByRole("button",{name:"Olumlu değerlendirmeyi kaydet"}).click();
   await p.getByText("Synthetic additional message",{exact:true}).waitFor();await p.getByText("Kullanıcı kodu: USR-"+"A".repeat(24),{exact:true}).waitFor();await p.getByText("OFFER · email · Gönderim bekliyor",{exact:true}).waitFor();
   await p.getByLabel("Yanıt",{exact:true}).fill("Synthetic reply");await p.getByRole("button",{name:"Yanıt gönder",exact:true}).click();await p.getByText("Synthetic reply",{exact:true}).waitFor();assert.equal(await p.getByRole("button",{name:"Dosya erişim kodu oluştur"}).count(),0);
   console.log("PASS: admin offer, personalized fields, uncategorized message reply and queued notification, no unpaid file issuance");
  }
  await ctx.close();
 }
}finally{await browser.close();}

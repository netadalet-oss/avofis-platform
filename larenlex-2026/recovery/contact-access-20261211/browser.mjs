import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const host=process.env.CONTACT_HOST||"https://larenlex-is-platformu-kullanim-rehberi-cogszu5p9.vercel.app";
assert(["https://larenlex-is-platformu-kullanim-rehberi-cogszu5p9.vercel.app","https://avofis.com","https://www.avofis.com"].includes(host));
const authOrigin="https://akigckpsktdxudumiwvm.supabase.co",uid="00000000-0000-4000-8000-000000000033",rid="00000000-0000-4000-8000-000000000035";
const caseNumber="AV-"+"A".repeat(24),caseCode="a".repeat(32);
const browser=await chromium.launch({headless:true});
try{
 const live=await browser.newContext();
 await live.route('**/*',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())?r.continue():r.abort());
 const lp=await live.newPage();await lp.goto(host+"/basvuru",{waitUntil:"domcontentloaded"});
 await lp.waitForFunction(()=>!document.querySelector("#provider-status")?.textContent.includes("kontrol ediliyor"));
 const real=await lp.evaluate(async()=>{
  const {config}=await import('/customer-config.mjs');
  const r=await fetch(config.url+'/auth/v1/settings',{headers:{apikey:config.key},cache:'no-store'});
  if(!r.ok)return {http:r.status};
  const s=await r.json();return {http:r.status,email:s.external?.email===true,phone:s.external?.phone===true,google:s.external?.google===true,autoconfirm:s.autoconfirm??null,smsAutoconfirm:s.sms_autoconfirm??null,disableSignup:s.disable_signup??null};
 });
 console.log("PUBLIC_AUTH_CONFIGURATION "+JSON.stringify(real));assert.equal(real.http,200);
 await lp.goto(host+"/formlar",{waitUntil:"domcontentloaded"});
 assert.equal(await lp.locator('#password').getAttribute('minlength'),'6');assert.equal(await lp.locator('#save').isDisabled(),true);
 const library=await lp.evaluate(async()=>{try{const m=await import('/workbench-config.mjs');const r=await fetch(m.URL_BASE+'/auth/v1/settings',{headers:{apikey:m.PUBLIC_KEY},cache:'no-store'});if(!r.ok)return {http:r.status};const s=await r.json();return {http:r.status,email:s.external?.email===true,autoconfirm:s.autoconfirm??null,disableSignup:s.disable_signup??null};}catch{return {http:0};}});
 console.log("LIBRARY_AUTH_CONFIGURATION "+JSON.stringify(library));
 await live.close();
 // Email passwordless PKCE link works without requiring a password; the verifier alone may cross a same-origin tab.
 const ec=await browser.newContext();let eRequested=0,eExchange=0;
 const eCors={"Access-Control-Allow-Origin":host,"Access-Control-Allow-Methods":"GET,HEAD,POST,OPTIONS","Access-Control-Allow-Headers":"apikey,authorization,content-type,accept,prefer"};
 await ec.route("https://*.supabase.co/**",async route=>{
  const req=route.request(),u=new URL(req.url());
  const json=data=>route.fulfill({status:200,headers:eCors,contentType:"application/json",body:JSON.stringify(data)});
  if(req.method()==="OPTIONS")return route.fulfill({status:204,headers:{...eCors,"Access-Control-Allow-Headers":req.headers()["access-control-request-headers"]||eCors["Access-Control-Allow-Headers"]}});
  if(u.origin!==authOrigin)return route.abort();
  if(u.pathname==="/auth/v1/settings")return json({external:{email:true,phone:false,google:false},disable_signup:false});
  if(u.pathname==="/auth/v1/otp"){const b=req.postDataJSON();assert.equal(b.email,"synthetic@example.invalid");assert.equal(b.code_challenge_method,"s256");assert.match(b.code_challenge,/^[A-Za-z0-9_-]{43}$/);assert.equal(u.searchParams.get("redirect_to"),host+"/dosyalarim");eRequested++;return json({});}
  if(u.pathname==="/auth/v1/token"&&u.searchParams.get("grant_type")==="pkce"){const b=req.postDataJSON();assert.equal(b.auth_code,"synthetic-email-code");assert.match(b.code_verifier,/^[A-Za-z0-9_-]{43}$/);eExchange++;return json({access_token:"synthetic-email-only"});}
  if(u.pathname==="/auth/v1/user")return json({id:uid,email:"synthetic@example.invalid",email_confirmed_at:"2026-12-11T00:00:00Z",is_anonymous:false});
  if(u.pathname==="/rest/v1/avofis_intake")return json([]);
  return route.abort();
 });
 const ep=await ec.newPage();await ep.goto(host+"/basvuru",{waitUntil:"domcontentloaded"});
 await ep.waitForFunction(()=>document.querySelector("#provider-status")?.textContent.includes("E-posta"));
 await ep.locator("#otp-contact").fill("synthetic@example.invalid");await ep.locator("#otp-send").click();await ep.getByText("Doğrulama isteği gönderildi.",{exact:false}).waitFor();assert.equal(eRequested,1);
 const cb=await ec.newPage();await cb.goto(host+"/dosyalarim?code=synthetic-email-code",{waitUntil:"domcontentloaded"});await cb.locator("#credential-panel").waitFor();assert.equal(eExchange,1);assert(!new URL(cb.url()).searchParams.has("code"));assert.equal(await cb.evaluate(()=>localStorage.getItem("avofis-contact-pkce")),null);console.log("PASS email verification link with PKCE and no password (synthetic provider)");
 await ec.close();
 for(const [name,viewport] of [["desktop",{width:1440,height:900}],["mobile",{width:393,height:873}]]){
 const ctx=await browser.newContext({viewport,isMobile:name==="mobile",hasTouch:name==="mobile"});
 let verified=false,claimed=false,requested=0,passwordChanged=0,submissions=0;
 const cors={"Access-Control-Allow-Origin":host,"Access-Control-Allow-Methods":"GET,HEAD,POST,PUT,OPTIONS","Access-Control-Allow-Headers":"apikey,authorization,content-type,accept,prefer","Access-Control-Expose-Headers":"content-range"};
 await ctx.route("https://*.supabase.co/**",async route=>{
  const req=route.request(),u=new URL(req.url());
  const json=(data,status=200)=>route.fulfill({status,headers:cors,contentType:"application/json",body:JSON.stringify(data)});
  if(req.method()==="OPTIONS")return route.fulfill({status:204,headers:{...cors,"Access-Control-Allow-Headers":req.headers()["access-control-request-headers"]||cors["Access-Control-Allow-Headers"]}});
  if(u.origin!==authOrigin)return route.abort();
  if(u.pathname==="/auth/v1/settings")return json({external:{email:true,phone:true,google:true},autoconfirm:false,sms_autoconfirm:false,disable_signup:false});
  if(u.pathname==="/auth/v1/otp"){assert.deepEqual(req.postDataJSON(),{phone:"+31612345678",channel:"whatsapp",create_user:true});requested++;return json({});}
  if(u.pathname==="/auth/v1/verify"){assert.equal(req.postDataJSON().type,"sms");assert.equal(req.postDataJSON().token,"123456");verified=true;return json({access_token:"synthetic-only"});}
  if(u.pathname==="/auth/v1/token"){assert.equal(req.postDataJSON().phone,"+31612345678");assert.equal(req.postDataJSON().password,"Abc123");verified=true;return json({access_token:"synthetic-only"});}
  if(u.pathname==="/auth/v1/user"&&req.method()==="GET"){assert(verified);assert.equal(req.headers().authorization,"Bearer synthetic-only");return json({id:uid,phone:"+31612345678",phone_confirmed_at:"2026-12-11T00:00:00Z",is_anonymous:false});}
  if(u.pathname==="/auth/v1/user"&&req.method()==="PUT"){assert(verified);assert.equal(req.postDataJSON().password,"Abc123");passwordChanged++;return json({id:uid});}
  if(u.pathname==="/auth/v1/logout"){verified=false;return route.fulfill({status:204,headers:cors});}
  if(u.pathname==="/rest/v1/avofis_intake"&&req.method()==="GET"){assert(verified);assert.equal(u.searchParams.get("owner_id"),"eq."+uid);return json([]);}
  if(u.pathname==="/rest/v1/avofis_intake"&&req.method()==="POST"){const body=req.postDataJSON();assert(verified);assert.equal(body.owner_id,uid);assert.equal(body.module_code,"M04");submissions++;return json([{...body,state:"RECEIVED",created_at:"2026-12-11T00:00:00Z"}]);}
  if(u.pathname==="/rest/v1/rpc/avofis_claim_approved_file"){assert(verified);const b=req.postDataJSON();if(b.p_number===caseNumber&&b.p_code===caseCode&&!claimed){claimed=true;return json(true);}return json(false);}
  if(u.pathname==="/rest/v1/rpc/avofis_my_approved_files"){assert(verified);return json(claimed?[{case_number:caseNumber,subject:"Synthetic approved file",customer_message:"Synthetic public reply",document_title:"Released document",document_text:"Released contents"}]:[]);}
  return route.abort();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(20000);
 await p.goto(host+"/basvuru?module=M04",{waitUntil:"domcontentloaded"});
 await p.waitForFunction(()=>document.querySelector("#provider-status")?.textContent.includes("Telefon"));
 assert.equal(await p.locator("#submit-panel").isVisible(),false);assert.equal(await p.locator("#credential-panel").isVisible(),false);
 await p.locator("#otp-channel").selectOption("whatsapp");await p.locator("#otp-contact").fill("+31612345678");await p.locator("#otp-send").click();
 await p.getByText("Doğrulama isteği gönderildi.",{exact:false}).waitFor();await p.locator("#otp-code").fill("123456");await p.getByRole("button",{name:"Doğrula ve giriş yap"}).click();
 await p.locator("#submit-panel").waitFor();assert.equal(requested,1);
 await p.locator("#subject").fill("Synthetic intake");await p.locator("#request").fill("Synthetic request, no production data");await p.locator("#ack").check();await p.locator("#submit").click();await p.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Başvurunuz alındı"));assert.equal(submissions,1);
 await p.locator("#case-number").fill(caseNumber);await p.locator("#case-code").fill("b".repeat(32));await p.getByRole("button",{name:"Dosyamı aç"}).click();await p.getByText("Dosya veya kod doğrulanamadı.",{exact:false}).waitFor();
 await p.locator("#case-code").fill(caseCode);await p.getByRole("button",{name:"Dosyamı aç"}).click();await p.getByText("Released contents",{exact:true}).waitFor();assert(claimed);
 await p.locator("#new-password").fill("abc123");await p.locator("#repeat-password").fill("abc123");await p.getByRole("button",{name:"Parolayı kaydet"}).click();await p.getByText("Parolalar eşleşmeli;",{exact:false}).waitFor();assert.equal(passwordChanged,0);
 await p.locator("#new-password").fill("Abc123");await p.locator("#repeat-password").fill("Abc123");await p.getByRole("button",{name:"Parolayı kaydet"}).click();await p.getByText("Parola değiştirildi.",{exact:true}).waitFor();assert.equal(passwordChanged,1);
 await p.locator("#logout").click();await p.locator("#auth-form").waitFor();assert.equal(await p.locator("#credential-panel").isVisible(),false);assert.equal(await p.getByText("Released contents",{exact:true}).count(),0);
 await p.locator("#email").fill("+31612345678");await p.locator("#password").fill("Abc123");await p.locator("#login").click();await p.locator("#credential-panel").waitFor();await p.locator("#approved-refresh").click();await p.getByText("Released contents",{exact:true}).waitFor();
 console.log(JSON.stringify({name,verifiedContact:true,phonePasswordLogin:true,approvedFile:true,passwordChanged:true,simulatedWritesOnly:true,realWrites:0}));
 await ctx.close();
 }
}finally{await browser.close();}

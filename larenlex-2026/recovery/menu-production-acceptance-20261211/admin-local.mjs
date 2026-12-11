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
  await ctx.route("https://*.supabase.co/**",async route=>{
   const req=route.request(),u=new URL(req.url()),cors={"Access-Control-Allow-Origin":host,"Access-Control-Allow-Headers":req.headers()["access-control-request-headers"]||"apikey,authorization,content-type,accept,x-client-info,prefer,range,x-supabase-api-version","Access-Control-Allow-Methods":"GET,HEAD,POST,OPTIONS","Access-Control-Expose-Headers":"content-range"}; console.log("fixture",req.method(),u.pathname);
   if(req.method()==="OPTIONS")return route.fulfill({status:204,headers:cors});
   const json=data=>route.fulfill({status:200,headers:cors,contentType:"application/json",body:JSON.stringify(data)});
   if(u.pathname==="/auth/v1/user")return json(user);
   if(u.pathname==="/rest/v1/profiles"&&req.method()==="GET")return json([{id:uid,role}]);
   if(req.method()==="HEAD")return route.fulfill({status:200,headers:{...cors,"content-range":"*/0"},body:""});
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
  }
  await ctx.close();
 }
}finally{await browser.close();}

import test from 'node:test';
import assert from 'node:assert/strict';
import {createApi,modules,validIntake,validPassword,validPhone,validCase,whatsappChatUrl,setBusyControls} from './customer.mjs';
const url="https://akigckpsktdxudumiwvm.supabase.co",key="sb_publishable_fixture";
const id="00000000-0000-4000-8000-000000000001",rid="00000000-0000-4000-8000-000000000002";
const payload={id:rid,owner_id:id,module_code:"M04",country:"NL",service_reference:"",subject:"Sample",request_text:"Synthetic sample request"};
const verified={id,email:"fixture@example.invalid",email_confirmed_at:"2026-12-10T00:00:00Z",is_anonymous:false};
test("customer categories exclude four internal modules and reject invalid data",()=>{assert.equal(modules.length,21);for(const m of ["M14","M15","M23","M25"])assert.equal(validIntake({...payload,module_code:m}),false);assert.equal(validIntake(payload),true);assert.equal(validIntake({...payload,request_text:""}),false);});
test("public config pinned, login verified and submission strips injected fields",async()=>{assert.throws(()=>createApi({url:"https://example.invalid",key}));const calls=[];const a=createApi({url,key},async(u,o)=>{calls.push([u,o]);if(u.includes("/token"))return Response.json({access_token:"fixture"});if(u.endsWith("/user"))return Response.json(verified);if(u.endsWith("/avofis_intake")){assert.equal(o.headers.Authorization,"Bearer fixture");assert.equal(o.headers.apikey,key);assert.deepEqual(JSON.parse(o.body),payload);return Response.json([{...payload,state:"RECEIVED"}]);}throw Error("unexpected");});await assert.rejects(a.submit(payload));await a.login("fixture@example.invalid","fixture");const r=await a.submit({...payload,state:"ANSWERED",internal_note:"must not transmit"});assert.equal(r.state,"RECEIVED");assert.equal(calls.length,4);});
test("duplicate retry requires original identity and matching contents",async()=>{let matching=true;const a=createApi({url,key},async(u,o)=>{if(u.includes("/token"))return Response.json({access_token:"fixture"});if(u.endsWith("/user"))return Response.json(verified);if(o.method==="POST")return new Response("",{status:409});return Response.json([{...payload,subject:matching?payload.subject:"different"}]);});await a.login("fixture@example.invalid","fixture");assert.equal((await a.submit(payload)).id,rid);matching=false;await assert.rejects(a.submit(payload),/DUPLICATE_CONFLICT/);});
test("unverified account cannot submit",async()=>{const a=createApi({url,key},async u=>u.includes("/token")?Response.json({access_token:"fixture"}):Response.json({...verified,email_confirmed_at:null}));await assert.rejects(a.login("fixture@example.invalid","fixture"));assert.equal(a.getUser(),null);await assert.rejects(a.submit(payload));});

test("six character minimum, mixed case and digit, longer allowed",()=>{for(const p of ["Abc123","A1bcdefghij"])assert.equal(validPassword(p),true);for(const p of ["abc123","ABC123","Abcdef","Ab12",""])assert.equal(validPassword(p),false);assert(validPhone("+31612345678"));assert(!validPhone("0612345678"));assert(validCase("AV-"+"A".repeat(24),"a".repeat(32)));});
test("verified phone OTP accepted, unconfirmed denied; password updates use authenticated API",async()=>{let confirmed=true;const calls=[];const a=createApi({url,key},async(u,o)=>{calls.push([u,o]);if(u.endsWith("/otp"))return Response.json({});if(u.endsWith("/verify"))return Response.json({access_token:"fixture"});if(u.endsWith("/user")&&o.method==="GET")return Response.json({id,phone:"+31612345678",phone_confirmed_at:confirmed?"2026-12-10":null,is_anonymous:false});if(u.endsWith("/user")&&o.method==="PUT"){assert.equal(o.headers.Authorization,"Bearer fixture");assert.equal(JSON.parse(o.body).password,"Abc123");return Response.json({id});}throw Error("unexpected");});await a.startOtp("whatsapp","+31612345678");assert.equal(JSON.parse(calls[0][1].body).channel,"whatsapp");await a.verifyOtp("whatsapp","+31612345678","123456");await a.changePassword("Abc123");confirmed=false;await assert.rejects(a.changePassword("Abc123"));});

test("eight-digit email OTP reaches Supabase while phone still requires six digits", async () => {
  const calls = [];
  const api = createApi({url, key}, async (endpoint, request) => {
    if (endpoint.endsWith("/verify")) {
      calls.push(JSON.parse(request.body));
      return Response.json({access_token: "fixture"});
    }
    return Response.json(verified);
  });
  await api.verifyOtp("email", verified.email, "12345678");
  await assert.rejects(api.verifyOtp("whatsapp", "+31612345678", "12345678"), /OTP/);
  assert.deepEqual(calls, [{email: verified.email, type: "email", token: "12345678"}]);
});

test("verified user sets a password and opens their offer with a password session", async () => {
  const calls = [];
  const api = createApi({url, key}, async (endpoint, request) => {
    calls.push([new URL(endpoint).pathname, request.method, request.headers.Authorization]);
    if (endpoint.endsWith("/verify")) return Response.json({access_token: "otp-session"});
    if (endpoint.includes("/token")) return Response.json({access_token: "password-session"});
    if (endpoint.endsWith("/avofis_offer_open")) return Response.json({phase: "OFFERED"});
    return Response.json(verified);
  });
  await api.verifyOtp("email", verified.email, "12345678");
  assert.deepEqual(await api.setPasswordAndOpenOffer("USR-" + "A".repeat(24), "", "Fixture123"), {phase: "OFFERED"});
  assert(calls.some(([path, method, token]) => path.endsWith("/user") && method === "PUT" && token === "Bearer otp-session"));
  assert.deepEqual(calls.at(-1), ["/rest/v1/rpc/avofis_offer_open", "POST", "Bearer password-session"]);
});

test("SMS and WhatsApp use their selected OTP channel and preserve safe chat links",async()=>{const calls=[];const api=createApi({url,key},async(u,o)=>{if(u.endsWith("/otp")){calls.push(JSON.parse(o.body).channel);return Response.json({});}if(u.endsWith("/verify"))return Response.json({access_token:"fixture"});return Response.json({id,phone:"+31612345678",phone_confirmed_at:"2026-12-10",is_anonymous:false});});for(const ch of ["sms","whatsapp"]){await api.startOtp(ch,"+31612345678");await api.verifyOtp(ch,"+31612345678","123456");}assert.deepEqual(calls,["sms","whatsapp"]);await assert.rejects(api.startOtp("other","+31612345678"),/CHANNEL/);for(const v of [null,"https://wa.me/31612345678?text=secret","https://wa.me.evil.invalid/31612345678","http://wa.me/31612345678","https://wa.me/message/ABC123#x"])assert.equal(whatsappChatUrl(v),null);assert.equal(whatsappChatUrl("https://wa.me/message/ABC123456"),"https://wa.me/message/ABC123456");});
test("Google PKCE cannot authorize anonymous or unverified contact",async()=>{for(const u of [{...verified,is_anonymous:true},{...verified,is_anonymous:undefined},{...verified,email:"",email_confirmed_at:"2026-12-10"},{...verified,email_confirmed_at:null}]){const api=createApi({url,key},async endpoint=>endpoint.includes("/token")?Response.json({access_token:"fixture"}):Response.json(u));await assert.rejects(api.exchangeGoogle("fixture-code","a".repeat(43)),/VERIFIED_ACCOUNT_REQUIRED/);assert.equal(api.getUser(),null);await assert.rejects(api.submit(payload));}const api=createApi({url,key},async endpoint=>endpoint.includes("/token")?Response.json({access_token:"fixture"}):Response.json(verified));assert.equal((await api.exchangeGoogle("fixture-code","a".repeat(43))).id,id);});

test("provider controls stay fail-closed when a task finishes or readiness is unknown",()=>{
 const google={disabled:true},ordinary={disabled:false};
 const root={querySelectorAll:()=>[google,ordinary],getElementById:id=>id==="google-login"?google:null};
 for(const enabled of [undefined,null,false,true]){
  setBusyControls(root,true,enabled);
  assert.equal(google.disabled,true);assert.equal(ordinary.disabled,true);
  setBusyControls(root,false,enabled);
  assert.equal(google.disabled,enabled!==true);assert.equal(ordinary.disabled,false);
 }
 assert.doesNotThrow(()=>setBusyControls({querySelectorAll:()=>[],getElementById:()=>null},false,false));
});

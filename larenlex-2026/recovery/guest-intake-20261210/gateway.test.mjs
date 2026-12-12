import test from 'node:test';
import assert from 'node:assert/strict';
import {createGateway,validate} from './gateway.mjs';

const id='00000000-0000-4000-8000-000000000001';
const owner='00000000-0000-4000-8000-000000000002';
const email='test@example.invalid';
const data={id,email,module:'M04',subject:'Test subject',summary:'Synthetic request only',captcha:'fixture',consent:true};
const opts={enabled:'true',dbUrl:'https://akigckpsktdxudumiwvm.supabase.co',dbKey:'sb_publishable_fixture_only',captchaSecret:'fixture'};
const account={id:owner,email,email_confirmed_at:'2026-12-12T00:00:00Z',is_anonymous:false};
const row={id,owner_id:owner,module_code:'M04',country:'UNKNOWN',service_reference:'',subject:data.subject,request_text:data.summary};
const captcha={success:true,hostname:'avofis.com',action:'guest_intake'};

function request(payload=data,{origin='https://avofis.com',token='fixture'}={}){
 const headers={origin,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 return new Request('https://avofis.com/api/guest-intake',{method:'POST',headers,body:JSON.stringify(payload)});
}

function gateway({user=account,challenge=captcha,writeStatus=201,retryRow=row}={}){
 const calls=[];
 const handler=createGateway({...opts,fetchImpl:async(url,options)=>{
  calls.push({url,options});
  if(url.endsWith('/siteverify'))return Response.json(challenge);
  if(url.endsWith('/auth/v1/user'))return Response.json(user);
  if(options.method==='POST')return Response.json([row],{status:writeStatus});
  return Response.json([retryRow]);
 }});
 return {handler,calls};
}

test('disabled gateway, missing consent, internal modules and foreign origin are rejected',async()=>{
 assert.equal((await createGateway()(request())).status,503);
 assert.equal(validate({...data,module:'M14'}),null);
 assert.equal(validate({...data,consent:false}),null);
 assert.equal((await createGateway(opts)(request(data,{origin:'https://evil.invalid'}))).status,403);
 assert.equal((await createGateway({...opts,dbKey:'sb_secret_fixture_only'})(request())).status,503);
});

test('missing session, wrong challenge and unverified or mismatched email never write',async()=>{
 const missing=gateway();
 assert.equal((await missing.handler(request(data,{token:''}))).status,401);
 assert.equal(missing.calls.length,0);
 const wrong=gateway({challenge:{...captcha,hostname:'other.invalid'}});
 assert.equal((await wrong.handler(request())).status,403);
 assert.equal(wrong.calls.length,1);
 for(const user of [{...account,is_anonymous:true},{...account,email_confirmed_at:null},{...account,email:'different@example.invalid'}]){
  const rejected=gateway({user});
  assert.equal((await rejected.handler(request())).status,403);
  assert.equal(rejected.calls.length,2);
 }
});

test('verified contact and CAPTCHA write to the shared intake with caller identity',async()=>{
 const {handler,calls}=gateway();
 const res=await handler(request({...data,owner_id:id,amount_cents:1,state:'PAID'}));
 assert.equal(res.status,201);
 assert.deepEqual(await res.json(),{id,received:true,email:'queued',payment:false});
 assert.equal(calls[0].url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
 assert.equal(calls[1].url,opts.dbUrl+'/auth/v1/user');
 assert.equal(calls[2].url,opts.dbUrl+'/rest/v1/avofis_intake');
 assert.equal(calls[2].options.headers.Authorization,'Bearer fixture');
 assert.deepEqual(JSON.parse(calls[2].options.body),row);
});

test('conflict retries succeed only for matching owner and exact saved contents',async()=>{
 const valid=gateway({writeStatus:409});
 assert.equal((await valid.handler(request())).status,201);
 assert.equal(new URL(valid.calls[3].url).searchParams.get('owner_id'),'eq.'+owner);
 const wrong=gateway({writeStatus:409,retryRow:{...row,request_text:'different'}});
 assert.equal((await wrong.handler(request())).status,503);
});

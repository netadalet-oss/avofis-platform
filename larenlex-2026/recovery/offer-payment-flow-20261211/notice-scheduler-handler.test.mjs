import test from 'node:test';
import assert from 'node:assert/strict';
import {createSchedulerHandler} from './notice-scheduler-handler.mjs';
const gate='a'.repeat(64),env={SUPABASE_URL:'https://akigckpsktdxudumiwvm.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'fixture_key_only_'.repeat(4)};
const request=(ch='probe',g=gate)=>new Request('https://example.invalid',{method:'POST',headers:{'x-avofis-notice-secret':g,'x-avofis-notice-channel':ch}});
test('rejects invalid gate or channel without service access',async()=>{const h=createSchedulerHandler({getEnv:k=>env[k],fetchImpl:()=>assert.fail()});assert.equal((await h(request('probe','bad'))).status,403);assert.equal((await h(request('invalid'))).status,403);});
test('probe validates digest only, makes no provider or queue call',async()=>{let calls=0;const h=createSchedulerHandler({getEnv:k=>env[k],fetchImpl:async(u,o)=>{calls++;assert.equal(u,env.SUPABASE_URL+'/rest/v1/rpc/avofis_scheduler_gate');const data=JSON.parse(o.body);assert.match(data.p_digest,/^[0-9a-f]{64}$/);assert.notEqual(data.p_digest,gate);assert(!o.body.includes(gate));return Response.json(true);}});assert.equal((await h(request())).status,204);assert.equal(calls,1);});
test('invalid server-side gate denied, no send',async()=>{const h=createSchedulerHandler({getEnv:k=>env[k],fetchImpl:async()=>Response.json(false)});assert.equal((await h(request('email'))).status,403);});
test('verified scheduler preserves disabled provider flags',async()=>{for(const ch of ['email','sms','whatsapp']){let n=0;const h=createSchedulerHandler({getEnv:k=>env[k],fetchImpl:async()=>{n++;return Response.json(true);}});assert.deepEqual(await(await h(request(ch))).json(),{status:'disabled'});assert.equal(n,1);}});

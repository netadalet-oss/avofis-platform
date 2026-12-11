import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {sandboxAuth,assertSandboxAccount,createPaymentHttpServer} from './http.mjs';
import {PaymentError} from './service.mjs';
const id='00000000-0000-4000-8000-000000000011',owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const p={verified:true,anonymous:false,subject:owner};
test('expected sandbox account is pinned before any runtime operations',async()=>{
 const stub={accounts:{retrieve:async()=>({id:'acct_fixture',country:'NL',default_currency:'eur'})}};
 assert.equal((await assertSandboxAccount(stub,'acct_fixture')).id,'acct_fixture');
 await assert.rejects(assertSandboxAccount(stub,'acct_other'),/MISMATCH/);
});
test('isolated identity provider rejects production and unconfirmed or anonymous identities',async()=>{
 const key='sb_publishable_fixture',baseUrl='https://isolatedfixture.supabase.co';
 assert.throws(()=>sandboxAuth({baseUrl:'https://lsqfczxxziavhspngbwd.supabase.co',publicKey:key}),/ISOLATED/);
 assert.throws(()=>sandboxAuth({baseUrl:'https://example.com',publicKey:key}),/ISOLATED/);
 let user={id:owner,email_confirmed_at:'2026-12-10',is_anonymous:false},calls=0;
 const verify=sandboxAuth({baseUrl,publicKey:key,fetchImpl:async(url,opt)=>{calls++;assert.equal(url,baseUrl+'/auth/v1/user');assert.equal(opt.headers.Authorization,'Bearer a.b.c');assert.equal(opt.redirect,'error');return new Response(JSON.stringify(user),{status:200});}});
 assert.equal(await verify('invalid'),null);assert.equal(calls,0);assert.deepEqual(await verify('a.b.c'),p);
 user={...user,is_anonymous:true};assert.equal(await verify('a.b.c'),null);user={...user,is_anonymous:false,email_confirmed_at:null};assert.equal(await verify('a.b.c'),null);
});
test('actual HTTP boundaries and raw webhook bytes',async t=>{
 let starts=0,webhooks=0;
 const raw=Buffer.from('{"id":"evt_fixture", "space": true}\n');
 const service={get:async(principal,key)=>{if(principal.subject!==owner||key!==id)throw new PaymentError('NOT_FOUND');return{id,status:'APPROVED'};},
 start:async(principal,key)=>{starts++;if(principal.subject!==owner||key!==id)throw new PaymentError('NOT_FOUND');return{id,status:'OPEN',checkoutUrl:'https://checkout.stripe.com/c/pay/cs_test_fixture'};},
 webhook:async(body,sig)=>{webhooks++;assert.deepEqual(body,raw);if(sig!=='fixture-signature')throw new PaymentError('INVALID_SIGNATURE');return{processed:true};}};
 const verifyBearer=async token=>token==='owner'?p:token==='other'?{...p,subject:other}:null;
 async function useServer(enabled,fn){const s=createPaymentHttpServer({service,verifyBearer,checkoutEnabled:enabled});s.listen(0,'127.0.0.1');await once(s,'listening');try{await fn('http://127.0.0.1:'+s.address().port);}finally{await new Promise(resolve=>s.close(resolve));}}
 await useServer(false,async base=>{
  const r=await fetch(base+'/api/payments/orders/'+id+'/checkout',{method:'POST',headers:{Authorization:'Bearer owner'}});
  assert.equal(r.status,503);assert.equal(starts,0);
 });
 await useServer(true,async base=>{
 const route=base+'/api/payments/orders/'+id,auth={Authorization:'Bearer owner'};
 await t.test('no anonymous access and no query token',async()=>{assert.equal((await fetch(route)).status,401);assert.equal((await fetch(route+'?token=abc',{headers:auth})).status,400);});
 await t.test('read owner and hide other owners',async()=>{let r=await fetch(route,{headers:auth});assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal((await r.json()).status,'APPROVED');assert.equal((await fetch(route,{headers:{Authorization:'Bearer other'}})).status,404);});
 await t.test('checkout cannot accept client amount or owner',async()=>{let r=await fetch(route+'/checkout',{method:'POST',headers:auth,body:JSON.stringify({amountCents:1,ownerId:other})});assert.equal(r.status,400);assert.equal(starts,0);});
 await t.test('valid authenticated checkout sends only identifier',async()=>{let r=await fetch(route+'/checkout',{method:'POST',headers:auth,body:'{}'});assert.equal(r.status,200);assert.equal(starts,1);assert.equal((await r.json()).status,'OPEN');});
 await t.test('webhook raw payload intact, signature rejected',async()=>{let r=await fetch(base+'/api/payments/webhook',{method:'POST',headers:{'Content-Type':'application/json','Stripe-Signature':'wrong'},body:raw});assert.equal(r.status,400);r=await fetch(base+'/api/payments/webhook',{method:'POST',headers:{'Content-Type':'application/json','Stripe-Signature':'fixture-signature'},body:raw});assert.equal(r.status,200);assert.equal(webhooks,2);});
 await t.test('methods restricted',async()=>{assert.equal((await fetch(route+'/checkout',{headers:auth})).status,405);assert.equal((await fetch(route,{method:'DELETE',headers:auth})).status,405);});
 });
});

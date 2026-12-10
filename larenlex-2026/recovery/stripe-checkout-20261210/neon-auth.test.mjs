import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {neonSandboxAuth} from './neon-auth.mjs';
const issuer='https://ep-fixture.neonauth.c-10.eu-central-1.aws.neon.tech/avofis_payment_sandbox/auth',audience=issuer;
const id='00000000-0000-4000-8000-000000000001',t=1796929338;
const {publicKey,privateKey}=generateKeyPairSync('ed25519'),other=generateKeyPairSync('ed25519');
const jwk={...publicKey.export({format:'jwk'}),kid:'k1',alg:'EdDSA',use:'sig'};
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function token(c={},h={},key=privateKey){const s=enc({alg:'EdDSA',kid:'k1',...h})+'.'+enc({sub:id,iss:issuer,aud:audience,iat:t-10,exp:t+100,...c});return s+'.'+sign(null,Buffer.from(s),key).toString('base64url');}
test('isolated issuer and audience configuration required',()=>{assert.throws(()=>neonSandboxAuth({issuer:'https://example.com',audience,jwksUrl:issuer+'/.well-known/jwks.json',pool:{}}),/ISOLATED/);assert.throws(()=>neonSandboxAuth({issuer,audience:'',jwksUrl:issuer+'/.well-known/jwks.json',pool:{}}),/ISOLATED/);});
test('Ed25519 signature, issuer, audience, expiry and authorization enforced',async()=>{
 let lookups=0,loads=0,eligible=true;
 const pool={query:async(sql,params)=>{lookups++;assert.match(sql,/eligible_identity WHERE user_id=\$1/);assert.deepEqual(params,[id]);return {rowCount:eligible?1:0,rows:eligible?[{user_id:id}]:[]};}};
 const verify=neonSandboxAuth({issuer,audience,jwksUrl:issuer+'/.well-known/jwks.json',pool,now:()=>t,fetchImpl:async(url,opts)=>{loads++;assert.equal(url,issuer+'/.well-known/jwks.json');assert.equal(opts.redirect,'error');return Response.json({keys:[jwk]});}});
 assert.equal(await verify(token({iss:'https://evil.invalid'})),null);
 assert.equal(await verify(token({aud:'other'})),null);
 assert.equal(await verify(token({exp:t})),null);
 assert.equal(await verify(token({exp:t+1000})),null);
 assert.equal(await verify(token({role:'anonymous'})),null);
 assert.equal(await verify(token({}, {alg:'none'})),null);
 assert.equal(await verify(token({}, {},other.privateKey)),null);
 assert.equal(await verify(token({}, {kid:'untrusted'})),null);
 assert.equal(lookups,0);
 assert.deepEqual(await verify(token()),{verified:true,anonymous:false,subject:id});
 eligible=false;assert.equal(await verify(token()),null);assert.equal(lookups,2);assert.equal(loads,1);
});
test('provider and DB failures deny access',async()=>{
 const opts={issuer,audience,jwksUrl:issuer+'/.well-known/jwks.json',now:()=>t,pool:{query:async()=>{throw Error('database unavailable');}}};
 assert.equal(await neonSandboxAuth({...opts,fetchImpl:async()=>new Response('unavailable',{status:503})})(token()),null);
 assert.equal(await neonSandboxAuth({...opts,fetchImpl:async()=>Response.json({keys:[jwk]})})(token()),null);
});

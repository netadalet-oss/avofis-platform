import {createPublicKey,verify} from 'node:crypto';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const b64=/^[A-Za-z0-9_-]+$/;
const json=s=>JSON.parse(Buffer.from(s,'base64url').toString('utf8'));
export function neonSandboxAuth({issuer,audience,jwksUrl,pool,fetchImpl=fetch,now=()=>Math.floor(Date.now()/1000)}){
 const u=new URL(issuer);
 if(u.protocol!=='https:'||!u.hostname.endsWith('.neonauth.c-10.eu-central-1.aws.neon.tech')||u.pathname!=='/avofis_payment_sandbox/auth'||u.username||u.password||u.port||u.search||u.hash||jwksUrl!==issuer+'/.well-known/jwks.json'||typeof audience!=='string'||!audience||!pool)throw Error('ISOLATED_NEON_IDENTITY_REQUIRED');
 let keys=null,validUntil=0,loading=null;
 async function getKeys(){
  if(keys&&now()<validUntil)return keys;
  if(!loading)loading=(async()=>{
   const r=await fetchImpl(jwksUrl,{redirect:'error',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});
   if(!r.ok)throw Error('JWKS_UNAVAILABLE');
   const raw=await r.text();if(raw.length>65536)throw Error('JWKS_TOO_LARGE');
   const j=JSON.parse(raw);if(!Array.isArray(j.keys)||j.keys.length>32)throw Error('INVALID_JWKS');
   const map=new Map();
   for(const k of j.keys){if(k.kty!=='OKP'||k.crv!=='Ed25519'||(k.alg&&k.alg!=='EdDSA')||(k.use&&k.use!=='sig')||typeof k.kid!=='string'||!b64.test(k.x||'')||Buffer.from(k.x,'base64url').length!==32)continue;if(map.has(k.kid))throw Error('DUPLICATE_KEY');map.set(k.kid,createPublicKey({key:{kty:'OKP',crv:'Ed25519',x:k.x},format:'jwk'}));}
   if(!map.size)throw Error('NO_SIGNING_KEYS');keys=map;validUntil=now()+60;return map;
  })().finally(()=>{loading=null;});
  return loading;
 }
 return async token=>{
  try{
   if(typeof token!=='string'||token.length>8192)return null;
   const parts=token.split('.');if(parts.length!==3||!parts.every(s=>b64.test(s)))return null;
   const [h,p,s]=parts,header=json(h),claims=json(p),t=now();
   if(header.alg!=='EdDSA'||typeof header.kid!=='string'||header.crit||header.jku||header.jwk||header.x5u)return null;
   if(claims.iss!==issuer||!(claims.aud===audience||(Array.isArray(claims.aud)&&claims.aud.includes(audience)))||!UUID.test(claims.sub||'')||claims.is_anonymous===true||claims.role==='anonymous')return null;
   if(!Number.isSafeInteger(claims.exp)||!Number.isSafeInteger(claims.iat)||claims.exp<=t||claims.iat>t+15||claims.exp<=claims.iat||claims.exp-claims.iat>900||(claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||claims.nbf>t)))return null;
   const key=(await getKeys()).get(header.kid),sig=Buffer.from(s,'base64url');
   if(!key||sig.length!==64||!verify(null,Buffer.from(h+'.'+p),key,sig))return null;
   const result=await pool.query('SELECT user_id FROM llx_payment_sandbox.eligible_identity WHERE user_id=$1',[claims.sub]);
   if(result.rowCount!==1||result.rows[0].user_id!==claims.sub)return null;
   return {verified:true,anonymous:false,subject:claims.sub};
  }catch{return null;}
 };
}

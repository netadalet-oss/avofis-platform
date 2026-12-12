import {createHandler} from './notice-edge-handler.mjs';
import {createPhoneHandler} from './notice-phone-handler.mjs';
const out=(status,body)=>new Response(status===204?null:JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function createSchedulerHandler({getEnv,fetchImpl=fetch}){
 return async req=>{
  if(req.method!=='POST')return out(405,{error:'METHOD_NOT_ALLOWED'});
  const gate=req.headers.get('x-avofis-notice-secret'),channel=req.headers.get('x-avofis-notice-channel');
  if(typeof gate!=='string'||! /^[0-9a-f]{64}$/.test(gate)||!['probe','email','sms','whatsapp'].includes(channel))return out(403,{error:'DENIED'});
  try{
   const url=new URL(getEnv('SUPABASE_URL')||'');
   const key=getEnv('SUPABASE_SERVICE_ROLE_KEY');
   if(url.origin!=='https://akigckpsktdxudumiwvm.supabase.co'||url.pathname!=='/'||url.search||url.hash||url.username||url.password||typeof key!=='string'||key.length<40)return out(503,{error:'SCHEDULER_UNAVAILABLE'});
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(gate))),b=>b.toString(16).padStart(2,'0')).join('');
   const verified=await fetchImpl(url.origin+'/rest/v1/rpc/avofis_scheduler_gate',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_digest:digest}),redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!verified.ok||await verified.json()!==true)return out(403,{error:'DENIED'});
   if(channel==='probe')return out(204);
   // Validated private gate is scoped to this request only. Existing provider flags and consent still apply.
   const env=k=>k==='AVOFIS_NOTICE_CRON_SECRET'?gate:getEnv(k);
   return await (channel==='email'?createHandler({getEnv:env,fetchImpl}):createPhoneHandler({getEnv:env,fetchImpl}))(req);
  }catch{return out(503,{error:'SCHEDULER_UNAVAILABLE'});}
 };
}

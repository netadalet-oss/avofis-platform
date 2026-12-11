import {createEmailDelivery} from './notice-email-delivery.mjs';
const out=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const eq=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length||b.length<40||b.length>512)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;};
export function createHandler({getEnv,fetchImpl=fetch}){
 return async req=>{
  if(req.method!=='POST')return out(405,{error:'METHOD_NOT_ALLOWED'});
  const gate=getEnv('AVOFIS_NOTICE_CRON_SECRET');
  if(!eq(req.headers.get('x-avofis-notice-secret'),gate))return out(403,{error:'DENIED'});
  if(getEnv('AVOFIS_EMAIL_DELIVERY_ENABLED')!=='true')return out(200,{status:'disabled'});
  try{
   const url=new URL(getEnv('SUPABASE_URL')||'');
   if(url.origin!=='https://akigckpsktdxudumiwvm.supabase.co'||url.pathname!=='/'||url.search||url.hash||url.username||url.password)throw Error('PROJECT_MISMATCH');
   const key=getEnv('SUPABASE_SERVICE_ROLE_KEY');
   if(typeof key!=='string'||key.length<40)throw Error('SERVICE_KEY_REQUIRED');
   const allowed=new Set(['avofis_offer_email_notice_lease','avofis_offer_email_notice_complete']);
   const rpc=async(method,params)=>{if(!allowed.has(method))throw Error('RPC_DENIED');const r=await fetchImpl(url.origin+'/rest/v1/rpc/'+method,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(params),redirect:'error',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('RPC_FAILED');return r.json();};
   const run=createEmailDelivery({enabled:true,rpc,key:getEnv('AVOFIS_RESEND_API_KEY'),from:getEnv('AVOFIS_NOTICE_FROM'),fetchImpl});
   const result=await run();return out(200,{status:result.status});
  }catch{return out(503,{error:'DELIVERY_UNCONFIRMED'});}
 };
}

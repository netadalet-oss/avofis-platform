import {createTwilioNoticeAdapter} from './notice-twilio.mjs';
const out=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const eq=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length||b.length<40||b.length>512)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;};
export function createPhoneHandler({getEnv,fetchImpl=fetch}){
 return async req=>{
 if(req.method!=='POST')return out(405,{error:'METHOD_NOT_ALLOWED'});
 if(!eq(req.headers.get('x-avofis-notice-secret'),getEnv('AVOFIS_NOTICE_CRON_SECRET')))return out(403,{error:'DENIED'});
 if(getEnv('AVOFIS_PHONE_DELIVERY_ENABLED')!=='true')return out(200,{status:'disabled'});
 try{
 const mode=getEnv('AVOFIS_PHONE_DELIVERY_CHANNEL');
 const requested=req.headers.get('x-avofis-notice-channel');
 const channel=mode==='both'?requested:mode;
 if(!['sms','whatsapp'].includes(channel)||(requested!==null&&requested!==channel))return out(400,{error:'CHANNEL_REQUIRED'});
 const cfg={enabled:true,accountSid:getEnv('TWILIO_ACCOUNT_SID'),keySid:getEnv('TWILIO_API_KEY_SID'),keySecret:getEnv('TWILIO_API_KEY_SECRET'),smsServiceSid:getEnv('TWILIO_SMS_SERVICE_SID'),whatsappServiceSid:getEnv('TWILIO_WHATSAPP_SERVICE_SID'),whatsappTemplateSid:getEnv('TWILIO_WHATSAPP_TEMPLATE_SID'),fetchImpl};
 const sid=(v,p)=>typeof v==='string'&&new RegExp('^'+p+'[0-9a-fA-F]{32}$').test(v);
 if((channel==='sms'&&!sid(cfg.smsServiceSid,'MG'))||(channel==='whatsapp'&&(!sid(cfg.whatsappServiceSid,'MG')||!sid(cfg.whatsappTemplateSid,'HX'))))throw Error('CHANNEL_UNAVAILABLE');
 const send=createTwilioNoticeAdapter(cfg);
 const url=new URL(getEnv('SUPABASE_URL')||'');if(url.origin!=='https://akigckpsktdxudumiwvm.supabase.co'||url.pathname!=='/'||url.search||url.hash||url.username||url.password)throw Error('PROJECT_MISMATCH');
 const key=getEnv('SUPABASE_SERVICE_ROLE_KEY');if(typeof key!=='string'||key.length<40)throw Error('SERVICE_KEY_REQUIRED');
 const rpc=async(method,params)=>{if(!['lease','recheck','complete'].includes(method))throw Error('RPC_DENIED');const r=await fetchImpl(url.origin+'/rest/v1/rpc/avofis_offer_phone_notice_'+method,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(params),redirect:'error',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('RPC_FAILED');return r.json();};
 const lease=crypto.randomUUID(),rows=await rpc('lease',{p_lease:lease,p_channel:channel});if(!Array.isArray(rows)||rows.length>1)throw Error('LEASE_INVALID');
 if(!rows.length)return out(200,{status:'idle'});
 const j=rows[0];if(j.channel!==channel||!/^[a-f0-9-]{36}$/i.test(j.job_id))throw Error('LEASE_INVALID');
 if(await rpc('recheck',{p_id:j.job_id,p_lease:lease})!==true)return out(200,{status:'consent_unconfirmed'});
 const r=await send({to:j.recipient,channel,verified:true,consent:true,noticeId:j.job_id});
 if(await rpc('complete',{p_id:j.job_id,p_lease:lease,p_provider:r.id})!==true)throw Error('COMPLETION_UNCONFIRMED');
 return out(200,{status:'provider_accepted'});
 }catch{return out(503,{error:'DELIVERY_UNCONFIRMED'});}
 };
}

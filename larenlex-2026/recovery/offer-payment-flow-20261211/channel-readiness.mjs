// Only customer-visible channel availability, never credentials, identifiers, private data or provider calls.
export function readiness(getEnv,schedulerReady=false){
 const e=k=>getEnv(k)||'';
 const common=(schedulerReady===true||(e('AVOFIS_NOTICE_CRON_SECRET').length>=40&&e('AVOFIS_NOTICE_CRON_SECRET').length<=512))&&e('SUPABASE_SERVICE_ROLE_KEY').length>=40&&e('SUPABASE_URL').replace(/\/$/,'')==='https://akigckpsktdxudumiwvm.supabase.co';
 const sid=(k,p)=>new RegExp('^'+p+'[0-9a-fA-F]{32}$').test(e(k));
 const phone=common&&e('AVOFIS_PHONE_DELIVERY_ENABLED')==='true'&&sid('TWILIO_ACCOUNT_SID','AC')&&sid('TWILIO_API_KEY_SID','SK')&&e('TWILIO_API_KEY_SECRET').length>=16;
 return {emailConfigured:common&&e('AVOFIS_EMAIL_DELIVERY_ENABLED')==='true'&&e('AVOFIS_RESEND_API_KEY').startsWith('re_')&&/^([A-Za-z0-9._-]+)@avofis\.com$/i.test(e('AVOFIS_NOTICE_FROM')),smsConfigured:phone&&['sms','both'].includes(e('AVOFIS_PHONE_DELIVERY_CHANNEL'))&&sid('TWILIO_SMS_SERVICE_SID','MG'),whatsappConfigured:phone&&['whatsapp','both'].includes(e('AVOFIS_PHONE_DELIVERY_CHANNEL'))&&sid('TWILIO_WHATSAPP_SERVICE_SID','MG')&&sid('TWILIO_WHATSAPP_TEMPLATE_SID','HX')};
}
export function createReadiness({getEnv,fetchImpl=fetch}){
 return async req=>{
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(req.method!=='GET')return new Response(JSON.stringify({error:'METHOD_NOT_ALLOWED'}),{status:405,headers});
 let configured=false;
 const oldGate=getEnv('AVOFIS_NOTICE_CRON_SECRET')||'';
 if(oldGate.length<40||oldGate.length>512){
   try{
    const url=new URL(getEnv('SUPABASE_URL')||''),key=getEnv('SUPABASE_SERVICE_ROLE_KEY');
    if(url.origin==='https://akigckpsktdxudumiwvm.supabase.co'&&url.pathname==='/'&&!url.search&&!url.hash&&!url.username&&!url.password&&typeof key==='string'&&key.length>=40){
      const r=await fetchImpl(url.origin+'/rest/v1/rpc/avofis_scheduler_configured',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.timeout(5000)});
      configured=r.ok&&await r.json()===true;
    }
   }catch{}
 }
 return new Response(JSON.stringify(readiness(getEnv,configured)),{status:200,headers});
 };
}

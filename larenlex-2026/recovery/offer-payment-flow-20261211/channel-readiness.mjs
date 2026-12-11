// Only customer-visible channel availability, never credentials, identifiers, private data or provider calls.
export function readiness(getEnv){
 const e=k=>getEnv(k)||'';
 const common=e('AVOFIS_NOTICE_CRON_SECRET').length>=40&&e('AVOFIS_NOTICE_CRON_SECRET').length<=512&&e('SUPABASE_SERVICE_ROLE_KEY').length>=40&&e('SUPABASE_URL').replace(/\/$/,'')==='https://akigckpsktdxudumiwvm.supabase.co';
 const sid=(k,p)=>new RegExp('^'+p+'[0-9a-fA-F]{32}$').test(e(k));
 const phone=common&&e('AVOFIS_PHONE_DELIVERY_ENABLED')==='true'&&sid('TWILIO_ACCOUNT_SID','AC')&&sid('TWILIO_API_KEY_SID','SK')&&e('TWILIO_API_KEY_SECRET').length>=16;
 return {emailConfigured:common&&e('AVOFIS_EMAIL_DELIVERY_ENABLED')==='true'&&e('AVOFIS_RESEND_API_KEY').startsWith('re_')&&/^([A-Za-z0-9._-]+)@avofis\.com$/i.test(e('AVOFIS_NOTICE_FROM')),smsConfigured:phone&&['sms','both'].includes(e('AVOFIS_PHONE_DELIVERY_CHANNEL'))&&sid('TWILIO_SMS_SERVICE_SID','MG'),whatsappConfigured:phone&&['whatsapp','both'].includes(e('AVOFIS_PHONE_DELIVERY_CHANNEL'))&&sid('TWILIO_WHATSAPP_SERVICE_SID','MG')&&sid('TWILIO_WHATSAPP_TEMPLATE_SID','HX')};
}
export function createReadiness({getEnv}){
 return req=>new Response(JSON.stringify(req.method==='GET'?readiness(getEnv):{error:'METHOD_NOT_ALLOWED'}),{status:req.method==='GET'?200:405,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

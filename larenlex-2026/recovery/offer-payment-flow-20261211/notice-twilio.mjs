// Server-side only. This module does not provision resources, send OTPs, or change Supabase identities.
const sid=(value,prefix)=>typeof value==='string'&&new RegExp('^'+prefix+'[a-fA-F0-9]{32}$').test(value);
const phone=value=>typeof value==='string'&&/^\+[1-9][0-9]{7,14}$/.test(value);
export function createTwilioNoticeAdapter({enabled=false,accountSid,keySid,keySecret,smsServiceSid,whatsappServiceSid,whatsappTemplateSid,fetchImpl=fetch}={}){
 if(enabled!==true)return null;
 if(!sid(accountSid,'AC')||!sid(keySid,'SK')||typeof keySecret!=='string'||keySecret.length<16||(!sid(smsServiceSid,'MG')&&!(sid(whatsappServiceSid,'MG')&&sid(whatsappTemplateSid,'HX'))))throw Error('TWILIO_CONFIGURATION_REQUIRED');
 const auth='Basic '+btoa(keySid+':'+keySecret);
 return async({to,channel,verified,consent,noticeId})=>{
  if(!phone(to)||verified!==true||consent!==true||!['sms','whatsapp'].includes(channel)||typeof noticeId!=='string'||!/^[a-f0-9-]{36}$/i.test(noticeId))throw Error('NOTICE_DENIED');
  const data=new URLSearchParams();
  if(channel==='sms'){
   if(!sid(smsServiceSid,'MG'))throw Error('SMS_UNAVAILABLE');
   data.set('To',to);data.set('MessagingServiceSid',smsServiceSid);
   data.set('Body','AVOfis: Hesabınızda yeni bir bildirim var. Güvenli giriş yaparak inceleyebilirsiniz: https://avofis.com/dosyalarim');
  }else{
   if(!sid(whatsappServiceSid,'MG')||!sid(whatsappTemplateSid,'HX'))throw Error('WHATSAPP_TEMPLATE_REQUIRED');
   data.set('To','whatsapp:'+to);data.set('MessagingServiceSid',whatsappServiceSid);data.set('ContentSid',whatsappTemplateSid);
  }
  // No automatic retries. A timeout is ambiguous and must be reconciled, not resent blindly.
  const r=await fetchImpl('https://api.twilio.com/2010-04-01/Accounts/'+accountSid+'/Messages.json',{method:'POST',headers:{Authorization:auth,'Content-Type':'application/x-www-form-urlencoded'},body:data,redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('TWILIO_REJECTED');
  const j=await r.json();if(!sid(j?.sid,'SM')||!['accepted','queued','sending','sent'].includes(j.status)||j.account_sid!==accountSid)throw Error('TWILIO_UNCONFIRMED');
  return {id:j.sid,status:'provider_accepted'};
 };
}

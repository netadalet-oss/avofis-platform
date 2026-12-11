import {randomUUID} from 'node:crypto';
export function createNoticeWorker({enabled,rpc,providers,phoneChannel='sms'}={}){
 return async()=>{
  if(enabled!=='true')return {status:'disabled'};
  if(typeof rpc!=='function'||!providers||!['sms','whatsapp'].includes(phoneChannel))throw Error('NOT_CONFIGURED');
  if(typeof providers.email!=='function'&&typeof providers[phoneChannel]!=='function')return {status:'disabled'};
  const lease=randomUUID();
  const rows=await rpc('avofis_offer_notice_lease',{p_lease:lease});
  if(!Array.isArray(rows)||rows.length>1)throw Error('LEASE_INVALID');
  if(!rows.length)return {status:'idle'};
  const j=rows[0];
  if(!/^[a-f0-9-]{36}$/i.test(j.job_id)||!['email','sms','whatsapp'].includes(j.channel)||typeof j.subject!=='string'||typeof j.body!=='string'||j.subject.length>200||j.body.length>6000)throw Error('LEASE_INVALID');
  const channel=j.channel==='email'?'email':phoneChannel;
  if(channel==='email'? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(j.recipient):!/^\+[1-9][0-9]{7,14}$/.test(j.recipient))throw Error('RECIPIENT_INVALID');
  // No fallback to a different recipient, no live SMS/provider action without explicit server configuration.
  const send=providers[channel];if(typeof send!=='function')return {status:'provider_unavailable',channel};
  const r=await send({to:j.recipient,subject:j.subject,text:j.body,idempotencyKey:'avofis-offer-'+j.job_id});
  if(typeof r?.id!=='string'||r.id.length<1||r.id.length>180)throw Error('PROVIDER_UNCONFIRMED');
  if(await rpc('avofis_offer_notice_complete',{p_id:j.job_id,p_lease:lease,p_provider:r.id})!==true)throw Error('COMPLETION_UNCONFIRMED');
  return {status:'provider_accepted',channel};
 };
}

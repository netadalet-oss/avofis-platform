import {randomBytes,randomUUID,createHash,createCipheriv,createDecipheriv} from 'node:crypto';
function keyBytes(key){if(typeof key!=='string'||! /^[0-9a-f]{64}$/.test(key))throw Error('INVALID_SEAL_KEY');return Buffer.from(key,'hex');}
export function seal(token,key){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',keyBytes(key),iv);const ct=Buffer.concat([c.update(token,'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),ct]).toString('base64url');}
export function unseal(value,key){const b=Buffer.from(value,'base64url');if(b.length!==92)throw Error('INVALID_SEALED_TOKEN');const d=createDecipheriv('aes-256-gcm',keyBytes(key),b.subarray(0,12));d.setAuthTag(b.subarray(12,28));const token=Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8');if(!/^[a-f0-9]{64}$/.test(token))throw Error('INVALID_TOKEN');return token;}
export function createWorker({enabled,key,rpc,send}={}){
 return async()=>{
  if(enabled!=='true'||typeof rpc!=='function'||typeof send!=='function')return {status:'disabled'};
  keyBytes(key);const lease=randomUUID(),token=randomBytes(32).toString('hex');
  const hash=createHash('sha256').update(token).digest('hex');
  const rows=await rpc('avofis_guest_mail_lease',{p_lease:lease,p_token_hash:hash,p_sealed:seal(token,key)});
  if(!Array.isArray(rows)||rows.length>1)throw Error('LEASE_INVALID');
  if(!rows.length)return {status:'idle'};
  const j=rows[0];if(!/^[0-9a-f-]{36}$/i.test(j.job_id)||typeof j.recipient!=='string'||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(j.recipient))throw Error('LEASE_INVALID');
  let subject,text;
  if(j.event==='RECEIPT'){subject='AVOfis — Başvurunuz alındı';text='Başvurunuz alındı ve incelenecektir. Uygun bulunursa kapsam, ücret ve doldurmanız gereken müşteri formu size bildirilecektir. Form onayı ve ödeme doğrulamasından sonra dosya takip bilgileriniz e-posta ile iletilir. Üyelik ücretsizdir. Bu bildirim sözleşme veya resmi başvuru değildir. Başvuruyu siz yapmadıysanız bu bildirimi yok sayın.';}
  else if(j.event==='INVITATION'){
   if(!Number.isSafeInteger(j.amount_cents)||j.amount_cents<=0)throw Error('INVALID_QUOTE');
   const t=unseal(j.sealed_token,key);
   subject='AVOfis — Başvurunuzun ön değerlendirmesi';
   text='Başvurunuz incelemededir. Belirtilen kapsamda işin kabulü, müşteri formunun doldurulup onaylanması, ödeme doğrulaması ve gerekli koşulların tamamlanmasına bağlıdır. Toplam ücret teklifi: '+(j.amount_cents/100).toLocaleString('nl-NL',{style:'currency',currency:'EUR'})+'. Kişiye özel form: https://avofis.com/musteri-formu#'+t+' . Bağlantı 7 gün geçerlidir; paylaşmayın. Gerçek ödeme şu anda kullanılamıyor.';
  }else throw Error('UNSUPPORTED_EVENT');
  const response=await send({to:j.recipient,subject,text,idempotencyKey:'avofis-guest-'+j.job_id});
  if(typeof response?.id!=='string'||response.id.length<1||response.id.length>180)throw Error('PROVIDER_UNCONFIRMED');
  if(await rpc('avofis_guest_mail_complete',{p_job:j.job_id,p_lease:lease,p_provider_id:response.id})!==true)throw Error('COMPLETION_UNCONFIRMED');
  return {status:'provider_accepted'}; // Not a delivery confirmation.
 };
}

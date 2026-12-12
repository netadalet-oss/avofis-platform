import {config} from './guest-config.mjs';
export const modules=[{"id":"M01","label":"Genel bilgi ve destek","internal":false},{"id":"M02","label":"Hukuk araştırması ve kaynak talebi","internal":false},{"id":"M03","label":"Hizmet ve yetki kapsamı","internal":false},{"id":"M04","label":"Yeni hizmet başvurusu","internal":false},{"id":"M05","label":"Hesap ve temsil bilgileri","internal":false},{"id":"M06","label":"Teklif ve fiyat bilgisi talebi","internal":false},{"id":"M07","label":"Sözleşme ve değişiklik talebi","internal":false},{"id":"M08","label":"Fatura ve ödeme hakkında soru","internal":false},{"id":"M09","label":"Dosya ve evrak talebi","internal":false},{"id":"M10","label":"Randevu ve iş planı","internal":false},{"id":"M11","label":"Teslim ve revizyon talebi","internal":false},{"id":"M12","label":"İletişim ve bildirim talebi","internal":false},{"id":"M13","label":"Uzman incelemesi talebi","internal":false},{"id":"M16","label":"Uzman, partner ve tercüman talebi","internal":false},{"id":"M17","label":"Kurum işlemi hakkında bilgi","internal":false},{"id":"M18","label":"Sınır ötesi işlem ve temsil","internal":false},{"id":"M19","label":"Göç, eğitim, çalışma ve aile","internal":false},{"id":"M20","label":"Ticaret, ithalat ve ihracat","internal":false},{"id":"M21","label":"Dil ve çeviri talebi","internal":false},{"id":"M22","label":"Gizlilik ve veri hakları talebi","internal":false},{"id":"M24","label":"Teknik destek ve mobil erişim","internal":false}];
const $=id=>document.getElementById(id);
let token=location.hash.slice(1),pending=null,challenge=null,busy=false,requestedEmail="",guestSession=null;
if(location.hash)history.replaceState(null,'',location.pathname+location.search);
const status=s=>$('status').textContent=s;
const money=n=>(n/100).toLocaleString('nl-NL',{style:'currency',currency:'EUR'});
const params=new URLSearchParams(location.search);
for(const m of modules){const o=document.createElement('option');o.value=m.id;o.textContent=m.label;$('module').append(o);}
$('module').value=modules.some(m=>m.id===params.get('module'))?params.get('module'):'M04';
async function rpc(name,body){
 if(config.url!=='https://akigckpsktdxudumiwvm.supabase.co'||!config.key.startsWith('sb_publishable_'))throw Error('NOT_CONFIGURED');
 const r=await fetch(config.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:config.key,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error'});
 if(!r.ok)throw Error('FAILED');return r.json();
}
function payment(o){$('detail-form').hidden=true;$('payment').hidden=false;$('payment-price').textContent='Onaylanan toplam ücret: '+money(o.amount_cents);$('payment-message').textContent='Formunuz kaydedildi. Gerçek ödeme henüz kullanılamıyor; herhangi bir tahsilat yapılmadı.';}
async function loadOffer(){const a=await rpc('avofis_guest_offer',{p_token:token});if(!Array.isArray(a)||a.length!==1||!Number.isInteger(a[0].amount_cents)||a[0].currency!=='eur'||a[0].payment_available!==false)throw Error('INVALID');const o=a[0];$('offer').hidden=false;$('offer-subject').textContent=o.subject;$('offer-scope').textContent=o.scope;$('offer-price').textContent='Toplam teklif: '+money(o.amount_cents);if(o.form_accepted)payment(o);return o;}
if(location.pathname==='/musteri-formu'){
 $('guest').hidden=true;$('heading').textContent='Müşteri formu';$('intro').textContent='Yönetici tarafından iletilen kapsam ve ücret teklifini inceleyin.';
 if(!/^[a-f0-9]{64}$/.test(token))status('Geçerli kişisel form bağlantısı gerekli.');
 else loadOffer().catch(()=>status('Bağlantı geçersiz veya süresi dolmuş.'));
}else if(config.enabled===true&&config.url==="https://akigckpsktdxudumiwvm.supabase.co"&&config.captchaSiteKey&&config.key.startsWith("sb_publishable_")){
 const email=$("email"),code=$("guest-code"),send=$("guest-send-code"),verify=$("guest-verify-code");
 send.disabled=false;
 async function auth(path,body){
  const res=await fetch(config.url+"/auth/v1/"+path,{method:"POST",headers:{apikey:config.key,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error"});
  if(!res.ok)throw Error("AUTH");
  return res.json();
 }
 send.addEventListener("click",async()=>{
  if(!email.reportValidity())return;
  send.disabled=true;verify.disabled=true;requestedEmail="";code.value="";
  const target=email.value.trim().toLowerCase();
  try{
   await auth("otp",{email:target,create_user:true});
   requestedEmail=target;verify.disabled=false;
   status("E-postanıza gönderilen doğrulama kodunu girin.");
  }catch{status("Kod isteği tamamlanamadı. Bir süre sonra tekrar deneyin.");}
  finally{send.disabled=false;}
 });
 $("guest-verification").addEventListener("submit",async e=>{
  e.preventDefault();
  if(verify.disabled||!requestedEmail||email.value.trim().toLowerCase()!==requestedEmail)return;
  send.disabled=true;verify.disabled=true;
  try{
   const result=await auth("verify",{type:"email",email:requestedEmail,token:code.value.trim()});
   if(!result.access_token)throw Error("AUTH");
   guestSession={email:requestedEmail,token:result.access_token};
   $("guest-verification").reset();$("guest-verification").hidden=true;$("guest-form").hidden=false;
   status("E-posta doğrulandı. İlk başvurunuzu gönderebilirsiniz.");
  }catch{status("Kod doğrulanamadı. Yeni bir kod isteyip tekrar deneyin.");}
  finally{send.disabled=false;verify.disabled=false;}
 });
 const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";script.async=true;script.onload=()=>window.turnstile.render("#captcha",{sitekey:config.captchaSiteKey,action:"guest_intake",callback:t=>{challenge=t;$("submit").disabled=false;},"expired-callback":()=>{challenge=null;$("submit").disabled=true;},"error-callback":()=>{challenge=null;$("submit").disabled=true;}});document.head.append(script);
}else status("Yeni başvuru kanalı henüz etkin değil.");
$("guest-form").addEventListener("submit",async e=>{
 e.preventDefault();
 if(busy||!challenge||!guestSession||config.enabled!==true)return;
 const d={email:guestSession.email,module:$("module").value,subject:$("subject").value.trim(),summary:$("summary").value.trim(),consent:$("consent").checked};
 if(pending&&JSON.stringify(pending.d)!==JSON.stringify(d)){
  if(!confirm("İçerik değişti. Yeni başvuru olarak gönderilsin mi?"))return;
  pending=null;
 }
 if(!pending)pending={id:crypto.randomUUID(),d};
 busy=true;$("submit").disabled=true;
 try{
  const r=await fetch("/api/guest-intake",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+guestSession.token},body:JSON.stringify({...d,id:pending.id,captcha:challenge}),cache:"no-store",redirect:"error"});
  if(r.status===401){guestSession=null;$("guest-verification").hidden=false;$("guest-form").hidden=true;status("Oturum süresi doldu. E-postanızı yeniden doğrulayın.");return;}
  const x=await r.json();if(!r.ok||x.received!==true||x.id!==pending.id)throw Error("UNCONFIRMED");
  $("guest").hidden=true;$("receipt").hidden=false;$("receipt-id").textContent="Başvuru numaranız: "+x.id;
  $("email-state").textContent="Başvurunuz alındı. Bu ekranda teslim doğrulaması yapılmadı.";
  status("");pending=null;guestSession=null;
 }catch{status("Başvurunun alındığı doğrulanamadı. Aynı bilgileri kullanarak tekrar deneyin.");}
 finally{busy=false;challenge=null;window.turnstile?.reset();}
});
$('detail-form').addEventListener('submit',async e=>{e.preventDefault();if(busy||!$('accept').checked)return;busy=true;$('accept-button').disabled=true;try{const yes=await rpc('avofis_guest_accept_form',{p_token:token,p_name:$('name').value.trim(),p_details:$('details').value.trim(),p_accept:true});const o=await loadOffer();if(yes!==true&&!o.form_accepted)throw Error('NOT_ACCEPTED');if(o.form_accepted)payment(o);}catch{status('Form onayı doğrulanamadı. Yeniden deneyin.');}finally{busy=false;$('accept-button').disabled=false;}});

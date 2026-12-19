import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=f=>fs.readFileSync('public/'+f,'utf8')
const write=(f,s)=>fs.writeFileSync('public/'+f,s)
const page=read('customer.html').replace('id="login"','id="login" disabled').replace('<form id="auth-form">','<form id="auth-form">').replace('</form><section id="otp-panel">','</form><p id="auth-feedback" role="status" aria-live="polite" hidden></p><section id="otp-panel">').replace('src="/customer.mjs"','src="/customer.mjs?v=login2"')
assert(page.includes('id="auth-feedback"'))
write('customer.html',page)
const frame=page.replace('data-portal-mode="customer"','data-portal-mode="customer" data-intake-window="true"').replace('</body>','<script type="module" src="/intake-window-child.mjs"></script></body>')
assert(frame.includes('data-intake-window="true"'))
write('intake-window.html',frame)
let s=read('customer.mjs')
const patch=(from,to)=>{assert(s.includes(from),from);s=s.replace(from,()=>to)}
patch('panel.replaceChildren();panel.hidden','if(!panel){activeJob=0;return}panel.replaceChildren();panel.hidden')
patch('e.status=r.status;throw e;',`e.status=r.status;if(path.startsWith("/auth/v1/")){try{e.reason=(await r.json()).error_code}catch{}}throw e;`)
patch('function status(text){$("status").textContent=text;}',`function feedback(text,kind="info"){
 const box=$("auth-feedback")
 box.hidden=!text;box.textContent=text;box.dataset.kind=kind
 if(text)box.scrollIntoView({block:"nearest"})
}
function status(text){
 const local=!api.getUser()&&!authPanel.hidden&&authPanel.getClientRects().length>0
 if(local||!text)feedback(local?text:"")
 $("status").textContent=local?"":text
}
function reason(e){
 if(e.status===429)return "Çok fazla deneme yapıldı. Lütfen biraz bekleyip yeniden deneyin."
 if(e.reason==="email_not_confirmed"||e.reason==="phone_not_confirmed"||e.message==="VERIFIED_ACCOUNT_REQUIRED")return "Hesabınız henüz doğrulanmadı. Kod ile giriş seçeneğini kullanın."
 if(e.reason==="invalid_credentials"||e.message==="LOGIN_FAILED")return "E-posta veya telefon bilgisi ya da parola hatalı. Lütfen yeniden deneyin."
 if(e.name==="TimeoutError"||e.name==="AbortError")return "Giriş isteği zaman aşımına uğradı. Tekrar deneyin."
 if(e.name==="TypeError"||e.status>=500)return "Giriş servisine ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin."
 return "Giriş tamamlanamadı. Bilgilerinizi kontrol edip yeniden deneyin."
}`)
patch('authPanel.dataset.authMode=mode;', 'feedback("");authPanel.dataset.authMode=mode;')
const start=s.indexOf(' $("auth-form").addEventListener("submit",e=>{e.preventDefault();void task')
assert(start>0)
s=s.slice(0,start)+`
 $("auth-form").addEventListener("submit",e=>{
  e.preventDefault()
  const email=$("email").value.trim(),password=$("password").value
  if(!email||!password){feedback("E-posta veya telefon ile parolanızı girin.","error");return}
  void task(async()=>{
   $("login").textContent="Giriş yapılıyor…"
   feedback("Bilgileriniz kontrol ediliyor…")
   try{await api.login(email,password)}
   catch(error){feedback(reason(error),"error");return}
   finally{$("login").textContent="Giriş yap"}
   $("password").value=""
   toggle(true)
   feedback("Giriş başarılı.","success")
   if(activeJob){panel.scrollIntoView({block:"start"});return}
   if(getView()==="new"){
     $("intake-gate").textContent="Giriş başarılı. Başvurunuzu kontrol edip gönderebilirsiniz."
     $("intake-send-area").scrollIntoView({block:"nearest"})
     return
   }
   try{await load();if(getView()==="applications")$("list-panel").scrollIntoView({block:"start"})}
   catch{if(!api.getUser())toggle(false);feedback(api.getUser()?"Giriş başarılı. Başvurular yüklenemedi. Yenile düğmesini kullanın.":"Oturum doğrulanamadı. Yeniden giriş yapın.","error")}
  })
 })
 $("login").disabled=false
`+s.slice(s.indexOf(' $("signup").addEventListener',start))
patch('if(typeof document!=="undefined")mount();',`if(typeof document!=="undefined"){
 try{mount()}catch{
 const box=document.getElementById("auth-feedback")
 if(box){box.hidden=false;box.dataset.kind="error";box.textContent="Giriş ekranı yüklenemedi. Sayfayı yenileyin veya ayrı sayfada açın."}
 }
}`)
for(const [,id] of s.matchAll(/\\$\\("([a-zA-Z0-9-]+)"\\)/g))assert(frame.includes('id="'+id+'"'),id)
write('customer.mjs',s)
write('customer.css',read('customer.css')+`
#auth-panel #auth-feedback:not([hidden]){display:block!important;padding:12px 14px;margin:10px 0;border-radius:8px;font:600 14px/1.5 system-ui;background:#ecf4ff;color:#133e70;overflow-wrap:anywhere;scroll-margin:20px}
#auth-panel #auth-feedback[data-kind=error]{color:#902322;background:#fff0ee;border-left:3px solid #bd3535}
#auth-panel #auth-feedback[data-kind=success]{color:#095540;background:#e6f7f0}
`)

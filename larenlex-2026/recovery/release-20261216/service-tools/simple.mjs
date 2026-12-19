import fs from 'node:fs'
import assert from 'node:assert/strict'
function edit(file,fn){let path='public/'+file,s=fs.readFileSync(path,'utf8'),out=fn(s);assert.notEqual(s,out);fs.writeFileSync(path,out)}
for(const file of ['customer.html','intake-window.html'])edit(file,s=>s.replace('customer.mjs?v=method2','customer.mjs?v=simple1').replace('member.css?v=method2','member.css?v=simple1')
.replace(/(<section [^>]*id="submit-panel"[^>]*>)[\s\S]*?<form id="intake-form">/,'$1<h2 id="simple-title">Başvuru</h2><form id="intake-form"><div hidden>')
.replace('<label>Kısa açıklama ve talebiniz<textarea','</div><label>Talebiniz<textarea placeholder="Talebinizi buraya yazın…"')
.replace(/(<small id="request-count"><\/small><\/label>)[\s\S]*?<div class="actions"><button id="intake-prepare"/,'$1<small class="simple-note">Talebiniz inceleme için AVOfis yönetimine iletilir. Hassas bilgi paylaşmayın.</small><div hidden><button id="intake-prepare"')
.replace('<details open><summary>Başvuru önizlemesi','<details hidden><summary>Başvuru önizlemesi')
.replace('id="intake-gate"','hidden id="intake-gate"')
.replace('<div id="topics" class="grid">','<div id="topics" class="grid"><a class="topic-link" href="/basvuru?view=new&amp;module=M04&amp;service=Di%C4%9Fer">Diğer</a>'))
edit('customer.mjs',s=>{
 const gate=`
 let signing=false,completed=false
 const back=document.createElement('button')
 back.type='button';back.textContent='Talebe dön';back.id='return-request'
 authPanel.prepend(back)
 back.onclick=()=>{signing=false;updateGate();$('request').focus()}
 function updateGate(){
  const fresh=getView()==='new',q=new URLSearchParams(location.search)
  const service=(q.get('service')||'').trim().slice(0,160)
  const leaf=fresh&&!!(service||modules.some(m=>m.id===q.get('module')))
  if(!leaf||api.getUser())signing=false
  const editing=leaf&&!signing&&!completed
  started=!!leaf
  document.body.dataset.intakeView=fresh?'new':'other'
  document.body.dataset.editRequest=editing?'yes':'no'
  authPanel.dataset.intakeStage=fresh&&!signing?'draft':'verify'
  back.hidden=!signing
  $('account-context').textContent=signing?'Başvurunuz giriş yaptığınızda gönderilecek.':'AVOfis ortak hesap merkezi.'
  $('intake-code-note').hidden=true
  $('intake-brief').hidden=true
  $('topics-panel').hidden=!fresh||leaf
  $('submit-panel').hidden=!editing
  $('intake-send-area').hidden=!editing
  $('submit').disabled=busy||!editing
  if(editing){
   $('simple-title').textContent=service||title
   $('subject').required=false
   $('service').value=service
  }
 }
 $('request').addEventListener('input',()=>{$('request').setCustomValidity('');updateGate()})
 function continueRequest(){
  if(!signing||getView()!=='new')return false
  setTimeout(()=>{if(!busy&&api.getUser()&&getView()==='new'&&!completed)$('intake-form').requestSubmit()},0)
  return true
 }
`
 s=s.replace(/ function updateGate\(\)\{[\s\S]*?(?= \/\/ Keep a draft)/,()=>gate)
 .replace('if(!started||getView()!=="new"||!prepared||!$("intake-form").checkValidity()||!$("ack").checked)return;const u=api.getUser();if(!u)return;',`
 if(busy||completed||!started||getView()!=='new')return
 const t=$('request')
 t.setCustomValidity(t.value.trim().length<10?'Lütfen talebinizi en az 10 karakterle açıklayın.':'')
 if(!$('intake-form').reportValidity())return
 const u=api.getUser()
 if(!u){signing=true;setAuthMode('login');updateGate();authPanel.scrollIntoView({block:'start'});return}
 `)
 .replace('subject:$("subject").value.trim()', 'subject:$("service").value.trim().length>=3?$("service").value.trim():title')
 .replace('const r=await api.submit(payload);pending=null;', 'const r=await api.submit(payload);completed=true;pending=null;')
 .replace('try{await load(0);}catch{status("Başvurunuz alındı.', 'if(getView()==="new"){status("");return}try{await load(0);}catch{status("Başvurunuz alındı.')
 .replace('function toggle(on){','function toggle(on){if(on&&busy)continueRequest();if(!on)completed=false;')
 .replace('otp=null;toggle(true);if(activeJob)', 'otp=null;toggle(true);if(getView()==="new")return;if(activeJob)')
 .replace('if(!shared||api.getUser())return','if((busy&&signing)||!shared||api.getUser())return')
 assert(s.includes('function continueRequest')&&!s.includes('$("ack")')&&s.includes('completed=true'))
 return s
})
edit('member.css',s=>s+`
body[data-intake-view=new] :is(#provider-status,main .intro,#intake-brief,#offer-panel,#notice-preference-panel,#list-panel,#credential-panel,#whatsapp-business-panel,#intake-code-note,#intake-gate,#intake-prepare,#google-login,#intake-send-area details),body[data-intake-view=new] #auth-panel[data-intake-stage=draft],body[data-intake-view=new] #intake-form>[hidden],#return-request[hidden]{display:none!important}
body[data-edit-request=yes] #submit-panel{margin-bottom:0;border-bottom:0;border-radius:12px 12px 0 0;padding:16px}
body[data-edit-request=yes] #simple-title{font-size:19px;line-height:1.35;overflow-wrap:anywhere;margin:0 0 15px}
body[data-edit-request=yes] #intake-send-area{margin-top:0;border-top:none;padding:0 16px 16px;border-radius:0 0 12px 12px}
body[data-edit-request=yes] #intake-send-area #submit{background:#123d62!important;color:white!important;width:100%;min-height:46px}
.simple-note{display:block;color:#475569;font-size:13px;margin:6px 0 12px}
body[data-intake-view=new] #auth-panel #return-request{background:#edf4fb!important;color:#163453!important}
`)

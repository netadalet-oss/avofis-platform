import fs from 'node:fs'
import assert from 'node:assert/strict'
const edit=(name,fn)=>{const file='public/'+name,src=fs.readFileSync(file,'utf8'),out=fn(src);assert.notEqual(out,src,name);fs.writeFileSync(file,out)}
for(const f of ['customer.html','catalog.html','intake-window.html'])edit(f,s=>s
.replace('customer.mjs?v=flows1','customer.mjs?v=entry2').replace('member.css?v=flows1','member.css?v=entry2')
.replace('<h2>Giriş</h2>','<h2 id="entry-title">Giriş</h2>')
.replace('<button id="otp-send"', '<button id="choose-pass" type="button" hidden>Parolayla giriş</button> <button id="otp-send"')
.replace('Doğrulama kodu (veya e-posta bağlantısını açın)','6 haneli kod')
.replace('<p id="auth-feedback"', '<button id="entry-edit" type="button" class="secondary" hidden>İletişim bilgisini değiştir</button><button type="button" id="entry-track" class="secondary" hidden>Başvuru numarasıyla takip</button><p id="auth-feedback"')
.replace('<div id="ll-result"', '<button type="button" class="secondary" id="track-account">Hesabıma giriş yap</button><div id="ll-result"')
.replace('<form id="aw-set">','<button type="button" class="secondary" id="setup-back">Talebe dön</button><form id="aw-set">')
.replace('</head>','<link rel="stylesheet" href="/entry.css"></head>'))
const steps="let passStep=false,setupRequested=false,trackInstead=true\nconst contactBox=$('otp-contact').closest('.contactField')\n$('auth-form').before(contactBox)\ncontactBox.classList.add('unified-contact')\n$('email').required=false\n$('otp-contact').autocomplete='username'\n$('otp-contact').addEventListener('keydown',e=>{\n if(e.key==='Enter'){e.preventDefault();$(isWork?'choose-pass':'otp-send').click()}\n})\nfunction resetEntry(){\n passStep=false;otp=null;$('password').value='';$('otp-code').value=''\n feedback('')\n}\nfunction syncEntry(){\n const logged=!!api.getUser()\n const fresh=getView()==='new'\n const canTrack=!isWork&&['applications','files','track'].includes(getView())\n const tracking=canTrack&&trackInstead\n track.hidden=!tracking\n const setup=isWork&&logged&&waiting&&!readyMember&&(!fresh||setupRequested)\n gate.hidden=!setup\n const step=otp?'verify':passStep&&isWork?'password':'contact'\n document.body.dataset.entry=step\n authPanel.dataset.authMode=step==='password'?'login':'code'\n authPanel.dataset.suppressed=String(setup||(!logged&&tracking)||(fresh&&!signing))\n contactBox.hidden=logged||step!=='contact'\n $('otp-send').hidden=step!=='contact'\n $('otp-code').closest('label').hidden=step!=='verify'\n $('otp-form').querySelector('button[type=submit]').hidden=step!=='verify'\n $('otp-code').required=step==='verify'\n $('password').required=step==='password'\n $('entry-edit').hidden=step==='contact';$('entry-edit').textContent=otp?'Yeni kod iste veya iletişim bilgisini değiştir':'Geri dön'\n $('choose-pass').hidden=!isWork||step!=='contact'\n $('entry-track').hidden=!canTrack||logged\n $('track-account').hidden=logged\n $('entry-title').textContent=step==='verify'?'Doğrulama kodu':step==='password'?'Parolanızı girin':isWork?'AvWork üyeliği':'İletişim doğrulaması'\n $('otp-send').textContent=isWork?'Üye ol veya kod al':'Kod gönder'\n if(setup&&fresh){$('submit-panel').hidden=true;$('intake-send-area').hidden=true}\n}\n$('choose-pass').onclick=()=>{\n if(busy)return\n const value=codeContact()\n if(!value||(!value.includes('@')&&!validPhone(value))||!$('otp-contact').reportValidity()){feedback('E-posta veya telefon numaranızı kontrol edin.','error');return}\n resetEntry();passStep=true;syncEntry();$('password').focus()\n}\n$('entry-edit').onclick=()=>{resetEntry();syncEntry();$('otp-contact').focus()}\n$('track-account').onclick=()=>{trackInstead=false;resetEntry();syncEntry()}\n$('entry-track').onclick=()=>{trackInstead=true;resetEntry();syncEntry()}\n$('setup-back').onclick=()=>{setupRequested=false;updateGate()}\n"
edit('customer.mjs',s=>{
 const out=s.replace('let readyMember=false',()=>steps+'\nlet readyMember=false')
 .replace('back.onclick=()=>{if','back.onclick=()=>{if')
 .replace('back.onclick=()=>{signing=false;', 'back.onclick=()=>{resetEntry();setupRequested=false;signing=false;')
 .replace('if(!readyMember){if(activeJob)',"syncEntry();if(!readyMember){if(activeJob)")
 .replace('gate.scrollIntoView({block:', 'if(!gate.hidden)gate.scrollIntoView({block:')
 .replace('if(!u){signing=true;setAuthMode', 'if(!u){resetEntry();setupRequested=true;signing=true;setAuthMode')
 .replace('if(isWork&&!readyMember){if(busy)', 'if(isWork&&!readyMember){setupRequested=true;if(busy)')
 .replace('const email=loginContact(),password=', 'const email=codeContact(),password=')
 .replace('await api.startOtp(channel,contact,undefined,pkce);','try{await api.startOtp(channel,contact,undefined,pkce)}catch{feedback("Kod gönderilemedi. İletişim bilginizi kontrol edip tekrar deneyin.","error");return}')
 .replace('const pkce=channel==="email"?await beginPkce():undefined;try{await api.startOtp', 'try{const pkce=channel==="email"?await beginPkce():undefined;await api.startOtp')
 .replace('otp={channel,contact};status','otp={channel,contact};syncEntry();setTimeout(()=>$("otp-code").focus(),0);status')
 .replace('if(!otp)throw Error("OTP");','if(!otp)return;')
 .replace('await api.verifyOtp(otp.channel,otp.contact,$("otp-code").value.trim());','try{await api.verifyOtp(otp.channel,otp.contact,$("otp-code").value.trim())}catch{feedback("Kod doğrulanamadı. Kontrol edin veya yeni kod isteyin.","error");return}')
 .replace('function toggle(on){if(!on){','function toggle(on){if(!on){resetEntry();setupRequested=false;')
 .replace("$('submit').disabled=busy||!editing","syncEntry();$('submit').disabled=busy||!editing")
 .replace('if(!leaf||api.getUser())signing=false','if(!leaf||api.getUser())signing=false')
 .replace('const email=codeContact(),password=', 'if(!passStep||!isWork)return;const email=codeContact(),password=')
 .replace('if(!isWork){\n  authPanel.dataset.authMode','if(!isWork){\n  authPanel.dataset.authMode')
 assert(out.includes('syncEntry();$(\'submit\')')&&out.includes('if(!passStep||!isWork)')&&out.includes('otp={channel,contact};syncEntry()'))
 return out
})
fs.writeFileSync('public/entry.css',`
body.av-portal #auth-panel .unified-contact[hidden],body.av-portal #auth-panel:is([data-suppressed=true],[data-intake-stage=draft]),body.av-portal #auth-panel :is(#auth-mode-tabs,#account-context,#otp-panel h3,#otp-panel>p,#auth-form .contactField,#auth-form .small,#signup),body.av-portal:not([data-entry=password]) #auth-form,body.av-portal:not([data-entry=contact]) :is(.unified-contact,#otp-send,#choose-pass),body.av-portal:not([data-entry=verify]) #otp-form>:is(label,button[type=submit]),body.av-portal #auth-panel[data-authenticated=true] :is(.unified-contact,#entry-edit,#entry-track,#entry-title,#otp-panel),body.av-portal:not([data-intake-view=new]) #setup-back,body.av-portal #auth-panel button[hidden]{display:none!important}
body.av-portal[data-entry=password] #auth-panel #otp-panel{display:none!important}
body.av-portal #auth-panel #otp-panel{border:0;margin:0;padding:0}
body.av-portal #auth-panel .unified-contact{margin-bottom:12px}
body.av-portal #auth-panel #auth-form .grid{grid-template-columns:1fr}
body.av-portal #auth-panel :is(#entry-edit,#entry-track),#track-account{display:block;margin-top:12px}
body.av-portal #auth-panel #otp-form{display:grid;gap:10px}
body.av-portal #auth-panel #entry-title{font-size:20px;margin-bottom:12px}
`)

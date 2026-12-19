import fs from 'node:fs'
import assert from 'node:assert/strict'
const edit=(file,fn)=>{const path='public/'+file;fs.writeFileSync(path,fn(fs.readFileSync(path,'utf8')))}
function terms(i,l){
 const [price,time,c]=[[250,5,0],[350,7,0],[180,4,1],[400,5,0],[95,3,2]][i]
 const country=[['Hollanda','Netherlands','Nederland'],['Belçika','Belgium','België'],['Almanya','Germany','Duitsland']][c][l]
 const field=(k,v)=>'<div><dt>'+k[l]+'</dt><dd>'+v+'</dd></div>'
 return '<dl class="awTerms">'+field(['Sabit bütçe','Fixed budget','Vast budget'],'€'+price)+field(['Teslim süresi','Delivery','Levertijd'],time+[' gün',' days',' dagen'][l])+field(['İlan verenin ülkesi','Client country','Land opdrachtgever'],country)+'</dl>'
}
const badge=(i,l)=>['Örnek iş ilanı','Sample job','Voorbeeldopdracht'][l]+' · AW-00'+(i+1)+' · '+['Uzaktan','Remote','Op afstand'][l]
const shared=terms.toString()+'\nconst badge='+badge.toString()+';\n'
for(const file of ['index.html','hukuk-isleri.html'])edit(file,s=>{
 let n=0
 const html=s.replace(/<article class="awLine"><div>(.*?)<\/div><a href="([^"]+)">.*?<\/a><\/article>/g,(_,body,url)=>{
 const i=n++
 return '<article class="awLine" id="aw-job-'+n+'"><div><strong class="awTag">'+badge(i,0)+'</strong>'+body+terms(i,0)+'</div><a href="'+url+'">İlanı incele →</a></article>'
 }).replace(/(<[^>]+class="awMini">.*?)(?=<\/div>|<\/nav>)/s,m=>m.replace(/href="[^"]+job=(\d)"/g,'href="#aw-job-$1"'))
 assert.equal(n,5)
 return html.replace('/aw-five.mjs','/aw-five.mjs?v=3').replace('/aw-five.css','/aw-five.css?v=3')
})
edit('customer.mjs',s=>shared+s.replace('summary.textContent=awJobs[activeJob-1][l+3]','$&;summary.insertAdjacentHTML("beforeend",terms(activeJob-1,l))'))
edit('aw-five.mjs',s=>shared+s.replace("const link=a.querySelector('a')","a.querySelector('.awTag').textContent=badge(i,l);a.querySelector('.awTerms').outerHTML=terms(i,l);const link=a.querySelector('a')").replace("Üye girişi ile incele →','Sign in to view →','Inloggen voor details →","İlanı incele →','View job →','Bekijk opdracht →")+`
const gate=document.createElement('dialog')
gate.className='awGate'
gate.setAttribute('aria-labelledby','awPrompt')
gate.innerHTML='<strong id="awPrompt"></strong><form method="dialog"><button></button><a></a></form>'
root.append(gate)
root.addEventListener('click',e=>{
 const card=e.target.closest('.awLine')
 if(!card||e.ctrlKey||e.metaKey||e.shiftKey||window.getSelection()?.toString())return
 e.preventDefault()
 gate.lang=['tr','en','nl'][awLang]
 gate.querySelector('strong').textContent=['Üyelik gerekli','Membership required','Lidmaatschap vereist'][awLang]
 gate.querySelector('button').textContent=['Kapat','Close','Sluiten'][awLang]
 const next=gate.querySelector('a')
 next.textContent=['Giriş yap','Sign in','Inloggen'][awLang]
 next.href=card.querySelector('a').href
 gate.showModal()
})
`)
edit('aw-five.css',s=>s+`
#aw-listings .awLine{border:1px solid #d6e3ec;border-radius:12px;padding:16px;margin-top:12px;cursor:pointer;scroll-margin-top:100px;align-items:end}
#aw-listings .awLine:hover,#aw-listings .awLine:target{border-color:#207969;background:#f8fcfb}
.awTag{display:block;color:#076959;font-size:12px;margin-bottom:7px}
#aw-listings .awLine h3{margin-bottom:5px!important}
.awTerms{display:flex;flex-wrap:wrap;gap:8px 22px;margin:12px 0 0;padding:0}
.awFive .awTerms div{flex:0 0 auto}.awTerms dt{font:500 12px/1.6 system-ui;color:#526579}
.awTerms dd{margin:0;color:#153458;font:700 15px/1.5 system-ui}
#aw-listings .awLine a,.awFive .awGate a{background:#096457;color:white!important}
.awGate{margin:auto;padding:24px;border:0;border-radius:14px;color:#153458;font:18px system-ui;text-align:center}
.awGate::backdrop{background:#09223580}
.awGate form{display:flex;gap:12px;margin-top:18px}
`)

import fs from 'node:fs'
import assert from 'node:assert/strict'
const labels={'/basvuru':'Yeni başvuru','/hukuk-isleri':'AvWork ilanları','/isveren':'İşveren alanı','/profesyonel':'Profesyonel alanı','/formlar':'Form ve belgeler'}
for(const f of fs.readdirSync('public').filter(n=>n.endsWith('.html'))){
 const path='public/'+f
 let s=fs.readFileSync(path,'utf8')
 if(!/data-portal-mode="(public|customer)"/.test(s)||!s.includes('<nav class="av-nav"')||s.includes('data-home-menu='))continue
 s=s.replace(/<nav class="av-nav"[^>]*>[\s\S]*?<\/nav>/,nav=>{
  const seen=new Set(),rows=[]
  for(let a of nav.match(/<a [^>]+>[\s\S]*?<\/a>/g)||[]){
   let href=a.match(/href="([^"]+)"/)[1]
   if(['/hizmet-katalogu','/hizmet-merkezi'].includes(href)){
    if(nav.includes('href="/basvuru"'))continue
    a=a.replace('href="'+href+'"','href="/basvuru"');href='/basvuru'
   }
   if(seen.has(href))continue
   seen.add(href)
   if(labels[href])a=a.replace(/<span class="av-nav-text">[^<]*<\/span>/,'<span class="av-nav-text">'+labels[href]+'</span>')
   if(href==='/')rows.unshift(a);else rows.push(a)
  }
  assert(rows.length)
  return '<nav class="av-nav clean-nav" aria-label="Ana menü">'+rows.join('')+'</nav>'
 }).replace(/<nav class="av-tabs"[^>]*>[\s\S]*?<\/nav>/,'')
 .replace(/<div class="av-side-title">[^<]*<\/div>/,'')
 .replace(/<input id="av-sidebar-search"[^>]*>/,'')
 .replace(/<div class="av-side-foot">[\s\S]*?<\/div>/,'')
 .replace('<div class="av-crumb">','<div class="av-crumb" hidden>')
 .replace('</head>','<link rel="stylesheet" href="/clean-nav.css?v=1"></head>')
 if(f==='hukuk-isleri.html'){
 s=s.replace(/<section class="av-hero">[\s\S]*?<\/section>/,'')
 .replace('<h2>Öne çıkan hukuk ilanları</h2>','<h1>AvWork · Hukuk ilanları</h1>')
 .replace('aw-five.mjs?v=member1','aw-five.mjs?v=clean1')
 .replace(/<section class="av-section"><h2>Çalışma alanları[\s\S]*?<\/section>/,'')
 .replace(/<section class="av-section av-membership-info">[\s\S]*?<h2>Üyelik ve işlem koşulları<\/h2>[\s\S]*?<div class="av-membership-grid">/,'<details class="aw-help"><summary>Üyelik ve işlem koşulları</summary><div class="av-membership-grid">')
 .replace(/<div class="av-actions"><a class="av-btn-secondary" href="\/dosyalarim\?view=account&amp;area=avwork">Hesap merkezi<\/a><a href="\/hukuk-isleri">İş platformu<\/a><\/div><\/section>/,'</details>')
 .replace('<section class="av-section"><h2>İş birliği süreci</h2>','<details class="aw-help"><summary>İş birliği süreci</summary>')
 .replace('</section></main>','</details></main>').replace('AVOfis / LarenLex','AVOfis / AvWork')
 assert.equal(s.match(/<details/g)?.length,2)
 assert.equal(s.match(/<\/details>/g)?.length,2)
 assert.equal(s.match(/class="awLine"/g)?.length,5)
 }
 fs.writeFileSync(path,s)
}
const script='public/aw-five.mjs'
fs.writeFileSync(script,fs.readFileSync(script,'utf8').replace("root.querySelector('h2').textContent=","root.querySelector('h1,h2').textContent=root.id==='aw-listings'?['AvWork · Hukuk ilanları','AvWork · Legal jobs','AvWork · Juridische opdrachten'][l]:"))
fs.writeFileSync('public/clean-nav.css',`
.av-portal .av-crumb[hidden]{display:none!important}
.av-portal .av-sidebar .clean-nav{display:grid;gap:3px;padding:10px 0}
.av-portal .av-sidebar .clean-nav a{display:flex;align-items:center;gap:10px;min-height:44px;margin:0;padding:9px 12px;border:0;border-radius:8px;font-size:15px;line-height:1.35;color:#183853;background:white}
.av-portal .av-sidebar .clean-nav a:is([aria-current=page],:hover,:focus-visible){color:#104c46;background:#e4f4f1}
.av-portal .clean-nav .av-nav-icon{width:20px;text-align:center}
.av-portal #aw-listings h1{font-size:clamp(21px,3vw,30px);margin:0 0 4px;line-height:1.25;color:#16385a}
.aw-help{border-bottom:1px solid #d5dfe6;margin-top:8px;padding:12px}
.aw-help summary{cursor:pointer;font-weight:600;color:#183853}
body.av-portal .av-top #av-account-entry-label{color:white!important;display:inline!important;font-size:13px}
@media(max-width:480px){body.av-portal .av-top #av-account-entry{min-width:40px;padding:6px!important}html[data-member=yes] body.av-portal .av-top #av-account-entry-label{display:none!important}}
`)

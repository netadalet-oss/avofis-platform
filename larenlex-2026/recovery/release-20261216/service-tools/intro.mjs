import fs from 'node:fs'
import assert from 'node:assert/strict'
const edit=(name,fn)=>{const file='public/'+name,s=fs.readFileSync(file,'utf8'),out=fn(s);assert.notEqual(s,out);fs.writeFileSync(file,out)}
fs.writeFileSync('public/aw-intro.mjs',`export function intro(l){
 const box=document.createElement('div')
 box.className='aw-intro'
 box.lang=['tr','en','nl'][l]
 const p=document.createElement('p')
 p.textContent=[
 'AvWork üyesi hukuk profesyonelleri, aşağıdaki örnek ilanları inceleyerek uzmanlıklarına uygun işler için ön başvuruda bulunabilir. İşin üstlenilmesi ve işverenle yapılacak sözleşme AvWork kurallarına tabidir.',
 'Legal professionals who are AvWork members can review the sample listings below and express interest in work that matches their expertise. AvWork rules apply to accepting assignments through the platform and entering into agreements with employers.',
 'Juridische professionals die lid zijn van AvWork kunnen de voorbeeldopdrachten hieronder bekijken en hun interesse in passend werk kenbaar maken. De regels van AvWork gelden voor het aannemen van opdrachten via het platform en het sluiten van overeenkomsten met opdrachtgevers.'
 ][l]
 box.append(p)
 for(const [code,service,labels] of [
 ['M16','Profesyonel iş birliği',['Profesyonel olarak başvur','Apply as a professional','Aanmelden als professional']],
 ['M04','Profesyonel hizmet talebi',['İşveren olarak başvur','Request a professional','Opdracht indienen']]
 ]){
 const a=document.createElement('a')
 a.textContent=labels[l];a.href='/basvuru?'+new URLSearchParams({area:'avwork',module:code,service})
 box.append(a)
 }
 return box
}`)
edit('aw-five.mjs',s=>"import {intro} from './aw-intro.mjs';\n"+s.replace(" root.querySelector('small').textContent=", " if(root.id==='aw-listings'||root.querySelector('.awLine')){root.querySelector('.aw-intro')?.remove();(root.querySelector('header')||root.querySelector('h2')).after(intro(l))}\n root.querySelector('small').textContent="))
edit('customer.mjs',s=>"import {intro} from './aw-intro.mjs';\n"+s.replace(" awChoose(languages,draw)"," panel.querySelector('.aw-intro')?.remove();panel.prepend(intro(l));awChoose(languages,draw)"))
for(const f of fs.readdirSync('public').filter(n=>n.endsWith('.html'))){
 const src=fs.readFileSync('public/'+f,'utf8')
 if(!/\/(aw-five|customer)\.mjs/.test(src))continue
 edit(f,s=>s.replace(/\/(aw-five|customer)\.mjs(\?v=[\w-]+)?/g,'/$1.mjs?v=intro1').replace('</head>','<link rel="stylesheet" href="/aw-intro.css"></head>'))
}
fs.writeFileSync('public/aw-intro.css',`
.awFive .aw-intro{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0 20px}
.awFive .aw-intro p{grid-column:1/-1;color:#344b60;line-height:1.55;font-size:15px;margin:0 0 4px}
body.av-portal .awFive .aw-intro a{display:flex!important;align-items:center;justify-content:center;text-align:center;min-height:44px;padding:9px 10px;border-radius:8px;font:600 14px/1.35 system-ui;color:#fff!important;background:#14395b!important;text-decoration:none}
body.av-portal .awFive .aw-intro a+a{background:#07584e!important}
.awFive .aw-intro a:is(:hover,:focus-visible){outline:2px solid #a87b24;outline-offset:2px}
@media(max-width:350px){.awFive .aw-intro{grid-template-columns:1fr}}
`)

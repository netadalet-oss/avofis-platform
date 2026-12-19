import fs from 'node:fs'
import assert from 'node:assert/strict'
const labels=s=>s.replaceAll('Örnek iş ilanı','Ön izleme').replaceAll('Sample job','Preview').replaceAll('Voorbeeldopdracht ·','Voorvertoning ·').replaceAll("'Voorbeeldopdracht'","'Voorvertoning'").replaceAll('Örnek ilanlar · Ayrıntılar üyelere açık','Tanıtım amaçlı ilanlar · Başvuruya kapalı').replaceAll('Sample listings · Members can view details','Demo listings · Applications closed').replaceAll('Voorbeeldopdrachten · Details voor leden','Demonstratie · Reageren niet mogelijk').replaceAll('Örnek ilan ·','Ön izleme ·').replaceAll('Sample listing ·','Preview ·').replaceAll('örnek ilanların','ilanların')
for(const name of fs.readdirSync('public')){
 if(!['aw-intro.mjs','aw-five.mjs','customer.mjs'].includes(name)&&!name.endsWith('.html'))continue
 const path='public/'+name,src=fs.readFileSync(path,'utf8')
 let out=labels(src).replaceAll('./aw-intro.mjs\'','./aw-intro.mjs?v=brief2\'').replace(/\/(aw-five|customer)\.mjs\?v=[\w-]+/g,'/$1.mjs?v=brief2')
 if(name==='aw-intro.mjs')out=out.replace(/p\.textContent=\[[\s\S]*?\]\[l\]/,`p.textContent=[
 'Hukuk profesyonelleri AvWork üzerinden iş birliği başvurusu yapabilir, işverenler ise hizmet taleplerini iletebilir. İşin üstlenilmesinde ve taraflar arasındaki sözleşmede AvWork kuralları geçerlidir.',
 'Legal professionals can apply to work through AvWork, and employers can request legal services. AvWork rules apply to accepting assignments and to agreements between the parties.',
 'Juridische professionals kunnen zich via AvWork aanmelden voor samenwerking. Opdrachtgevers kunnen een aanvraag indienen. De regels van AvWork gelden voor het aannemen van opdrachten en de overeenkomst tussen partijen.'
 ][l]`)
 if(name==='hukuk-isleri.html'||name==='index.html')assert.equal(out.match(/Ön izleme · AW-00/g)?.length,5)
 if(src!==out)fs.writeFileSync(path,out)
}

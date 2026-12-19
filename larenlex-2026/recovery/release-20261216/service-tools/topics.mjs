import fs from 'node:fs'
import assert from 'node:assert/strict'
const path='public/index.html'
let page=fs.readFileSync(path,'utf8')
function range(start,end){
 const a=page.indexOf(start),b=page.indexOf(end,a+start.length)
 assert(a>=0&&b>a,'Missing section '+start)
 return page.slice(a,b)
}
const source=range('<section class="av-section front-category-section" id="hukuk-konulari">','<section class="front-editorial-section" id="ll-agenda">')
const old=range('<section id="aw-categories"','<section class="front-editorial-section" id="aw-agenda">')
const cards=source.replace('id="hukuk-konulari"','id="aw-categories"').replaceAll('ll-priority-title','aw-priority-title').replace('LarenLex hukuk ofisi','AvWork · Hukuk konuları')
assert.equal((cards.match(/data-card-group=/g)||[]).length,17)
const branch='<details class="dual-branch" data-level="0">'
const menu=range('aria-label="LarenLex menüsü">','</nav>').split(branch)
assert(menu[1].includes('Öncelikli hizmetler')&&menu[2].includes('Hukuk hizmetleri'))
const law=branch+menu[1]+branch+menu[2]
assert.equal((law.match(/data-service-group=/g)||[]).length,17)
const anchor='aria-label="AvWork menüsü">'
const shortcuts='<a class="dual-leaf" data-level="0" href="#aw-listings">Öne çıkan ilanlar</a><a class="dual-leaf" data-level="0" href="#aw-categories">Hukuk konuları</a>'
page=page.replace(old,()=>cards).replace(anchor,()=>anchor+shortcuts+law)
assert.equal(page.split(law).length,3)
assert(!page.includes('data-example-category=')&&!page.includes('data-example-job='))
assert.equal((page.match(/class="awLine"/g)||[]).length,5)
for(const id of ['ll-priority-title','aw-priority-title','hukuk-konulari','aw-categories'])assert.equal(page.split('id="'+id+'"').length,2)
fs.writeFileSync(path,page)
const js='public/professional-front.mjs'
let handler=fs.readFileSync(js,'utf8')
const pos=handler.indexOf('const jobs=[...document.querySelectorAll("[data-example-job]")')
assert(pos>0&&handler.slice(0,pos).includes('loadInventory'))
fs.writeFileSync(js,handler.slice(0,pos)+'\n')
const edit=(f,fn)=>{const p='public/'+f;fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')))}
const groups=[["calisma","İş ve Çalışma Hukuku"],["oturum","Oturum ve Göç İşlemleri"],["sosyal","Sosyal Güvenlik ve Emeklilik"],["vergi","Vergi ve Kamu Kararları"],["konut","Kira ve Gayrimenkul"],["tuketici","Tüketici ve Abonelik"],["banka","Banka, Kredi ve Sigorta"],["borc","Alacak ve Borç İşlemleri"],["aile","Aile, Nüfus ve Miras"],["ticaret","İşletme ve Ticaret"],["sinir","Türkiye – Avrupa İşlemleri"],["sozlesme","Sözleşmeler ve Belgeler"],["ulasim","Araç, Ulaşım ve Seyahat"],["egitim","Eğitim ve Sağlık"],["gumruk","Gümrük ve Dış Ticaret"],["veri","Kişisel Veriler ve Dijital Haklar"],["uyusmazlik","İtiraz ve Uyuşmazlık Çözümü"]]
const data=JSON.parse(fs.readFileSync('legal-topics.json','utf8'))
assert.equal(new Set(data.map(r=>r[0])).size,431)
assert.equal(new Set(data.map(r=>r[2])).size,431)
assert(groups.every(([g])=>data.some(r=>r[1]===g)))
const rows=data.map(([service_id,group_id,service_name])=>({service_id,group_id,service_name})).sort((a,b)=>a.service_name.localeCompare(b.service_name,'tr'))
fs.writeFileSync('public/legal-topics.mjs','export const topics='+JSON.stringify(rows)+';\n')
const imp="import {topics as publicTopics} from './legal-topics.mjs';\n"
const splice=(s,a,b,value)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i,a);return s.slice(0,i)+value+s.slice(j)}
edit('dual-home.mjs',s=>imp+splice(s,"import {URL_BASE","for(const branch of document.querySelectorAll('[data-service-group]'))","async function loadInventory(){return publicTopics}\n"))
edit('catalog.mjs',s=>imp+splice(s,"if(new URL(URL_BASE)","ready=true;show();","services=publicTopics;").replace("item.append(heading,node('p',s.service_id));","item.append(heading);"))
edit('workbench.mjs',s=>imp+splice(s,"services=await rest('ll_public_service_inventory'","refreshSearch();msg(","services=publicTopics.slice();").replace("s.service_id+' — '+s.service_name","s.service_name").replace("old+' — '+current.service_name","current.service_name").replace("if(!services.some(s=>s.service_id===d.service))throw Error('invalid service');","if(!services.some(s=>s.service_id===d.service)){const old=await rest('ll_public_service_inventory',{select:'service_id',service_id:eq(d.service),limit:'1'});if(!old.length)throw Error('invalid service');$('service').add(new Option('Kayıtlı taslağın hizmeti',d.service));}").replace("let services=[]","let services=[]"))
const ads=[["Oturum izninin uzatılması","Extending a residence permit","Verlenging van een verblijfsvergunning","Hollanda’da oturum iznim sona ermeden uzatma başvurusu için belgelerimin kontrol edilmesini istiyorum.","I need my documents reviewed before applying to extend my Dutch residence permit.","Ik wil mijn documenten laten controleren voordat ik verlenging van mijn Nederlandse verblijfsvergunning aanvraag."],["Eksik maaş ve fazla mesai alacağı","Unpaid wages and overtime","Achterstallig loon en overuren","Son üç ayın bordrolarında bazı vardiyalarım görünmüyor. Eksik ücretimin hesaplanmasını istiyorum.","Several shifts are missing from my last three payslips. I need an estimate of the unpaid wages.","Op mijn laatste drie loonstroken ontbreken diensten. Ik wil het achterstallige loon laten berekenen."],["Kira depozitosunun iadesi","Recovery of a rental deposit","Teruggave van de huurwaarborgsom","Ev sahibim, daireyi teslim ettikten sonra boya ve temizlik giderlerini gerekçe göstererek depozitomu iade etmedi.","My landlord withheld my deposit after handover, citing painting and cleaning costs.","Mijn verhuurder houdt na de oplevering de borg in voor schilderwerk en schoonmaak."],["İşsizlik ödeneğinin reddine veya kesilmesine itiraz","Challenging a denial or suspension of unemployment benefit","Bezwaar tegen weigering of stopzetting van WW","UWV işsizlik ödeneği başvurumu reddetti. Çalışma sürelerimin eksik değerlendirildiğini düşünüyorum.","UWV denied my unemployment benefit application. I think some employment periods were missed.","UWV heeft mijn WW-aanvraag afgewezen. Volgens mij zijn niet alle arbeidsperioden meegeteld."],["Hatalı telefon faturasına itiraz","Disputing an incorrect mobile bill","Bezwaar tegen een onjuiste telefoonrekening","Telefon operatörüm tarife değişikliğinden sonra aynı ay için iki ayrı abonelik bedeli yansıttı.","After changing my plan, my mobile provider charged two subscription fees for the same month.","Na een tariefwijziging bracht mijn provider twee abonnementskosten voor dezelfde maand in rekening."]]
assert(ads.every(a=>rows.some(r=>r.service_name===a[0])))
function jobs(s){return splice(s,'const awJobs=','const awParam=', 'const awJobs='+JSON.stringify(ads)+';\n')}
edit('aw-five.mjs',jobs)
for(const f of ['index.html','hukuk-isleri.html'])edit(f,s=>{
 let i=0,k=0
 const result=s.replace(/<article class="awLine"><div><h3>.*?<\/h3><p>.*?<\/p><\/div>/g,()=>{const a=ads[i++];return '<article class="awLine"><div><h3>'+a[0]+'</h3><p>'+a[3]+'</p></div>'}).replace(/(<a href="\/dosyalarim\?view=account&amp;area=avwork&amp;job=\d">)([^<]+)(<\/a>)/g,(m,p,t,end)=>t.includes('Üye girişi')?m:p+ads[k++][0]+end)
 assert.equal(i,5);return result
})
const links=groups.map(([id,title])=>'<a class="topic-link" href="/hizmet-katalogu?group='+id+'">'+title+'</a>').join('')+'<a class="topic-link" href="/basvuru?module=M04">Diğer hukuk konuları</a>'
edit('hizmet-merkezi.html',s=>s.replace(/(<div class="grid" id="service-topics">).*?<\/div>/,'$1'+links+'</div>'))
edit('customer.html',s=>s.replace('<div id="topics" class="grid"></div>','<div id="topics" class="grid">'+links+'</div>').replace('Hizmet veya form referansı (varsa)','Başvuru konusu veya hizmet adı').replace('Başvuru konusu<input id="subject"','Kısa başlık<input id="subject"'))
edit('customer.mjs',s=>jobs(splice(s,'for(const m of modules){','if(location.pathname==="/dosyalarim"){',`const module=params.get("module"),selectedModule=modules.some(m=>m.id===module)?module:"M04";
 const topicGroups=${JSON.stringify(groups)};
 const chosen=topicGroups.find(([g])=>g===params.get("group"));
 const title=chosen?.[1]||({M02:"Hukuk araştırması",M07:"Sözleşme işlemleri",M18:"Sınır ötesi işlemler",M19:"Oturum ve göç",M20:"Ticaret ve dış ticaret",M21:"Belge çevirisi",M22:"Kişisel veriler"})[selectedModule]||"Hukuki başvuru";
 $("module").add(new Option(title,selectedModule,true,true));if(module)document.querySelector("h1").textContent=title;
 `)).replace('body:{p_job:id}', 'body:{p_job:100+id}'))

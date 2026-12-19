import fs from 'node:fs'
const changes=[
  [
    "<h1>Türkiye ve Avrupa arasında hukuki destek</h1><p>Türkiye’de yaşayanların Avrupa’daki, Avrupa’da yaşayanların Türkiye’deki hukuki iş ve işlemleri için LarenLex; dava ve resmî işlem takibi, özel hukuk ilişkileri, sözleşmeler, ticari işler ve uyuşmazlık çözümü alanlarında hukuki değerlendirme ve danışmanlık sunmayı amaçlar.</p><p>Avrupa İnsan Hakları Mahkemesi başvuruları, işçi ve işveren uyuşmazlıkları, gayrimenkul, eğitim, çalışma, turizm, göç ve vize konularında ihtiyaçlarınızı ilgili hizmet başlığından iletebilirsiniz.</p>",
    "<h1>Türkiye ve Avrupa’da hukuki destek ve dosya takibi</h1><p>LarenLex, Türkiye’de veya Avrupa’da hukuki desteğe ihtiyaç duyan kişilerin ve işletmelerin başvurularını değerlendirir. Oturum izni, miras, taşınmaz işlemleri, iş uyuşmazlıkları ve ticari sözleşmeler gibi konularda talebinizi iletebilirsiniz.</p><p>Başvurunuz onaylandığında, başvuru numaranız ve size iletilen takip koduyla dosyanızdaki gelişmeleri izleyebilirsiniz.</p>"
  ],
  [
    "<h1>Hukuk alanında profesyonel iş birliği</h1><p>AvWork, işverenler ile bağımsız hukuk profesyonelleri arasında hukuki araştırma, belge hazırlama ve uzmanlık odaklı iş birliği için tasarlanmıştır.</p><p>İş kapsamı, ücret, süre ve teslim koşulları sözleşmeyle belirlenir; kişisel iletişim bilgileri ilanlarda yayımlanmaz.</p>",
    "<h1>Hukuki ve idari işlemleriniz için teklif alın</h1><p>AvWork’te kamu kurumları ve özel kuruluşlar nezdindeki resmî işlemlerinizin takibi, başvuru ve itiraz dilekçelerinin hazırlanması, sözleşmelerin düzenlenmesi ve incelenmesi gibi hizmetler için ilan verebilirsiniz.</p><p>İlanınızda ihtiyaç duyduğunuz hizmeti, bütçenizi ve işin tamamlanmasını istediğiniz tarihi belirtin. Hukukçuların tekliflerini kapsam, ücret ve süre bakımından karşılaştırabilir, seçtiğiniz hukukçuyla çalışma koşullarını AvWork üzerinden düzenleyeceğiniz yazılı bir sözleşme ile belirleyebilirsiniz.</p>"
  ],
  [
    "İlgili hukuk alanını açarak alt hizmetleri inceleyin.",
    "Başvuru konunuzu bulmak için ilgili hukuk alanını seçin."
  ]
]
for(const name of fs.readdirSync('public').filter(n=>/\.(html|mjs)$/.test(n))){
 const file='public/'+name
 const src=fs.readFileSync(file,'utf8')
 let out=src.replaceAll('aw-five.mjs?v=brief2','aw-five.mjs?v=profile7').replaceAll('aw-intro.mjs?v=brief2','aw-intro.mjs?v=profile7')
 if(name.endsWith('.html'))for(const [before,after] of changes){
  if(name==='index.html'&&!src.includes(before))throw Error('Missing introduction')
  out=out.replaceAll(before,after)
 }
 if(name==='aw-intro.mjs')out=out.replace(/p\.textContent=\[[\s\S]*?\]\[l\]/,`p.textContent=[
 'İlan vermek veya uzmanlık alanınızdaki ilanlara teklif sunmak için AvWork üyesi olmanız gerekir. İlanların yayımlanması ve tekliflerin kabulü yönetim onayına tabidir.',
 'AvWork membership is required to post a job or submit a proposal. Publication and acceptance of proposals are subject to approval by the AvWork team. AvWork rules apply to taking on assignments and entering into contracts.',
 'Om een opdracht te plaatsen of een voorstel in te dienen, is een AvWork-lidmaatschap vereist. Het publiceren van opdrachten en het accepteren van voorstellen vereisen goedkeuring van het AvWork-team. De regels van AvWork gelden voor het aannemen van opdrachten en het sluiten van overeenkomsten.'
 ][l]`)
 if(name==='aw-intro.mjs')out=out.replace('Profesyonel olarak başvur','Hukukçu olarak başvur').replace('İşveren olarak başvur','İlan vermek için başvur')
 if(name==='index.html')out=out.replaceAll('Bağımsız hukuk işleri','Hizmet ilanları').replaceAll('AVOfis bağımsız hukuk hizmetleri alanı','AvWork hizmet ilanları').replace('Profesyonel bulma','Hukukçu bul').replace('>Profesyonel</span>','>Hukukçu</span>').replace('Profesyonel çalışma alanı','Hukukçu paneli').replace('hizmet bedelini alan profesyonelden','hizmet bedelini alan hukukçudan').replace(/<h2>İş birliği nasıl yürütülür\?<\/h2><p>.*?<\/p>/,'<h2>İlan ve teklif süreci nasıl işler?</h2><p>Üye hukukçular, yayımlanan ilanları inceleyerek uzmanlık alanlarına uygun işler için teklif sunabilir. Taraflar, sözleşmede hangi hizmetlerin sunulacağını, teslim tarihini, ücreti ve ödeme koşullarını belirler. İşin üstlenilmesi ve sözleşme sürecinde AvWork kuralları geçerlidir.</p>')
 if(name==='index.html'||name==='hukuk-isleri.html'||name==='aw-five.mjs')out=out.replaceAll('AvWork · Hukuk ilanları','AvWork · Hizmet ilanları').replaceAll('AvWork · Hukuk konuları','AvWork · Hizmet alanları')
 if(src!==out)fs.writeFileSync(file,out)
}
const index='public/index.html'
const html=fs.readFileSync(index,'utf8')
const pos=html.indexOf('<section id="home-avwork"')
if(pos<0)throw Error('Missing AvWork')
const ll=html.slice(html.indexOf('<h1>'),pos)
const aw=html.slice(pos)
const groups=s=>s.match(/data-card-group="[^"]+"/g)
if(groups(ll).length!==17||JSON.stringify(groups(ll))!==JSON.stringify(groups(aw)))throw Error('Topic groups differ')
fs.writeFileSync(index,(html.slice(0,pos)+aw.replace(/href="\/(basvuru|hizmet-katalogu)([?"])/g,(_,route,end)=>'href="/'+route+'?area=avwork'+(end==='?'?'&amp;':'"'))).replace('/professional-front.mjs"','/professional-front.mjs?v=shared1"'))
const pf='public/professional-front.mjs'
const source=fs.readFileSync(pf,'utf8')
const next=source.replace('new URLSearchParams({module,group:id,service:',"new URLSearchParams({...(branch.closest('#home-avwork')?{area:'avwork'}:{}),module,group:id,service:")
if(next===source)throw Error('Missing topic links')
fs.writeFileSync(pf,next)

const german={"nl":"de","Nederlands":"Deutsch","Nederland":"Niederlande","België":"Belgien","Duitsland":"Deutschland","Vast budget":"Festbudget","Levertijd":"Lieferzeit"," dagen":" Tage","Land opdrachtgever":"Land des Auftraggebers","Voorvertoning":"Vorschau","Op afstand":"Ortsunabhängig","AvWork · Juridische opdrachten":"AvWork · Aufträge","Uitgelichte juridische opdrachten":"Ausgewählte Aufträge","Demonstratie · Reageren niet mogelijk":"Vorschau · Bewerbungen derzeit nicht möglich","Bekijk opdracht →":"Auftrag ansehen →","Lidmaatschap vereist":"Mitgliedschaft erforderlich","Sluiten":"Schließen","Inloggen":"Anmelden","Aanmelden als professional":"Als Jurist/in bewerben","Opdracht indienen":"Auftrag ausschreiben","Alle opdrachten":"Alle Aufträge","Log opnieuw in.":"Bitte melden Sie sich erneut an.","Voorvertoning · Log in of registreer voor details.":"Vorschau · Für Details bitte anmelden oder registrieren."}
const pairs=[["Verlängerung der Aufenthaltserlaubnis","Vor dem Antrag auf Verlängerung meiner niederländischen Aufenthaltserlaubnis möchte ich meine Unterlagen prüfen lassen."],["Ausstehender Lohn und Überstunden","Auf meinen letzten drei Lohnabrechnungen fehlen einige Schichten. Ich möchte den ausstehenden Lohn berechnen lassen."],["Rückzahlung der Mietkaution","Nach der Wohnungsübergabe hat mein Vermieter die Kaution wegen angeblicher Kosten für Malerarbeiten und Reinigung einbehalten."],["Widerspruch gegen die Ablehnung oder Einstellung von Arbeitslosengeld","Das UWV hat meinen Antrag auf Arbeitslosengeld abgelehnt. Vermutlich wurden nicht alle Beschäftigungszeiten berücksichtigt."],["Einwand gegen eine fehlerhafte Telefonrechnung","Nach einem Tarifwechsel hat mein Anbieter für denselben Monat zweimal die Grundgebühr berechnet."]]
for(const name of fs.readdirSync('public').filter(n=>n.endsWith('.html')||['customer.mjs','aw-five.mjs','aw-intro.mjs'].includes(n))){
 const file='public/'+name
 let src=fs.readFileSync(file,'utf8')
 let out=src.replaceAll('profile7','profile8').replaceAll('customer.mjs?v=topic6','customer.mjs?v=de1')
 if(name.endsWith('.mjs')){
  for(const [nl,de] of Object.entries(german))out=out.replaceAll("'"+nl+"']","'"+nl+"',"+JSON.stringify(de)+"]")
  out=out.replace('[0,1,2].includes(awLang)','[0,1,2,3].includes(awLang)').replace(/const awJobs=(\[\[.*?\]\]);/,(_,json)=>'const awJobs='+JSON.stringify(JSON.parse(json).map((j,i)=>[...j.slice(0,3),pairs[i][0],...j.slice(3),pairs[i][1]]))+';')
  .replaceAll('[l+3]','[l+4]').replace('x.length!==3','x.length<3').replace('content?content[l]:','content?(content[l]??content[0]):')
  .replace('panel.lang=',"select.setAttribute('aria-label',['İlan seçimi','Select a job','Opdracht kiezen','Auftrag auswählen'][l]);panel.lang=")
  .replace("overeenkomsten.'\n ][l]","overeenkomsten.',\n 'Um Aufträge auszuschreiben oder Angebote abzugeben, benötigen Sie eine AvWork-Mitgliedschaft. Die Veröffentlichung von Aufträgen und die Annahme von Angeboten erfordern die Zustimmung des AvWork-Teams.'\n ][l]")
 }
 if(out!==src)fs.writeFileSync(file,out)
}

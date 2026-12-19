import fs from 'node:fs'
const changes=[
  [
    "<h1>Türkiye ve Avrupa arasında hukuki destek</h1><p>Türkiye’de yaşayanların Avrupa’daki, Avrupa’da yaşayanların Türkiye’deki hukuki iş ve işlemleri için LarenLex; dava ve resmî işlem takibi, özel hukuk ilişkileri, sözleşmeler, ticari işler ve uyuşmazlık çözümü alanlarında hukuki değerlendirme ve danışmanlık sunmayı amaçlar.</p><p>Avrupa İnsan Hakları Mahkemesi başvuruları, işçi ve işveren uyuşmazlıkları, gayrimenkul, eğitim, çalışma, turizm, göç ve vize konularında ihtiyaçlarınızı ilgili hizmet başlığından iletebilirsiniz.</p>",
    "<h1>Türkiye ve Avrupa’da hukuki destek ve dosya takibi</h1><p>LarenLex, Türkiye’de veya Avrupa’da hukuki desteğe ihtiyaç duyan kişilerin ve işletmelerin başvurularını değerlendirir. Oturum izni, miras, taşınmaz işlemleri, iş uyuşmazlıkları ve ticari sözleşmeler gibi konularda talebinizi iletebilirsiniz.</p><p>Başvurunuz onaylandığında, başvuru numaranız ve size iletilen takip koduyla dosyanızdaki gelişmeleri izleyebilirsiniz.</p>"
  ],
  [
    "<h1>Hukuk alanında profesyonel iş birliği</h1><p>AvWork, işverenler ile bağımsız hukuk profesyonelleri arasında hukuki araştırma, belge hazırlama ve uzmanlık odaklı iş birliği için tasarlanmıştır.</p><p>İş kapsamı, ücret, süre ve teslim koşulları sözleşmeyle belirlenir; kişisel iletişim bilgileri ilanlarda yayımlanmaz.</p>",
    "<h1>Bağımsız hukuk profesyonelleriyle çalışın</h1><p>AvWork, hukuki araştırma, sözleşme incelemesi ve belge hazırlama gibi işler için uzman desteği arayan kişi ve kuruluşları bağımsız hukuk profesyonelleriyle buluşturur.</p><p>İşverenler ihtiyaçlarını ve bütçelerini belirtir. Hukuk profesyonelleri uzmanlık alanlarına uygun ilanlara teklif verir. Taraflar işin kapsamını, ücreti ve teslim koşullarını yazılı sözleşmeyle belirler.</p>"
  ],
  [
    "İlgili hukuk alanını açarak alt hizmetleri inceleyin.",
    "Başvuru konunuzu bulmak için ilgili hukuk alanını seçin."
  ]
]
for(const name of fs.readdirSync('public').filter(n=>/\.(html|mjs)$/.test(n))){
 const file='public/'+name
 const src=fs.readFileSync(file,'utf8')
 let out=src.replaceAll('aw-five.mjs?v=brief2','aw-five.mjs?v=profile3').replaceAll('aw-intro.mjs?v=brief2','aw-intro.mjs?v=profile3')
 if(name.endsWith('.html'))for(const [before,after] of changes){
  if(name==='index.html'&&!src.includes(before))throw Error('Missing introduction')
  out=out.replaceAll(before,after)
 }
 if(name==='aw-intro.mjs')out=out.replace(/p\.textContent=\[[\s\S]*?\]\[l\]/,`p.textContent=[
 'İlan vermek veya teklif sunmak için AvWork üyeliği gerekir. İlanların yayımlanması ve tekliflerin kabulü yönetim onayına tabidir. İşin üstlenilmesinde ve sözleşme sürecinde AvWork kuralları geçerlidir.',
 'AvWork membership is required to post a job or submit a proposal. Publication and acceptance of proposals are subject to approval by the AvWork team. AvWork rules apply to taking on assignments and entering into contracts.',
 'Om een opdracht te plaatsen of een voorstel in te dienen, is een AvWork-lidmaatschap vereist. Het publiceren van opdrachten en het accepteren van voorstellen vereisen goedkeuring van het AvWork-team. De regels van AvWork gelden voor het aannemen van opdrachten en het sluiten van overeenkomsten.'
 ][l]`)
 if(src!==out)fs.writeFileSync(file,out)
}
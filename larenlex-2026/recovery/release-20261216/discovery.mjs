const $=q=>document.querySelector(q);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const a=(label,url)=>{const link=el('a',label);link.href=url;return link};
const norm=s=>s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i').trim();
const intro=$('.ll-hero .front-intro');
const search=el('div',null,'ll-finder');
const input=el('input');input.type='search';input.maxLength=120;input.placeholder='Örnek: oturum izni, kira, bagaj';input.setAttribute('aria-label','Hukuki hizmet ara');
const go=el('button','Hizmet ara');go.type='button';
const find=()=>location.assign('/hizmet-katalogu?'+new URLSearchParams({q:input.value.trim()}));
go.onclick=find;input.onkeydown=e=>{if(e.key==='Enter')find()};
search.append(input,go);intro.append(search);
const areas=[
 ['Türkiye – Avrupa Hukuku',['tr-eu','eu-tr']],
 ['Yargı ve İnsan Hakları',['echr','disputes']],
 ['Özel Hukuk ve Ticaret',['private','business','employment','property']],
 ['Danışmanlık ve Uyuşmazlık Çözümü',['advice']],
 ['Yaşam ve Uluslararası Hareketlilik',['mobility']]
];
const priority=$('.front-priority-grid'),cards=new Map([...priority.querySelectorAll('[data-priority]')].map(e=>[e.dataset.priority,e]));
const blocks=areas.map(([name,ids],i)=>{
 const detail=el('details',null,'ll-area'),summary=el('summary');
 summary.append(el('span',String(i+1).padStart(2,'0')),el('strong',name));
 detail.append(summary,...ids.map(id=>cards.get(id)),a('İlgili hizmetleri incele →','/hizmet-katalogu?parent='+i));return detail;
});
priority.replaceChildren(...blocks);priority.classList.add('ll-areas');
const nav=el('nav',null,'aw-links');nav.setAttribute('aria-label','AvWork hızlı erişim');
for(const [title,href] of [['İş bul','#aw-listings'],['Profesyonel bul','/isveren?view=find'],['İşlerim','/profesyonel?view=work'],['Mesajlar','/dosyalarim?view=offers&area=avwork'],['Finans ve sözleşmeler','#aw-payment']])nav.append(a(title,href));
$('#home-avwork').prepend(nav);
const grid=$('#aw-listings .front-listing-grid'),jobs=[...grid.querySelectorAll('[data-example-job]')];
const box=el('div',null,'aw-market-layout'),filters=el('aside',null,'aw-market-filters'),results=el('div',null,'aw-market-results');
grid.before(box);box.append(filters,results);
filters.append(el('h3','Filtreler'),el('p','Tüm ilanlar ve çalışma koşulları örnektir.'));
const categories=[...document.querySelectorAll('[data-example-category]')];
const query=el('input');query.type='search';query.placeholder='İş adı veya anahtar kelime';query.setAttribute('aria-label','Örnek işlerde ara');query.id='aw-market-query';
const searchBar=el('div',null,'ll-finder'),submit=el('button','Ara');submit.type='button';submit.id='aw-market-find';searchBar.append(query,submit);
const status=$('#aw-listing-status');results.append(searchBar,status,grid);
const fields={};
function field(id,label,options){
 const l=el('label',label),s=el('select');s.id='aw-'+id;l.htmlFor=s.id;
 s.add(new Option('Tümü',''));for(const [key,value] of options)s.add(new Option(value,key));
 fields[id]=s;filters.append(l,s);return s;
}
const families=[['research','review'],['draft','translation'],['compliance','other']];
const family=field('family','Uzmanlık grubu',[['0','Araştırma ve inceleme'],['1','Belge hazırlığı ve çeviri'],['2','Uyum ve diğer çalışmalar']]);
const category=field('market-category','Uzmanlık alanı',[]);
function update(){
 category.length=1;
 for(const card of categories)if(families[family.value]?.includes(card.dataset.exampleCategory))category.add(new Option(card.querySelector('summary strong').textContent,card.dataset.exampleCategory));
 category.hidden=category.labels[0].hidden=!family.value;
}
update();
const choices={level:['Başlangıç','Orta','Uzman'],fee:['Sabit ücret','Saatlik'],place:['Türkiye','Hollanda','Uluslararası'],mode:['Uzaktan','Hibrit','Yerinde']};
for(const [id,title] of [['level','Deneyim'],['fee','Ücret türü'],['place','Konum'],['mode','Çalışma biçimi']])field(id,title,choices[id].map(x=>[x,x]));
const examples={'case-law':[2,1,2,0],legislation:[1,0,0,0],contract:[2,0,1,1],file:[0,1,0,2],agreement:[2,0,2,0],report:[1,1,1,0],'nl-tr':[2,1,1,0],'tr-en':[1,0,2,0],privacy:[2,1,1,1],business:[1,0,0,1],chronology:[0,1,0,0],summary:[0,0,2,0]};
for(const card of jobs){
 const opts=examples[card.dataset.exampleTopic];const tags=el('div',null,'aw-tags');
 Object.keys(choices).forEach((key,i)=>{card.dataset[key]=choices[key][opts[i]];tags.append(el('span',card.dataset[key]))});
 const info=el('details');info.append(el('summary','Örnek işin kapsamı'),card.querySelector('.front-listing-description'),el('p','Bu örnek için teklif alınmıyor. İşverenler kendi taleplerini çalışma alanından oluşturabilir.'),a('Benzer bir iş talebi hazırla →','/basvuru?'+new URLSearchParams({module:'M04',service:'Profesyonel hizmet talebi',area:'avwork',topic:card.dataset.exampleTopic})));
 card.append(tags,info);
}
let topic='';
function run(){
 let n=0;
 for(const card of jobs){
 const d=card.dataset;
 card.hidden=!!((family.value&&!families[family.value].includes(d.exampleJob))||(category.value&&d.exampleJob!==category.value)||(topic&&d.exampleTopic!==topic)||Object.keys(choices).some(k=>fields[k].value&&fields[k].value!==d[k])||!norm(card.querySelector('h3').textContent+' '+card.querySelector('.front-listing-meta').textContent+' '+card.querySelector('.front-listing-description').textContent).includes(norm(query.value)));
 if(!card.hidden)n++;
 }
 status.textContent=n?n+' örnek ilan':'Sonuç bulunamadı. Filtreleri temizleyerek yeniden deneyin.';
}
function reset(){for(const s of Object.values(fields))s.value='';topic='';query.value='';update();run()}
for(const s of Object.values(fields))s.addEventListener('change',()=>{if(s===family)update();topic='';run()});
query.oninput=()=>{topic='';run()};submit.onclick=run;
$('#aw-listing-reset').addEventListener('click',reset);
for(const link of document.querySelectorAll('[data-example-filter]'))link.addEventListener('click',()=>{
 reset();const [group,sub]=link.dataset.exampleFilter.split(':');family.value=String(families.findIndex(ids=>ids.includes(group)));update();category.value=group;topic=sub==='other'?'':sub||'';run();
});
run();

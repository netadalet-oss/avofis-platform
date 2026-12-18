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
 ['Türkiye–Avrupa belge ve gümrük işlemleri',['tr-eu','eu-tr']],
 ['Dava takibi, itiraz ve AİHM başvuruları',['echr','disputes']],
 ['Sözleşme hazırlama ve alacak takibi',['private','business']],
 ['Aile, miras ve konut danışmanlığı',['property','advice']],
 ['Oturum, çalışma ve sosyal yardım başvuruları',['mobility','employment']]
];
const priority=$('.front-priority-grid'),cards=new Map([...priority.querySelectorAll('[data-priority]')].map(e=>[e.dataset.priority,e]));
const blocks=areas.map(([name,ids],i)=>{
 const detail=el('details',null,'ll-area'),summary=el('summary');
 summary.append(el('span','', 'll-marker'),el('strong',name));
 detail.append(summary,...ids.map(id=>cards.get(id)),a('İlgili hizmetleri incele →','/hizmet-katalogu?parent='+i));return detail;
});
priority.replaceChildren(...blocks);priority.classList.add('ll-areas');
const nav=el('nav',null,'aw-links');nav.setAttribute('aria-label','AvWork hızlı erişim');
for(const [title,href] of [['İş bul','#aw-listings'],['Profesyonel bul','/isveren?view=find'],['İşlerim','/profesyonel?view=work'],['Mesajlar','/dosyalarim?view=offers&area=avwork'],['Teslim ve takip','#aw-payment']])nav.append(a(title,href));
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
const choices={level:['Başlangıç','Orta','Uzman'],duration:['Tek seferlik','Düzenli'],place:['Türkiye','Hollanda','Uluslararası'],mode:['Uzaktan','Hibrit','Yerinde']};
for(const [id,title] of [['level','Deneyim'],['duration','İşin süresi'],['place','Konum'],['mode','Çalışma biçimi']])field(id,title,choices[id].map(x=>[x,x]));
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

// Quick access never stores a case reference or user-entered search.
const list=$('#aw-listings');
nav.after(list);
$('.aw-hero h1').textContent='AvWork nasıl çalışır?';
const filterToggle=el('button','Filtreleri göster','aw-filter-toggle');
filterToggle.type='button';filters.id='aw-filters';filterToggle.setAttribute('aria-controls',filters.id);
box.before(filterToggle);
const small=matchMedia('(max-width: 720px)');
function displayFilters(open){filters.classList.toggle('aw-fold',!open);filterToggle.setAttribute('aria-expanded',String(open));filterToggle.textContent=open?'Filtreleri gizle':'Filtreleri göster'}
filterToggle.onclick=()=>displayFilters(filterToggle.getAttribute('aria-expanded')!=='true');
small.addEventListener('change',()=>displayFilters(!small.matches));displayFilters(!small.matches);
const tools=el('div',null,'aw-tools'),all=el('button','Tüm işler'),favs=el('button'),sort=el('select');
sort.setAttribute('aria-label','İlan sırası');sort.add(new Option('Önerilen sıra','default'));sort.add(new Option('Başlığa göre A–Z','az'));sort.add(new Option('Başlığa göre Z–A','za'));
tools.append(all,favs,sort);status.before(tools);
const key='avwork.local.jobs.v1',saved=new Set();
try{const ids=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(ids))for(const id of ids)if(jobs.some(j=>j.dataset.exampleTopic===id))saved.add(id)}catch{}
let onlySaved=false;
const memory=el('p','Kaydedilen örnek işler yalnızca bu tarayıcıda tutulur.','aw-memory');tools.after(memory);
function refresh(){
 all.setAttribute('aria-pressed',String(!onlySaved));favs.setAttribute('aria-pressed',String(onlySaved));favs.textContent='Kaydedilenler ('+saved.size+')';
 run();
 if(onlySaved){
 let total=0;for(const j of jobs){j.hidden=j.hidden||!saved.has(j.dataset.exampleTopic);if(!j.hidden)total++}
 status.textContent=total?total+' kayıtlı örnek ilan':saved.size?'Bu filtrelere uyan kayıtlı ilan yok.':'Henüz iş kaydetmediniz.';
 }
}
for(const j of jobs){
 const id=j.dataset.exampleTopic,b=el('button',null,'aw-save');b.type='button';
 const paint=()=>{const on=saved.has(id);b.textContent=on?'♥ Kaydedildi':'♡ Kaydet';b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',b.textContent+' · '+j.querySelector('h3').textContent)};
 paint();j.querySelector('.front-listing-meta').append(b);
 b.onclick=()=>{if(saved.has(id))saved.delete(id);else saved.add(id);try{localStorage.setItem(key,JSON.stringify([...saved]))}catch{memory.textContent='Depolama kapalı. Seçim yalnızca bu sayfada geçerli.'}paint();refresh()};
}
all.onclick=()=>{onlySaved=false;refresh()};favs.onclick=()=>{onlySaved=true;refresh()};
sort.onchange=()=>{const ordered=[...jobs];if(sort.value!=='default')ordered.sort((x,y)=>(sort.value==='az'?1:-1)*x.querySelector('h3').textContent.localeCompare(y.querySelector('h3').textContent,'tr'));grid.append(...ordered)};
for(const s of Object.values(fields))s.addEventListener('change',refresh);
query.addEventListener('input',refresh);submit.addEventListener('click',refresh);
for(const l of document.querySelectorAll('[data-example-filter],#aw-listing-reset'))l.addEventListener('click',()=>{onlySaved=false;refresh()});
refresh();
const more=el('details',null,'aw-more');
more.append(el('summary','Tüm AvWork işlemleri'));
const menu=$('[data-home-menu=avwork] .dual-nav').cloneNode(true);
for(const node of menu.querySelectorAll('[id]'))node.removeAttribute('id');
more.append(menu);nav.after(more);

// A single, ordered overview for both widths.
const ll=$('#home-larenlex');
const section=(id,title)=>{
 const block=el('section',null,'desk-section');block.id=id;
 if(title)block.append(el('h2',title));
 return block;
};
const welcome=section('ll-intro');
welcome.append(el('h1','LarenLex'),el('p','AVOfis’te hukuki ihtiyaçlarınız için iki hizmet alanı bulunur. LarenLex ile Türkiye ve Avrupa’daki işlemleriniz için ön başvuru yapabilir, AvWork ile uzman desteği almak istediğiniz işi tarif edebilirsiniz.'),search);
const catalog=section('hukuk-konulari','Hizmetler');
const glyphs=[
'M3 12h18M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20',
'M12 3v17M6 21h12M3 7l9-2 9 2M5 7l-4 8h8L5 7m14 0-4 8h8l-4-8M1 15q4 5 8 0m6 0q4 5 8 0',
'M5 2h10l4 4v16H5zM14 2v5h5M8 11h8m-8 4h6m-6 4h4',
'M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7',
'M3 6h18v15H3zM8 6V3h8v3M3 11q9 5 18 0M12 12v4'
];
const legalGroups=el('div',null,'desk-categories');
for(const [i,b] of blocks.entries()){
 b.className="desk-item ll-area";b.name='legal-area';
 const icon=el('span',null,'topic-icon');icon.setAttribute('aria-hidden','true');
 icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[i]+'"/></svg>';
 b.querySelector('summary').replaceChildren(icon,el('strong',areas[i][0]));
 b.addEventListener('toggle',()=>{if(b.open)for(const peer of blocks)if(peer!==b)peer.open=false});
 if(i===3)b.insertBefore(a('Aile ve miras işlemlerini incele','/hizmet-katalogu?group=aile'),b.lastElementChild);
 if(i===0)b.insertBefore(a('Gümrük vergisi ve ceza itirazlarını incele','/hizmet-katalogu?group=gumruk'),b.lastElementChild);
 if(i===4)b.insertBefore(a('Sosyal yardım ve emeklilik başvurularını incele','/hizmet-katalogu?group=sosyal'),b.lastElementChild);
 legalGroups.append(b);
}
catalog.append(legalGroups,a('Tüm hizmetler →','/hizmet-katalogu'));
const applyArea=section('ll-process','Başvuru ve takip');
applyArea.append(el('p','Hizmeti seçin, talebinizi kısaca açıklayın ve ön başvurunuzu gönderin. Başvurunuzun durumunu ve size iletilen yanıtları Başvurularım bölümünden takip edin.'));
const actions=el('div',null,'desk-actions');
actions.append(a('Başvuru başlat','/hizmet-merkezi'),a('Başvurularım','/dosyalarim'),a('Belgeler','/formlar'));
applyArea.append(actions);
const news=section('ll-agenda','Hukuk kaynakları');
const sources=el('div',null,'desk-sources');
function sourceBox(id,title,links){
 const panel=el('details',null,'desk-item');panel.id=id;panel.name='desk-source';panel.append(el('summary',title));
 for(const [text,href] of links)panel.append(a(text,href));
 sources.append(panel);return panel;
}
const articles=[...document.querySelectorAll('#ll-news article')].map(e=>[e.querySelector('h3').textContent,e.querySelector('a').href]);
sourceBox('ll-news','Hukuk gündemi',articles.slice(0,3).concat([['Tüm yayınlar ve makaleler','/hukuk-yayinlari']]));
sourceBox('ll-sources','Mevzuat',[['Türkiye · Mevzuat Bilgi Sistemi','https://www.mevzuat.gov.tr/'],['Türkiye · Resmî Gazete','https://www.resmigazete.gov.tr/'],['Hollanda · Wettenbank','https://wetten.overheid.nl/'],['Avrupa Birliği · EUR-Lex','https://eur-lex.europa.eu/']]);
const judgments=sourceBox('ll-courts','İçtihat',[['Anayasa Mahkemesi','https://kararlarbilgibankasi.anayasa.gov.tr/'],['Yargıtay','https://karararama.yargitay.gov.tr/'],['AİHM · HUDOC','https://hudoc.echr.coe.int/'],['Hollanda · Rechtspraak','https://uitspraken.rechtspraak.nl/'],['Avrupa Birliği Adalet Divanı','https://curia.europa.eu/']]);
for(const [i,id] of ['ll-aym','','ll-echr','ll-nl'].entries())if(id)judgments.querySelectorAll('a')[i].id=id;
news.append(sources);
const footer=section('ll-imprint');
footer.append(el('strong','AVOfis · LarenLex'),a('Bize ulaşın','mailto:netadalet@gmail.com'),a('Kullanım rehberi','/portal-rehberi.html'),el('small','Veri sorumlusu LarenLex’tir. Gizli belgelerinizi e-postayla paylaşmayın. AVOfis, UYAP’tan bağımsızdır.'));
ll.replaceChildren(welcome,catalog,applyArea,news,footer);
ll.classList.add('desk');
function showAnchor(){
 const id=location.hash.slice(1);
 if(!id.startsWith('ll-'))return;
 const target=document.getElementById(id);
 if(!target||!ll.contains(target))return;
 const panel=target.closest('details');if(panel)panel.open=true;
 requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
}
window.addEventListener('hashchange',showAnchor);showAnchor();

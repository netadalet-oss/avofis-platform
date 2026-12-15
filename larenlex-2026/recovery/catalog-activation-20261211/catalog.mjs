import {URL_BASE,PUBLIC_KEY} from './workbench-config.mjs';
export const groups=[["calisma","İş ve Çalışma Hukuku"],["oturum","Oturum ve Göç İşlemleri"],["sosyal","Sosyal Güvenlik ve Emeklilik"],["vergi","Vergi ve Kamu Kararları"],["konut","Kira ve Gayrimenkul"],["tuketici","Tüketici ve Abonelik"],["banka","Banka, Kredi ve Sigorta"],["borc","Alacak ve Borç İşlemleri"],["aile","Aile, Nüfus ve Miras"],["ticaret","İşletme ve Ticaret"],["sinir","Türkiye – Avrupa İşlemleri"],["sozlesme","Sözleşmeler ve Belgeler"],["ulasim","Araç, Ulaşım ve Seyahat"],["egitim","Eğitim ve Sağlık"],["gumruk","Gümrük ve Dış Ticaret"],["veri","Kişisel Veriler ve Dijital Haklar"],["uyusmazlik","İtiraz ve Uyuşmazlık Çözümü"]];
const names=new Map(groups);
const $=id=>document.getElementById(id);
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const link=(text,href)=>{const a=node('a',text);a.href=href;a.className='catalog-action';return a;};
const normalize=s=>String(s).normalize('NFC').toLocaleLowerCase('tr-TR').trim();
const params=new URLSearchParams(location.search);
// Internal, placeholder and ambiguous titles quarantined from public discovery; source IDs retained for review.
const excludedPublicIds=new Set(["P4/152","P4/154","P4/253","P4/254","P4/255","P4/256","P4/257","P4/258","P4/259","P4/260","P4/261","P4/262","P4/263","P4/264","P4/81","P4/82","P4/83","P4/84","P4/86","P4/87","P4/90","P3/51","P3/52","P3/53","P3/535","P3/54","P5/356","P5/357","P5/361","P5/364","P5/366","P4/294","P4/295","P4/296","P4/292","P4/293","P4/302","P4/330","P4/331","P4/332","P4/143","P4/145","P4/151","P4/140","P4/142","P4/153","P3/454","P3/460","P3/49","P3/50","P3/531","P3/533","P3/534","P3/56","P3/58","P3/64","P4/205"]);
let services=[],ready=false;
const hierarchy=[
 ['Türkiye – Avrupa ve hareketlilik',['sinir','oturum','ulasim','egitim']],
 ['Çalışma ve sosyal haklar',['calisma','sosyal','veri']],
 ['Özel hukuk ve yaşam',['konut','tuketici','aile','sozlesme']],
 ['Ticaret ve mali işlemler',['ticaret','gumruk','banka','borc','vergi']],
 ['Uyuşmazlık çözümü',['uyusmazlik']]
];
const category=$('category');
const parent=document.createElement('select');
parent.id='category-parent';parent.setAttribute('aria-label','Ana hizmet grubu');
parent.add(new Option('Tüm hizmet grupları',''));
hierarchy.forEach(([title],i)=>parent.add(new Option(title,String(i))));
const label=document.querySelector('label[for="category"]');
const mainLabel=node('label','Ana hizmet grubu');mainLabel.htmlFor=parent.id;
label.before(mainLabel,parent);
function populate(selected=''){
 category.replaceChildren(new Option('Tüm alt kategoriler',''));
 const ids=parent.value===''?[]:hierarchy[Number(parent.value)][1];
 for(const id of ids)category.add(new Option(names.get(id),id));
 category.value=ids.includes(selected)?selected:'';
 label.hidden=category.hidden=parent.value==='';
}
const group=params.get('group')||'';
const initial=hierarchy.findIndex(([,ids])=>ids.includes(group));
parent.value=initial<0?( /^[0-4]$/.test(params.get('parent')||'')?params.get('parent'):''):String(initial);populate(group);
parent.addEventListener('change',()=>{populate();show();});
$('query').value=(params.get('q')||'').slice(0,120);
function show(){
 if(!ready)return;
 const q=normalize($('query').value),g=$('category').value;
 const found=services.filter(s=>(g?s.group_id===g:parent.value===''||hierarchy[Number(parent.value)][1].includes(s.group_id))&&(!q||normalize(s.service_id+' '+s.service_name+' '+names.get(s.group_id)).includes(q)));
 $('count').textContent=found.length+' hizmet bulundu';
 const frag=document.createDocumentFragment();
 for(const s of found){
  const card=node('article');card.className='catalog-card';card.dataset.service=s.service_id;
  card.append(node('p',names.get(s.group_id)+' · '+s.service_id),node('h2',s.service_name));
  const actions=node('div');actions.className='catalog-actions';
  const module=s.group_id==='sinir'?'M18':s.group_id==='oturum'?'M19':s.group_id==='gumruk'||s.group_id==='ticaret'?'M20':s.group_id==='veri'?'M22':'M04';
  const reference=(s.service_id+' — '+s.service_name).slice(0,160);
  actions.append(link('Başvuru hazırla','/basvuru?'+new URLSearchParams({module,service:reference})),link('Form ve belgeleri aç','/formlar?'+new URLSearchParams({service:s.service_id})));
  card.append(actions);frag.append(card);
 }
 if(!found.length)frag.append(node('p','Bu aramayla eşleşen hizmet yok. Kategori veya aramayı değiştirin.'));
 $('results').replaceChildren(frag);
 const next=new URLSearchParams();if(g)next.set('group',g);else if(parent.value!=='')next.set('parent',parent.value);if($('query').value.trim())next.set('q',$('query').value.trim());history.replaceState(null,'',location.pathname+(next.size?'?'+next:''));
}
$('query').addEventListener('input',show);$('category').addEventListener('change',show);
$('reset').addEventListener('click',()=>{$('query').value='';parent.value='';populate();show();});
async function load(){
 ready=false;$('retry').hidden=true;$('count').textContent='Hizmetler yükleniyor…';$('results').replaceChildren();
 try{
  if(new URL(URL_BASE).origin!=='https://lsqfczxxziavhspngbwd.supabase.co')throw Error('invalid source');
  const q=new URLSearchParams({select:'service_id,service_name,group_id',order:'service_id.asc',limit:'1000'});
  const r=await fetch(URL_BASE+'/rest/v1/ll_public_service_inventory?'+q,{headers:{Prefer:'count=exact',apikey:PUBLIC_KEY,Accept:'application/json'},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)throw Error('unavailable');
  const list=await r.json();if(!Array.isArray(list)||!list.length||Number(r.headers.get("content-range")?.split("/")[1])!==list.length||new Set(list.map(s=>s.service_id)).size!==list.length||list.some(s=>!/^P\d+\/\d+$/.test(s.service_id)||!names.has(s.group_id)||typeof s.service_name!=='string'||!s.service_name.trim()))throw Error('inventory mismatch');
  services=list.filter(s=>!excludedPublicIds.has(s.service_id)&&!s.service_name.trim().startsWith('<!--'));if(!services.length)throw Error('empty');ready=true;show();
 }catch{$('count').textContent='Hizmet kataloğu doğrulanamadı. Yeniden deneyebilirsiniz.';$('retry').hidden=false;}
}
$('retry').addEventListener('click',load);load();

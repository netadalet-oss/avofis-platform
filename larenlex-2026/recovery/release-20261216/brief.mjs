const params=new URLSearchParams(location.search);
const topics=__TOPICS__;
const topic=params.get('topic');
const $=id=>document.getElementById(id);
if(['/basvuru','/intake-window.html'].includes(location.pathname)&&params.get('module')==='M04'&&params.get('service')==='Profesyonel hizmet talebi'){
 const box=document.createElement('fieldset');
 box.id='aw-brief';
 box.innerHTML='<legend>AvWork · İş talebi hazırlığı</legend><p>Kendi işinizin kapsamını belirtin. Bu taslak ilan yayımlamaz ve ödeme başlatmaz.</p><label>Beklenen çıktı<select id="aw-output"><option>Görüşme</option><option>Yazılı değerlendirme</option><option>Belge taslağı</option><option>Çeviri</option><option>Diğer</option></select></label><label>Ücret tercihi<select id="aw-price"><option>Teklif bekliyorum</option><option>Sabit ücret</option><option>Saatlik ücret</option></select></label><label>Teslim süresi<select id="aw-time"><option>Karşılıklı belirlenecek</option><option>Bir hafta içinde</option><option>İki hafta içinde</option><option>Bir ay içinde</option></select></label><button type="button" id="aw-apply">Tercihleri açıklamaya ekle</button><p id="aw-notice" role="status"></p>';
 $('subject').closest('label').before(box);
 const subject=$('subject'),body=$('request');
 if(Object.hasOwn(topics,topic)&&!subject.value)subject.value=topics[topic];
 let previous='';
 $('aw-apply').onclick=()=>{
  const text=['Beklenen çıktı — '+$('aw-output').value,'Ücret tercihi — '+$('aw-price').value,'Teslim süresi — '+$('aw-time').value].join('\n');
  const current=body.value;
  const next=previous&&current.includes(previous)?current.replace(previous,text):[current.trimEnd(),text].filter(Boolean).join('\n\n');
  if(next.length>body.maxLength){$('aw-notice').textContent='Açıklama sınırı aşılacağı için metniniz korunarak işlem durduruldu.';return}
  body.value=next;previous=text;body.dispatchEvent(new Event('input',{bubbles:true}));
  $('aw-notice').textContent='Tercihler taslağa eklendi. Kapsamı ve talebinizi gözden geçirin. Henüz gönderilmedi.';
 };
 $('intake-form').addEventListener('reset',()=>{previous='';$('aw-notice').textContent='';});
}

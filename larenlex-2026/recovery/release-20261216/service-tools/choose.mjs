import fs from 'node:fs'
const f='public/customer.mjs'
let s=fs.readFileSync(f,'utf8')
.replace("const caption=document.createElement('span')",`const caption=document.createElement(depth?'button':'span')
  if(depth){
   const label=path[depth-1].label
   caption.type='button'
   caption.className='topic-caption'
   caption.setAttribute('aria-label',label+' konusunu seç')
   caption.onclick=()=>chooseTopic(label)
  }`)
.replace("setOther(false);topic.value=item.service_name.slice(0,160);topic.setCustomValidity('');dismiss();$('request').focus()","chooseTopic(item.service_name)")
.replace('function drawTopics(){',`function chooseTopic(label){
  setOther(false);topic.value=label.slice(0,160);topic.setCustomValidity('');dismiss();$('request').focus()
 }
 function drawTopics(){`)
.replace("[match?.group_id]","[match?.group_id??topicGroups.find(([,label])=>fold(label)===fold(value))?.[0]]")
if(!s.includes('topic-caption'))throw Error('Missing caption')
fs.writeFileSync(f,s)
for(const name of ['customer.html','catalog.html','intake-window.html']){
 const file='public/'+name
 fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('customer.mjs?v=entry2','customer.mjs?v=topic6').replace('/entry.css','/entry.css?v=topic6'))
}
fs.appendFileSync('public/entry.css',`
body.av-portal #intake-form #topic-bar button.topic-caption{display:flex!important;flex:1 1 0%!important;min-width:0!important;width:auto!important;min-height:42px!important;height:auto!important;white-space:normal!important;text-align:left!important;font:500 13px/1.35 system-ui!important;color:#163858!important;background:#edf5fa!important;justify-content:space-between!important;align-items:center!important;padding:6px 9px!important;gap:6px!important;cursor:pointer;touch-action:manipulation}
body.av-portal #intake-form #topic-bar button.topic-caption::after{content:"Seç";color:#075c50;font-weight:700}
`)

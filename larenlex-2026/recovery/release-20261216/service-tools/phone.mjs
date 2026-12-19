import fs from 'node:fs'
import assert from 'node:assert/strict'
const edit=(name,fn)=>{const path='public/'+name;fs.writeFileSync(path,fn(fs.readFileSync(path,'utf8')))}
edit('index.html',s=>{
 const html=s.replace(/<div class="awMini">[\s\S]*?<\/div>/g,'')
 assert(!html.split('id="home-avwork"')[0].includes('5 örnek hukuk ilanı'))
 assert.equal(html.split('id="home-avwork"')[1].split('class="awLine"').length,6)
 return html
})
const regions=new Intl.DisplayNames('tr',{type:'region'})
const entries=[["AF","93"],["AL","355"],["DZ","213"],["AS","1"],["AD","376"],["AO","244"],["AI","1"],["AG","1"],["AR","54"],["AM","374"],["AW","297"],["AC","247"],["AU","61"],["AT","43"],["AZ","994"],["BS","1"],["BH","973"],["BD","880"],["BB","1"],["BY","375"],["BE","32"],["BZ","501"],["BJ","229"],["BM","1"],["BT","975"],["BO","591"],["BQ","599"],["BA","387"],["BW","267"],["BR","55"],["VG","1"],["BN","673"],["BG","359"],["BF","226"],["BI","257"],["CV","238"],["KH","855"],["CM","237"],["CA","1"],["KY","1"],["CF","236"],["TD","235"],["CL","56"],["CN","86"],["CO","57"],["KM","269"],["CG","242"],["CK","682"],["CR","506"],["CI","225"],["HR","385"],["CU","53"],["CW","599"],["CY","357"],["CZ","420"],["KP","850"],["CD","243"],["DK","45"],["IO","246"],["DJ","253"],["DM","1"],["DO","1"],["EC","593"],["EG","20"],["SV","503"],["GQ","240"],["ER","291"],["EE","372"],["SZ","268"],["ET","251"],["FK","500"],["FO","298"],["FJ","679"],["FI","358"],["FR","33"],["RE","262"],["GF","594"],["PF","689"],["GA","241"],["GM","220"],["GE","995"],["DE","49"],["GH","233"],["GI","350"],["GR","30"],["GL","299"],["GD","1"],["GP","590"],["GU","1"],["GT","502"],["GN","224"],["GW","245"],["GY","592"],["HT","509"],["HN","504"],["HK","852"],["HU","36"],["IS","354"],["IN","91"],["ID","62"],["IR","98"],["IQ","964"],["IE","353"],["IL","972"],["IT","39"],["JM","1"],["JP","81"],["JO","962"],["KZ","7"],["KE","254"],["KI","686"],["KR","82"],["XK","383"],["KW","965"],["KG","996"],["LA","856"],["LV","371"],["LB","961"],["LS","266"],["LR","231"],["LY","218"],["LI","423"],["LT","370"],["LU","352"],["MO","853"],["MG","261"],["MW","265"],["MY","60"],["MV","960"],["ML","223"],["MT","356"],["MH","692"],["MQ","596"],["MR","222"],["MU","230"],["MX","52"],["FM","691"],["MD","373"],["MC","377"],["MN","976"],["ME","382"],["MS","1"],["MA","212"],["MZ","258"],["MM","95"],["NA","264"],["NR","674"],["NP","977"],["NL","31"],["NC","687"],["NZ","64"],["NI","505"],["NE","227"],["NG","234"],["NU","683"],["NF","672"],["MK","389"],["MP","1"],["NO","47"],["OM","968"],["PK","92"],["PW","680"],["PS","970"],["PA","507"],["PG","675"],["PY","595"],["PE","51"],["PH","63"],["PL","48"],["PT","351"],["PR","1"],["QA","974"],["RO","40"],["RU","7"],["RW","250"],["SH","290"],["KN","1"],["LC","1"],["PM","508"],["VC","1"],["WS","685"],["SM","378"],["ST","239"],["SA","966"],["SN","221"],["RS","381"],["SC","248"],["SL","232"],["SG","65"],["SX","1"],["SK","421"],["SI","386"],["SB","677"],["SO","252"],["ZA","27"],["SS","211"],["ES","34"],["LK","94"],["SD","249"],["SR","597"],["SE","46"],["CH","41"],["SY","963"],["TW","886"],["TJ","992"],["TZ","255"],["TH","66"],["TL","670"],["TG","228"],["TK","690"],["TO","676"],["TT","1"],["TN","216"],["TR","90"],["TM","993"],["TC","1"],["TV","688"],["UG","256"],["UA","380"],["AE","971"],["GB","44"],["US","1"],["VI","1"],["UY","598"],["UZ","998"],["VU","678"],["VE","58"],["VN","84"],["WF","681"],["YE","967"],["ZM","260"]].map(([iso,code])=>({iso,code,name:regions.of(iso)}))
const rank=iso=>['NL','TR','DE','BE'].indexOf(iso)+1||10
entries.sort((a,b)=>rank(a.iso)-rank(b.iso)||a.name.localeCompare(b.name,'tr'))
const opts=entries.map(({iso,code,name})=>'<option value="'+iso+'" data-prefix="'+code+'">'+name+' (+'+code+')</option>').join('')
for(const file of ['customer.html','intake-window.html'])edit(file,s=>s.replace(/<label>E-posta veya telefon(<input id="(email|otp-contact)"[^>]*>)<\/label>/g,(_,input,id)=>
 '<div class="contactField"><label for="'+id+'">E-posta veya telefon</label><div class="contactBox"><span class="prefix"><span aria-hidden="true" id="'+id+'-flag">NL +31</span><select id="'+id+'-dial" aria-label="Telefon ülke kodu">'+opts+'</select></span>'+input.replace(/placeholder="[^"]*"/,'placeholder="E-posta veya numara"')+'</div></div>').replace('/customer.mjs?v=inline3','/customer.mjs?v=phone4').replace('/av-portal.css?v=inline3','/av-portal.css?v=phone4'))
edit('customer.mjs',s=>s.replace('const authPanel=$("auth-panel"),authTabs=$("auth-mode-tabs");',`$&
 function contactInput(id){
  const field=$(id),select=$(id+'-dial'),flag=$(id+'-flag')
  const sync=()=>{
   const value=contactValue(field.value)
   if(/^\\+\\d{4,15}$/.test(value)){
    const opt=[select.selectedOptions[0],...select.options].find(o=>value.startsWith('+'+o.dataset.prefix))
    if(opt){select.value=opt.value;field.value=value.slice(1+opt.dataset.prefix.length)}
   }
   const current=select.selectedOptions[0]
   flag.textContent=current.value+' +'+current.dataset.prefix
   flag.parentElement.hidden=!!field.value.trim()&&!/^[+0-9().\\s-]+$/.test(field.value)
  }
  field.addEventListener('input',sync)
  authTabs.addEventListener('click',()=>queueMicrotask(sync))
  field.addEventListener('change',sync)
  select.addEventListener('change',()=>{sync();field.dispatchEvent(new Event('input'));field.focus()})
  field.form.addEventListener('reset',()=>queueMicrotask(sync))
  sync()
  return ()=>{sync();let value=contactValue(field.value)
   if(value.includes("@"))return value
   if(!value||!/^\\d+$/.test(value))return value.startsWith('+')?'invalid':value
   const option=select.selectedOptions[0]
   if(['NL','TR','DE','BE','FR','GB','AT','CH','AU','NZ','SE','IE','FI','JP','IN'].includes(option.value))value=value.replace(/^0/,'')
   return '+'+option.dataset.prefix+value
  }
 }
 const loginContact=contactInput('email'),codeContact=contactInput('otp-contact')
`).replace('contactValue($("email").value)','loginContact()').replace('contactValue($("otp-contact").value)','codeContact()').replaceAll('Telefon numaranızı ülke koduyla girin. Örneğin +31 veya +90.','Ülke kodunu seçin ve telefon numaranızı kontrol edin.').replace('Telefon numaranızı +31 veya +90 gibi bir ülke koduyla girin.','Ülke kodunu seçin ve telefon numaranızı kontrol edin.'))
fs.appendFileSync('public/av-portal.css',`
#auth-panel .contactField{min-width:0;width:100%}
#auth-panel .contactBox{display:flex;align-items:stretch;min-width:0;background:#fff;border:1px solid #9aafc4;border-radius:8px;overflow:hidden;margin-top:6px}
#auth-panel .contactBox:focus-within{outline:2px solid #176794;outline-offset:1px}
#auth-panel .contactBox input{min-width:0!important;flex:1;width:0!important;padding:10px!important;margin:0!important;border:none!important;box-shadow:none!important;outline:none!important;color:#163453!important;background:white!important;font-size:16px!important}
#auth-panel .prefix{position:relative;display:flex;align-items:center;background:#edf4fb;color:#173b62;border-right:1px solid #aebfd1;padding:0 9px;gap:6px;min-height:44px;font:600 14px system-ui;white-space:nowrap}
#auth-panel .prefix:after{content:'▾'}
#auth-panel .prefix select{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
#auth-panel .prefix:focus-within{box-shadow:inset 0 0 0 2px #176794}
#auth-panel .prefix[hidden],#auth-panel[data-auth-mode=register] #auth-form .prefix{display:none!important}
`)

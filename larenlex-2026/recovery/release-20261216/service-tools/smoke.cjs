const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({});
try{for(const width of [393,1440]){
const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
page.setDefaultTimeout(15000);
page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',r=>['GET','OPTIONS','HEAD'].includes(r.request().method())?r.continue():r.abort());
async function open(path){await page.goto('https://larenlex-is-platformu-kullanim-rehberi-a4esa0g00.vercel.app/'+path);assert.deepEqual(errors,[])}
async function fits(){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),page.url());}
await open('hizmet-katalogu');await page.waitForSelector('[data-service]',{state:'attached'});
await page.fill('#query','takvimi ilk hukuki');assert(await page.locator('[data-service="P1/1"]').count());await fits();
await page.fill('#query','P1/1');assert.equal(await page.locator('[data-service]').count(),1);
await page.selectOption('#category','aile');assert.equal(await page.locator('[data-service]').count(),0);
await page.getByText('Tüm kategorilerde ara').click();assert.equal(await page.locator('[data-service]').count(),1);
await open('formlar');await page.waitForFunction(()=>document.querySelector('#service').options.length>500);
await page.fill('#search','takvimi ilk hukuki');assert.equal(await page.locator('#service option[value="P1/1"]').count(),1);await fits();
for(const path of ['basvuru','intake-window.html','dosyalarim']){
await open(path);assert.equal(await page.locator('#record-state option').count(),7);
await page.locator('#request').evaluate(t=>{t.value='Test';t.dispatchEvent(new Event('input'))});
assert.match(await page.textContent('#request-count'),/^4 \/ 2000/);await fits();
}assert.deepEqual(errors,[]);console.log('PASS',width);await page.close();
}}finally{await browser.close()}})();
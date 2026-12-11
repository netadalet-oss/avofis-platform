import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const host='https://admin.avofis.com',routes=['/','/dashboard','/cases','/guest-intake','/cms','/audit','/settings','/users','/roles','/media','/forum','/statutes','/careers','/notifications','/analytics','/menus'];
const browser=await chromium.launch({headless:true});try{
for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:393,height:873}]]){
 const ctx=await browser.newContext({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'});await ctx.route('**/*',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())?r.continue():r.abort());
 const p=await ctx.newPage();p.setDefaultTimeout(25000);
 for(const route of routes){const response=await p.goto(host+route,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);await p.waitForURL(u=>u.origin===host&&(u.pathname==='/auth/login'||u.pathname==='/login'));await p.locator('input[type=password]').waitFor({state:'visible'});assert.equal(await p.getByRole('heading',{name:'AVOfis yönetim merkezi'}).count(),0);assert.equal(new URL(p.url()).searchParams.get('next'),route);}
 console.log(JSON.stringify({name,protectedRoutes:16,anonymousAdminContent:false,productionWrites:0}));await ctx.close();
}
}finally{await browser.close();}

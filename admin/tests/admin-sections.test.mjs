import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {sections,primary,sectionField} from '../src/lib/admin-sections.ts';
import {safeAdminNext} from '../src/lib/admin-security.ts';
import {items} from '../src/lib/readiness.ts';
test('every menu resolves to a real page and preserves the login return path',()=>{for(const r of [...primary.map(x=>x.href),...sections.map(x=>'/'+x.id)]){assert.equal(safeAdminNext(r),r);assert.ok(existsSync('src/app'+(r==='/'?'':r)+'/page.tsx'),r);}});
test('readiness links resolve to existing validated fields only',()=>{assert.equal(sections.length,9);assert.equal(new Set(sections.map(s=>s.id)).size,9);for(const s of sections){assert.ok(items.some(i=>i.key===s.field));assert.equal(sectionField('#'+s.field),s.field);}assert.equal(sectionField('#../../evil'),'');assert.equal(sectionField('#live_payment_enabled'),'');});
test('guest intake is reachable; malicious login redirects remain blocked',()=>{assert.ok(primary.some(x=>x.href==='/guest-intake'));assert.equal(safeAdminNext('//example.com'),'/cms');});

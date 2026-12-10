import test from 'node:test';
import assert from 'node:assert/strict';
import {docxBytes,renderTemplate,sha256,zipFiles} from './workbench-export.mjs';

function unzipStored(bytes) {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const dec=new TextDecoder('utf-8',{fatal:true});
  const entries=new Map();let p=0;
  while(view.getUint32(p,true)===0x04034b50) {
    assert.equal(view.getUint16(p+8,true),0,'stored ZIP entry');
    const size=view.getUint32(p+18,true),nameLength=view.getUint16(p+26,true),extraLength=view.getUint16(p+28,true);
    const start=p+30+nameLength+extraLength;
    const name=dec.decode(bytes.subarray(p+30,p+30+nameLength));
    assert(!entries.has(name),'unique ZIP entry');
    const data=bytes.subarray(start,start+size);
    let crc=0xffffffff;
    for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    assert.equal((crc^0xffffffff)>>>0,view.getUint32(p+14,true),'entry CRC32');
    entries.set(name,dec.decode(data));p=start+size;
  }
  assert.equal(view.getUint32(p,true),0x02014b50,'central directory signature');
  const end=bytes.length-22;
  assert.equal(view.getUint32(end,true),0x06054b50,'end-of-central-directory');
  assert.equal(view.getUint16(end+10,true),entries.size);
  assert.equal(view.getUint32(end+16,true),p);
  assert.equal(view.getUint32(end+12,true),end-p);
  return entries;
}
const sample={chunks:['Ön metin: ','; ikinci: ','; son.'],fields:[{id:'a',source:'[AD]'},{id:'b',source:'[TARİH]'}]};
test('empty draft exactly reconstructs original text',()=>assert.equal(renderTemplate(sample,Object.create(null)),'Ön metin: [AD]; ikinci: [TARİH]; son.'));
test('only supplied nonblank candidate slot is changed',()=>assert.equal(renderTemplate(sample,{a:'Çağrı ŞİMŞEK',b:'  '}),'Ön metin: Çağrı ŞİMŞEK; ikinci: [TARİH]; son.'));
test('malformed field/chunk relationship rejects',()=>assert.throws(()=>renderTemplate({fields:[{id:'a'}],chunks:['only']},{}),/invalid template/));
test('DOCX is a valid stored ZIP with draft warning, A4 and Turkish characters',()=>{
  const parts=unzipStored(docxBytes('İı Şş Ğğ Üü Öö Çç <&> "\nİkinci satır'));
  assert.deepEqual([...parts.keys()],['[Content_Types].xml','_rels/.rels','word/document.xml']);
  const xml=parts.get('word/document.xml');
  assert.match(xml,/TASLAK \/ Resmî başvuru değildir/);
  assert.match(xml,/w:pgSz w:w="11906" w:h="16838"/);
  assert.match(xml,/İı Şş Ğğ Üü Öö Çç &lt;&amp;&gt; &quot;/);
  assert.match(xml,/İkinci satır/);
  assert(!xml.includes('<&>'));
});
test('long Turkish content is not truncated',()=>{
  const line='Uzun hukukî taslak: Türkçe ğüşöçıİ. ';
  const value=line.repeat(12000);
  const xml=unzipStored(docxBytes(value)).get('word/document.xml');
  assert(xml.includes(value));
});
test('ZIP handles non-ASCII filename and empty file',()=>{
  const parts=unzipStored(zipFiles({'çalışma.txt':'','deneme.txt':'İstanbul'}));
  assert.equal(parts.get('çalışma.txt'),'');assert.equal(parts.get('deneme.txt'),'İstanbul');
});
test('SHA-256 known vector',async()=>assert.equal(await sha256('abc'),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'));

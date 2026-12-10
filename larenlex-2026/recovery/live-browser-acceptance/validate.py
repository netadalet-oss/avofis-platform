import json, pathlib, sys, zipfile, xml.etree.ElementTree as ET, subprocess, hashlib
root=pathlib.Path(sys.argv[1])
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
token='SENTETIK TEST — İı Şş Ğğ Üü Öö Çç'
for name in ('desktop','mobile'):
    with zipfile.ZipFile(root/(name+'.docx')) as z:
        assert z.testzip() is None
        doc=ET.fromstring(z.read('word/document.xml'))
        text='\n'.join(e.text or '' for e in doc.findall('.//w:t',ns))
        assert token in text and 'TASLAK' in text
        page=doc.find('.//w:pgSz',ns)
        assert page is not None and page.get('{'+ns['w']+'}w')=='11906' and page.get('{'+ns['w']+'}h')=='16838'
    pdf=subprocess.check_output(['pdftotext','-layout',str(root/(name+'.pdf')),'-'],text=True,encoding='utf-8')
    assert token in pdf and 'TASLAK' in pdf, name+' PDF text'
    print(name+': DOCX XML/CRC, A4, PDF text and Turkish characters PASS')
results=json.loads((root/'browser-acceptance.json').read_text())
assert len(results)==2
with (root/'SHA256SUMS').open('w') as f:
    for p in sorted(root.iterdir()):
        if p.name!='SHA256SUMS' and p.is_file(): f.write(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n')

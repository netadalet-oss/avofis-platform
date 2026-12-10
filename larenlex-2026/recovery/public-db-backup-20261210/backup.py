#!/usr/bin/env python3
"""Public release data only; no secrets, accounts, private sources or drafts."""
import csv, hashlib, io, json, os, pathlib, re, subprocess, sys, urllib.parse, urllib.request
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=False)
container=os.environ['PG_CONTAINER']
tables=[
 ('ll_public_service_inventory','service_id',554),
 ('ll_public_form_index','path',1016),
 ('ll_public_control_index','path',1101),
 ('ll_public_reference_index','relation_id',5050),
 ('ll_public_form_library','path',1015),
 ('ll_public_control_library','path',1101)]
base='https://lsqfczxxziavhspngbwd.supabase.co'
with urllib.request.urlopen('https://avofis.com/workbench-config.mjs',timeout=30) as r:
    config=r.read(4096).decode('utf-8')
assert re.search(r"URL_BASE\s*=\s*['\"]"+re.escape(base)+r"['\"]",config)
key=re.search(r"PUBLIC_KEY\s*=\s*['\"]([A-Za-z0-9._-]+)['\"]",config).group(1)
assert key.startswith('sb_publishable_') or key.startswith('eyJ')
if key.startswith('eyJ'):
    import base64
    claims=json.loads(base64.urlsafe_b64decode(key.split('.')[1]+'==='))
    assert claims.get('role')=='anon'
headers={'apikey':key,'Accept':'application/json','Prefer':'count=exact'}
if key.startswith('eyJ'):headers['Authorization']='Bearer '+key
def canonical(data):return json.dumps(data,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False).encode('utf-8')
def sha(data):return hashlib.sha256(data).hexdigest()
def get_rows(table,pk,expected):
    rows=[];offset=0
    while offset<expected:
        query=urllib.parse.urlencode({'select':'*','order':pk+'.asc','limit':100,'offset':offset})
        req=urllib.request.Request(base+'/rest/v1/'+table+'?'+query,headers=headers)
        with urllib.request.urlopen(req,timeout=60) as r:
            assert r.headers.get('Content-Range','').split('/')[-1]==str(expected),table+' count drift'
            batch=json.load(r)
        assert isinstance(batch,list) and batch and len(batch)<=100
        rows.extend(batch);offset+=len(batch)
    assert len(rows)==expected and len({r[pk] for r in rows})==expected,table
    return sorted(rows,key=lambda r:r[pk])
def psql(db,sql):
    x=subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d',db],input=sql.encode('utf-8'),stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=False)
    if x.returncode:raise RuntimeError('isolated psql failed: '+x.stderr.decode('utf-8',errors='replace')[:1000])
    return x.stdout
def load_json(table,rows):
    # CSV-escaped JSON over STDIN; data never interpolated into SQL syntax.
    buf=io.StringIO();w=csv.writer(buf,lineterminator='\n')
    for row in rows:w.writerow([canonical(row).decode('utf-8')])
    sql="BEGIN;\nCREATE TEMP TABLE incoming(data jsonb) ON COMMIT DROP;\nCOPY incoming(data) FROM STDIN WITH (FORMAT CSV);\n"+buf.getvalue()+"\\.\nINSERT INTO public."+table+" SELECT (jsonb_populate_record(NULL::public."+table+",data)).* FROM incoming;\nCOMMIT;\n"
    psql('llx_public_ci',sql)
first={};manifest={}
for table,pk,expected in tables:
    rows=get_rows(table,pk,expected);data=canonical(rows);first[table]=rows;manifest[table]={'rows':expected,'sha256':sha(data)}
    (out/(table+'.json')).write_bytes(data)
    print(table,expected,manifest[table]['sha256'],flush=True)
# Second full capture prevents accepting silently changed public content.
for table,pk,expected in tables:
    assert sha(canonical(get_rows(table,pk,expected)))==manifest[table]['sha256'],table+' changed between captures'
schema=pathlib.Path(__file__).with_name('schema.sql').read_text()
# Only referenced primary keys of nonpublic dependencies; no private source columns.
psql('llx_public_ci',"CREATE TABLE public.ll_services(service_id text PRIMARY KEY);\n"+schema)
release_keys=sorted({r['release_key'] for rows in first.values() for r in rows})
load_json('ll_public_release_receipts',[{'release_key':k} for k in release_keys])
load_json('ll_services',[{'service_id':r['service_id']} for r in first['ll_public_service_inventory']])
for table,_,_ in tables:load_json(table,first[table])
def verify(db):
    for table,pk,expected in tables:
        rows=json.loads(psql(db,'SELECT coalesce(jsonb_agg(to_jsonb(t)),\'[]\'::jsonb) FROM public.'+table+' t;'))
        rows=sorted(rows,key=lambda r:r[pk])
        assert len(rows)==expected and sha(canonical(rows))==manifest[table]['sha256'],db+' '+table+' hash mismatch'
    print(db+': all six tables, counts and canonical JSON hashes match',flush=True)
verify('llx_public_ci')
with (out/'larenlex-public-library.dump').open('wb') as f:
    subprocess.run(['docker','exec',container,'pg_dump','-U','postgres','-Fc','--no-owner','-d','llx_public_ci'],stdout=f,check=True)
with (out/'larenlex-public-library.dump').open('rb') as f:
    subprocess.run(['docker','exec','-i',container,'pg_restore','-U','postgres','--no-owner','--exit-on-error','-d','llx_public_restore'],stdin=f,check=True)
verify('llx_public_restore')
psql('llx_public_restore',"SET ROLE anon; SELECT count(*) FROM public.ll_public_form_library; RESET ROLE;")
report={'scope':'six owner-released anonymous-read tables only','source':base,'tables':manifest,'total_rows':sum(v['rows'] for v in manifest.values()),'capture_consistency':'PASS','restore_counts_and_hashes':'PASS','receipt':'only referenced keys; original nonpublic receipt excluded','private_services':'only referenced keys; other fields excluded','auth_storage_private_data':'excluded'}
(out/'restore-report.json').write_bytes(canonical(report))
with (out/'SHA256SUMS').open('w') as f:
    for p in sorted(out.iterdir()):
        if p.name!='SHA256SUMS':f.write(sha(p.read_bytes())+'  '+p.name+'\n')
print(json.dumps(report,indent=2))

#!/usr/bin/env python3
"""Exercise the actual Java HTTP process using public data only."""
import concurrent.futures
import json
import sys
import urllib.request
import urllib.error
from urllib.parse import urlencode

base=sys.argv[1].rstrip("/")
api="/api/public/v1/services"
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
def request(path,method="GET"):
    req=urllib.request.Request(base+path,method=method,headers={"Accept":"application/json" if path.startswith(api) else "text/html"})
    try:
        with urllib.request.build_opener(NoRedirect).open(req,timeout=20) as r: return r.status,r.read(),dict(r.headers)
    except urllib.error.HTTPError as e: return e.code,e.read(),dict(e.headers)
def get_json(path):
    code,body,headers=request(path)
    assert code==200,(path,code)
    assert "application/json" in headers.get("Content-Type",""),(path,headers.get("Content-Type"))
    return json.loads(body)
def verify_detail(item):
    result=get_json(api+"/"+item["id"])
    assert result==item,item["id"]
    assert set(result)=={"id","category","title","summary","forms","controls"},item["id"]
    return result["id"]
items=[]
for offset in range(0,554,60):
    page=get_json(api+"?"+urlencode({"offset":offset,"limit":60}))
    assert page["total"]==554 and page["offset"]==offset
    items.extend(page["items"])
assert len(items)==554 and len({i["id"] for i in items})==554
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
    assert len(set(pool.map(verify_detail,items)))==554
groups=get_json(api+"/groups")
assert len(groups)==17 and sum(g["count"] for g in groups)==554
for g in groups:
    p=get_json(api+"?"+urlencode({"group":g["id"],"limit":1}))
    assert p["total"]==g["count"] and len(p["items"])==1
for path,expected in [(api+"?limit=61",400),(api+"?offset=-1",400),(api+"/P9/1",404),(api+"/P1/999999",404)]:
    code,_,_=request(path)
    assert code==expected,(path,code)
for method in ("POST","PUT","DELETE"):
    code,_,_=request(api,method)
    assert code in (401,403), (method,code)
for path in ("/","/services","/triage","/login","/portal/index.html"):
    code,body,headers=request(path)
    assert code==200 and len(body)>100,(path,code)
    assert "text/html" in headers.get("Content-Type",""),(path,headers.get("Content-Type"))
for path in ("/secure-admin","/secure-finance","/admin-form-data-control","/module-screens/M01","/module-design/M01"):
    code,body,headers=request(path)
    assert code in (302,303,307,401,403), (path,code)
print(json.dumps({"services":554,"detail_matches":554,"groups":17,"group_filters":17,"invalid_inputs":4,"denied_mutations":3,"public_http_pages":5,"anonymous_protected_denials":5},indent=2))

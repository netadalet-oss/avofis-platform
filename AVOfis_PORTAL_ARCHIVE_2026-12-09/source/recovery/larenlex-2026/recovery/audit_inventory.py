#!/usr/bin/env python3
"""Read-only inventory audit, not a functional or legal acceptance test."""
import argparse, csv, json, re, sys
from pathlib import Path
from collections import Counter

def audit(root):
    root=Path(root)
    checks=[]
    def record(name, actual, expected):
        checks.append(dict(name=name,actual=actual,expected=expected,passed=actual==expected))
    def tsv(path):
        with (root/path).open(encoding="utf-8-sig",newline="") as f:
            return [r for r in csv.reader(f,delimiter="\t") if r and any(r)]
    modules=tsv("larenlex-web/data/modules.tsv")
    cards=tsv("larenlex-web/data/services-v86.tsv")
    expected_ids={f"M{i:02d}" for i in range(1,26)}
    record("module_rows",len(modules),25)
    record("module_ids_exact",set(r[0] for r in modules)==expected_ids,True)
    record("valid_module_rows",sum(len(r)==3 and all(r) for r in modules),25)
    record("card_rows",len(cards),554)
    record("unique_card_ids",len({r[0] for r in cards}),554)
    valid=[r for r in cards if len(r)==6 and re.fullmatch(r"P[1-5]/[1-9]\d*",r[0])
           and r[1].strip() and r[2].strip() and re.fullmatch(r"\d+",r[3])
           and re.fullmatch(r"\d+",r[4]) and re.fullmatch(r"[a-f0-9]{64}",r[5])]
    record("valid_card_metadata_rows",len(valid),554)
    record("form_reference_count",sum(int(r[3]) for r in valid),1016)
    record("control_reference_count",sum(int(r[4]) for r in valid),1101)
    source=(root/"larenlex-web/src/main/java/org/larenlex/web/ScreenBlueprint.java").read_text(encoding="utf-8")
    match=re.search(r'String lines="([^"]+)";',source)
    if not match:
        raise ValueError("ScreenBlueprint inventory literal not found")
    screens=[r.split("|") for r in match.group(1).split(r"\n") if r]
    record("screen_module_rows",len(screens),25)
    record("screen_module_ids_exact",set(r[0] for r in screens)==expected_ids,True)
    record("screen_rows_four_each",sum(len(r)==5 and all(r) for r in screens),25)
    record("screen_count",sum(len(r)-1 for r in screens),100)
    for filename,key,expected in [("module-acceptance.csv","id",expected_ids),("screen-acceptance.csv","screen_id",{f"{m}-S{i}" for m in expected_ids for i in range(1,5)})]:
        with (root/"larenlex-2026/recovery"/filename).open(encoding="utf-8",newline="") as f:
            rows=list(csv.DictReader(f))
        record(filename+"_rows",len(rows),len(expected))
        record(filename+"_keys_exact",{r[key] for r in rows}==expected,True)
    return {"scope":"STATIC_METADATA_ONLY","checks":checks,"passed":sum(c["passed"] for c in checks),
            "total":len(checks),"release_status":"NOT_EVALUATED",
            "limits":["Original file SHA verification not performed","No runtime/UI/DB/security/legal acceptance performed",
                      "Form and control totals are references, not proof of distinct files"]}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[2])
    parser.add_argument("--out",type=Path)
    args=parser.parse_args()
    try:
        result=audit(args.root)
    except (OSError,ValueError,KeyError) as e:
        result={"scope":"STATIC_METADATA_ONLY","error":str(e),"release_status":"NOT_EVALUATED"}
    payload=json.dumps(result,ensure_ascii=False,indent=2)+"\n"
    if args.out:
        args.out.write_text(payload,encoding="utf-8")
    print(payload,end="")
    return 0 if "checks" in result and result["passed"]==result["total"] else 1

if __name__=="__main__":
    sys.exit(main())

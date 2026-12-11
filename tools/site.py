import os, shutil
import json, re, datetime, difflib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA, SITE, LEAN = ROOT / "data", ROOT / "site", ROOT / "Zakon"


def load(name):
    f = DATA / name
    return json.loads(f.read_text()) if f.exists() else None


def fnv(s):
    h = 0x811C9DC5
    for ch in s:
        h = ((h ^ ord(ch)) * 0x01000193) & 0xFFFFFFFF
    return h


def chars(text, byte_pos):
    return len(text.encode()[:byte_pos].decode())


def laws():
    out = []
    for f in sorted((DATA / "laws").glob("*.json")):
        if f.stem.endswith(".part2"):
            continue
        d = json.loads(f.read_text())
        out.append({k: d.get(k) for k in ("id", "kind", "title", "number", "signed", "published", "inforce", "notes")}
                   | {"sources": [s["url"] for s in d.get("sources", []) if s.get("url")]})
    return sorted(out, key=lambda l: (l["inforce"], l["signed"], l["id"]))


def units(hist, law_ix):
    out, broken = [], []
    for uid, u in hist.items():
        cur, es = u["adopted"], []
        for e in u["edits"]:
            op = e["op"]
            if op[0] == "splice":
                pos = chars(cur, op[1])
                es.append([law_ix[e["law"]], e["day"], e["sec"], e["place"], pos, op[2], op[3]])
                cur = cur[:pos] + op[3] + cur[pos + len(op[2]):]
            elif op[0] == "create":
                es.append([law_ix[e["law"]], e["day"], e["sec"], e["place"], -1, None, op[1]])
                cur = op[1]
            else:
                es.append([law_ix[e["law"]], e["day"], e["sec"], e["place"], -2, None, None])
                cur = None
        row = {"id": uid, "ch": u["chapter"], "a": u["adopted"], "e": es, "h": fnv(u["today"]) if u["today"] is not None else None}
        if cur != u["today"]:
            broken.append(uid)
            row["t"] = u["today"]
        out.append(row)
    return out, broken


def added(hist):
    out = {}
    for u in hist.values():
        for e in u["edits"]:
            op = e["op"]
            if op[0] == "omit":
                continue
            a, b = (re.findall(r"\w+", op[2]), re.findall(r"\w+", op[3])) if op[0] == "splice" else ([], re.findall(r"\w+", op[1]))
            row = out.setdefault(e["law"], [0, 0])
            for t, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
                row[0 if t in ("replace", "insert") else 1] += (j2 - j1) if t != "delete" else 0
    return out


def attempts():
    a = load("attempts.json")
    if not a:
        return None
    rows = {}
    for b in a.get("bills", []):
        k = (b.get("initiator") or {}).get("kind", "unknown")
        rows.setdefault(k, {}).setdefault(b.get("fate", "unknown"), 0)
        rows[k][b.get("fate", "unknown")] += 1
    return {"total": len(a.get("bills", [])), "rows": rows}


def art65():
    v = load("art65_versions.json")
    return [{"day": x["day"], "after": x.get("after"), "witnessed": x.get("witnessed")} for x in v] if v else None


def procedure():
    p = load("procedure.json")
    if not p:
        return None
    out = []
    for l in p["laws"]:
        fc, rg = l.get("federation_council", {}), l.get("regions", {})
        row = {"id": l["id"],
               "duma": {**l["duma"]["final"]["vote"], "date": l["duma"]["final"]["date"], "need": l["duma"].get("threshold_two_thirds"), "of": l["duma"].get("total_deputies")},
               "fc": {**fc.get("vote", {}), "date": fc.get("date"), "need": fc.get("threshold_three_quarters"), "of": fc.get("total_members")},
               "regions": {"for": rg.get("approved"), "of": rg.get("subjects"), "need": rg.get("threshold_two_thirds")}}
        v = l.get("all_russian_vote")
        if v:
            row["people"] = {k: v.get(k) for k in ("official_date", "electors", "participants", "turnout_percent", "yes", "yes_percent", "no", "no_percent")}
        out.append(row)
    return out


def collation():
    c = load("collation.json")
    if not c:
        return None
    out = {}
    for era in ("1993", "today"):
        e = c.get(era, {})
        out[era] = {"witnesses": [{"name": w["name"], "edition": w.get("edition", ""), "role": w.get("role", "")} for w in e.get("witnesses", [])],
                    "substantive": e.get("substantive", []),
                    "ocr": (e.get("official_ocr_only") or {}).get("count"),
                    "punctuation": (e.get("punctuation") or {}).get("count")}
    return out


def lean_info(hist, law_list):
    files = sorted(LEAN.rglob("*.lean"))
    code = ""
    for f in files:
        s = re.sub(r"/-.*?-/", "", f.read_text(), flags=re.S)
        code += re.sub(r"--[^\n]*", "", s)
    snip = None
    u = hist.get("96")
    if u and u["edits"]:
        e = u["edits"][0]
        law = next((l for l in law_list if l["id"] == e["law"]), None)
        snip = {"unit": "96", "law": e["law"], "sec": e["sec"], "place": e["place"], "day": e["day"], "pos": e["op"][1],
                "old": e["op"][2], "new": e["op"][3], "quote": e["quote"], "chapter": u["chapter"]}
        lf = DATA / "laws" / f"{e['law']}.json"
        if lf.exists():
            snip["lawtext"] = json.loads(lf.read_text())["text"]
    return {"files": len(files), "sorry": len(re.findall(r"\bsorry\b", code)), "snippet": snip}


def main():
    hist = json.loads((DATA / "history.json").read_text())
    law_list = laws()
    law_ix = {l["id"]: i for i, l in enumerate(law_list)}
    us, broken = units(hist, law_ix)
    t93, today = load("text1993.json") or {}, load("today.json") or {}
    chapters = {c["n"]: {"title": c["title"]} for c in today.get("chapters", [])}
    for c in t93.get("chapters", []):
        chapters.setdefault(c["n"], {"title": c["title"]})["title93"] = c["title"]
    findings = load("findings.json") or []
    data = {
        "built": int(datetime.date.today().strftime("%Y%m%d")),
        "laws": law_list, "units": us, "broken": broken,
        "chapters": chapters, "section2": today.get("section2_title"),
        "findings": findings, "theorems": load("theorems.json"), "tests": load("tests.json"),
        "procedure": procedure(), "collation": collation(), "lean": lean_info(hist, law_list),
        "added": added(hist), "attempts": attempts(), "art65": art65(),
        "source": os.environ.get("ZAKON_SOURCE", "https://github.com/aidxhxr/zakonlean"),
    }
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    page = (SITE / "index.html").read_text()
    page = page.replace("/*CSS*/", (SITE / "style.css").read_text()).replace("/*JS*/", (SITE / "app.js").read_text()).replace("{/*DATA*/}", blob)
    page = page.replace("/*URL*/", os.environ.get("ZAKON_URL", "https://zakon.aidxhxr.com/"))
    (SITE / "dist").mkdir(exist_ok=True)
    (SITE / "dist" / "index.html").write_text(page)
    if (SITE / "card.png").exists():
        shutil.copy(SITE / "card.png", SITE / "dist" / "card.png")
    for b in broken:
        print(f"warning: unit {b} does not replay to today's text")
    print(f"site/dist/index.html {len(page.encode()) // 1024} KB, {len(us)} units, {sum(len(u['e']) for u in us)} edits, {len(law_list)} instruments")


if __name__ == "__main__":
    main()

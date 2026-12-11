import json, os, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "Zakon"

SPACES = dict.fromkeys(map(ord, "\u00a0\u2007\u202f\u2009\u200a\u2002\u2003\u2005\u2006"), " ")


def norm(s):
    s = unicodedata.normalize("NFC", s).translate(SPACES).replace("\u00ad", "").replace("\r", "").replace("ё", "е").replace("Ё", "Е")
    s = s.replace("\u201e", '"').replace("\u201c", '"').replace("\u201d", '"')
    out, depth = [], 0
    for i, ch in enumerate(s):
        if ch == '"':
            prev = s[i - 1] if i else " "
            if prev in " \n(«[" or depth == 0:
                out.append("«"); depth += 1
            else:
                out.append("»"); depth = max(0, depth - 1)
        else:
            out.append(ch)
    s = "".join(out)
    s = re.sub(r"[ \t]+[-\u2010\u2011\u2012\u2013\u2014\u2015][ \t]+", " — ", s)
    s = re.sub(r"(\d)[-\u2013\u2014](\d)", r"\1 — \2", s)
    lines = [re.sub(r"[ \t]+", " ", l).strip() for l in s.split("\n")]
    return "\n".join(l for l in lines if l)


def fold(s):
    out, keep = bytearray(), False
    for b in s.encode():
        if b < 128:
            if 48 <= b <= 57 or 97 <= b <= 122:
                out.append(b)
            elif 65 <= b <= 90:
                out.append(b + 32)
            keep = False
        elif b < 192:
            if keep:
                out.append(b)
            keep = False
        elif 195 <= b < 224:
            out.append(b); keep = True
        else:
            keep = False
    return out.decode()


PART = re.compile(r"^(\d+(?:\.\d+)?)\. ")
POINT = re.compile(r"^([а-яё](?:\.\d+)?)\) ")


def spans(text):
    lines, pos, out = text.split("\n"), 0, []
    for l in lines:
        out.append((pos, pos + len(l.encode()), l))
        pos += len(l.encode()) + 1
    return out


def part_span(text, label):
    ls = spans(text)
    idx = [i for i, (_, _, l) in enumerate(ls) if (m := PART.match(l)) and m.group(1) == label]
    if len(idx) != 1:
        raise ValueError(f"part {label!r} found {len(idx)} times")
    i = idx[0]
    j = next((k for k in range(i + 1, len(ls)) if PART.match(ls[k][2])), len(ls))
    return ls[i][0], ls[j - 1][1]


def point_span(text, label, lo=0, hi=None):
    hi = len(text.encode()) if hi is None else hi
    ls = [s for s in spans(text) if s[0] >= lo and s[1] <= hi]
    idx = [i for i, (_, _, l) in enumerate(ls) if (m := POINT.match(l)) and m.group(1) == label]
    if len(idx) != 1:
        raise ValueError(f"point {label!r} found {len(idx)} times")
    i = idx[0]
    j = next((k for k in range(i + 1, len(ls)) if POINT.match(ls[k][2]) or PART.match(ls[k][2])), len(ls))
    return ls[i][0], ls[j - 1][1]


def region(text, where):
    if not where:
        return 0, len(text.encode())
    bits = where.split()
    if PART.match(bits[0] + ". "):
        lo, hi = part_span(text, bits[0])
        return point_span(text, bits[1], lo, hi) if len(bits) > 1 else (lo, hi)
    return point_span(text, bits[0])


def place_of(e):
    p, q = e.get("part", ""), e.get("point", "")
    s = []
    if q: s.append(f"п. «{q}»")
    if p and not q and " " in p:
        a, b = p.split(); s = [f"п. «{b}»", f"ч. {a}"]
    elif p and not PART.match(p + ". "):
        s.append(f"п. «{p}»")
    elif p:
        s.append(f"ч. {p}")
    return " ".join(s)


def splice(text, i, n, new):
    b = text.encode()
    return (b[:i] + new.encode() + b[i + n:]).decode()


def apply(text, e):
    op = e["op"]
    if op == "create":
        if text is not None:
            raise ValueError("article exists")
        return ("create", norm(e["new"])), norm(e["new"])
    if text is None:
        raise ValueError("no such article")
    b = text.encode()
    if op == "repeal_article":
        return ("omit",), None
    if op == "replace":
        lo, hi = region(text, e.get("part", ""))
        old, new = norm(e["old"]), norm(e["new"]) if e["new"] else ""
        seg = b[lo:hi]
        hits = [m.start() for m in re.finditer(re.escape(old.encode()), seg)]
        if len(hits) != 1:
            raise ValueError(f"old words found {len(hits)} times: {old[:60]!r}")
        i = lo + hits[0]
        if not new:
            ob = old.encode()
            if b[i + len(ob):i + len(ob) + 1] == b" " and (i == 0 or b[i - 1:i] in b" \n"):
                old += " "
            elif b[i - 1:i] == b" " and b[i + len(ob):i + len(ob) + 1] in (b",", b".", b";", b":", b""):
                i -= 1; old = " " + old
        k = trim_prefix(old, new)
        i, old, new = i + len(old[:k].encode()), old[k:], new[k:]
        m = trim_suffix(old, new)
        if m:
            old, new = old[:-m], new[:-m]
        return ("splice", i, old, new), splice(text, i, len(old.encode()), new)
    if op in ("restate_part", "restate_point", "restate_article"):
        if op == "restate_article":
            lo, hi = 0, len(b)
        elif op == "restate_part":
            lo, hi = part_span(text, e["part"])
        else:
            lo, hi = region(text, (e.get("part", "") + " " + e["point"]).strip())
        old, new = b[lo:hi].decode(), norm(e["new"])
        return ("splice", lo, old, new), splice(text, lo, hi - lo, new)
    if op in ("add_part", "add_point"):
        new, after = norm(e["new"]), e["after"]
        if after == "":
            if op == "add_point":
                lo, _ = region(text, e.get("part", ""))
                first = next(s for s in spans(text) if s[0] >= lo and POINT.match(s[2]))
                i = first[0]
            else:
                i = 0
            return ("splice", i, "", new + "\n"), splice(text, i, 0, new + "\n")
        if after == "end":
            if op == "add_point" and e.get("part"):
                _, i = part_span(text, e["part"])
            else:
                i = len(b)
        elif op == "add_part":
            _, i = part_span(text, after)
        else:
            _, i = region(text, (e.get("part", "") + " " + after).strip())
        return ("splice", i, "", "\n" + new), splice(text, i, 0, "\n" + new)
    if op in ("repeal_part", "repeal_point"):
        if op == "repeal_part":
            lo, hi = part_span(text, e["part"])
        else:
            lo, hi = region(text, (e.get("part", "") + " " + e["point"]).strip())
        if hi < len(b):
            hi += 1
        elif lo > 0:
            lo -= 1
        return ("splice", lo, b[lo:hi].decode(), ""), splice(text, lo, hi - lo, "")
    if op == "other" and "chapter" in e:
        return apply(text, {"op": "replace", "old": e["old"], "new": e["new"]})
    raise ValueError(f"cannot apply op {op}")


def relabel(text, e):
    out = []
    for old, new in reversed(e["relabel"]):
        lo, hi = region(text, e.get("part", ""))
        i, _ = point_span(text, old, lo, hi)
        n = len(old.encode())
        out.append((("splice", i, old, new), e["sec"]))
        text = splice(text, i, n, new)
    return out, text


def ordered(edits):
    es = list(edits)
    for i in range(len(es) - 1):
        a, b = es[i], es[i + 1]
        if a["op"] == "add_point" and b["op"] == "other" and "relabel" in b and a["art"] == b["art"]:
            es[i], es[i + 1] = b, a
    return es


def boundary(s, k):
    return k == 0 or k == len(s) or s[k] in " ,;." or s[k - 1] in " ,"


def trim_prefix(a, b):
    k = len(os.path.commonprefix([a, b]))
    while k > 0 and not (boundary(a, k) and boundary(b, k)):
        k -= 1
    return k


def trim_suffix(a, b):
    m = len(os.path.commonprefix([a[::-1], b[::-1]]))
    m = min(m, len(a), len(b))
    while m > 0 and not (boundary(a, len(a) - m) and boundary(b, len(b) - m)):
        m -= 1
    return m


def art_key(a):
    m = re.match(r"(\d+)(?:\.(\d+))?$", a)
    return (int(m.group(1)), int(m.group(2) or 0))


def load_laws():
    laws = {}
    for f in sorted((DATA / "laws").glob("*.json")):
        d = json.loads(f.read_text())
        if f.stem.endswith(".part2"):
            continue
        p2 = f.with_name(f.stem + ".part2.json")
        if p2.exists():
            extra = json.loads(p2.read_text())["edits"]
            d["edits"] = sorted(d["edits"] + extra, key=lambda e: sec_key(e["sec"]))
        laws[d["id"]] = d
    return laws


def sec_key(sec):
    nums = [int(x) for x in re.findall(r"\d+", sec)]
    letters = re.findall(r"подп\.\s*«?([а-я])", sec)
    return nums + [ord(letters[0]) if letters else 0]


def replay():
    t93, today = (json.loads((DATA / f).read_text()) for f in ("text1993.json", "today.json"))
    laws = load_laws()
    order = sorted(laws.values(), key=lambda l: (l["inforce"], l["signed"], l["id"]))
    units = {}
    def unit(uid, chapter, a, b):
        units[uid] = {"id": uid, "chapter": chapter, "adopted": norm(a) if a is not None else None,
                      "today": norm(b) if b is not None else None, "edits": []}
    pre93 = today["preamble"] if norm(t93["preamble"]).replace("\n", " ") == norm(today["preamble"]).replace("\n", " ") else t93["preamble"]
    unit("preamble", 0, pre93, today["preamble"])
    chap = {}
    for src in (t93, today):
        for c in src["chapters"]:
            for a in c["articles"]:
                chap.setdefault(a, c["n"])
    heads = {src: {c["n"]: c["title"].upper() for c in d["chapters"]} for src, d in (("a", t93), ("b", today))}
    first = {}
    for a in sorted(set(t93["articles"]) | set(today["articles"]), key=art_key):
        if chap[a] not in first:
            first[chap[a]] = a
            n = chap[a]
            unit(f"h{n}", n, heads["a"].get(n), heads["b"].get(n))
        unit(a, chap[a], t93["articles"].get(a), today["articles"].get(a))
    for p in sorted(set(t93["section2"]) | set(today["section2"]), key=int):
        unit(f"s2.{p}", 10, t93["section2"].get(p), today["section2"].get(p))
    cur = {k: u["adopted"] for k, u in units.items()}
    problems = []
    for law in order:
        lf = fold(norm(law["text"]))
        for e in ordered(law["edits"]):
            a = e.get("art") or "h" + e["chapter"]
            if a not in units:
                problems.append((law["id"], e["sec"], a, "no such article in either text")); continue
            try:
                if e["op"] == "other" and "relabel" in e:
                    steps, nxt = relabel(cur[a], e)
                else:
                    op, nxt = apply(cur[a], e)
                    steps = [(op, e["sec"])]
            except ValueError as err:
                problems.append((law["id"], e["sec"], a, str(err))); continue
            for op, sec in steps:
                ins = op[1] if op[0] == "create" else op[3] if op[0] == "splice" else ""
                q = fold(ins.strip("\n"))
                quote = lf.encode().find(q.encode()) if q else None
                units[a]["edits"].append({"law": law["id"], "sec": sec, "place": place_of(e) if "chapter" not in e else "наименование главы",
                                          "day": law["inforce"], "op": op, "quote": quote if quote is not None and quote >= 0 else None})
            cur[a] = nxt
    for k, u in units.items():
        if cur[k] != u["today"]:
            problems.append(("final", "", k, "replay differs from today"))
    return units, order, problems


def lean_str(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n") + '"'


def ident(uid):
    if uid == "preamble":
        return "preamble"
    if uid.startswith("h"):
        return "title" + uid[1:]
    if uid.startswith("s2."):
        return "t" + uid[3:]
    return "a" + uid.replace(".", "_")


def law_ident(lid):
    return "law" + re.sub(r"[^0-9a-zA-Z]", "_", lid)


KIND = {"amendment": ".amendment", "admission": ".admission", "renaming": ".renaming"}
CHAPTERS = {0: "Opening", 10: "Transitional"}


def gen(units, order):
    (OUT / "Const").mkdir(exist_ok=True)
    head = "import Zakon.Kernel.Syntax\nimport Zakon.Kernel.History\n"
    laws = [head, "/-! Generated by tools/build.py from data/laws. -/\nnamespace Zakon\n"]
    for l in order:
        laws.append(f"/-- {l['title']} -/\ndef {law_ident(l['id'])} : Law where\n  id := {lean_str(l['id'])}\n"
                    f"  kind := {KIND[l['kind']]}\n  title := {lean_str(l['title'])}\n  signed := {l['signed']}\n"
                    f"  inforce := {l['inforce']}\n  words := txt!{lean_str(fold(norm(l['text'])))}\n")
    laws.append(f"def laws : List Law := [{', '.join(law_ident(l['id']) for l in order)}]\n\nend Zakon\n")
    (OUT / "Laws.lean").write_text("\n".join(laws))
    groups = {}
    for u in units.values():
        groups.setdefault(u["chapter"], []).append(u)
    names = []
    for ch, us in sorted(groups.items()):
        name = CHAPTERS.get(ch, f"Ch{ch}")
        names.append((ch, name))
        out = [head + "import Zakon.Laws\n", f"/-! Generated by tools/build.py from data/. -/\nnamespace Zakon\n"]
        for u in us:
            label = "Преамбула" if u["id"] == "preamble" else f"Наименование главы {u['id'][1:]}" if u["id"].startswith("h") else f"Раздел второй, пункт {u['id'][3:]}" if u["id"].startswith("s2.") else f"Статья {u['id']}"
            es = []
            for e in u["edits"]:
                op = e["op"]
                o = (f".create txt!{lean_str(op[1])}" if op[0] == "create" else ".omit" if op[0] == "omit"
                     else f".splice {op[1]} txt!{lean_str(op[2])} txt!{lean_str(op[3])}")
                q = f"some {e['quote']}" if e["quote"] is not None else "none"
                es.append(f"⟨{law_ident(e['law'])}, {lean_str(e['sec'])}, {lean_str(e['place'])}, {e['day']}, {o}, {q}⟩")
            ad = f"some txt!{lean_str(u['adopted'])}" if u["adopted"] is not None else "none"
            td = f"some txt!{lean_str(u['today'])}" if u["today"] is not None else "none"
            el = "[]" if not es else "[\n    " + ",\n    ".join(es) + "]"
            out.append(f"/-- {label} -/\ndef {ident(u['id'])} : Article where\n  id := {lean_str(u['id'])}\n  chapter := {ch}\n"
                       f"  adopted := {ad}\n  edits := {el}\n  today := {td}\n")
        lst = "ch" + str(ch) if 1 <= ch <= 9 else name.lower()
        out.append(f"def {lst} : List Article := [{', '.join(ident(u['id']) for u in us)}]\n\nend Zakon\n")
        (OUT / "Const" / f"{name}.lean").write_text("\n".join(out))
    imports = "".join(f"import Zakon.Const.{n}\n" for _, n in names)
    lists = " ++ ".join("ch" + str(c) if 1 <= c <= 9 else n.lower() for c, n in names)
    (OUT / "Const.lean").write_text(imports + f"/-! Generated by tools/build.py. -/\nnamespace Zakon\n\n"
                                    f"/-- Every unit, in order. -/\ndef constitution : List Article := {lists}\n\nend Zakon\n")


def export():
    thms, tests = [], []
    for f in sorted(OUT.rglob("*.lean")):
        rel = str(f.relative_to(ROOT))
        if "/Const/" in rel or rel.endswith("Laws.lean"):
            continue
        src = f.read_text()
        for m in re.finditer(r"(?:/--(?P<doc>(?:(?!-/).)*)-/\n)?^(?P<kw>theorem|cite|test) (?P<name>[\w.]+)(?P<rest>[^\n]*)", src, re.S | re.M):
            doc = re.sub(r"\s+", " ", m.group("doc") or "").strip()
            name, kw, rest = m.group("name"), m.group("kw"), m.group("rest")
            if kw == "test":
                q = re.search(r"(a[\w]+)\.speaks now txt!\"(.*)\"", rest)
                if q:
                    tests.append({"name": name, "doc": doc, "article": q.group(1)[1:].replace("_", "."), "quote": q.group(2).replace("\\n", "\n")})
            thms.append({"file": rel, "name": name, "kind": kw, "doc": doc,
                         "says": re.sub(r"^\s*:\s*", "", rest).strip()[:300] if kw == "cite" else ""})
    (DATA / "theorems.json").write_text(json.dumps(thms, ensure_ascii=False, indent=1))
    (DATA / "tests.json").write_text(json.dumps(tests, ensure_ascii=False, indent=1))
    return len(thms), len(tests)


def main():
    units, order, problems = replay()
    for p in problems:
        print(*p, sep=" | ")
    stats = {"units": len(units), "edits": sum(len(u["edits"]) for u in units.values()),
             "unquoted": [(e["law"], e["sec"], k) for k, u in units.items() for e in u["edits"] if e["quote"] is None and e["op"][0] != "omit" and (e["op"][0] == "create" or e["op"][3])],
             "problems": len(problems)}
    print(json.dumps({k: v if not isinstance(v, list) else len(v) for k, v in stats.items()}))
    hist = {k: {**u, "edits": [{**e, "op": list(e["op"])} for e in u["edits"]]} for k, u in units.items()}
    (DATA / "history.json").write_text(json.dumps(hist, ensure_ascii=False, indent=1))
    if "--lean" in sys.argv:
        gen(units, order)
    print("theorems, tests:", export())


if __name__ == "__main__":
    main()

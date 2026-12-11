import json, re, difflib, glob
from pathlib import Path
from html import escape

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "figures"
FONT = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
INK, MUTED, LINE, BLUE, C1993, C65 = "#0b0f19", "#5b6475", "#e3e7ee", "#2457f5", "#cfd5df", "#8f9bb3"
TINTS = ["#c3d0fc", "#a3b7fa", "#7d9af8", "#5b81f7"]
WORD = re.compile(r"\w+")
SHORT = {
    "2008-6fkz": "2008: longer terms for the President and Duma",
    "2008-7fkz": "2008: Duma reports from the Government",
    "2014-2fkz": "2014: one Supreme Court",
    "2014-11fkz": "2014: Federation Council",
    "2020-1fkz": "2020: organisation of public power",
}
BLOCKS = ["Preamble", "Ch. 1", "Ch. 2", "Ch. 3", "Ch. 4", "Ch. 5", "Ch. 6", "Ch. 7", "Ch. 8", "Ch. 9", "Section Two"]
CHAPTERS = ["Preamble", "1  Foundations of the constitutional system", "2  Rights and freedoms", "3  Federal structure",
            "4  The President", "5  The Federal Assembly", "6  The Government", "7  Courts and prosecutors",
            "8  Local self-government", "9  Amendment and revision", "Section Two: final and transitional"]

history = json.loads((ROOT / "data/history.json").read_text())
laws = {}
for f in glob.glob(str(ROOT / "data/laws/*.json")):
    if f.endswith(".part2.json"):
        continue
    l = json.loads(Path(f).read_text())
    laws[l["id"]] = l
order = sorted(laws, key=lambda k: (laws[k]["inforce"], laws[k]["signed"], k))
amend = [k for k in order if laws[k]["kind"] == "amendment"]
color = {"1993": C1993, **{k: C65 for k in order}}
for i, k in enumerate(amend):
    color[k] = BLUE if i == len(amend) - 1 else TINTS[min(i, 3)]
group = lambda a: a if a == "1993" or laws[a]["kind"] == "amendment" else "a65"
color["a65"] = C65


def spans(s):
    return [(m.start(), m.end(), m.group()) for m in WORD.finditer(s)]


def tok(s):
    return re.findall(r"\w+|\W+", s)


def lcs(a, b):
    n, m, p, s = len(a), len(b), 0, 0
    while p < n and p < m and a[p] == b[p]:
        p += 1
    while s < n - p and s < m - p and a[n - 1 - s] == b[m - 1 - s]:
        s += 1
    A, B = a[p:n - s], b[p:m - s]
    N, M, ops = len(A), len(B), []
    if N and M and N * M <= 6e6:
        T = [[0] * (M + 1) for _ in range(N + 1)]
        for i in range(N - 1, -1, -1):
            Ti, Tn, Ai = T[i], T[i + 1], A[i]
            for j in range(M - 1, -1, -1):
                Ti[j] = Tn[j + 1] + 1 if Ai == B[j] else max(Tn[j], Ti[j + 1])
        i = j = 0
        while i < N or j < M:
            if i < N and j < M and A[i] == B[j]:
                ops.append(0); i += 1; j += 1
            elif j >= M or (i < N and T[i + 1][j] >= T[i][j + 1]):
                ops.append(1); i += 1
            else:
                ops.append(2); j += 1
    else:
        ops = [1] * N + [2] * M
    segs, pos = [], [0, 0]

    def add(t, di, dj):
        if segs and segs[-1][0] == t:
            segs[-1][2] += di; segs[-1][4] += dj
        else:
            segs.append([t, pos[0], pos[0] + di, pos[1], pos[1] + dj])
        pos[0] += di; pos[1] += dj
    if p:
        add("=", p, p)
    for o in ops:
        add("=", 1, 1) if o == 0 else add("x", 1, 0) if o == 1 else add("x", 0, 1)
    if s:
        add("=", s, s)
    return segs


def offsets(ts):
    o = [0]
    for x in ts:
        o.append(o[-1] + len(x))
    return o


def blame(u, day=99999999):
    text = u["adopted"]
    auth = [0] * len(text) if text is not None else None
    who = {0: "1993"}
    for k, e in enumerate(u["edits"], 1):
        who[k] = e["law"]
        if e["day"] > day:
            continue
        op = e["op"]
        if op[0] == "create":
            text, auth = op[1], [k] * len(op[1])
        elif op[0] == "omit":
            text, auth = None, None
        else:
            ci, old, new = len(text.encode()[:op[1]].decode()), op[2], op[3]
            assert text[ci:ci + len(old)] == old
            ta, tb = tok(old), tok(new)
            oa, ob, region, mid = offsets(ta), offsets(tb), auth[ci:ci + len(old)], []
            for t_, a0, a1, b0, b1 in lcs(ta, tb):
                mid += region[oa[a0]:oa[a1]] if t_ == "=" else [k] * (ob[b1] - ob[b0])
            text, auth = text[:ci] + new + text[ci + len(old):], auth[:ci] + mid + auth[ci + len(old):]
    return text, auth, who


def author(auth, a, b):
    best, bn, j = None, -1, a
    while j < b:
        r = j
        while r < b and auth[r] == auth[j]:
            r += 1
        if r - j > bn or (r - j == bn and auth[j] > best):
            best, bn = auth[j], r - j
        j = r
    return best


units = []
for k, u in history.items():
    text, auth, who = blame(u)
    assert text == u["today"], k
    words = [group(who[author(auth, a, b)]) for a, b, _ in spans(text or "")]
    units.append((k, u["chapter"], words))
allwords = [w for _, _, ws in units for w in ws]


def svg(W, H, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="{FONT}">'
            f'<rect x="0.5" y="0.5" width="{W - 1}" height="{H - 1}" rx="10" fill="#fff" stroke="{LINE}"/>{body}</svg>\n')


def t(x, y, s, size=13, fill=INK, anchor="start", weight=400):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" font-weight="{weight}">{escape(str(s))}</text>'


def rect(x, y, w, h, fill, rx=0):
    return f'<rect x="{x}" y="{y}" width="{max(w, 0)}" height="{h}" rx="{rx}" fill="{fill}"/>'


def fmt(n):
    return f"{n:,}"


def pct(n):
    v = 100 * n / len(allwords)
    return "under 0.1%" if v < 0.1 else f"{v:.1f}%"


def legend(x, y, items, W):
    out, cx = [], x
    for c, label in items:
        w = 22 + len(label) * 6.6
        if cx + w > W - 24:
            cx, y = x, y + 22
        out += [rect(cx, y - 10, 12, 12, c, 3), t(cx + 18, y, label, 12, MUTED)]
        cx += w + 14
    return "".join(out), y


def keys():
    return [("1993", "Text of 1993")] + [(k, SHORT[k]) for k in amend] + [("a65", "Article 65 decrees and admission laws")]


def wordmap():
    P, C, X0, Y0 = 6, 150, 96, 48
    W = X0 + C * P + 24
    pats = "".join(f'<pattern id="p{i}" width="{P}" height="{P}" patternUnits="userSpaceOnUse"><rect width="{P - 1}" height="{P - 1}" fill="{c}"/></pattern>'
                   for i, c in enumerate([C1993] + [color[k] for k in amend] + [C65]))
    pid = {k: i for i, k in enumerate(["1993"] + amend + ["a65"])}
    body, y = [f"<defs>{pats}</defs>", t(24, 30, f"Today's text, {fmt(len(allwords))} words, one square per word, coloured by the law that wrote it", 13, MUTED)], Y0
    for b in range(11):
        ws = [w for _, ch, words in units if ch == b for w in words]
        body.append(t(24, y + 9, BLOCKS[b], 11, MUTED))
        rows = (len(ws) + C - 1) // C
        for r in range(rows):
            row, c0 = ws[r * C:(r + 1) * C], 0
            while c0 < len(row):
                c1 = c0
                while c1 < len(row) and row[c1] == row[c0]:
                    c1 += 1
                body.append(f'<rect x="{X0 + c0 * P}" y="{y + r * P}" width="{(c1 - c0) * P - 1}" height="{P - 1}" fill="url(#p{pid[row[c0]]})"/>')
                c0 = c1
        y += rows * P + 2 * P
    lg, ly = legend(X0, y + 12, [(color[k], s) for k, s in keys()], W)
    return svg(W, ly + 20, "".join(body) + lg)


def share():
    W, L, top = 860, 350, 46
    rows = [(k, s, sum(1 for w in allwords if w == k)) for k, s in keys()]
    mx = max(n for *_, n in rows)
    body = [t(24, 30, "Words in today's text, by the instrument that wrote them", 13, MUTED)]
    for i, (k, s, n) in enumerate(rows):
        y = top + i * 30
        bw = (W - L - 190) * n / mx
        body += [t(24, y + 14, s, 13), rect(L, y + 3, max(bw, 2), 14, color[k], 3),
                 t(L + max(bw, 2) + 8, y + 14, f"{fmt(n)}  ({pct(n)})", 12, MUTED)]
    return svg(W, top + len(rows) * 30 + 14, "".join(body))


def chapters():
    W, L, top = 860, 300, 46
    per = [[w for _, ch, words in units if ch == b for w in words] for b in range(11)]
    mx = max(len(ws) for ws in per)
    body = [t(24, 30, "Words in each part of today's text, by author. Gray is the 1993 text.", 13, MUTED)]
    for b, ws in enumerate(per):
        y = top + b * 30
        body.append(t(24, y + 14, CHAPTERS[b], 13))
        x = L
        for k in ["1993"] + amend + ["a65"]:
            n = sum(1 for w in ws if w == k)
            if n:
                bw = (W - L - 190) * n / mx
                body.append(rect(x, y + 3, bw, 14, color[k]))
                x += bw
        touched = any(w != "1993" for w in ws)
        body.append(t(x + 8, y + 14, fmt(len(ws)) + ("" if touched else "   never changed"), 12, BLUE if not touched else MUTED, weight=500 if not touched else 400))
    lg, ly = legend(24, top + 11 * 30 + 12, [(color[k], s) for k, s in keys()], W)
    return svg(W, ly + 20, "".join(body) + lg)


def year(d):
    y, m, dd = d // 10000, d // 100 % 100, d % 100
    return y + (m - 1) / 12 + (dd - 1) / 365


def axis(X, y, x0, x1, years):
    out = [f'<line x1="{X(x0)}" y1="{y}" x2="{X(x1)}" y2="{y}" stroke="{LINE}"/>']
    for yr in years:
        out += [f'<line x1="{X(yr)}" y1="{y}" x2="{X(yr)}" y2="{y + 4}" stroke="{LINE}"/>', t(X(yr), y + 17, yr, 11, MUTED, "middle")]
    return "".join(out)


def count65(d):
    text, _, _ = blame(history["65"], d)
    p = text.split("\n2. ")[0]
    i = p.find(":\n")
    body = p[i + 2:] if i >= 0 else p
    return body.count(", ") + body.count(" и ") + body.count("\n") + 1


def subjects():
    W, H, L, R, T, B = 860, 300, 56, 30, 50, 44
    days = sorted({e["day"] for e in history["65"]["edits"]} | {19931225})
    pts = [(d, count65(d)) for d in days]
    x0, x1 = 1993.9, 2027.0
    X = lambda v: L + (W - L - R) * (v - x0) / (x1 - x0)
    Y = lambda n: T + (H - T - B) * (91 - n) / (91 - 81)
    path, prev = [], None
    for d, n in pts + [(20261210, pts[-1][1])]:
        if prev is None:
            path.append(f"M{X(year(d)):.1f},{Y(n):.1f}")
        else:
            path.append(f"H{X(year(d)):.1f}V{Y(n):.1f}")
        prev = n
    body = [t(24, 30, "Subjects of the Federation listed in article 65, counted from its words on each day", 13, MUTED)]
    for n in (83, 85, 87, 89):
        body += [f'<line x1="{L}" y1="{Y(n)}" x2="{W - R}" y2="{Y(n)}" stroke="#f1f3f7"/>', t(L - 8, Y(n) + 4, n, 11, MUTED, "end")]
    body += [axis(X, H - B + 6, x0, x1, [1995, 2000, 2005, 2010, 2015, 2020, 2025]),
             f'<path d="{"".join(path)}" fill="none" stroke="{BLUE}" stroke-width="2"/>']
    last = None
    for d, n in pts:
        if n != last:
            body += [f'<circle cx="{X(year(d))}" cy="{Y(n)}" r="3.5" fill="#fff" stroke="{BLUE}" stroke-width="1.5"/>']
            if d in (19931225, 20080301, 20140401, 20221005):
                body.append(t(X(year(d)) + 6, Y(n) - 8, n, 12, INK, weight=600))
        else:
            body.append(f'<circle cx="{X(year(d))}" cy="{Y(n)}" r="2.5" fill="{C65}"/>')
        last = n
    body += [t(X(2006.6), Y(81.6), "six mergers, 2005 to 2008", 11, MUTED, "middle"),
             t(X(2014.3), Y(86.2), "2014", 11, MUTED, "middle"), t(X(2022.8), Y(90.3), "2022", 11, MUTED, "middle"),
             t(W - R, H - 8, "Small gray dots are decrees that renamed a subject.", 11, MUTED, "end")]
    return svg(W, H, "".join(body))


def growth():
    W, H, L, R, T, B = 860, 280, 64, 30, 50, 44
    days = sorted({e["day"] for u in history.values() for e in u["edits"]})
    total = lambda d: sum(len(spans(blame(u, d)[0] or "")) for u in history.values())
    pts = [(19931225, total(19931225))] + [(d, total(d)) for d in days]
    x0, x1 = 1993.9, 2027.0
    X = lambda v: L + (W - L - R) * (v - x0) / (x1 - x0)
    Y = lambda n: T + (H - T - B) * (14000 - n) / (14000 - 8000)
    path = f"M{X(year(pts[0][0])):.1f},{Y(pts[0][1]):.1f}" + "".join(f"H{X(year(d)):.1f}V{Y(n):.1f}" for d, n in pts[1:]) + f"H{X(2026.95):.1f}"
    body = [t(24, 30, "Words in the Constitution over time", 13, MUTED)]
    for n in (8000, 10000, 12000, 14000):
        body += [f'<line x1="{L}" y1="{Y(n)}" x2="{W - R}" y2="{Y(n)}" stroke="#f1f3f7"/>', t(L - 8, Y(n) + 4, fmt(n), 11, MUTED, "end")]
    body += [axis(X, H - B + 6, x0, x1, [1995, 2000, 2005, 2010, 2015, 2020, 2025]),
             f'<path d="{path}" fill="none" stroke="{BLUE}" stroke-width="2"/>',
             t(X(1994.3), Y(pts[0][1]) - 10, fmt(pts[0][1]) + " in 1993", 12, INK, weight=600),
             t(X(2020.5) - 6, Y(pts[-1][1]) - 10, "the 2020 law", 12, MUTED, "end"),
             t(X(2026.95), Y(pts[-1][1]) - 10, fmt(pts[-1][1]) + " today", 12, INK, "end", 600)]
    return svg(W, H, "".join(body))


def terms():
    W, L = 860, 150
    x0, x1 = 1996, 2042
    X = lambda v: L + (W - L - 24) * (v - x0) / (x1 - x0)
    held = [(1996, 2000, "Yeltsin"), (2000, 2004, "Putin"), (2004, 2008, "Putin"), (2008, 2012, "Medvedev"),
            (2012, 2018, "Putin"), (2018, 2024, "Putin"), (2024, 2030, "Putin"), (2030, 2036, "next"), (2036, 2042, "next")]
    body = [t(24, 30, "Could the person who was President on 4 July 2020 run for each later term?", 13, MUTED)]
    for a, b, who in held:
        fill = "#f6f7fa" if who == "next" else "#eef1f6"
        body += [f'<rect x="{X(a) + 1}" y="46" width="{X(b) - X(a) - 2}" height="24" rx="4" fill="{fill}" stroke="{LINE}"/>',
                 t((X(a) + X(b)) / 2, 62, who, 11, MUTED if who == "next" else INK, "middle"), t(X(a), 86, a, 10, MUTED, "middle")]
    body.append(t(X(2042), 86, 2042, 10, MUTED, "middle"))
    body += [f'<line x1="{X(2020.5)}" y1="92" x2="{X(2020.5)}" y2="206" stroke="{INK}" stroke-dasharray="3 3"/>',
             t(X(2020.5) - 5, 104, "4 July 2020", 10, MUTED, "end")]
    rules = [("1993 text: no more than two in a row", ["barred", "barred", "barred"]),
             ("2020 text, part 3 alone: two in total", ["barred", "barred", "barred"]),
             ("2020 text with part 3.1: earlier terms not counted", ["allowed", "allowed", "barred"])]
    for i, (name, vs) in enumerate(rules):
        y = 110 + i * 34
        body.append(t(24, y + 16, name, 12))
        for (a, b, _), v in zip(held[6:], vs):
            ok = v == "allowed"
            body += [f'<rect x="{X(a) + 3}" y="{y}" width="{X(b) - X(a) - 6}" height="24" rx="4" fill="{BLUE if ok else "#fff"}" stroke="{BLUE if ok else LINE}"/>',
                     t((X(a) + X(b)) / 2, y + 16, v, 12, "#fff" if ok else MUTED, "middle", 600 if ok else 400)]
    body.append(t(24, 226, "Served in full under part 3.1, that is 2000 to 2008 and 2012 to 2036: 32 years. Each verdict is a theorem in Zakon/Model/Terms.lean.", 11, MUTED))
    return svg(W, 242, "".join(body))


def votes():
    proc = {l["id"]: l for l in json.loads((ROOT / "data/procedure.json").read_text())["laws"]}
    W, L, top, cw = 860, 330, 64, 155
    cols = [("State Duma", 2 / 3), ("Federation Council", 3 / 4), ("Regional legislatures", 2 / 3)]
    body = [t(24, 30, "Votes for each Law on Amendment against the share the Constitution requires (dark tick)", 13, MUTED)]
    for j, (c, _) in enumerate(cols):
        body.append(t(L + j * (cw + 16), 54, c, 12, INK, weight=600))
    for i, k in enumerate(amend):
        p, y = proc[k], top + 12 + i * 40
        cells = [(p["duma"]["final"]["vote"]["for"], 450), (p["federation_council"]["vote"]["for"], p["federation_council"]["total_members"]),
                 (p["regions"]["approved"], p["regions"]["subjects"])]
        body.append(t(24, y + 13, SHORT[k], 12))
        for j, ((n, d), (_, need)) in enumerate(zip(cells, cols)):
            x = L + j * (cw + 16)
            body += [rect(x, y + 2, cw, 12, "#eef1f6", 3), rect(x, y + 2, cw * n / d, 12, color[k] if k != amend[0] else TINTS[1], 3),
                     f'<rect x="{x + cw * need - 1}" y="{y - 2}" width="2" height="20" fill="{INK}"/>',
                     t(x, y + 30, f"{n} of {d}", 11, MUTED)]
    return svg(W, top + 12 + len(amend) * 40 + 10, "".join(body))


def bills():
    a = json.loads((ROOT / "data/attempts.json").read_text())["summary"]
    by = a["by_initiator_kind"]
    rows = [("Regional legislatures", by.get("regional_legislature", 0), 0), ("Groups of deputies", by.get("deputies", 0), a["passed_by_initiator"].get("deputies", 0)),
            ("Federation Council or its members", by.get("federation_council", 0) + by.get("federation_council_members", 0), 0),
            ("The President", by.get("president", 0), a["passed_by_initiator"].get("president", 0))]
    W, L, top, u = 860, 260, 46, 22
    body = [t(24, 30, f"The {a['total']} bills to amend the Constitution introduced since 1994, by who introduced them", 13, MUTED)]
    for i, (name, n, ok) in enumerate(rows):
        y = top + i * 30
        body.append(t(24, y + 14, name, 13))
        for k in range(n):
            body.append(rect(L + k * u, y + 2, u - 4, 16, BLUE if k < ok else C1993, 3))
        body.append(t(L + n * u + 6, y + 14, f"{n}" + ((", all became law" if ok == n else f", {ok} became law") if ok else ""), 12, MUTED))
    return svg(W, top + 4 * 30 + 10, "".join(body))


def main():
    OUT.mkdir(exist_ok=True)
    figs = {"wordmap": wordmap, "share": share, "chapters": chapters, "growth": growth, "subjects": subjects,
            "terms": terms, "votes": votes, "bills": bills}
    for name, f in figs.items():
        s = f()
        (OUT / f"{name}.svg").write_text(s)
        print(name, len(s) // 1024, "KB")
    print({k: sum(1 for w in allwords if w == k) for k in ["1993"] + amend + ["a65"]}, len(allwords))


if __name__ == "__main__":
    main()

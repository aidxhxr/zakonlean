#!/usr/bin/env python3
import difflib
import hashlib
import html
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "sources" / "witnesses"
DATA = ROOT / "data"
MANIFEST = SRC / "manifest.json"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
WB = "http://web.archive.org/web/{}id_/{}"
WS_API = "https://ru.wikisource.org/w/api.php"
WS_UA = "zakonlean-collation/0.1 (text collation script; python-urllib)"
WS_TITLE = "Конституция Российской Федерации"

_manifest = None


def manifest():
    global _manifest
    if _manifest is None:
        _manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    return _manifest


def save_manifest():
    disk = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    disk.update(manifest())
    manifest().update(disk)
    MANIFEST.write_text(json.dumps(disk, ensure_ascii=False, indent=1, sort_keys=True))


def sha256(b):
    return hashlib.sha256(b).hexdigest()


def fetch(url, rel, check=None, tries=6, ua=UA):
    path = SRC / rel
    if path.exists():
        return path.read_bytes()
    path.parent.mkdir(parents=True, exist_ok=True)
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": ua})
            with urllib.request.urlopen(req, timeout=120) as r:
                b = r.read()
            if check and not check(b):
                raise ValueError("unexpected content")
            path.write_bytes(b)
            manifest()[rel] = {"url": url, "sha256": sha256(b), "retrieved": int(date.today().strftime("%Y%m%d"))}
            save_manifest()
            time.sleep(0.3)
            return b
        except (urllib.error.URLError, OSError, ValueError) as e:
            err = e
            time.sleep(5 * (i + 1))
    raise RuntimeError(f"{url}: {err}")


def not_offline(b):
    return b"Temporarily Offline" not in b and b"504 Gateway" not in b and len(b) > 500


def record(rel):
    m = manifest()[rel]
    return {"url": m["url"], "file": f"sources/witnesses/{rel}", "sha256": m["sha256"], "retrieved": m["retrieved"]}


def dec(b, enc=None):
    if enc is None:
        m = re.search(rb'charset=["\']?([\w-]+)', b[:3000])
        enc = m.group(1).decode() if m else "utf-8"
        enc = {"windows-1251": "cp1251"}.get(enc.lower(), enc)
    return b.decode(enc, errors="replace")


def consultant_pages():
    base = "https://www.consultant.ru/document/cons_doc_LAW_28399/"
    toc = fetch(base, "consultant/index.html", not_offline)
    hs = list(dict.fromkeys(re.findall(r'href="/document/cons_doc_LAW_28399/([0-9a-f]{40})/"', dec(toc))))
    return [("consultant/index.html", toc)] + [(f"consultant/{h}.html", fetch(f"{base}{h}/", f"consultant/{h}.html", not_offline)) for h in hs]


def garant_pages():
    base = "https://base.garant.ru/10103000/"
    toc = fetch(base, "garant/index.html", not_offline)
    hs = list(dict.fromkeys(re.findall(r'href="/10103000/([0-9a-f]{32})/"', dec(toc))))
    return [("garant/index.html", toc)] + [(f"garant/{h}.html", fetch(f"{base}{h}/", f"garant/{h}.html", not_offline)) for h in hs]


GOVRU = [("20000816090039", "konst0"), ("20000820114820", "konst01"), ("20010306043346", "konst11"),
         ("20000820120136", "konst12"), ("20000820120423", "konst13"), ("20000820120729", "konst14"),
         ("20000820120948", "konst15"), ("20000820121204", "konst16"), ("20000818173557", "konst17"),
         ("20000820122030", "konst18"), ("20000820122444", "konst19"), ("20000820123247", "konst20")]
CRU = [("20011026003414", ""), ("20011010221428", "10003000-3.htm"), ("20011205121850", "10003000-4.htm"),
       ("20011205123521", "10003000-5.htm"), ("20011010222008", "10003000-6.htm"), ("20011026001136", "10003000-7.htm"),
       ("20011010224406", "10003000-8.htm"), ("20011010230135", "10003000-9.htm"), ("20011010234532", "10003000-10.htm"),
       ("20011205115759", "10003000-11.htm"), ("20011205120702", "10003000-12.htm")]


def govru_pages():
    return [(f"govru-2000/{n}.html", fetch(WB.format(ts, f"http://www.gov.ru:80/main/konst/{n}.html"), f"govru-2000/{n}.html", not_offline)) for ts, n in GOVRU]


def cru_pages():
    out = []
    for ts, n in CRU:
        url = "http://www.constitution.ru:80/" + (f"10003000/{n}" if n else "")
        rel = f"constitutionru-2001/{n or 'index.htm'}"
        out.append((rel, fetch(WB.format(ts, url), rel, not_offline)))
    return out


def wikisource_rev(revid):
    rel = f"wikisource/{revid}.txt"
    return [(rel, fetch(f"https://ru.wikisource.org/w/index.php?oldid={revid}&action=raw", rel, ua=WS_UA))]


BLOCK_TAGS = r"p|div|h[1-6]|li|ul|ol|tr|td|table|br|hr|blockquote|center|dd|dt|dl"


def sup_sub(m):
    t = re.sub(r"<[^>]+>", "", m.group(1))
    d = re.sub(r"\D", "", t)
    return "." + d if d else ""


def clean_line(s):
    s = html.unescape(s)
    s = s.replace(" ", " ").replace("­", "").replace("​", "").replace("﻿", "")
    return re.sub(r"[ \t\r\f\v]+", " ", s).strip()


def html_blocks(frag):
    frag = re.sub(r"<!--.*?-->", "", frag, flags=re.S)
    frag = re.sub(r"<(script|style)\b.*?</\1>", "", frag, flags=re.S | re.I)
    frag = re.sub(r"<sup\b[^>]*>(.*?)</sup>", sup_sub, frag, flags=re.S | re.I)
    frag = re.sub(r"\s+", " ", frag)
    frag = re.sub(rf"</?(?:{BLOCK_TAGS})\b[^>]*>", "\n", frag, flags=re.I)
    frag = re.sub(r"<[^>]+>", "", frag)
    return [x for x in (clean_line(l) for l in frag.split("\n")) if x]


ROMAN = {"первый": 1, "i": 1, "второй": 2, "ii": 2}


def fold_title(t):
    return t.strip().rstrip(".").strip()


def structure(blocks, expected=None):
    w = {"preamble": "", "chapters": [], "articles": {}, "section2_title": "", "section2": {}}
    i = 0
    while i < len(blocks) and not blocks[i].startswith("Мы, многонациональный"):
        i += 1
    pre = []
    if i == len(blocks):
        i = 0
    else:
        while i < len(blocks):
            pre.append(blocks[i])
            i += 1
            if "принимаем" in pre[-1] and "КОНСТИТУЦИ" in pre[-1].upper():
                break
    w["preamble"] = "\n".join(pre)
    cur = None
    exp = list(expected or [])
    sec2 = False
    while i < len(blocks):
        b = blocks[i]
        i += 1
        m = re.match(r"^(?:раздел)\s+(первый|второй|i{1,2})\b\.?\s*(.*)$", b, re.I)
        if m:
            if ROMAN[m.group(1).lower()] == 2:
                sec2 = True
                t = m.group(2).strip()
                if not t and i < len(blocks):
                    t = blocks[i]
                    i += 1
                w["section2_title"] = fold_title(t)
                cur = None
            continue
        m = re.match(r"^глава\s+(\d+)\.?\s*(.*)$", b, re.I)
        if m and not sec2:
            t = m.group(2).strip()
            if not t and i < len(blocks):
                t = blocks[i]
                i += 1
            t = re.sub(r"\s*\(ст\.?\s*(?:ст\.)?\s*[\d.]+\s*-\s*[\d.]+\)\s*$", "", t)
            w["chapters"].append({"n": int(m.group(1)), "title": fold_title(t), "articles": []})
            cur = None
            continue
        m = re.match(r"^статья\s+(\d+)(?:\.(\d+))?\b\.?\s*(.*)$", re.sub(r"(?<=\d)[ЗзОо]|[ЗзОо](?=\d)", lambda c: "3" if c.group(0) in "Зз" else "0", b), re.I)
        if m and not sec2:
            aid = m.group(1) + ("." + m.group(2) if m.group(2) else "")
            if exp:
                aid = exp.pop(0)
            if w["chapters"]:
                w["chapters"][-1]["articles"].append(aid)
            w["articles"][aid] = []
            cur = w["articles"][aid]
            if m.group(3) and not re.match(r"^\(?исключена\)?\.?$", m.group(3), re.I):
                cur.append(m.group(3))
            continue
        if sec2:
            m = re.match(r"^(\d+)\.\s", b)
            if m and int(m.group(1)) == len(w["section2"]) + 1:
                cur = w["section2"][m.group(1)] = []
            if cur is not None:
                cur.append(b)
            continue
        if cur is not None:
            cur.append(b)
    w["articles"] = {k: "\n".join(v) for k, v in w["articles"].items()}
    w["section2"] = {k: "\n".join(v) for k, v in w["section2"].items()}
    return w


def kremlin_pages():
    return [("kremlin.html", fetch("http://www.kremlin.ru/acts/constitution/item", "kremlin.html", not_offline))]


def parse_kremlin(pages):
    s = dec(pages[0][1])
    s = s[s.index('<div class="lead lead--constitution">'):]
    s = s[:s.index('<div class="read__bottom') if '<div class="read__bottom' in s else len(s)]
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    s = re.sub(r'<div class="reference_block">.*?</div>\s*</div>', "\n", s, flags=re.S)
    s = re.sub(r'<span class="footnote">.*?</span>', "", s, flags=re.S)
    bl = html_blocks(s)
    return bl[:bl.index("Содержание")] if "Содержание" in bl else bl


def parse_consultant(pages):
    out = []
    for rel, b in pages:
        s = dec(b)
        i = s.find('<div class="document-page__content')
        j = min(x for x in (s.find('<div class="document-page__toc', i), s.find('<div class="full-text', i), len(s)) if x > 0)
        s = s[i:j]
        s = re.sub(r"<h1>(?:(?!<p\b).)*?</h1>", "", s, flags=re.S)
        s = re.sub(r"\s*<a\b[^>]*>\s*(?:<|&lt;)\d+(?:>|&gt;)\s*</a>", "", s)
        s = re.sub(r'<div class="document__insert[^"]*"[^>]*>.*?</div>', "", s, flags=re.S)
        bl = html_blocks(s)
        k = next((n for n, x in enumerate(bl) if re.fullmatch(r"-{10,}", x)), len(bl))
        out += [re.sub(r"\s*<\d+>", "", x) for x in bl[:k]]
    return [x for x in out if x]


def parse_garant(pages):
    out = []
    for rel, b in pages:
        s = dec(b)
        i = s.find('<div id="doc_content">')
        j = s.find('class="save-button"', i)
        s = s[i:s.rfind("<", 0, j) if j > 0 else len(s)]
        s = re.sub(r"<a\b[^>]*>\s*<h[1-6]>.*?</h[1-6]>\s*</a>", "", s, flags=re.S)
        s = re.sub(r'<div class="block s_9"><div class="garantCommentWrap">.*?</div></div>', "\n", s, flags=re.S)
        s = re.sub(r'<div class="block s_22">.*?</div>', "\n", s, flags=re.S)
        s = re.sub(r'<p[^>]*class="s_(?:9|16|22|52)"[^>]*>.*?</p>', "\n", s, flags=re.S)
        s = re.sub(r"<a\b[^>]*>\s*\*(?:\(\d+\))?\s*</a>", "", s)
        bl = html_blocks(s)
        k = next((n for n, x in enumerate(bl) if re.fullmatch(r"_{10,}", x) or rel.endswith("index.html") and x.startswith("принимаем")), len(bl))
        out += [re.sub(r"\*\(\d+\)", "", x) for x in bl[:k + rel.endswith("index.html")]]
    return out


def wiki_strip(t):
    t = re.sub(r"<ref[^>/]*/>", "", t)
    t = re.sub(r"<ref[^>]*>.*?</ref>", "", t, flags=re.S)
    t = re.sub(r"<!--.*?-->", "", t, flags=re.S)
    while True:
        n = re.sub(r"\{\{[^{}]*\}\}", "", t)
        if n == t:
            break
        t = n
    t = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"\[https?://\S+\s+([^\]]*)\]", r"\1", t)
    t = t.replace("'''", "").replace("''", "")
    t = re.sub(r"(?m)^(=+)(.*?)\1\s*$", lambda m: m.group(1) + re.sub(r"</?br\s*/?>", " ", m.group(2)) + m.group(1), t)
    t = re.sub(r"</br>", "", t, flags=re.I)
    t = re.sub(r"<br\s*/?>", "\n", t, flags=re.I)
    t = re.sub(r"<sup>(.*?)</sup>", sup_sub, t, flags=re.S)
    t = re.sub(r"<[^>]+>", "", t)
    return t.replace("__TOC__", "").replace("__NOTOC__", "")


def parse_wikisource(pages):
    t = wiki_strip(dec(pages[0][1], "utf-8"))
    out, n = [], 0
    for line in t.split("\n"):
        line = clean_line(line)
        if not line:
            continue
        m = re.match(r"^=+\s*(.*?)\s*=*$", line)
        if m:
            out.append(m.group(1))
            n = 0
            continue
        m = re.match(r"^#+\s*(.*)$", line)
        if m:
            n += 1
            line = f"{n}. {m.group(1)}"
        out.append(line)
    out = [re.sub(r"\s*\[[^\]]*(?:дано в соответствии|в ред\.|наименование)[^\]]*\]", "", x) for x in out]
    drop = re.compile(r"^(?:[-—_─]{3,}|\.\d+\s|Примечания$|Категория:|Редакция статей, частей и пунктов, помеченных)")
    return [x for x in out if not drop.match(x)]


OFFICIAL_URL = "http://publication.pravo.gov.ru/file/pdf?eoNumber=0001202210060013"
SWIFT_OCR = r'''
import Foundation
import Vision
import AppKit
var out: [[String: Any]] = []
for path in CommandLine.arguments.dropFirst() {
    guard let img = NSImage(contentsOfFile: path), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { continue }
    let req = VNRecognizeTextRequest()
    req.recognitionLevel = .accurate
    req.recognitionLanguages = ["ru-RU"]
    req.usesLanguageCorrection = true
    try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
    var lines: [[String: Any]] = []
    for o in req.results ?? [] {
        guard let c = o.topCandidates(1).first else { continue }
        let b = o.boundingBox
        lines.append(["t": c.string, "x": b.minX, "y": 1 - b.maxY, "w": b.width, "h": b.height, "c": c.confidence])
    }
    out.append(["file": (path as NSString).lastPathComponent, "w": cg.width, "h": cg.height, "lines": lines])
}
FileHandle.standardOutput.write(try! JSONSerialization.data(withJSONObject: out, options: []))
'''


def official_pages():
    rel = "official-2022.pdf"
    old = ROOT / "sources" / "official-2022.pdf"
    if not (SRC / rel).exists() and old.exists():
        SRC.mkdir(parents=True, exist_ok=True)
        shutil.copy(old, SRC / rel)
        b = (SRC / rel).read_bytes()
        manifest()[rel] = {"url": OFFICIAL_URL, "sha256": sha256(b), "retrieved": int(date.today().strftime("%Y%m%d"))}
        save_manifest()
    pdf = fetch(OFFICIAL_URL, rel, lambda b: b[:4] == b"%PDF")
    ocr = SRC / "official-2022.ocr.json"
    if not ocr.exists():
        with tempfile.TemporaryDirectory() as td:
            doc = fitz.open(stream=pdf, filetype="pdf")
            names = []
            for n, p in enumerate(doc):
                z = 2550 / p.rect.width
                names.append(f"{td}/page{n + 1:02d}.png")
                p.get_pixmap(matrix=fitz.Matrix(z, z), colorspace=fitz.csGRAY).save(names[-1])
            Path(td, "ocr.swift").write_text(SWIFT_OCR)
            r = subprocess.run(["swift", f"{td}/ocr.swift", *names], capture_output=True, check=True)
            ocr.write_bytes(r.stdout)
    return [(rel, pdf), ("official-2022.ocr.json", ocr.read_bytes())]


def footnote_rule(page):
    pix = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), colorspace=fitz.csGRAY)
    W, H, s = pix.width, pix.height, pix.samples
    for y in range(int(H * 0.3), int(H * 0.98)):
        dark = [x for x in range(W) if s[y * W + x] < 128]
        if dark and len(dark) > 0.15 * W and dark[0] > 0.08 * W and dark[-1] < 0.45 * W and len(dark) > 0.9 * (dark[-1] - dark[0] + 1):
            return y / H
    return 1.0


def ocr_lines(segs):
    segs = sorted(segs, key=lambda l: l["y"] + l["h"] / 2)
    rows = []
    for l in segs:
        c = l["y"] + l["h"] / 2
        if rows and abs(rows[-1]["c"] - c) < 0.008:
            rows[-1]["s"].append(l)
        else:
            rows.append({"c": c, "s": [l]})
    out = []
    for r in rows:
        r["s"].sort(key=lambda l: l["x"])
        out.append((r["s"][0]["x"], " ".join(l["t"].strip() for l in r["s"])))
    return out


def ocr_clean(t, notes):
    for n in sorted(notes, key=len, reverse=True):
        t = re.sub(rf"(?<=[^\W\d_]|[)\"»])\s?{n}(?=[\s.,;:)]|$)", "", t)
    t = re.sub(r"[*®©?%•°]+", "", t)
    return re.sub(r"\s+", " ", t).strip()


def parse_official(pages):
    doc = fitz.open(stream=pages[0][1], filetype="pdf")
    ocr = json.loads(pages[1][1])
    blocks, kinds = [], []
    for page, o in zip(doc, ocr):
        rule = footnote_rule(page)
        body = [l for l in o["lines"] if 0.075 < l["y"] + l["h"] / 2 < rule]
        notes = {m.group(1) for l in o["lines"] if l["y"] > rule for m in [re.match(r"^\s*(\d{1,2})\s", l["t"])] if m}
        for x, t in ocr_lines(body):
            t = ocr_clean(t, set() if re.match(r"^\W*(ГЛАВА|РАЗДЕЛ|[СC]т[аa]тья)", t) else notes)
            if not t:
                continue
            letters = re.sub(r"[^А-Яа-яЁё]", "", t)
            caps = len(letters) > 3 and letters.isupper()
            if re.match(r"^\W*[СC]т[аa]тья\s*\d", t) or re.match(r"^\W*\S{0,3}[AА][BВ]A\s+\d+\.?$", t):
                t = re.sub(r"^\W*", "", t)
                if not re.match(r"^[СC]т", t):
                    t = "ГЛАВА " + re.search(r"\d+", t).group(0) + "."
                kind = "h"
            elif re.match(r"^(РАЗДЕЛ|ГЛАВА)\b", t):
                kind = "h"
            elif caps and kinds and kinds[-1] == "caps":
                blocks[-1] += " " + t
                continue
            elif caps:
                kind = "caps"
            elif x >= 0.14:
                kind = "p"
            elif blocks and kinds[-1] in ("p", "c"):
                blocks[-1] += " " + t
                continue
            else:
                kind = "c"
            blocks.append(t)
            kinds.append(kind)
    out = []
    for b in blocks:
        m = re.match(r"^[СC]т[аa]тья\s*(\d+)(.*)$", b)
        out.append(f"Статья {m.group(1)}" if m else re.sub(r"(\w)- (?=[а-я])", r"\1-", b))
    return out


def parse_govru(pages):
    out = []
    for rel, b in pages:
        if rel.endswith("konst01.html"):
            continue
        s = dec(b, "cp1251")
        s = s[s.find("<body"):]
        out += html_blocks(s)
    return out


def parse_cru(pages):
    out = []
    for rel, b in pages:
        s = dec(b, "cp1251")
        i = s.find("-->", s.find('BeginEditable "main_text"')) + 3
        j = s.rfind("<!--", 0, s.find("EndEditable", i))
        s = s[i:j] if i > 0 and j > 0 and not rel.endswith("index.htm") else s[s.find("<body"):]
        s = re.sub(r'<a\b[^>]*href="[^"]*decisions/[^"]*"[^>]*>.*?</a>', "", s, flags=re.S)
        bl = [x for x in html_blocks(s) if not x.startswith("<!--")]
        if rel.endswith("index.htm"):
            bl = bl[:next((n + 1 for n, x in enumerate(bl) if "принимаем" in x), 0)]
        out += bl
    return out


def garant1993_pages():
    return [("garant-1993/5167880.html", fetch("https://base.garant.ru/5167880/", "garant-1993/5167880.html", not_offline))]


def parse_garant1993(pages):
    bl = parse_garant(pages)
    return bl[bl.index("Статья 65"):]


HOMO = str.maketrans("aceopxyACEHKMOPTXB", "асеорхуАСЕНКМОРТХВ")
TOK = re.compile(r"\n|[^\W_]+|[^\w\s]|_")


def norm(s):
    s = s.replace(" ", " ").replace("ё", "е").replace("Ё", "Е")
    s = re.sub(r"[„“]", "«", s).replace("”", "»")
    s = re.sub(r'(^|[\s(«])"', r"\1«", s, flags=re.M).replace('"', "»")
    s = re.sub(r"[ \t]+[-‐‑‒–—―]+[ \t]+", " — ", s)
    s = re.sub(r"[ \t]+", " ", s)
    return "\n".join(l.strip() for l in s.split("\n"))


def tokens(s):
    out = []
    for m in TOK.finditer(s):
        t = m.group(0)
        sp = m.start() > 0 and s[m.start() - 1] == " " and t != "\n"
        out.append((" " if sp else "") + t)
    return out


def fold_word(t):
    t = t.strip().translate(HOMO)
    if t == "З":
        t = "3"
    if re.search(r"\d", t) and not re.search(r"[^\dЗзОо]", t):
        t = t.replace("З", "3").replace("з", "3").replace("О", "0").replace("о", "0")
    return re.sub(r"[^0-9a-zа-я]", "", t.lower())


def fold(toks):
    return "".join(fold_word(t) for t in toks)


def detok(toks):
    s = "".join(toks)
    return "\n".join(l.strip() for l in s.split("\n")).strip()


def raw(toks):
    return "".join(toks)


def kind_of(readings):
    raw = {r.strip() for r in readings}
    if len({re.sub(r"\s", "", r) for r in raw}) == 1:
        return "spacing"
    if len({r.lower() for r in raw}) == 1:
        return "case"
    if len({re.sub(r"[^\w]", "", r).lower() for r in raw}) > 1:
        return "homoglyph"
    if any("\n" in r for r in readings) or len({r.count("\n") for r in readings}) > 1:
        return "paragraphing"
    return "punctuation"


def collate_unit(texts_by_w, order, tiebreak, base, voters):
    toks = {w: tokens(norm(t)) for w, t in texts_by_w.items()}
    btoks = toks[base]
    bounds = {}
    sites = []
    for w, tk in toks.items():
        if w == base:
            continue
        sm = difflib.SequenceMatcher(None, btoks, tk, autojunk=False)
        mp = {}
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            pairs = [(i, j1 + i - i1) for i in range(i1, i2 + 1)] if tag == "equal" else [(i1, j1), (i2, j2)]
            for i, j in pairs:
                lo, hi = mp.get(i, (j, j))
                mp[i] = (min(lo, j), max(hi, j))
            if tag != "equal":
                sites.append([i1, i2])
        bounds[w] = mp
    sites.sort()
    merged = []
    for s, e in sites:
        if merged and s <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], e)
        else:
            merged.append([s, e])
    out = []
    for s, e in merged:
        rd = {}
        for w, tk in toks.items():
            if w == base:
                rd[w] = btoks[s:e]
            else:
                rd[w] = tk[bounds[w][s][0]:bounds[w][e][1]]
        out.append((s, e, rd))
    return btoks, out


def vote(rd, voters, tiebreak, order, key):
    groups = {}
    for w in voters:
        if w in rd:
            groups.setdefault(key(rd[w]), []).append(w)
    if not groups:
        return None, "no voting witness"
    best = max(len(v) for v in groups.values())
    top = [k for k, v in groups.items() if len(v) == best]
    if len(top) == 1:
        return top[0], "majority" if len(groups) > 1 else "unanimous"
    if tiebreak in rd and key(rd[tiebreak]) in top:
        return key(rd[tiebreak]), "tie broken by the official publication"
    for w in order:
        if w in rd and key(rd[w]) in top:
            return key(rd[w]), f"tie, official publication unclear, priority to {w}" if tiebreak else f"tie, no official witness, priority to {w}"


def context(btoks, s, e, n=6):
    return detok(btoks[max(0, s - n):s]) + " [...] " + detok(btoks[e:e + n])


def collate(wits, order, tiebreak, exclude=None):
    exclude = exclude or {}
    units = {}
    for w in order:
        d = wits.get(w)
        if not d:
            continue
        if d.get("preamble"):
            units.setdefault("preamble", {})[w] = d["preamble"]
        for c in d["chapters"]:
            units.setdefault(f"chapter {c['n']}", {})[w] = c["title"]
        for a, t in d["articles"].items():
            units.setdefault(f"article {a}", {})[w] = t
        if d.get("section2_title"):
            units.setdefault("section2 title", {})[w] = d["section2_title"]
        for p, t in d["section2"].items():
            units.setdefault(f"section2 {p}", {})[w] = t
    res = {"substantive": [], "ocr_only": [], "punctuation": [], "structure": [], "chosen": {}}
    full = [w for w in order if wits.get(w) and len(wits[w]["articles"]) > 1]
    for u, tb in units.items():
        missing = [w for w in full if w not in tb]
        if missing:
            res["structure"].append({"unit": u, "missing_in": missing, "present_in": [w for w in order if w in tb]})
        ex = set(exclude.get(u, []))
        tb = {w: t for w, t in tb.items() if w not in ex}
        voters = [w for w in order if w in tb and w != tiebreak]
        if not voters:
            continue
        base = voters[0]
        btoks, sites = collate_unit(tb, order, tiebreak, base, voters)
        chosen = list(btoks)
        shift = 0
        for s, e, rd in sites:
            raws = {w: raw(r) for w, r in rd.items()}
            folds = {w: fold(r) for w, r in rd.items()}
            vf = {folds[w] for w in voters}
            fk, rule = vote(rd, voters, tiebreak, order, fold)
            group = [w for w in voters if folds[w] == fk]
            rk, rrule = vote(rd, group, tiebreak, order, raw)
            src = next(w for w in order if w in group and raw(rd[w]) == rk)
            chosen[s + shift:e + shift] = rd[src]
            shift += len(rd[src]) - (e - s)
            ctx = context(btoks, s, e)

            def readings(key, ws):
                g = {}
                for w in ws:
                    g.setdefault(key(w), []).append(w)
                return [{"text": raws[v[0]], "witnesses": v} for k, v in g.items()]
            if len(vf) > 1:
                res["substantive"].append({"unit": u, "context": ctx, "readings": readings(lambda w: folds[w], [w for w in order if w in rd]),
                                           "chosen": raws[src], "rule": rule})
            elif tiebreak in rd and folds[tiebreak] != fk:
                res["ocr_only"].append({"unit": u, "context": ctx, "official_ocr": raws[tiebreak], "others": raws[src]})
            vr = {raws[w] for w in voters}
            if len(vf) == 1 and len(vr) > 1:
                res["punctuation"].append({"unit": u, "kind": kind_of([raws[w] for w in voters]), "context": ctx,
                                           "readings": readings(lambda w: raws[w], voters), "chosen": raws[src], "rule": rrule})
        res["chosen"][u] = detok(chosen)
        if not u.startswith("article") and res["chosen"][u].isupper():
            f = fold(tokens(norm(res["chosen"][u])))
            res["chosen"][u] = next((norm(tb[w]) for w in voters if not tb[w].isupper() and fold(tokens(norm(tb[w]))) == f), res["chosen"][u])
            for r in res["punctuation"]:
                if r["unit"] == u:
                    r["chosen"], r["rule"] = res["chosen"][u], "title: the first mixed-case voting witness is kept, letters agree"
    return res


WITNESSES = {
    "official-2022": ("today", official_pages, parse_official,
                      "Official publication of the full text, Официальный интернет-портал правовой информации (www.pravo.gov.ru), 6 October 2022, No 0001202210060013 (scanned PDF, read with macOS Vision OCR; also served by kremlin.ru as its 'оптическая копия')"),
    "kremlin": ("today", kremlin_pages, parse_kremlin, "kremlin.ru/acts/constitution/item (Президент России), as served on 10 December 2026"),
    "consultant": ("today", consultant_pages, parse_consultant, "КонсультантПлюс, cons_doc_LAW_28399, current edition as served on 10 December 2026"),
    "garant": ("today", garant_pages, parse_garant, "ГАРАНТ, base.garant.ru/10103000, current edition ('актуальная редакция' = pravo.gov.ru publication of 6 October 2022) as served on 10 December 2026"),
    "wikisource-2024": ("today", lambda: wikisource_rev(5202989), parse_wikisource, "ru.wikisource.org 'Конституция Российской Федерации', revision 5202989 of 25 December 2024 (latest revision on 10 December 2026)"),
    "garant-1993": ("1993", garant1993_pages, parse_garant1993, "ГАРАНТ, base.garant.ru/5167880 'Извлечения из Конституции Российской Федерации от 12.12.93': first edition of article 65 only"),
    "constitutionru-2001": ("1993", cru_pages, parse_cru, "constitution.ru (Гарант-Интернет), Wayback Machine snapshots of October to December 2001; article 65 already shows the 1996 and 2001 renamings"),
    "govru-2000": ("1993", govru_pages, parse_govru, "gov.ru/main/konst ('Официальная Россия' server), Wayback Machine snapshots of August 2000 (konst11 of March 2001); article 65 still has the 1993 names"),
    "wikisource-2004": ("1993", lambda: wikisource_rev(1474), parse_wikisource, "ru.wikisource.org 'Конституция Российской Федерации', first revision 1474 of 16 March 2004; article 65 shows the 1996 and 2001 renamings"),
}
TODAY_ORDER = ["official-2022", "kremlin", "consultant", "garant", "wikisource-2024"]
ORIG_ORDER = ["garant-1993", "constitutionru-2001", "govru-2000", "wikisource-2004"]
ORIG_EXCLUDE = {"article 65": ["constitutionru-2001", "wikisource-2004"]}


def combined_sha(pages):
    if len(pages) == 1:
        return sha256(pages[0][1])
    return sha256("\n".join(f"{sha256(b)}  {rel}" for rel, b in pages).encode())


def build_witness(name, expected=None):
    _, pf, pp, edition = WITNESSES[name]
    pages = pf()
    w = structure(pp(pages), expected)
    src = [record(r) if r in manifest() else {"file": f"sources/witnesses/{r}", "sha256": sha256(b), "derived": "OCR of the PDF above, made by this script"}
           for r, b in pages]
    w = {"witness": name, "edition": edition, "sha256": combined_sha(pages), "sources": src, **w}
    return w


def assemble(wits, order, res, edition, ex=None):
    ref = next(wits[w] for w in order[1:] + order[:1] if wits.get(w) and len(wits[w]["articles"]) > 1)
    ch = []
    for c in ref["chapters"]:
        ch.append({"n": c["n"], "title": res["chosen"][f"chapter {c['n']}"], "articles": c["articles"]})
    ids = [a for c in ch for a in c["articles"]]
    return {"edition": edition, "preamble": res["chosen"]["preamble"], "chapters": ch,
            "articles": {a: res["chosen"][f"article {a}"] for a in ids},
            "section2_title": res["chosen"]["section2 title"],
            "section2": {p: res["chosen"][f"section2 {p}"] for p in sorted(ref["section2"], key=int)}}


def trimmed(x):
    return dict(x, readings=[dict(r, text=r["text"].strip()) for r in x["readings"]], chosen=x["chosen"].strip())


def report(wits, order, tiebreak, res):
    out = {"witnesses": [{"name": w, "role": "tie-break and confirmation only (OCR)" if w == tiebreak else "votes",
                          "edition": wits[w]["edition"], "sha256": wits[w]["sha256"], "files": len(wits[w]["sources"])}
                         for w in order if w in wits],
           "units": len(res["chosen"]),
           "structure": res["structure"],
           "substantive": [trimmed(x) for x in res["substantive"]]}
    if tiebreak:
        out["official_ocr_only"] = {"count": len(res["ocr_only"]), "list": res["ocr_only"]}
    out["punctuation"] = {"count": len(res["punctuation"]),
                          "by_kind": {k: sum(1 for x in res["punctuation"] if x["kind"] == k) for k in sorted({x["kind"] for x in res["punctuation"]})},
                          "first50": res["punctuation"][:50]}
    return out


def dump(obj, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1))


def main():
    wits = {}
    for n in TODAY_ORDER[1:] + ORIG_ORDER:
        wits[n] = build_witness(n)
        print(n, len(wits[n]["articles"]), "articles", file=sys.stderr)
    exp = [a for c in wits["kremlin"]["chapters"] for a in c["articles"]]
    wits["official-2022"] = build_witness("official-2022", exp)
    for n, w in wits.items():
        dump(w, DATA / "witnesses" / f"{n}.json")
    today = collate(wits, TODAY_ORDER, "official-2022")
    orig = collate(wits, ORIG_ORDER, None, ORIG_EXCLUDE)
    dump(assemble(wits, TODAY_ORDER, today,
                  "Text in force on 10 December 2026, identical to the official publication of 6 October 2022 (pravo.gov.ru No 0001202210060013); collated from 5 witnesses"),
         DATA / "today.json")
    dump(assemble(wits, ORIG_ORDER, orig,
                  "Original text adopted by popular vote on 12 December 1993 (Российская газета No 237, 25 December 1993); reconstructed by collating 4 witnesses"),
         DATA / "text1993.json")
    dump({"folding": "substantive = differences in the string of letters and digits after lowercasing, ё→е and mapping Latin look-alike letters inside Cyrillic words; punctuation = everything else (punctuation, spacing, paragraph breaks, letter case, look-alike letters) after normalizing quotes to «», spaced dashes to ' — ' and NBSP to space",
          "today": report(wits, TODAY_ORDER, "official-2022", today),
          "1993": dict(report(wits, ORIG_ORDER, None, orig), excluded_from_vote=ORIG_EXCLUDE)},
         DATA / "collation.json")


if __name__ == "__main__":
    main()

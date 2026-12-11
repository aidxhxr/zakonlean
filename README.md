<p align="center"><a href="https://zakon.aidxhxr.com"><img src="site/card.png" alt="Every word of Russia's Constitution drawn as lines of text and coloured by the law that wrote it: off-white for the text of 1993, red for the 2020 amendment, and a few words each in blue, green, gold and violet for the amendments of 2008 and 2014" width="100%"></a></p>

<h1 align="center">Zakonlean <sub>(Законлин)</sub></h1>

<p align="center"><b>Russia's Constitution, and every change ever made to it, as code a computer can check.</b><br>
<i>Zakon</i> is Russian for law. Written in Lean 4, with a language for writing an amendment and seeing what it would change.</p>

<p align="center">
<a href="https://zakon.aidxhxr.com"><img alt="Site" src="https://img.shields.io/badge/site-zakon.aidxhxr.com-e5533d?style=flat-square"></a>
<img alt="Lean 4.36" src="https://img.shields.io/badge/Lean-4.36-4f8cf0?style=flat-square">
<img alt="115 theorems, 0 sorry" src="https://img.shields.io/badge/theorems-115%2C%200%20sorry-1fa88a?style=flat-square">
<a href="LICENSE"><img alt="Apache 2.0" src="https://img.shields.io/badge/licence-Apache%202.0-c98f14?style=flat-square"></a>
<a href="https://github.com/aidxhxr/zakonlean/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/aidxhxr/zakonlean?style=flat-square&color=9b85f0"></a>
</p>

<p align="center">
<a href="https://zakon.aidxhxr.com/#findings">Read the findings</a> ·
<a href="https://zakon.aidxhxr.com/#write">Write an amendment</a> ·
<a href="https://zakon.aidxhxr.com/#explore">Every article, on any day</a> ·
<a href="https://zakon.aidxhxr.com/#proofs">The proofs</a> ·
<a href="#build">Build it</a>
</p>

---

*The picture is today's text, drawn as lines and coloured by the law that wrote each word. Click it to open [the site](https://zakon.aidxhxr.com), where you can hover any word to read it and play the history from 1993.*

The Constitution of the Russian Federation, as adopted on 12 December 1993 and as changed since, written in Lean 4 and checked by its kernel.

Every change to the text is an edit that has to find the exact words it removes. Replayed in order, the 157 edits made by 20 laws and decrees have to rebuild today's official text character for character, and every word an edit inserts has to be quoted from the law that made it. On top of the text sit 115 theorems, tests and citations about what it says: term limits, how amendment works, how a government is formed, how many regions there are, and whether each amendment cleared its votes. None of them uses `sorry`.

The idea comes from [Leanvidhan](https://github.com/Kuberwastaken/leanvidhan), which does this for the Constitution of India. Russia's text needed different choices. It has been amended far less often, but a single law in 2020 rewrote a third of it. Its list of regions changes by decree and by laws admitting new regions, not by amendment. Its first, second and ninth chapters cannot be amended at all.

## Contents

- [What the check turned up](#what-the-check-turned-up)
- [How it works](#how-it-works)
- [Write an amendment](#write-an-amendment)
- [Build](#build)
- [Layout](#layout)
- [Sources, licence and citation](#sources-licence-and-citation)
- [Limits](#limits)

## What the check turned up

### One law in 2020 added 4,113 words. Everything else since 1993 added 361.

The text adopted in 1993 had 9,103 words. Today it has 13,093. Twenty instruments made 157 edits to 50 of its articles and headings. The Law on Amendment of 14 March 2020 made 110 of those edits, created five new articles (67.1, 75.1, 79.1, 92.1 and 103.1) and added 4,113 words. The other nineteen added 361 between them, most of it in 2014 when the Supreme Arbitration Court was folded into the Supreme Court.

![Words in today's text by the instrument that wrote them](figures/share.svg)

![Words in the Constitution over time](figures/growth.svg)

Each law keeps one colour in every figure. The counts come from replaying the history: when a law restates a whole part, the words it repeats unchanged keep their earlier author.

### Chapters 1, 2 and 9 have never changed

The Constitution gives three ways to change it, and which one applies depends only on where the change falls. Chapters 1 (the foundations), 2 (rights and freedoms) and 9 (amendment itself) cannot be revised by the Federal Assembly at all (article 135). Chapters 3 to 8 change by a Law on Amendment that two thirds of the regional legislatures approve (article 136). Article 65, the list of regions, changes by a law admitting or forming a region, or by a decree entering a new name (article 137).

Every edit records the instrument that made it, so this is checked, not assumed. No edit has touched chapters 1, 2 or 9, the preamble or Section Two. Every Law on Amendment stayed inside chapters 3 to 8, every decree and admission law changed article 65 and nothing else, and no Law on Amendment ever touched article 65. See [`Zakon/Procedure.lean`](Zakon/Procedure.lean).

![Words in each part of today's text, by author](figures/chapters.svg)

This checks where the words changed, not what they mean. Critics of the 2020 amendment argued that new articles in chapter 3 change the meaning of chapters 1 and 2. That is a question for readers, not for the kernel.

### A term limit that set no limit, and the reset that replaced it

The 1993 text said no one may be President «более двух сроков подряд», more than two terms in a row. A career of two terms on and one off obeys that rule forever, and Lean proves that for any number of terms there is a career that obeys it and holds at least that many.

In 2020 the word «подряд» was struck: two terms, full stop. But a new part 3.1 says the limit applies to a person who «занимавшему и (или) занимающему», held or holds, the office «без учета числа сроков», without counting the terms already served.

Applied to the terms that actually happened: the 2024 term was the third in a row and the fifth in total, so both the 1993 rule and the plain two-term rule would have barred it. Part 3.1 allows it, and one more from 2030. A term from 2036 is barred. Served in full, that is 32 years as President. The words «занимавшему и (или) занимающему» reach a former President too: Dmitry Medvedev, with one term behind him, could seek two more under part 3.1, where part 3 alone gives him one.

![Could the person who was President on 4 July 2020 run for each later term?](figures/terms.svg)

```lean
cite in_a_row : a81 at 19931225 says "более двух сроков подряд."
cite held_or_holds : a81 at 20200704 says "применяется к лицу, занимавшему и (или) занимающему должность Президента Российской Федерации, без учета числа сроков"

theorem in_a_row_gone : a81.speaks 20200704 txt!"подряд" = false
theorem no_limit_1993 (n : Nat) : ∃ c, inARow c = true ∧ n ≤ held c
theorem barred_by_1993 : inARow putin = false
theorem barred_by_two_terms : atMostTwo putin = false
theorem allowed_by_reset : withReset running2020 putin = true
theorem allowed_2030 : withReset running2020 (putin ++ [true]) = true
theorem barred_2036 : withReset running2020 (putin ++ [true, true]) = false
```

From [`Zakon/Model/Terms.lean`](Zakon/Model/Terms.lean). A `cite` is itself a theorem: it fails to compile unless the article says those words on that day.

### The amendment rule protects itself

In 1947 Kurt Gödel told a judge he had found a way to turn the United States into a dictatorship without breaking its constitution. The usual reading is a two-step: first amend the rule on amendment, then do what it used to forbid.

Article 135 closes that door. It says chapters 1, 2 and 9 cannot be revised by the Federal Assembly, and it sits in chapter 9 itself. [`Zakon/Model/Entrenchment.lean`](Zakon/Model/Entrenchment.lean) proves the general fact behind this: a list of protected chapters survives every sequence of lawful amendments if and only if it protects the chapter that holds the list (`stands_iff`). Had article 135 stood in chapter 8, two lawful steps would have been enough to undo it (`art135_elsewhere`).

Revising those chapters takes a Constitutional Assembly, convened under a federal constitutional law. That law has never been adopted. Eight drafts were introduced between 1997 and 2023; two were withdrawn, three returned and three rejected, the last on 13 June 2023.

### The list of regions: 89, 83, 85, 89

[`Zakon/Model/Subjects.lean`](Zakon/Model/Subjects.lean) counts the subjects in article 65 on any day, from the words of the article. It listed 89 in 1993. Six mergers between 2005 and 2008 brought it to 83. Two entries were added in 2014 and four in 2022. Five decrees changed names: Ingushetia, North Ossetia–Alania, Kalmykia, Chuvashia, Yugra and, in 2019, Kuzbass.

![Subjects listed in article 65 over time](figures/subjects.svg)

```lean
theorem counts :
    [19931225, 20051201, 20070101, 20070701, 20080101, 20080301, 20140401, 20221005].map subjectsOn =
    [89, 88, 86, 85, 84, 83, 85, 89] := by decide +kernel
```

The number matters beyond the list: two thirds of it is how many regional legislatures must approve an amendment, and twice it is the number of senators who represent the regions.

The text is recorded as Russia publishes it. The UN General Assembly declared the 2014 and 2022 annexations of Ukrainian territory invalid (resolution 68/262, 100 votes to 11, and resolution ES-11/4, 143 votes to 5). Recording the text takes no view on that.

### Every amendment cleared its thresholds, counted from the text

A Law on Amendment needs two thirds of all 450 deputies of the State Duma, three quarters of all members of the Federation Council (article 108), then two thirds of the regional legislatures (article 136). [`Zakon/Model/Votes.lean`](Zakon/Model/Votes.lean) takes the denominators from the Constitution itself: 450 from article 95, two senators per region and two thirds of the regions from article 65 on the day of each vote.

![Votes for each Law on Amendment against the required share](figures/votes.svg)

All five passed with room to spare. The closest was the 2014 law on the Federation Council itself: 137 of 170 senators, where 128 were enough. For the 2013 and 2014 laws, the per-deputy records on the Duma's voting site show one vote fewer than the totals announced in the chamber; `either_count` shows the outcome is the same either way.

Article 136 asks for no popular vote. The 2020 law added one in its own article 3, approved if more than half of those taking part said yes. On 1 July 2020, 57,747,288 of 74,114,217 participants voted yes (77.92 percent). That also clears the stricter bar article 135 sets for adopting a new Constitution, where more than half of all voters must also take part.

### The Duma can delay a Prime Minister, not stop one

Under article 111 the President nominates and the State Duma votes. After three rejections the President appoints the Prime Minister anyway. In 1993 the President then had to dissolve the Duma; since 2020 the President may, and a Prime Minister appointed that way is safe from a vote of no confidence for a year. If the President nominates the same person three times, that person is Prime Minister whatever the Duma does, under either text. See [`Zakon/Model/Government.lean`](Zakon/Model/Government.lean).

### 47 bills to amend the Constitution, 5 laws

Since 1994, 47 bills to amend the Constitution have been introduced in the State Duma. All four of the President's became law. Of the other 43, one did: the 2014 law on the Federation Council, introduced by 91 deputies. None has been introduced since the 2021 election. The list is in [`data/attempts.json`](data/attempts.json).

![The 47 bills by who introduced them](figures/bills.svg)

### The copies agree today. The early ones did not.

Today's text was taken from four web copies (the Kremlin, ConsultantPlus, Garant and Wikisource) and checked against a reading of the scanned official publication of 6 October 2022. The four agree letter for letter, except for a semicolon on the Kremlin's site where the official text has a full stop.

The 1993 text has no machine-readable official copy, so several early copies vote on every word. The government's own site carried it in 2000 with chapter 3 titled «Федеральное устройство» instead of «Федеративное устройство», and «соединяя» instead of «сохраняя» in the preamble. Each error was outvoted. The collation is in [`data/collation.json`](data/collation.json).

## How it works

**Text as a number.** A text is its length and its UTF-8 bytes read as one base-256 number, first byte lowest. Lean's kernel does arithmetic on big numbers with GMP, so cutting, splicing and searching text are arithmetic, and the kernel can check them quickly. [`Zakon/Kernel/Text.lean`](Zakon/Kernel/Text.lean) proves that this arithmetic does what it should on the bytes (`splice_bytes`, `slice_bytes`, `has_sound`).

**Laws and edits.** Each article is its 1993 text, a list of edits and today's text. Each edit names its law, the section of the law that made it, the day it took force and where its words stand in the law. Shortened, article 81 is:

```lean
def a81 : Article where
  id := "81"
  chapter := 4
  adopted := some txt!"1. Президент Российской Федерации избирается на четыре года …"
  edits := [
    ⟨law2008_6fkz, "ст. 1 п. 1", "ч. 1", 20081231, .splice 0 txt!"…на четыре года…" txt!"…сроком на шесть лет…", …⟩,
    ⟨law2020_1fkz, "ст. 1 п. 15", "", 20200704, .splice 0 txt!"…" txt!"…", …⟩]
  today := some txt!"1. Президент Российской Федерации избирается сроком на шесть лет …"
```

These files are generated from [`data/`](data) by [`tools/build.py`](tools/build.py); the checks run in Lean.

**The checks.**

- [`Zakon/Replay.lean`](Zakon/Replay.lean): for every chapter, every article's edits, replayed in order from the 1993 text, give today's text (`ch1_ok` to `ch9_ok`). Each splice must find its old words at its position or the replay fails.
- `all_quoted`: every inserted passage, reduced to its letters and digits, stands at the recorded place in the law that made it.
- [`Zakon/Tests/Mutation.lean`](Zakon/Tests/Mutation.lean): a checker that accepts everything would accept the truth too. So each of the 157 edits is broken on purpose in four ways (dropped, moved one byte, one byte changed, made twice) and Lean rejects all 628 broken histories (`caught`).
- [`Zakon/Refs.lean`](Zakon/Refs.lean): every article, part and point the Constitution refers to exists today.
- [`Zakon/Charter.lean`](Zakon/Charter.lean): 26 tests, each a sentence the Constitution says today, from «Россия есть демократическое федеративное правовое государство» to the 11 judges of the Constitutional Court.

## Write an amendment

Amendments are written with the words Russian drafting uses. This one changes the President's term:

```lean
import Zakon.Charter
import Zakon.Lang.Lint
namespace Zakon

поправка MyChange "Моя поправка" от 20270101
  пункт "1" в a81 часть "1" слова "шесть лет" заменить словами "четыре года"

#test MyChange
#lint MyChange
```

```
26 tests, 25 still hold, 1 would not:
  ✗ president_six_years: The President is elected for six years.
Changes: article 81 (chapter 4)
Procedure: Article 136. A Law on Amendment: at least 300 of the 450 deputies of the State Duma,
at least three quarters of all members of the Federation Council, then approval by the legislatures
of at least 60 of the 89 subjects listed in article 65 on that day.
Left behind:
  point 1 replaces «шесть лет», but article 95 still says it
```

`#test` reruns every test against the amended text. `#lint` says which procedure the change needs and finds the same words left standing elsewhere. A change to chapter 1, 2 or 9 gets the article 135 answer instead: the Federal Assembly cannot make it.

The other steps are `слова "…" исключить`, `после слов "…" дополнить словами "…"`, `часть "N" изложить "…"`, `часть "N" признать утратившей силу`, `aX дополнить "…"`, `aX изложить "…"`, `aX признать утратившей силу` and `дополнить статьей aX_Y "…"`. See [`Zakon/Lang/Bill.lean`](Zakon/Lang/Bill.lean).

## Build

Lean 4.36 with no dependencies beyond core. With [elan](https://github.com/leanprover/elan) installed:

```
lake build
```

The replay and mutation files do the heavy work. A full build takes a few minutes on a machine with many cores.

To regenerate everything from the sources:

```
python3 tools/texts.py           # fetch and collate the witness copies (needs the network)
python3 tools/build.py --lean    # replay the history and write the Lean files
python3 tools/refs.py            # cross-references
python3 tools/figures.py         # the figures in this README
python3 tools/site.py            # the website, as one page in site/dist/index.html
```

The site is one static page. `site/card.png`, the picture at the top of this README, is a screenshot of that page opened at `#card`.

## Layout

| Path | What it holds |
| --- | --- |
| `Zakon/Kernel` | Text as a number, laws, edits and replay, citations |
| `Zakon/Lang` | The amendment language, `#test` and `#lint` |
| `Zakon/Const`, `Zakon/Laws.lean` | Every article and every law, generated from `data/` |
| `Zakon/Model` | Term limits, entrenchment, forming a government, counting regions, votes |
| `Zakon/Replay.lean`, `Procedure.lean`, `Refs.lean`, `Charter.lean`, `Tests/` | The checks |
| `data/laws` | Each law and decree as edits, with its source and notes |
| `data/witnesses`, `data/collation.json` | The copies of the text and how they were reconciled |
| `data/procedure.json`, `data/attempts.json`, `data/facts.json` | Votes, bills and other facts, each with a source |
| `tools` | The Python scripts above |
| `figures` | The figures in this README, drawn by `tools/figures.py` |
| `site` | The website, live at [zakon.aidxhxr.com](https://zakon.aidxhxr.com) |

## Sources, licence and citation

The official publication of 6 October 2022 on publication.pravo.gov.ru; kremlin.ru; ConsultantPlus; Garant; ru.wikisource; archived copies of gov.ru (2000) and constitution.ru (2001); the State Duma's stenograms and voting records; the Federation Council's records; the Central Election Commission; and the official scans of every Law on Amendment, decree and admission law. Each data file lists its sources with addresses, retrieval dates and checksums. Official texts of laws are not subject to copyright in Russia (Civil Code, article 1259 part 6).

[Apache 2.0](LICENSE) for the code, proofs, data files and site. The text of the Constitution and of the laws is not ours to license.

If you use this work, please cite it: [CITATION.cff](CITATION.cff). To correct something or add a law, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Limits

This is an independent project, built largely by AI models under one person's direction, and not reviewed by lawyers.

The proofs are about words, or about small programs written to model a rule. They do not say what a court would hold. Where a model stands between the text and a theorem, the model is a reading.

The 1993 text rests on early web copies, not on a scan of the Российская газета of 25 December 1993. Six of the sixteen versions of article 65 are reconstructed from the instruments rather than seen in a dated copy. Where a law does not say where a name goes in the list, the placement follows the official editions.

This is not an official text and not legal advice. The official text is published at publication.pravo.gov.ru.

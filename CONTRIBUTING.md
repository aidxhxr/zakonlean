# Contributing

Corrections matter most here. If a word, a date or a vote count is wrong, open an issue and quote the source that shows it.

## Report a mistake in the text

Say which article, what this repository has, what the official text has, and link the official publication (publication.pravo.gov.ru).

## Add a law or decree

1. Add the instrument to `data/laws/` as a JSON file: its number, its dates, its sources, its full text and its edits. Each edit is written the way the law words it: replace these words, restate this part, add this article.
2. Run `python3 tools/build.py --lean`. It replays the whole history and stops if an edit does not find its words or if today's text does not come out.
3. Run `lake build`. Every check has to pass, with no `sorry`.
4. Run `python3 tools/figures.py` and `python3 tools/site.py` to redraw the figures and the site.

## Add a theorem or a test

Models go in `Zakon/Model`, tests in `Zakon/Charter.lean`. Back every claim about what the text says with a `cite`, so the claim stops compiling if the text changes.

## Style

Small commits, each with a plain sentence saying what changed. Findings report what the text says and what the checks show, not a view on any law or policy.

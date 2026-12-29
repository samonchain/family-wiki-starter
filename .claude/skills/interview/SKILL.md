---
name: interview
description: 'Ingest a conversation with a relative (a call transcript, notes of a talk, a letter of recollections) as oral history. Use when someone pastes or drops a transcript or summary of a family call, or reports what a relative told them.'
---

# Ingest a conversation with a relative

Oral history is a source alongside the records. `AGENTS.md` ("Kinds of evidence", "Ingesting a find") is the authority; `docs/templates/oral-history.md` is the form.

1. **Keep the raw whole.** Save exactly what was received to `sources/captures/YYYY-MM-DD-<who>-<what>.md`: the full transcript and any automatic summary, small talk and mishearings included. Add only a frontmatter header. Seal it with `python3 tools/check.py --seal`. Do not tidy it, now or later.
2. **Read it claim by claim**, on a page in `sources/` built from the template, with `evidence: "oral"`, `informants` and `raw`. For each claim record who said it, whether they saw it, hold it, were told it or are guessing, whether the name or fact was put to them first, and how it sits against the records already in `sources/`. Check an automatic summary against the transcript and list where it is wrong.
3. **Write it into the wiki.** First-hand and unprompted: Family knowledge. Told to them, or a yes to something offered: Family account. A guess stays in the reading notes. Cite the reading page on every row.
4. **Reconcile.** Where a record confirms a claim, the row keeps the family citation and gains the record's. Where a record contradicts it, record both and add a `conflicts` entry. Never delete the family's version.
5. **Follow-ups.** Questions for next time, papers and photographs mentioned and who has them, records that would test each new claim: all into `wiki/topics/open-work.md`. Tick off the questions it answered there, with the answer and a link to the reading.
6. **Check and commit.** Status to `"ingested"`, `python3 tools/check.py --index`, one commit starting `ingest:`.

Then report, briefly: what is new, what a record already confirms or contradicts, and what to ask next. This repo names living people and private family accounts; nothing from a call goes anywhere outside it.

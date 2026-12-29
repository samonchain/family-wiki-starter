# Template: reading a conversation with a relative

A conversation is two files. The raw one is kept whole and never edited; the reading is this template, filled in.

1. **Raw**: `sources/captures/YYYY-MM-DD-<who>-<what>.md`. The transcript, recording notes or letter exactly as received, small talk and mishearings included. Frontmatter only says where it came from: `source_type`, `date`, `participants`, how it was recorded and by what (a transcription tool's summary is part of the raw, and is not trusted).
2. **Reading**: `sources/call-with-<who>-YYYY-MM-DD.md`, as below. The `id` is the filename without `.md`.

```
---
id: "call-with-<who>-YYYY-MM-DD"
type: "source"
name: "Call with <who>, <date>"
kind: "interview"
evidence: "oral"
status: "captured"
raw: ["YYYY-MM-DD-<who>-<what>"]
informants: ["<person id>", "<person id>"]
date: "YYYY-MM-DD"
read: "transcript read in full"
---
```

## What it is

Who spoke, who asked, when, how it was recorded, how long. What each speaker is in a position to know: what they lived through, and what reached them from someone else (and from whom).

## Claims

One row per claim. Split a sentence that makes two claims.

| # | About | What was said | Who said it | How they know | Prompted? | Against the records | Goes to |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | person or event id | The claim in plain words, with the speaker's own words in quotes where the wording matters | informant | **saw** it, **holds** it (a paper, an object), **was told** by whom, or **guesses** | **no**: offered unasked. **yes**: the name or fact was put to them first, and by whom | **confirms** a record (which), **contradicts** one (which), **new**, or **cannot be checked** | page and fact row, with the confidence given |

How the columns set the confidence:

- Saw it or holds it, unprompted: **Family knowledge**.
- Was told it, or agrees to something put to them: **Family account**. A prompted yes is weak; say so in the row.
- A guess: record it in the notes below, not as a fact.
- Contradicts a record: both go on the page, and an entry goes in its `conflicts`.

## Reading notes

- Where the transcript or its automatic summary is wrong, and what was actually said.
- Names that were heard uncertainly, with the spellings tried.
- Dates and ages that do not fit each other or the records.
- What the speaker said they were unsure of.

## Follow-ups

What to ask next time, what paper or photograph was mentioned and who has it, which records would test each new claim. Each also goes in [Open work](../../wiki/topics/open-work.md).

## After the reading

Write each row into the wiki, reconcile, set `status` to `"ingested"`, run `python3 tools/check.py --index`, and commit with a message starting `ingest:`. The steps are in [AGENTS.md](../../AGENTS.md#ingesting-a-find).

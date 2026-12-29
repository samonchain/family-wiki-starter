---
name: ingest
description: 'Ingest a find into the family archive: a file in sources/inbox, a web page, a record image, a scan or a photograph. Use when someone drops or pastes something to file, or says "ingest", "file this", "add this source". For a conversation with a relative use the interview skill.'
---

# Ingest a find

`AGENTS.md` is the authority; this is its "Ingesting a find" section as a checklist. Do the steps in order and do not skip one. `$ARGUMENTS` names the find; with none, take everything waiting in `sources/inbox/`.

1. **Look.** Run `python3 tools/check.py` and note what is waiting: inbox files, sources captured but not ingested. Read the find in full before recording anything.
2. **Capture, raw.** Move it out of `sources/inbox/` (or save it from the web) unchanged: text to `sources/captures/YYYY-MM-DD-<what>.md` with only a frontmatter header (where from, when); images and documents to `media/files/` under a proper name, with the whole page beside any crop. Never edit a raw file afterwards. Seal: `python3 tools/check.py --seal`.
3. **Read.** Write its page in `sources/` with `evidence` (record, index, narrative, oral, finding-aid), `status: "captured"`, `raw`, how it was read, and the passages relied on. Each image gets a page in `media/` with its original address, date fetched, SHA-256 and rights.
4. **Write it into the wiki.** For every entity the source touches, add or change the fact row: value, one of the six confidences (no higher than the evidence class allows), and a link to the source page. Create pages for new people, places, events and organizations.
5. **Reconcile.** Read the pages the source touches for what it confirms, contradicts or upgrades. A disagreement becomes a `conflicts` entry on the page; a settled one is set to `resolved` with how. Update `wiki/topics/open-work.md`: tick what is settled, add what is opened. Add the search to the coverage log in `docs/research-playbook.md`, including a search that found nothing.
6. **Check and commit.** Set the source's `status` to `"ingested"`. Run `python3 tools/check.py --index` until it passes with no warning count above its baseline. One commit for the find, message starting `ingest:`.

Then report what the source established, how sure we are, what it contradicted, and what it opened.

Stopping part-way is allowed after step 2 or step 3: the check lists the find as waiting until step 6 is done.

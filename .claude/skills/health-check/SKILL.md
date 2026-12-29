---
name: health-check
description: 'Lint the family archive: run the check script, then read the wiki for contradictions, stale claims, confidences that no longer match their evidence, missing pages and gaps. Use when asked for a health check, lint or audit, or when the check script reports that ten ingests have gone by.'
---

# Health check

`AGENTS.md` ("Health check") is the authority. Two halves: the script, then the reading.

1. **The script.** `python3 tools/check.py --warnings --conflicts`. Fix every error. Note the warning counts and the open conflicts.
2. **The reading**, page by page from `wiki/index.md`, people first:
   - the same fact stated differently on two pages, or a fact that disagrees with a source read since;
   - a claim a newer source has superseded; a confidence higher than its evidence class allows, or lower than a record now supports;
   - a family account that a record in `sources/` now confirms or contradicts;
   - a person, place or organization named on several pages with no page of its own;
   - a `stub: true` page with enough known to be written up;
   - an open conflict that something already in `sources/` could settle;
   - fact rows that cite a bare link: give the source a page in `sources/` and cite that.
3. **Fix what the evidence settles.** Change the page, resolve the conflict with its `resolution`, raise or lower the confidence, and say on the row what changed it. Do not guess: what the evidence does not settle goes on the list.
4. **List the rest** in `wiki/topics/open-work.md`: searches that would fill a gap, questions for the family, records to request by post, each under the section of Open work it belongs to.
5. **Lower the ceiling.** If warning counts fell, `python3 tools/check.py --update-baseline`. Then `--index`.
6. **Commit** with a message starting `lint:`, even when the pass changed only the list. That commit is what resets the count of ingests since the last check.

Report: what was fixed, what is in conflict, what was added to open work.

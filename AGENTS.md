# AGENTS.md

This is a family wiki: everyone in the family, living and dead, what is known about each of them and how it is known, kept as plain files in Git and published as a private website for the whole family. It is a reference for any member of the family, written from no one person's point of view. Whose family it is, and who looks after the wiki (the keeper), is in [`family.json`](./family.json). While that file says `"sample": true` the repository still holds the invented family it came with: use the `setup` skill before adding anyone real. It has four layers. The bottom one is never changed; each layer above is built from the ones below it.

| Layer | Folder | What it is | Rule |
| --- | --- | --- | --- |
| Raw | `sources/captures/`, `media/files/` | What was found, as found: captured pages, call transcripts, scans, photographs, record images | Never edited. Sealed by hash, and the check fails if one changes |
| Readings | `sources/*.md`, `media/*.md` | What each raw item is and what it says: how it was read and by whom, its kind of evidence, the passages relied on | Revised as the reading improves. Corrects a raw item's errors here, never in the raw |
| Wiki | `wiki/` | What we conclude: one page per entity, each fact with its confidence and source | The source of truth. Edited freely as research improves |
| Site | `site/` | How it is shown: profiles, tree, timeline, maps, scrapbook | Generated from the layers above. Holds no facts of its own |

There is no database. The files are the database: a build step reads every page into one in-memory graph, and every view is a query over that graph.

The layering follows Andrej Karpathy's [LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) pattern: sources that are never changed, a wiki the assistant keeps current so that knowledge accumulates and is not re-derived on every question, and this file as the schema that says how. Its three operations are ingest, query and lint; each has a section below. Its two navigation files are here too: [`wiki/index.md`](./wiki/index.md) is the catalog, written by the check script, and Git history is the log, made searchable by a prefix on every commit (`ingest:`, `query:`, `lint:`, `schema:`, `site:`).

## Ingesting a find

A find moves through the layers in this order. Keeping it raw and reading it are separate steps, and may be separate sittings. It is not ingested until step 6 is done.

1. **Drop.** Anything not yet filed goes in `sources/inbox/`: a transcript, a scan, a PDF, a phone photograph, a note of what a relative said. Anyone in the family can drop things there.
2. **Capture, raw.** Move it out of the inbox unchanged: text to `sources/captures/YYYY-MM-DD-<what>.md`, images and documents to `media/files/`. Keep it whole. A call transcript keeps its small talk and its mishearings; a web page keeps its full text. Add only a frontmatter header saying where it came from and when. Then seal it: `python3 tools/check.py --seal`.
3. **Read.** Give it a page in `sources/` (and each image a page in `media/`): what it is, how it was read (in full, excerpt only, or read by the keeper), its `evidence` class, the passages relied on, and `"status": "captured"`. This is where a transcript's errors are corrected and where what was said is separated from what it means.
4. **Write it into the wiki.** Add or change the fact on every entity the source touches, each with its confidence and a link to the source's page. When the source introduces a place, event or organization worth its own page, create it.
5. **Reconcile.** Check what the source confirms, contradicts or upgrades on pages already written. Raise a confidence. Record a disagreement as a conflict (see Confidence). Tick off what it settled in [Open work](./wiki/topics/open-work.md) and add what it opened. Log the search in the playbook's coverage log, including one that found nothing.
6. **Check and commit.** Set the source's status to `"ingested"`, run `python3 tools/check.py --index` (it rewrites the index and the counts in the README's State section), then one commit for the find, its message starting `ingest:`.

A raw file that has been captured but not read, and a source that has been read but not written into the wiki, are both listed every time the check runs.

Test: would someone who opened only the site see what this source established, and how sure we are?

## Answering a question

Read [`wiki/index.md`](./wiki/index.md) first to find the pages. Answer from the wiki, citing pages, and go to the sources or the web only for what the wiki lacks. When an answer is a piece of synthesis someone would want again (a comparison, a line of reasoning about an identification, an analysis such as surname origins), file it as a page in `wiki/topics/` and link it from the people it concerns. An answer left only in chat is lost to the next session. Commit it with a message starting `query:`.

## Health check

The script does the mechanical half on every commit. `python3 tools/check.py` fails on:

- an id or a link between pages that does not resolve;
- a raw file that has changed, or one that was never sealed;
- an index, or the State section of the README, that is out of date;
- a conflict entry that is malformed;
- more warnings of any kind than the baseline in `tools/lint-baseline.json` allows.

It warns, and counts, where the wiki falls short of a rule that is newer than the page: a fact with none of the six confidences, a fact that cites no page in `sources/`, a source nothing cites, dates that cannot both be true (a death before a birth, a child older than a parent, an event outside a participant's life). The counts may fall and never rise. Lower the ceiling with `--update-baseline` whenever a batch of them is fixed.

The reading half is for what a script cannot see. Do it when asked, and whenever the check reports that ten ingests have gone by since the last one:

- two pages that state the same fact differently, or a fact that disagrees with a source read since;
- a claim a newer source has superseded, or a confidence that no longer matches its evidence;
- a family account that a record now confirms or contradicts;
- a person, place or organization named on several pages with no page of its own;
- a `stub: true` page that now has enough known to be written up;
- an open conflict that something already in `sources/` could settle;
- gaps a search could fill, added to [Open work](./wiki/topics/open-work.md).

Fix what the evidence settles; list the rest for the keeper. A health check corrects and cites; it does not take information away. A statement that is wrong is corrected, and one that is doubtful or has no source is marked so and its source put on the list, but nothing is cut from a page for being unsourced or doubtful. What the Privacy section keeps out, or someone asks to have taken down, comes out. Anything else that would be deleted is the keeper’s decision, asked first. Commit the pass with a message starting `lint:`, even when it changed nothing but the list.

## Entities

Every wiki page is one entity: a Markdown file with frontmatter (the graph) and a body (the story). Frontmatter values are written as JSON, one key per line, so any tool can read them. [docs/templates/pages.md](./docs/templates/pages.md) has a page of each type to copy, with its fields and its facts table.

| Type | Folder | Examples |
| --- | --- | --- |
| `person` | `wiki/people/` | Anyone in the family: an ancestor, a living relative, a child, someone who married in |
| `family` | `wiki/families/` | Each side of the family as a whole (`kind: side`; one or two of them, named in `family.json`), and each family line that joined them (`kind: line`) |
| `place` | `wiki/places/` | A town, a parish, a farm, a cemetery |
| `event` | `wiki/events/` | A wedding, a capture, a move |
| `organization` | `wiki/organizations/` | A firm, school, church or club |
| `topic` | `wiki/topics/` | Surname origins; an open question |
| `source` | `sources/` | A book, an obituary, a newspaper issue, an interview |
| `media` | `media/` | A photograph, clipping, gravestone or document image, with its files in `media/files/` |

- `id` is the filename without `.md`, lowercase kebab-case, never reused. Links between entities are ids.
- A person's `parents` are `{"id", "kind", "basis"}` with `kind` `birth` or `adoptive`. Children and siblings are derived, never stored. `spouses` lists the ids of the people they married, and each of the two pages lists the other.
- A person's `portrait` is the id of the media page to show first as their profile picture: a `portrait` or `group` page that lists them in its `people`. Without one, the oldest portrait leads, and with neither the profile says “No photograph yet”: a gravestone, a document or a signature never stands in for a picture of someone. The profile's picture opens every portrait and group photograph of them in a viewer.
- A person's `generation` is a layer of the tree, used only to group people of one generation together; lower is younger. Any whole number will do to start from: give the youngest adults 1, their parents 2, and so on up; a generation below the youngest takes the next number down, 0 and then -1. It is never shown as a count from anyone. `side` is the id of one of the sides in `family.json`, or `both` for the couple who join the two, their descendants and those who marry them. A wiki of one family has one side, and everyone is of it. `sibling_order` gives a child's place among brothers and sisters when the birth dates that would order them are not recorded.
- Dates are ISO and only as precise as the evidence: `1894-11-15`, `1837`, never a guessed day.
- An event carries `date`, `place`, `participants`, `confidence` and `sources`. That is what timelines and maps are drawn from, so anything with a date and a place worth showing becomes an event.
- A family page carries `kind` (`side` or `line`), `side`, `surname`, a one-line `summary`, `people` (its members by birth or marriage, eldest first), `places`, `sources` and, on a side page, `families` (the lines that joined it). A profile lists the families it belongs to by finding itself in these lists; a person page stores no family field. A family page tells the family’s story across its generations: where it came from, where it went and why, what its people did, and how it joined the rest of the family.
- A place page says what the place is; who was born, died and was buried there and what happened there are derived from the people and events that point at it. Living somewhere has no field: it goes in a “Lived” row in the person’s facts and in their story, linked to the place, and a dated move becomes an event. A cemetery where the family is buried is a place with a page of its own, in `wiki/places/`: `kind: "cemetery"`, `within` the id of the town it lies in, and a body that says whose lots and stones are there and how they were read. A person’s `buried` gives the town as `place` and the cemetery’s id as `cemetery`; a burying place with no page (a family lot on a farm, a ground not yet identified) stays as words in `cemetery`.
- A husband or wife gets a page when they married someone in the direct line: an ancestor, or a descendant of the couple who join the two families. The husband or wife of a brother, sister or cousin of the line is named on that person’s page and gets no page of their own, for now. Pages already written stay.
- A media page gives its `kind`, the `people` in it and the `source` page it came from. On a `portrait` or `group` page `people` is only those the picture shows, since the site uses it as their likeness; relatives a caption or article merely names are linked in the text. The kind says what the item is, and the scrapbook is arranged by it:
  - photographs: `portrait` (one person), `group`, `place` (a house, a town, a view);
  - `gravestone`;
  - `newspaper`: anything printed as news in a newspaper or periodical: articles, obituaries and death notices, wedding, engagement and birth notices, society and trade-press items, alumni-magazine class notes;
  - records: `vital-record` (a register, certificate or printed transcript of a birth, baptism, marriage, divorce, death or burial, a family Bible's record), `census`, `military` (draft cards, service records, rosters, honor rolls), `travel` (passport applications, passenger lists);
  - in print: `directory` (city directories, social registers, Who's Who, membership lists, callbooks), `school` (yearbooks, class books and reports, college registers, alumni directories), `book` (genealogies, local and institutional histories, biographical compendia, reports, patents);
  - `letter`: letters, diaries, journals and papers written by a family member.
  When an item fits two, take the more specific: travel, military, census, vital-record, school, directory, newspaper, book, letter.
- `stub: true` marks a page that exists so links resolve; it still needs its facts table.
- A source page carries `evidence`, `status` (`captured` or `ingested`), `raw` (the ids of the captures it reads) and, for oral history, `informants` (the people who spoke).
- Any page may carry `conflicts`, a list of disagreements between sources about that entity (see Confidence).

## Voice

The wiki is written for any member of the family to read, so it is written from nobody's seat.

- Name people. Say who someone was in their own right, then how they connect to the people nearest them: "son of John and Ada Moss", "birth father of Ruth Reed". Never "Ann's great-grandfather", "Grandad", "Mom", "my".
- A family nickname is a fact about the person, not the narrator's voice. It goes once, on that person's page, in a row "Known in the family as" ("“Grandad” to his grandchildren", Family knowledge). It does not go in `aliases`, which the site prints beside the name, and it is not used anywhere else.
- A quotation keeps its words. What a relative said in a call or a paper printed stays as said, kin words and all.
- The keeper appears under their own name in two ways: as a member of the family, on their page and in their relatives' rows, and as the person doing the research ("read by Ann"). Both are fine. What is not is measuring anyone else from them.
- The rules are followed, not narrated. How the wiki is built (what gets a page, how the living are written, what is told) is set out in this file, and the pages simply follow it. No page, on the wiki or the site, says who decided a rule or when; that is in Git history.
- The site says how people are related to each other, never to the reader: parents, marriages, children, brothers and sisters, on each page.
- The living are written up from what they, or the family, have given: their name, their place in the tree, and what they are glad to have there. A living adult is not looked up in records or on the open web unless they have said they do not mind. A living child’s page holds a name, a year of birth and parents, and nothing else. A family that agrees otherwise changes this line.

## Stories

Every profile opens with a story, and so does every family page. On a profile it is everything between the title and the first `##` heading, and the site shows it above the life in order.

- **The opening line** says who the person was in their own right and how they connect to the people nearest them, as the Voice rules say.
- **Then the life, in a few short paragraphs:** where they came from, what they did, whom they married, where they lived and why they moved, what happened to them, how it ended. Tell it in order, as a life, not as a list of dates. Keep the details that make someone a person: what they said or wrote, how someone described them, what they made, what went wrong.
- **Keep it concise.** No fluff: no “a devoted mother”, no “little is known”, no feelings, motives or character the sources do not give. A person with three facts gets three sentences.
- **Nothing in the story is new.** Every statement in it is already in the page’s facts or notes, or on a linked page, with its source. Doubt is said in words (“by the family’s account”, “probably”, “a record names a … who may be him”), and a disagreement is mentioned, not settled, in the story.
- **The living** get a story too, written the same way from what their page holds.
- **When a source changes a fact, change the story too.**

**The summary.** Every profile also carries a `summary` in its frontmatter: a short overview of the life, shown at the head of the profile beside the portrait, with the whole story below the family tree.
- **Length:** three to five sentences, about 60 to 120 words. A life known from a few facts gets one or two sentences.
- **What it says:** who they were and the shape of their life, meaning where they lived, what they did and the turning points, and the one or two things that make them worth knowing. The kin list is left to the story's opening line and the family tree beside it; name a relative only where the life turns on them.
- **Form:** plain text, no links or Markdown.
- **The rules of the story apply:** nothing that is not on the page, doubt said in words, no fluff.
- **The living** get a summary like anyone else.

## Kinds of evidence

Every source page says what kind of evidence it is. The kind sets how far a fact resting on it alone can go.

| `evidence` | What it is | On its own, at most |
| --- | --- | --- |
| `record` | Made at or near the event by someone whose business was to record it: a census sheet, a marriage register, a certificate, a gravestone, a directory, a notice in that week's newspaper. Read on the image or the original | Verified |
| `index` | An index entry, abstract, transcription or database row for a record not itself seen | High. Say that only the index was read |
| `narrative` | An account written afterwards: an obituary, a county history, a printed genealogy, a Who's Who entry | Verified for what it states outright; weaker the further its author stood from the event |
| `oral` | Told by a living person from memory: a call, a conversation, a letter of recollections | Family knowledge for what the speaker saw or holds; Family account for what they were told |
| `finding-aid` | Compiled by volunteers: Find a Grave memorials, Geni, online trees | High at best, until the record it points to is read |

A page that covers several items (a set of census sheets and index entries) lists every kind that applies, and says in its text which item is which.

**Oral history** is a source like any other, with three rules of its own:

- Keep the raw whole. The transcript or recording is captured as received, with its small talk and its mishearings. Trimming and correcting happen in the reading, never in the raw.
- Read it claim by claim, following [the template](./docs/templates/oral-history.md): what was said, who said it, whether they saw it or were told it, whether the name or fact was offered to them first, and how it sits against the records.
- A claim that a record later confirms keeps its family citation and gains the record's. One that a record contradicts becomes a conflict; it is not deleted.
- An official record outweighs memory. When a certificate, register or other official record, read on the image, disagrees with an oral account, the record’s is the fact on the page and the conflict is resolved for it; the account stays in its own row as what the family remembers, with who said it.

## Confidence

Every fact carries one of these, and its source.

- **Verified**: a record or biography states it outright, read in full.
- **High**: one reliable source, or a printed family genealogy whose dates and places fit. Also a record seen only as a search excerpt; say so.
- **Low**: a name, place or era match only.
- **Family knowledge**: known first-hand by living family.
- **Family account**: oral history told from memory, not yet checked against a record. A lead to verify.
- **Inference**: reasoned from other facts. Say from which.

When sources disagree, record both; do not average them. Say so in the facts row, and add an entry to the page's `conflicts` so the disagreement can be listed, tracked and closed:

```
conflicts: [{"fact": "birthplace", "claims": [{"value": "Ashby", "source": "<source id>", "detail": "his obituary"}, {"value": "Millbrook", "source": "<source id>", "detail": "the census of 1900, read on the image"}], "status": "open", "note": "what would settle it"}]
```

Each claim names a page in `sources/` (or, for a source with no page yet, a `cite` in words). When evidence settles it, set `"status": "resolved"` and say how in `resolution`; keep the entry. `python3 tools/check.py --conflicts` lists the open ones.

## Research rules

- Read every source page in full before recording anything from it. A search excerpt is a pointer, not a source.
- Volunteer sites (Find a Grave, Geni, online trees) are finding aids. What they type is High at best until a stone, a record or an obituary is read.
- Cite a source by its page in `sources/`, not by a bare link, and say there how much was read and how.
- Follow [docs/research-playbook.md](./docs/research-playbook.md) for each person: the order of the sweep, how each kind of source is reached, and how files are saved. Update its coverage log, including searches that found nothing.
- Save every photograph of a relative that turns up, with the largest copy available and the whole page beside any crop. Give it a `media/` page: who, when, where, occasion, photographer, where printed, how obtained, file quality, what is still unknown.
- Keep the evidence as well as the reading. For the passage a fact rests on (a book page, a newspaper column, a census line, a gravestone), save a crop and the whole page as images, with a `media/` page. Record each file's original address, the date fetched, its SHA-256 and who holds the rights. Never recompress or edit an original.
- A photograph posted by someone outside the family is theirs: private use here, never published without asking.
- Identify people in photographs from a caption, the source page or family, never from a face.
- When a page will not open (a login, a paywall, a bot block), find another way to the information: the keeper's own signed-in browser (the Claude in Chrome extension can read there), another copy of the same source, a library or archive mirror. A CAPTCHA or human-check box is the keeper's to click. If the page still cannot be read, flag it every time: name it in the reply with its exact link and what to look for, and add it to the table in the playbook. What the keeper reads there is recorded as a source, marked as read by them.
- Short pages that may vanish (obituaries, funeral-home pages, memorial pages) are captured whole under `sources/captures/`. So is every conversation with a relative about the family. Anything obtained by post, by hand or from family is scanned whole, front and back. Stable scans of whole books and newspaper issues are not copied: cite link, page and quotation, and keep only the images of the passages used.
- Move each download into `media/files/` under its proper name; leave none behind in a downloads folder.

## Privacy

This is a private family wiki, written by the family for the family. **The repository must be private**, and the site is behind a password that only the family holds. Before the first real relative is added, check that the repository is private (`gh repo view --json visibility`); if it is public, stop and say so.

- Nothing here goes to a public repository or a public site unless the keeper asks for that specific thing. People with `living: true` never appear on a public page.
- Never record, for anyone living: government or account numbers, a home address, a telephone number, or a full date of birth together with a mother’s maiden name in anything that leaves the wiki.
- What touches a living person closely (an adoption, a paternity, a divorce, an illness) is written only once those it concerns know of it and agree to its being here. Until then it is a note to the keeper, not a page.
- A relative who asks for something about themselves to be taken down has it taken down: from the pages, from the reading of its source, and, when a raw file is the thing, by deleting that file and running `python3 tools/check.py --forget <path>`. This is the one time a raw file goes. Deploy the site again afterwards. Git history still holds what was removed, for anyone who can open the repository; tell the relative so. Clearing history too means rewriting it (`git filter-repo`) and forcing a push, which the hook refuses, so it is the keeper’s to decide and do.

## Working here

- Commit small, coherent slices, one find to a commit. Start each message with what the commit is: `ingest:`, `query:`, `lint:`, `schema:` (this file, the playbook, the check script) or `site:`.
- `python3 tools/check.py` runs before every commit, through the hook in `.githooks/`. Turn the hooks on once in each clone: `git config core.hooksPath .githooks`. The script checks that every id and link resolves, that no raw file has changed, that the index and the README's State section are current and that no kind of warning has grown; see Health check.
- Never force a push to `main`, and never skip its hook. Work may be going on in more than one place, so `git fetch origin` comes first, always. The pre-push hook refuses a push to `main` that would delete it, drop commits already there, leave uncommitted files behind, or fail the check. The hook guards only where it is turned on.
- A session that works in a worktree commits to its own branch. Before it ends it rebases onto `origin/main`, runs the check, and tells the keeper the branch is ready; on their word it fast-forwards `main` and pushes. Work is not left on a branch between sessions.
- [Open work](./wiki/topics/open-work.md) is the one list of what is still to do. The README and the playbook point to it and keep no lists of their own. It is arranged by what a task is, so that anyone can find something to do: first what anyone in the family can do (questions to answer, records to request by post, relatives to get in touch with, pages to open by hand, photographs to find), then the research by family line, each section titled with its side (“Moss side: the mill”), then the upkeep of the wiki and the site. A new task goes into the section it belongs to; a section is never opened for a session, a sweep or a date. Under “Questions for the family” each person has one heading (“For Ann”), and a question for two people is listed under both. The site’s How to help page (`/help`) is the family’s way into the list: it shows the family’s sections, with only what is still open and each person’s questions folded under their name, and indexes the rest by family.
- `family.json` holds everything about the site that is particular to this family: its name, the two sides and their family pages, the couple who join them, who keeps the wiki and their address, and, if you want them, a line about its places and the regions its maps show:

  ```
  {
    "title": "The Moss & Reed family", "name": "Moss & Reed", "short_name": "Moss & Reed",
    "sides": [{"id": "moss", "label": "Moss", "page": "moss-family"}, {"id": "reed", "label": "Reed", "page": "reed-family"}],
    "join": ["john-moss", "ruth-reed-moss"],
    "keeper": {"name": "Ann", "pronoun": "she", "email": "ann@example.com"},
    "places_line": "From Ashby to Millbrook and back.",
    "contribute_note": "A line under the call to contribute.",
    "regions": [{"id": "england", "label": "The north of England", "short": "England", "west": -4, "east": 0.5, "south": 53, "north": 55.5}]
  }
  ```

  `join` is empty or names two people. The last three may be left out; without `regions` the maps are worked out from the places. No code, style or comment in `site/` or `tools/` names a member of the family; `site/src/lib/family.ts` reads the file and checks it.
- The site is an Astro project in `site/` that reads `wiki/`, `sources/` and `media/` directly; `site/src/content.config.ts` holds the field schema for each page type, and `site/src/lib/graph.ts` is the one place that loads the graph. In `site/`: `npm install`, then `npm run dev` to view it locally or `npm run build` to check that every page still builds. Astro needs Node 22.23.4 or later; the version the site is built with is written in `site/.node-version` and `site/package.json`; change both together. Cloudflare can build and deploy it from `main` on every push (Workers Builds, settings in `site/wrangler.jsonc`; [how](./docs/deploy.md)), behind a password gate: the Worker in `site/worker/gate.js` runs before every file and serves nothing without the family password. The password is the secret `SITE_PASSWORD`, set on the Worker and never written in the repository. A relative types it once, or opens a link that carries it (`/?key=…`), and that device keeps a cookie for 400 days; changing the password signs every device out. `npm run dev` has no gate, so it is for the computer it runs on only. Never deploy the site anywhere without that gate, and never turn the gate off.
- The operations are packaged as skills in `.claude/skills/`: `setup` (once, to turn the sample into your family's wiki), `research` (looking for what is missing, by the playbook, and handing each find on), `ingest`, `interview` (ingest for a conversation with a relative) and `health-check`. They are the steps above, in order; this file is the authority.

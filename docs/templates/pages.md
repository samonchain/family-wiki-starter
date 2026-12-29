# Templates: a page of each type

Copy one, fill it in, and leave out the lines you know nothing for. The filename is the `id` with `.md`. Values are JSON, one key to a line. Fields marked *needed* stop the check when they are missing; the rest may wait. [AGENTS.md](../../AGENTS.md#entities) says what each means.

**Ids.** A person is `first-last`; a woman who married is `first-maiden-married`, and her name is written `Ruth (Reed) Moss`. Add a year or a place when two people would share an id. A town is `town-state` or `town-country`. An event is `YYYY-MM-DD-what-happened`, with as much of the date as is known.

**Links in the text** are ordinary relative ones: `[Ruth](../people/ruth-reed-moss.md)`, `[the call](../../sources/call-with-ann-moss-2025-03-09.md)`.

## Person, in `wiki/people/`

Needed: `id`, `type`, `name`, `generation`, `side`.

```
---
id: "ruth-reed-moss"
type: "person"
name: "Ruth (Reed) Moss"
aliases: ["Ruthie Reed"]
sex: "f"
generation: 2
side: "both"
born: {"date": "1924-09", "place": "millbrook-england"}
died: {"date": "2011-01-23", "place": "ashby-england"}
buried: {"place": "ashby-england", "cemetery": "st-anne-ashby"}
parents: [{"id": "thomas-reed", "kind": "birth"}, {"id": "edith-hale-reed", "kind": "birth"}]
spouses: ["john-moss"]
summary: "One to five plain sentences: who she was and the shape of her life."
---

# Ruth (Reed) Moss

Ruth Reed, elder daughter of [Thomas](thomas-reed.md) and [Edith Reed](edith-hale-reed.md), married [John Moss](john-moss.md) in 1948.

Then the life, in order, in a few short paragraphs.

## Facts

| Fact | What we know | Confidence | Source |
| --- | --- | --- | --- |
| Born | September 1924, Millbrook | Family knowledge | [Call with Ann Moss](../../sources/call-with-ann-moss-2025-03-09.md) |
| Lived | [Millbrook](../places/millbrook-england.md), then [Ashby](../places/ashby-england.md) from 1948 | Family knowledge | [Call with Ann Moss](../../sources/call-with-ann-moss-2025-03-09.md) |
| Buried | Not found |  |  |

## Notes

## Still to find
```

- The facts table must have those four columns, in that order: the check and the site both read it. A row that says “Not found” leaves its last two cells empty.
- A date that is only about right takes `"circa": true` beside it: `{"date": "1920", "circa": true}`.
- Someone living has `living: true` and no `died`.
- `parents` with `"kind": "adoptive"` for those who adopted them; both kinds may be listed. Two people married to each other each list the other in `spouses`.

## Event, in `wiki/events/`

Needed: `id`, `type`, `name`, `kind`, `date`, `confidence`. An event with no date at all is a row in someone's facts instead.

```
---
id: "1948-06-12-wedding-john-moss-ruth-reed"
type: "event"
name: "Marriage of John Moss and Ruth Reed"
kind: "marriage"
date: "1948-06-12"
place: "millbrook-england"
participants: ["john-moss", "ruth-reed-moss"]
confidence: "Verified"
sources: ["millbrook-gazette-wedding-1948"]
---

# Marriage of John Moss and Ruth Reed

What happened, with its source.
```

`kind` is one word: `marriage` for every wedding, since the site looks for it; otherwise `move`, `birth`, `death`, `service`, `work`, or whatever says it best.

## Place, in `wiki/places/`

Needed: `id`, `type`, `name`. The name ends with the state or country, which is how places are grouped. With no `coordinates` a place is left off the maps.

```
---
id: "ashby-england"
type: "place"
name: "Ashby, England"
coordinates: {"lat": 53.7, "lon": -1.6}
---

# Ashby, England

What the place is, and which of the family lived there and when.
```

A cemetery adds `kind: "cemetery"` and `within: "ashby-england"`.

## Family, in `wiki/families/`

Needed: `id`, `type`, `name`, `kind`, `side`.

```
---
id: "hale-family"
type: "family"
name: "The Hales"
kind: "line"
side: "reed"
surname: "Hale"
summary: "One line: who they were, where and when."
people: ["samuel-hale", "edith-hale-reed"]
places: ["millbrook-england"]
sources: ["census-1901-millbrook"]
---

# The Hales

Their story, across the generations.
```

A page for a whole side has `kind: "side"`, and `families`, the ids of the lines that joined it. Someone of both sides is listed on both side pages.

## Organization, in `wiki/organizations/`

```
---
id: "moss-mill"
type: "organization"
name: "Moss Mill"
kind: "mill"
place: "ashby-england"
people: [{"id": "john-moss", "role": "Owner", "when": "1950–1986"}]
sources: ["call-with-ann-moss-2025-03-09"]
---
```

## Topic, in `wiki/topics/`

`status` says in a few words where the question stands. One that starts with `open:` is listed on the site as still open.

```
---
id: "when-was-thomas-reed-born"
type: "topic"
name: "When was Thomas Reed born?"
status: "open: the parish register would settle it"
---
```

## Source, in `sources/`

```
---
id: "census-1901-millbrook"
type: "source"
name: "Census of 1901, Millbrook"
kind: "census"
evidence: "record"
status: "ingested"
date: "1901"
read: "the sheet, on its image"
accessed: "2025-03-16"
raw: ["2025-03-16-census-1901-millbrook"]
---

# Census of 1901, Millbrook

What it is, where it is, how much was read, and the passages relied on.
```

`raw` lists the captures it reads, by filename without `.md`; leave it out when there is none. A conversation with a relative has [a form of its own](./oral-history.md).

A capture, in `sources/captures/`, is the raw text under a short header of plain `key: value` lines:

```
---
source_type: web_page
title: "Obituary of Thomas Reed"
url: "https://…"
captured_at: 2025-03-16
---
```

## Media, in `media/`, with its files in `media/files/`

Needed: `id`, `type`, `name`, and a `kind` from [the list](../../AGENTS.md#entities).

```
---
id: "1947-ruth-reed"
type: "media"
name: "Ruth Reed, 1947"
date: "1947"
kind: "portrait"
people: ["ruth-reed-moss"]
source: "call-with-ann-moss-2025-03-09"
files: ["1947-ruth-reed.jpg"]
---

# Ruth Reed, 1947

![Ruth Reed at the mill gate](./files/1947-ruth-reed.jpg)

| | |
| --- | --- |
| What | Ruth Reed at the mill gate, the year before she married |
| Obtained | From Ann Moss's album; photographed 9 March 2025 |
| Files | JPEG, SHA-256 `…` |
| Rights | The family's |
| Not known | Who took it |
```

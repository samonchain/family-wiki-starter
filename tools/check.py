#!/usr/bin/env python3
"""Load every entity into one graph and lint it.

    python3 tools/check.py                    # errors, and warning counts against the baseline
    python3 tools/check.py --warnings         # list every warning
    python3 tools/check.py --conflicts        # list the open conflicts
    python3 tools/check.py --seal             # add new raw files to the manifest
    python3 tools/check.py --reseal PATH ...  # accept a changed raw file; say why in the commit
    python3 tools/check.py --forget PATH ...  # drop a deleted raw file from the manifest, when it was taken down on request
    python3 tools/check.py --index            # rewrite wiki/index.md and the State section of README.md
    python3 tools/check.py --update-baseline  # record today's warning counts as the ceiling
    python3 tools/check.py --graph            # also write build/graph.json (nodes and typed edges)

Errors stop a commit. Warnings are debts from before a rule existed: their counts may fall
but never rise above tools/lint-baseline.json.
"""
import glob, hashlib, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOLDERS = ["wiki/people", "wiki/families", "wiki/places", "wiki/events", "wiki/organizations", "wiki/topics", "sources", "sources/captures", "media"]
RAW = ["sources/captures/*.md", "media/files/*"]
MANIFEST = "sources/raw-manifest.json"
BASELINE = "tools/lint-baseline.json"
INDEX = "wiki/index.md"
README = "README.md"
FAMILY = "family.json"  # whose wiki this is: its sides, the couple who join them, who keeps it
# The README's State section lies between these two lines, and --index writes it.
STATE_START = "<!-- state: written by `python3 tools/check.py --index`; do not edit by hand -->"
STATE_END = "<!-- /state -->"

CONFIDENCE = ("verified", "high", "low", "family knowledge", "family account", "inference")
EVIDENCE = ("record", "index", "narrative", "oral", "finding-aid")
SOURCE_STATUS = ("captured", "ingested")
CONFLICT_STATUS = ("open", "resolved")


# What a media page can be; the scrapbook is arranged by these (AGENTS.md, Entities).
MEDIA_KINDS = {"portrait", "group", "place", "gravestone", "newspaper", "vital-record", "census", "military", "travel", "directory", "school", "book", "letter"}

def frontmatter(path):
    lines = open(path).read().split("\n")
    if not lines or lines[0] != "---":
        return None
    fm = {}
    for line in lines[1:]:
        if line == "---":
            return fm
        key, _, value = line.partition(": ")
        try:
            fm[key] = json.loads(value)
        except ValueError:
            fm[key] = value  # captured pages keep their original plain YAML
    return None


def body(path):
    text = open(path).read()
    if text.startswith("---\n"):
        end = text.find("\n---\n", 4)
        if end > 0:
            return text[end + 5:]
    return text


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def year(d):
    m = re.match(r"(\d{4})", (d or {}).get("date", "") if isinstance(d, dict) else (d or ""))
    return int(m.group(1)) if m else None


def summary(path, limit=150):
    """The first paragraph under the title, as plain text."""
    out = []
    for line in body(path).split("\n"):
        line = line.strip()
        if not line or line.startswith(("#", "|", "!", ">", "-", "*")) and not line.startswith("**"):
            if out:
                break
            continue
        out.append(line)
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", " ".join(out)).replace("**", "").replace("*", "")
    return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0] + "…"


def stop(errors):
    """Pages too malformed to follow the links between: say so, and look no further."""
    for e in errors:
        print("ERROR", e)
    sys.exit(1)


def main():
    args = sys.argv[1:]
    nodes, errors, warnings = {}, [], {}

    def warn(kind, msg):
        warnings.setdefault(kind, []).append(msg)

    # ---- load -----------------------------------------------------------------------
    for folder in FOLDERS:
        for path in sorted(glob.glob(os.path.join(ROOT, folder, "*.md"))):
            name = os.path.basename(path)[:-3]
            if name == "README":
                continue
            fm = frontmatter(path) or {}
            rel = os.path.relpath(path, ROOT)
            if folder == "sources/captures":
                fm = {"id": name, "type": "source", "name": name, "capture": True}
                # A capture's header is plain "key: value" lines, which the site reads as YAML.
                with open(path, encoding="utf-8") as f:
                    head = f.read().split("\n---", 1)[0].split("\n")[1:]
                for n, line in enumerate(head, start=2):
                    key, sep, val = line.partition(": ")
                    if sep and val[:1] not in "\"'[{" and (": " in val or " #" in val or val.endswith(":")):
                        errors.append(f"{rel}:{n}: the header value for {key!r} holds a colon followed by a space, "
                                      "which the site cannot read; reword it")
            if fm.get("id") != name:
                errors.append(f"{rel}: id {fm.get('id')!r} does not match the filename")
                continue
            if name in nodes:
                errors.append(f"{rel}: id already used by {nodes[name]['_path']}")
            fm["_path"] = rel
            nodes[name] = fm

    # ---- family.json ------------------------------------------------------------------
    family = json.load(open(os.path.join(ROOT, FAMILY), encoding="utf-8"))
    sides = family["sides"]
    for s in sides:
        if nodes.get(s["page"], {}).get("kind") != "side":
            errors.append(f"{FAMILY}: the {s['label']} side names {s['page']!r}, which is not a family page of kind side")
    for p in family.get("join", []):
        if nodes.get(p, {}).get("type") != "person":
            errors.append(f"{FAMILY}: join names {p!r}, which is not a person")
    for n in nodes.values():
        if n.get("type") in ("person", "family") and n.get("side") not in [s["id"] for s in sides] + ["both"]:
            errors.append(f"{n['_path']}: side {n.get('side')!r} is not one of the sides in {FAMILY}, or both")

    # ---- what the site needs --------------------------------------------------------------
    # The fields site/src/content.config.ts asks for: a page without them passes no build, so it passes no commit.
    text, number, words = (str, "words in quotes"), ((int, float), "a number"), (list, "a list")
    needs = {"person": {"generation": number}, "event": {"kind": text, "date": text, "confidence": text}, "family": {"kind": text}}
    lists = ("aliases", "participants", "sources", "people", "places", "families", "files", "spouses")
    sound = len(errors)
    for n in nodes.values():
        if n.get("capture"):
            continue
        for key, (kind, what) in {"type": text, "name": text, **needs.get(n.get("type"), {})}.items():
            if not isinstance(n.get(key), kind) or isinstance(n.get(key), bool):
                errors.append(f"{n['_path']}: needs {key!r}, {what}")
        for key in lists:
            if key in n and not isinstance(n[key], words[0]):
                errors.append(f"{n['_path']}: {key!r} must be {words[1]}")
        for key in ("born", "died", "buried"):
            if key in n and not (isinstance(n[key], dict) and all(isinstance(n[key].get(k, ""), str) for k in ("date", "place", "cemetery"))):
                errors.append(f"{n['_path']}: {key!r} must look like {{\"date\": \"1894-11-15\", \"place\": \"<place id>\"}}")
        at = n.get("coordinates")
        if at is not None and not (isinstance(at, dict) and all(isinstance(at.get(k), number[0]) for k in ("lat", "lon"))):
            errors.append(f"{n['_path']}: 'coordinates' must look like {{\"lat\": 53.8, \"lon\": -1.55}}")
    if len(errors) > sound:
        stop(errors)

    # ---- frontmatter links ------------------------------------------------------------
    edges, inbound = [], {}

    def link(src, dst, kind, **extra):
        if dst not in nodes:
            errors.append(f"{nodes[src]['_path']}: {kind} points to missing id {dst!r}")
        edges.append({"from": src, "to": dst, "kind": kind, **extra})
        inbound[dst] = inbound.get(dst, 0) + 1

    for nid, n in nodes.items():
        for p in n.get("parents", []):
            link(nid, p["id"], "parent", parent_kind=p.get("kind", "birth"))
        for s in n.get("spouses", []):
            link(nid, s, "spouse")
            if s in nodes and nid not in nodes[s].get("spouses", []):
                errors.append(f"{n['_path']}: spouse {s!r} does not list {nid!r} back")
        if n.get("type") == "person" and n.get("portrait"):
            link(nid, n["portrait"], "portrait")
            m = nodes.get(n["portrait"])
            if m and (m.get("type") != "media" or nid not in m.get("people", []) or m.get("kind") not in ("portrait", "group")):
                errors.append(f"{n['_path']}: portrait {n['portrait']!r} must be a portrait or group media page that lists {nid!r} in its people")
        for key in ("born", "died", "buried"):
            place = (n.get(key) or {}).get("place")
            if place:
                link(nid, place, key)
        # A cemetery with a page of its own is named by its id; one with none stays as words.
        cemetery = (n.get("buried") or {}).get("cemetery")
        if cemetery and (cemetery in nodes or re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)+", cemetery)):
            link(nid, cemetery, "buried")
            if cemetery in nodes and nodes[cemetery].get("kind") != "cemetery":
                errors.append(f"{n['_path']}: buried.cemetery {cemetery!r} must be a place page of kind cemetery")
        if n.get("type") == "place" and n.get("within"):
            link(nid, n["within"], "within")
        if n.get("type") != "person" and n.get("place"):
            link(nid, n["place"], "at")
        for p in n.get("participants", []):
            link(nid, p, "participant")
        for p in n.get("people", []):
            link(nid, p["id"] if isinstance(p, dict) else p, "about")
        for s in n.get("sources", []):
            link(nid, s, "source")
        if n.get("type") == "family":
            for pl in n.get("places", []):
                link(nid, pl, "family-place")
            for fam in n.get("families", []):
                link(nid, fam, "family")
        if n.get("type") == "media" and n.get("kind") not in MEDIA_KINDS:
            errors.append(f"{n['_path']}: media kind {n.get('kind')!r} is not one of {', '.join(sorted(MEDIA_KINDS))}")
        if n.get("type") == "media" and n.get("source"):
            link(nid, n["source"], "from")
        for r in n.get("raw", []):
            link(nid, r, "reading-of")
        for p in n.get("informants", []):
            link(nid, p, "informant")
        for f in n.get("files", []):
            if not os.path.exists(os.path.join(ROOT, "media/files", f)):
                errors.append(f"{n['_path']}: missing file media/files/{f}")

    # ---- links in the text ------------------------------------------------------------
    by_path = {n["_path"]: nid for nid, n in nodes.items()}
    for nid, n in nodes.items():
        here = os.path.dirname(n["_path"])
        for m in re.finditer(r"\]\((\.{1,2}/[^)#\s]+)(#[^)]*)?\)", open(os.path.join(ROOT, n["_path"])).read()):
            target = os.path.normpath(os.path.join(here, m.group(1)))
            if not os.path.exists(os.path.join(ROOT, target)):
                errors.append(f"{n['_path']}: link to missing file {m.group(1)}")
            elif target in by_path and by_path[target] != nid:
                inbound[by_path[target]] = inbound.get(by_path[target], 0) + 1

    # ---- raw files are sealed ---------------------------------------------------------
    manifest_path = os.path.join(ROOT, MANIFEST)
    manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
    raw = sorted(os.path.relpath(p, ROOT) for pat in RAW for p in glob.glob(os.path.join(ROOT, pat)) if os.path.isfile(p))
    reseal = set()
    if "--reseal" in args:
        reseal = {os.path.relpath(os.path.abspath(a), ROOT) for a in args[args.index("--reseal") + 1:] if not a.startswith("--")}
    changed_manifest = False
    for rel in raw:
        digest = sha256(os.path.join(ROOT, rel))
        if rel not in manifest:
            if "--seal" in args:
                manifest[rel], changed_manifest = digest, True
            else:
                errors.append(f"{rel}: raw file not sealed; run tools/check.py --seal")
        elif manifest[rel] != digest:
            if rel in reseal:
                manifest[rel], changed_manifest = digest, True
            else:
                errors.append(f"{rel}: raw file changed since it was sealed. Raw files are never edited; restore it, or --reseal it and say why in the commit")
    # A raw file taken down at someone's asking is deleted first, then forgotten here by name.
    forget = {os.path.relpath(os.path.abspath(a), ROOT) for a in args[args.index("--forget") + 1:] if not a.startswith("--")} if "--forget" in args else set()
    for rel in sorted(set(manifest) - set(raw)):
        if rel in forget:
            del manifest[rel]
            changed_manifest = True
        else:
            errors.append(f"{rel}: sealed raw file is missing")
    if changed_manifest:
        json.dump(dict(sorted(manifest.items())), open(manifest_path, "w"), indent=1)
        open(manifest_path, "a").write("\n")
        print(f"sealed: {MANIFEST} now lists {len(manifest)} raw files")

    # ---- sources: evidence class and ingest state -------------------------------------
    waiting = sorted(f for f in os.listdir(os.path.join(ROOT, "sources/inbox")) if f != "README.md" and not f.startswith(".")) if os.path.isdir(os.path.join(ROOT, "sources/inbox")) else []
    captured = []
    for nid, n in nodes.items():
        if n.get("type") != "source":
            continue
        if n.get("capture"):
            if not inbound.get(nid):
                warn("raw capture nothing reads or cites", n["_path"])
            continue
        ev = n.get("evidence")
        for e in ([ev] if isinstance(ev, str) else ev or []):
            if e not in EVIDENCE:
                errors.append(f"{n['_path']}: evidence {e!r} is not one of {', '.join(EVIDENCE)}")
        if not ev:
            warn("source page without an evidence class", n["_path"])
        st = n.get("status")
        if st is None:
            warn("source page without an ingest status", n["_path"])
        elif st not in SOURCE_STATUS:
            errors.append(f"{n['_path']}: status {st!r} is not one of {', '.join(SOURCE_STATUS)}")
        elif st == "captured":
            captured.append(n["_path"])
        elif not inbound.get(nid):
            warn("ingested source no page cites", n["_path"])

    # ---- facts tables -------------------------------------------------------------------
    gaps = 0
    for nid, n in nodes.items():
        if not n["_path"].startswith("wiki/"):
            continue
        in_table = False
        for line in body(os.path.join(ROOT, n["_path"])).split("\n"):
            if line.startswith("| Fact |"):
                in_table = True
                continue
            if not line.startswith("|"):
                in_table = False
                continue
            if not in_table or line.startswith("| ---"):
                continue
            cells = [c.strip() for c in line.strip().strip("|").split(" | ")]
            if len(cells) != 4:
                warn("facts row that is not four cells", f"{n['_path']}: {cells[0]}")
                continue
            fact, value, conf, src = cells
            if value.lower().startswith("not found") and not conf:
                gaps += 1
                continue
            if not conf.lower().startswith(CONFIDENCE):
                warn("fact without one of the six confidences", f"{n['_path']}: {fact}")
            if "sources/" not in src:
                warn("fact that cites no page in sources/", f"{n['_path']}: {fact}")

    # ---- chronology ---------------------------------------------------------------------
    for nid, n in nodes.items():
        if n.get("type") == "person":
            b, d = year(n.get("born")), year(n.get("died"))
            if b and d and d < b:
                warn("chronology", f"{n['_path']}: died {d} before born {b}")
            if b and d and d - b > 110:
                warn("chronology", f"{n['_path']}: lived {d - b} years")
            for p in n.get("parents", []):
                par = nodes.get(p["id"], {})
                pb, pd = year(par.get("born")), year(par.get("died"))
                if b and pb and b - pb < 12:
                    warn("chronology", f"{n['_path']}: born {b}, parent {p['id']} born {pb}")
                if b and pd and p.get("kind", "birth") == "birth" and pd < b - 1:
                    warn("chronology", f"{n['_path']}: born {b}, birth parent {p['id']} died {pd}")
        if n.get("type") == "event" and year(n.get("date")):
            y = year(n.get("date"))
            for p in n.get("participants", []):
                per = nodes.get(p, {})
                pb, pd = year(per.get("born")), year(per.get("died"))
                if (pb and y < pb) or (pd and y > pd + 1):
                    warn("chronology", f"{n['_path']}: dated {y}, outside the life of {p} ({pb}–{pd})")

    # ---- conflicts ------------------------------------------------------------------------
    open_conflicts = []
    for nid, n in nodes.items():
        for c in n.get("conflicts", []):
            where = f"{n['_path']}: conflict {c.get('fact')!r}"
            if c.get("status") not in CONFLICT_STATUS:
                errors.append(f"{where}: status must be one of {', '.join(CONFLICT_STATUS)}")
            claims = c.get("claims", [])
            if len(claims) < 2:
                errors.append(f"{where}: needs at least two claims")
            for cl in claims:
                if "value" not in cl or not (cl.get("source") or cl.get("cite")):
                    errors.append(f"{where}: each claim needs a value and a source id (or a cite)")
                if cl.get("source"):
                    link(nid, cl["source"], "claim")
                else:
                    warn("conflict claim that cites no page in sources/", where)
            if c.get("status") == "resolved" and not c.get("resolution"):
                errors.append(f"{where}: resolved, so say how in resolution")
            if c.get("status") == "open":
                open_conflicts.append((nid, c))

    # ---- the index ------------------------------------------------------------------------
    def entry(nid, n):
        path = os.path.relpath(os.path.join(ROOT, n["_path"]), os.path.join(ROOT, "wiki"))
        bits = []
        if n.get("type") == "person":
            b, d = year(n.get("born")), year(n.get("died"))
            if b or d:
                bits.append(f"{b or '?'}–{d or ('' if n.get('living') else '?')}")
        elif n.get("date"):
            bits.append(str(n["date"]))
        if n.get("kind"):
            bits.append(str(n["kind"]))
        flags = []
        if n.get("stub"):
            flags.append("stub")
        if n.get("status") == "captured":
            flags.append("captured, not yet ingested")
        oc = sum(1 for c in n.get("conflicts", []) if c.get("status") == "open")
        if oc:
            flags.append(f"{oc} open conflict{'s' if oc > 1 else ''}")
        text = "" if n.get("capture") or n.get("type") == "media" else summary(os.path.join(ROOT, n["_path"]))
        if n.get("summary") and n.get("type") in ("person", "family"):
            s = str(n["summary"])
            text = s if len(s) <= 150 else s[:150].rsplit(" ", 1)[0] + "…"
        line = f"- [{n.get('name', nid)}]({path})"
        if bits:
            line += f" ({', '.join(bits)})"
        if text:
            line += f": {text}"
        if flags:
            line += f" [{'; '.join(flags)}]"
        return line

    sections = [("People", "wiki/people"), ("Families", "wiki/families"), ("Places", "wiki/places"), ("Events", "wiki/events"), ("Organizations", "wiki/organizations"),
                ("Topics", "wiki/topics"), ("Sources: the readings", "sources"), ("Sources: raw captures", "sources/captures"), ("Scrapbook", "media")]
    out = ["# Index", "", "Every page, one line each. Written by `python3 tools/check.py --index`; do not edit by hand. Read this first when answering a question.", ""]
    for title, folder in sections:
        rows = [entry(nid, n) for nid, n in sorted(nodes.items()) if os.path.dirname(n["_path"]) == folder]
        out += [f"## {title} ({len(rows)})", ""] + rows + [""]
    index_text = "\n".join(out)
    index_path = os.path.join(ROOT, INDEX)
    if "--index" in args:
        open(index_path, "w").write(index_text)
        print(f"wrote {INDEX}")
    elif not os.path.exists(index_path) or open(index_path).read() != index_text:
        errors.append(f"{INDEX} is out of date; run tools/check.py --index")

    # ---- the README's State section ---------------------------------------------------------
    # Counts only, each on its own line and none of them a date, so that the section is the same for the same files
    # and says nothing that a commit which adds no page would have to change.
    def of(kind):
        return [n for n in nodes.values() if n.get("type") == kind]

    def count(n, one, many=None):
        return f"{n:,} {one if n == 1 else many or one + 's'}"

    people, sources = of("person"), [n for n in of("source") if not n.get("capture")]
    born = [year(n.get("born")) for n in people if year(n.get("born"))]
    lines = sum(1 for n in of("family") if n.get("kind") == "line")
    the_sides = f"the {' and '.join(s['label'] for s in sides)} side{'s' if len(sides) > 1 else ''}"
    state = [
        f"- **{count(len(people), 'person', 'people')}** over {count(len({n.get('generation') for n in people if n.get('generation') is not None}), 'generation')}, the earliest born in {min(born) if born else 'an unknown year'}; {sum(1 for n in people if n.get('living'))} are living.",
        f"- **{count(len(of('family')), 'family', 'families')}**: {the_sides} and the {count(lines, 'line')} that married into {'them' if len(sides) > 1 else 'it'}.",
        f"- **{count(len(of('place')), 'place')}**, **{count(len(of('event')), 'event')}**, **{count(len(of('organization')), 'organization')}** and **{count(len(of('topic')), 'topic page')}**.",
        f"- **{count(len(sources), 'source')}** read, each with a page saying what it is and how it was read, and {count(sum(1 for n in of('source') if n.get('capture')), 'page')} captured whole.",
        f"- **{count(len(of('media')), 'scrapbook item')}**: photographs, gravestones, clippings and record images.",
        f"- **{count(len(raw), 'raw file')}** sealed by hash.",
        f"- **Still open:** {count(len(open_conflicts), 'conflict')} between sources, {count(gaps, 'fact')} marked not found, {count(sum(1 for n in nodes.values() if n.get('stub')), 'stub')}, {count(len(captured), 'source')} captured but not yet ingested.",
    ]
    readme_path = os.path.join(ROOT, README)
    readme = open(readme_path).read() if os.path.exists(readme_path) else ""
    if STATE_START not in readme or STATE_END not in readme.split(STATE_START, 1)[-1]:
        errors.append(f"{README} has no State section between the lines {STATE_START!r} and {STATE_END!r}")
    else:
        head, rest = readme.split(STATE_START, 1)
        fresh = head + STATE_START + "\n" + "\n".join(state) + "\n" + STATE_END + rest.split(STATE_END, 1)[1]
        if "--index" in args:
            if fresh != readme:
                open(readme_path, "w").write(fresh)
            print(f"wrote the State section of {README}")
        elif fresh != readme:
            errors.append(f"the State section of {README} is out of date; run tools/check.py --index")

    # ---- report ---------------------------------------------------------------------------
    counts = {}
    for n in nodes.values():
        counts[n.get("type", "?")] = counts.get(n.get("type", "?"), 0) + 1
    print(", ".join(f"{v} {k}" for k, v in sorted(counts.items())), f"| {len(edges)} links | {len(raw)} raw files sealed")
    stubs = sum(1 for n in nodes.values() if n.get("stub"))
    print(f"{len(open_conflicts)} open conflicts | {stubs} stubs | {gaps} facts marked not found | {len(captured)} sources captured but not ingested | {len(waiting)} files waiting in sources/inbox")
    for p in captured:
        print("  captured, not ingested:", p)
    for f in waiting:
        print("  inbox:", f)
    try:
        log = subprocess.run(["git", "-C", ROOT, "log", "--format=%s", "-200"], capture_output=True, text=True).stdout.split("\n")
        since = next((i for i, s in enumerate(log) if s.lower().startswith("lint:")), None)
        ingests = sum(1 for s in log[:since] if s.lower().startswith("ingest:"))
        if ingests >= 10:
            print(f"{ingests} ingests since the last health check: one is due (AGENTS.md, Health check)")
    except OSError:
        pass

    if "--conflicts" in args:
        for nid, c in open_conflicts:
            print(f"\nCONFLICT {nodes[nid]['_path']}: {c['fact']}")
            for cl in c["claims"]:
                print(f"  - {cl['value']}  [{cl.get('source') or cl.get('cite')}]")
            if c.get("note"):
                print(f"  note: {c['note']}")

    baseline_path = os.path.join(ROOT, BASELINE)
    baseline = json.load(open(baseline_path)) if os.path.exists(baseline_path) else None
    now = {k: len(v) for k, v in sorted(warnings.items())}
    if "--update-baseline" in args:
        json.dump(now, open(baseline_path, "w"), indent=1)
        open(baseline_path, "a").write("\n")
        baseline = now
        print(f"wrote {BASELINE}")
    for kind in sorted(set(now) | set(baseline or {})):
        n, ceiling = now.get(kind, 0), (baseline or {}).get(kind, 0)
        mark = ""
        if baseline is None:
            mark = "  (no baseline yet; run --update-baseline)"
        elif n > ceiling:
            mark = f"  <-- above the baseline of {ceiling}"
            errors.append(f"{n} warnings of kind '{kind}', above the baseline of {ceiling}. Fix the new ones (--warnings lists them)")
        elif n < ceiling:
            mark = f"  (baseline {ceiling}; lower it with --update-baseline)"
        print(f"WARN {n:4d}  {kind}{mark}")
    if "--warnings" in args:
        for kind, items in sorted(warnings.items()):
            print(f"\n{kind}:")
            for item in items:
                print("  ", item)

    if "--graph" in args:
        os.makedirs(os.path.join(ROOT, "build"), exist_ok=True)
        graph = {"nodes": [{k: v for k, v in n.items()} for n in nodes.values()], "edges": edges}
        json.dump(graph, open(os.path.join(ROOT, "build/graph.json"), "w"), ensure_ascii=False, indent=1)
        print("wrote build/graph.json")
    for e in errors:
        print("ERROR", e)
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()

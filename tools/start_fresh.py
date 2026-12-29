#!/usr/bin/env python3
"""Clear the invented sample family away and lay out an empty wiki for a real one.

    python3 tools/start_fresh.py --side Moss --side Reed --keeper Ann --email ann@example.com
    python3 tools/start_fresh.py ... --yes      # do it; without --yes it only says what it would do

Stop `npm run dev` first if it is running. Runs once, while family.json says "sample": true. It removes the files
listed in tools/sample-files.json, and of those only the ones that are still exactly as they came: anything you have
added or changed stays, and is named. The README and Open work are replaced by empty ones on the same condition.
family.json is written anew from what you give here.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIST = "tools/sample-files.json"
OPEN, SHUT = "<!-- state: written by `python3 tools/check.py --index`; do not edit by hand -->", "<!-- /state -->"


def at(rel):
    return os.path.join(ROOT, rel)


def slug(name):
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")


def write(rel, text):
    if text is False:  # a file that has been changed: left as it is
        return
    os.makedirs(os.path.dirname(at(rel)), exist_ok=True)
    with open(at(rel), "w", encoding="utf-8") as f:
        f.write(text)


def page(fields, text):
    return "---\n" + "\n".join(f"{k}: {json.dumps(v, ensure_ascii=False)}" for k, v in fields.items()) + f"\n---\n\n{text.strip()}\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--side", action="append", required=True, metavar="SURNAME", help="a side of the family; give it once or twice")
    ap.add_argument("--keeper", required=True, help="who keeps the wiki, by the name relatives use")
    ap.add_argument("--email", required=True, help="where relatives write to; shown on every page of the site")
    ap.add_argument("--pronoun", choices=["she", "he", "they"], default="they")
    ap.add_argument("--title", help='what the site is called; "The Moss & Reed family" unless given')
    ap.add_argument("--yes", action="store_true", help="do it, not only say it")
    a = ap.parse_args()

    with open(at("family.json"), encoding="utf-8") as f:
        if not json.load(f).get("sample"):
            sys.exit('family.json does not say "sample": true, so this wiki is already somebody\'s. Nothing was changed.')
    names, ids = [s.strip() for s in a.side], [slug(s) for s in a.side]
    if len(names) > 2:
        sys.exit("The site shows one side of a family or two. Give --side once or twice.")
    if not all(ids) or len(set(ids)) < len(ids) or {"both", "none"} & set(ids):
        sys.exit("Each side needs a different surname with letters or digits in it.")

    with open(at(LIST), encoding="utf-8") as f:
        sample = json.load(f)
    remove, keep = [], []
    for rel, digest in sample.items():
        if os.path.exists(at(rel)):
            with open(at(rel), "rb") as f:
                text = f.read()
            if rel == "README.md":
                text = re.sub(r"<!-- state:.*?<!-- /state -->", "", text.decode("utf-8"), flags=re.S).encode()
            (remove if hashlib.sha256(text).hexdigest() == digest else keep).append(rel)
    replace = [r for r in ("README.md", "wiki/topics/open-work.md") if r not in keep]
    pages = [f"wiki/families/{i}-family.md" for i in ids]
    for rel in pages:
        if os.path.exists(at(rel)) and rel not in remove:
            sys.exit(f"{rel} is already here and is not the sample's. Move it aside first. Nothing was changed.")
    gone = [r for r in remove if r not in replace]
    print(f"{len(gone)} files of the sample family {'are removed' if a.yes else 'would be removed'}:")
    for folder in sorted({os.path.dirname(r) for r in gone}):
        print(f"  {folder}/: {', '.join(os.path.basename(r) for r in gone if os.path.dirname(r) == folder)}")
    print(f"{'Written' if a.yes else 'Would be written'} new: {', '.join(['family.json', *replace, *pages])}")
    for rel in keep:
        print(f"  left alone, because it has been changed: {rel}")
    name = " & ".join(names)
    print(f"The wiki {'is' if a.yes else 'would be'} “{a.title or f'The {name} family'}”, kept by {a.keeper} ({a.email}).")
    if not a.yes:
        print("Nothing has been changed. Run it again with --yes to do it.")
        return

    for rel in remove:
        os.remove(at(rel))
    os.remove(at(LIST))
    # The site keeps what it last built, and would go on showing people whose pages are gone.
    for built in ("site/node_modules/.astro", "site/.astro", "site/dist", "site/public/media", "site/public/small"):
        shutil.rmtree(at(built), ignore_errors=True)
    write("family.json", json.dumps({
        "title": a.title or f"The {name} family", "name": name, "short_name": f"{name} family" if len(name) < 14 else " & ".join(n[0] for n in names) + " family",
        "sides": [{"id": i, "label": n, "page": f"{i}-family"} for i, n in zip(ids, names)],
        "join": [], "keeper": {"name": a.keeper, "pronoun": a.pronoun, "email": a.email},
    }, indent=2, ensure_ascii=False) + "\n")
    for i, n in zip(ids, names):
        write(f"wiki/families/{i}-family.md", page(
            {"id": f"{i}-family", "type": "family", "name": f"The {n} family", "kind": "side", "side": i, "surname": n, "people": [], "places": [], "families": [], "sources": [], "stub": True},
            f"# The {n} family\n\nNothing is written here yet."))
    sides = "\n\n".join(f"## {n} side: first questions" for n in names)
    write("wiki/topics/open-work.md", "wiki/topics/open-work.md" in replace and page(
        {"id": "open-work", "type": "topic", "name": "Open work", "status": "the one list of what is still to do; every ingest updates it"},
        f"""# Open work

The one list of what is still to do, arranged by what each task is: what anyone in the family can do, then the research by family, then the upkeep of the wiki and the site.

## Questions for the family

## Records to request by post

## Relatives to get in touch with

## Pages to open or save by hand

## Photographs to find

{sides}

## Upkeep of the wiki and the site
"""))
    for folder in ("people", "places", "events", "organizations"):
        write(f"wiki/{folder}/.gitkeep", "")
    for folder in ("sources/captures", "sources/inbox", "media/files"):
        write(f"{folder}/.gitkeep", "")
    # The seals of raw files that stay, your own among them, are kept.
    with open(at("sources/raw-manifest.json"), encoding="utf-8") as f:
        seals = {rel: seal for rel, seal in json.load(f).items() if os.path.exists(at(rel))}
    write("sources/raw-manifest.json", json.dumps(seals, indent=1) + "\n")
    write("tools/lint-baseline.json", "{}\n")
    write("README.md", "README.md" in replace and f"""# {a.title or f'The {name} family'}

A private family wiki, kept by {a.keeper}. **This repository must stay private.**

Start with [AGENTS.md](./AGENTS.md) for how pages are written, [docs/research-playbook.md](./docs/research-playbook.md) for how to research someone, and [docs/deploy.md](./docs/deploy.md) for putting the site online. What is still to do is in [Open work](./wiki/topics/open-work.md). To see the site: `cd site && npm install && npm run dev`.

## State

{OPEN}
{SHUT}

Built from the Family Wiki Starter, under the [MIT license](./LICENSE).
""")
    sys.stdout.flush()
    return subprocess.run([sys.executable, at("tools/check.py"), "--index"]).returncode


if __name__ == "__main__":
    sys.exit(main())

---
name: setup
description: 'Turn this starter into your own family wiki: check that the repository is private, ask whose family it is, clear away the invented sample family and add the first real people. Use once, at the start, when asked to set this up, begin, or make it for my family, or when family.json still says "sample": true and someone starts to add a real relative.'
---

# Set up a new family wiki

Do this once, in conversation. Ask a few things at a time, in plain words; the person may never have used Git. `AGENTS.md` is the authority for how pages are written.

1. **Check that it is private.** Run `gh repo view --json visibility,nameWithOwner`, or look at the remote with `git remote -v` and ask. With no remote it is only on this computer: go on, and say that it must be a private one when they add it. If the repository is public, stop: nothing about a real family goes in until it is private. If it is the template itself, cloned directly, have them make their own private repository with “Use this template” on GitHub and clone that one instead. If it is a fork, say that a fork of a public repository cannot be made private, and that a new private repository from the template is the way.
2. **Turn on the hooks**: `git config core.hooksPath .githooks`.
3. **Ask whose family it is.** One surname or two (the two sides, usually those of one couple's parents); what to call the site; who keeps the wiki, their pronoun, and the address relatives should write to, which every page of the site will show.
4. **Clear the sample.** `python3 tools/start_fresh.py --side <Surname> [--side <Surname>] --keeper <Name> --email <address> [--pronoun she|he|they] [--title "..."]`. Stop `npm run dev` first if it is running (Ctrl-C). Without `--yes` it only lists what it would remove and write: show that, then run it again with `--yes`. Anything they have changed or added stays, and is named. Commit this on its own, with a message starting `schema:`.
5. **Add the first people.** Begin with the person you are talking to and work back: parents, then grandparents, with whatever they know of names, dates and places. A few people done well are enough. What they tell you is a source: keep their words as a capture and follow the `interview` skill, so that each fact is marked Family knowledge or Family account and nothing is more certain than it is. Ask before writing up anyone living (`AGENTS.md`, Voice and Privacy).
6. **Fill in the family.** Give everyone a `side`. When the couple who join two sides both have pages, put their ids in `join` in `family.json`. List the members on each side's family page and write its opening from what is known.
7. **Set the first tasks** in `wiki/topics/open-work.md`: questions for the eldest relatives, photographs to ask for, and three things a record could settle.
8. **Check and show.** `python3 tools/check.py --seal`, then `python3 tools/check.py --index` until it passes; then `npm install` and `npm run dev` in `site/`, and open the page of someone just added. Commit, with a message starting `ingest:`.

Then say what is there, what to do next (one call to record, one box of photographs to scan, one question to research), and that `docs/deploy.md` puts it online behind a password when they are ready.

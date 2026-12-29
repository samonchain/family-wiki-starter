# Family Wiki Starter

A template for a private family wiki. Conduct ancestry research with an AI agent and publish your results as a website. Every person gets a profile page: a short life summary, dates and places, parents, marriages and children, photographs, and beside each fact how sure it is and where it came from.

It comes with mocked data: an invented family (the Lindqvists and the Kilbrides) so you can see it working before you add your own.

**[See the demo](https://familywiki.samrichards.dev)**, the website you get, with the invented family in it.

> **Make your own private copy; do not fork.** A fork of a public repository is public, and yours is going to hold your family. [Start](#start) shows how.

## Why

What a family knows about itself is usually scattered: photographs in a box, a family tree in one relative's Ancestry account, a few saved records, and stories that only the oldest relatives can tell. It is hard to explore, hard to check, and easy to lose.

This puts it in one place that you own. Use it to:

- **Research your family tree.** Ask a question, and the agent looks for records, files what it finds, and keeps what is proven apart from what is only family story.
- **Explore what you find**: family trees, a timeline, maps, and a page for every person.
- **Keep the photographs** in a scrapbook that says who is in each one, when, and where it came from.
- **Share it with your family**, as a private reference that anyone with the password can open on a phone.

## What is in it

- **Plain files, no database.** One Markdown page for each person, place, event and source. They will open in thirty years.
- **A website**, built from those files, with search, a page that tells relatives how to help, and a password gate so only the family can read it.
- **A checker** that runs before every commit: links that go nowhere, dates that cannot be true, facts with no source, raw files that were altered.
- **Instructions and skills for the agent** ([AGENTS.md](./AGENTS.md), `.claude/skills/`): how to research someone, file a find, write up a call with a relative and check the whole for mistakes.
- **A research method** ([docs/research-playbook.md](./docs/research-playbook.md)): what to look for, in what order, and how to be sure it is the right person.

## Where it looks

> **Best for families in the United States, for now.** The method works anywhere, but it was worked out on a family whose records are mostly American, so the sources and tips it names are mostly American too. The guide has [places to begin in other countries](./docs/research-playbook.md#outside-the-united-states), which are less tested.

These gave the most, and all of them are free:

| Resource | Best for | To open it |
| --- | --- | --- |
| [Internet Archive](https://archive.org) | Family and town histories, directories, yearbooks, alumni magazines and old newspapers. The most useful of all | Open to anyone; a free account to borrow newer books |
| [FamilySearch](https://www.familysearch.org) | Census sheets, births, marriages and deaths, passport applications and draft cards | A free account |
| [Find a Grave](https://www.findagrave.com) | Gravestones, and obituaries that relatives have posted. A lead to check, since volunteers type the details | Your browser; it turns scripts away |
| [Fulton History](https://fultonhistory.com) | Old newspapers, strongest for New York State | Open to anyone |
| [1950 census](https://1950census.archives.gov) | The National Archives' own copy, which finds people that FamilySearch's index misses | Open to anyone |

**Let the agent use your browser.** Some of these sites need you to be signed in, or refuse anything but a real browser. Create the free accounts and sign in yourself in Chrome; then, with the [Claude in Chrome](https://claude.com/chrome) extension, the agent can search and read those sites there. You do not need to give it a password.

You need no paid subscription to begin. [The research guide](./docs/research-playbook.md) says what to look for and how to reach these and other sites, including paid ones such as Ancestry, which many public libraries let you use for free.

## Start

You need [Git](https://git-scm.com), [Node](https://nodejs.org) 22.23.4 or later (24 is what it is built with), Python 3.9 or later, and an AI agent that can work in a folder. The skills are written for [Claude Code](https://claude.com/claude-code); any agent that reads `AGENTS.md` can follow the rest.

1. **Make your own private copy.** At the top of this page on GitHub, choose **Use this template → Create a new repository**, set it to **Private**, and create it. It is a new repository of your own, not a fork, and nothing you do in it reaches this one.
2. **Bring your copy to your computer.** Put your GitHub name and the name you gave it in place of the capitals:

   ```bash
   git clone https://github.com/YOUR-NAME/YOUR-REPOSITORY.git
   ```

   Then open that folder: `cd YOUR-REPOSITORY`. Clone your copy, not this template: a clone of the template still points here, at a public repository. Everything from now on happens in your copy, and what you commit and push goes to your private repository alone.
3. See the sample family at the address this prints:

   ```bash
   cd site && npm install && npm run dev
   ```

   Stop it with Ctrl-C before the next step.

4. Open the folder in your agent and say **“Set this up for my family.”** The `setup` skill checks that the repository is private, asks whose family it is, clears the sample away, and adds the first few people with you.
5. When there is something to show, put it online behind a password: [docs/deploy.md](./docs/deploy.md).

Without an agent, `python3 tools/start_fresh.py --help` does the clearing, and [AGENTS.md](./AGENTS.md) explains the pages.

## Then

- Drop anything you have (a scan, a clipping, a letter) in `sources/inbox/` and say “ingest”.
- Record a call with the oldest person who will talk to you, and say “interview”.
- Ask it to research one question at a time: “Where was Clara in 1950?”
- Ask for a health check now and then.

## Before you add the living

Tell the family what you are making, and ask. Keep the repository private and the password within the family. [AGENTS.md](./AGENTS.md#privacy) sets careful defaults: living people are written up only from what they give, and children by name and year alone.

## How it is put together

There are four layers, each built from the ones before it. Raw is never edited, and the wiki is the source of truth.

| Layer | Folder | What it is |
| --- | --- | --- |
| Raw | `sources/captures/`, `media/files/` | What was found, as found: captured pages, call transcripts, scans, photographs, record images |
| Readings | `sources/*.md`, `media/*.md` | What each raw item is and what it says: how it was read and by whom, its kind of evidence, the passages relied on |
| Wiki | `wiki/` | What we conclude: one page per entity, each fact with its confidence and source |
| Site | `site/` | How it is shown: profiles, tree, timeline, maps, scrapbook |

`family.json` says whose wiki it is: the name, one or two sides of the family, the couple who join them, and who keeps it. The layering follows Andrej Karpathy's [LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) pattern.

It does not import GEDCOM files, handle more than two sides, or update your copy when this template changes. If something here is better later, ask your agent to compare your copy with the template and bring over what you want; your family's pages are not part of that.

## Questions and suggestions

Open an issue or a pull request on the template. Both are public: describe the problem with the sample family, and leave out real names, dates, photographs and screenshots of your own.

## The sample data

This template comes with mock data, so you can see how the wiki and its website work before you add anything. The people, places, records and pictures are all invented, and they are what [the demo](https://familywiki.samrichards.dev) shows. Setting it up for your family clears them away, and this list then counts your own pages.

What the sample holds:

<!-- state: written by `python3 tools/check.py --index`; do not edit by hand -->
- **16 people** over 5 generations, the earliest born in 1855; 3 are living.
- **4 families**: the Lindqvist and Kilbride sides and the 2 lines that married into them.
- **8 places**, **6 events**, **1 organization** and **2 topic pages**.
- **11 sources** read, each with a page saying what it is and how it was read, and 2 pages captured whole.
- **10 scrapbook items**: photographs, gravestones, clippings and record images.
- **12 raw files** sealed by hash.
- **Still open:** 1 conflict between sources, 3 facts marked not found, 0 stubs, 0 sources captured but not yet ingested.
<!-- /state -->

## License

The code, documents and sample family are under the [MIT license](./LICENSE). What you write in your own copy is yours.

// Loads every page into one in-memory graph. Every view on the site is a query over this.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { getCollection } from 'astro:content';
import { JOIN, SIDES } from './family';
import { leadFile } from './media.mjs';
import { pagesIn } from './routes.mjs';

let cache: any;

export async function graph() {
  if (cache) return cache;
  const [people, families, places, events, organizations, topics, sources, captures, media] = await Promise.all(
    ['people', 'families', 'places', 'events', 'organizations', 'topics', 'sources', 'captures', 'media'].map((c) => (pagesIn(c).length ? getCollection(c as any) : [])),
  );
  const byId = (list: any[]) => Object.fromEntries(list.map((e) => [e.id, e]));
  const g: any = { people, families, places, events, organizations, topics, sources, captures, media };
  g.person = byId(people);
  g.place = byId(places);
  g.family = byId(families);
  // family.json names pages, so a name in it that is not a page is said plainly, not left to fail on some page.
  for (const s of SIDES) if (!g.family[s.id]) throw new Error(`family.json: the ${s.label} side names wiki/families/${s.id}.md, which does not exist`);
  for (const id of JOIN) if (!g.person[id]) throw new Error(`family.json: "join" names wiki/people/${id}.md, which does not exist`);
  // The families a person is counted in: side pages last, so a profile names its own line first.
  g.familiesOf = (id: string) => families.filter((f: any) => f.data.people.includes(id)).sort((a: any, b: any) => (a.data.kind === 'side' ? 1 : 0) - (b.data.kind === 'side' ? 1 : 0));
  // The family of the person's own surname first: where a profile's trail and the list of people file them.
  g.ownFamilies = (id: string) => { const own = g.person[id].data.name.replace(/,? (Jr|Sr|I+)\.?$/, '').split(' ').pop(); return g.familiesOf(id).sort((a: any, b: any) => Number(b.data.surname === own) - Number(a.data.surname === own)); };
  g.source = { ...byId(sources), ...byId(captures) };
  g.childrenOf = (id: string) => people.filter((p: any) => p.data.parents.some((x: any) => x.id === id)).sort(byBirth);
  g.siblingsOf = (id: string) => {
    const mine = new Set(g.person[id].data.parents.map((x: any) => x.id));
    return people.filter((p: any) => p.id !== id && p.data.parents.some((x: any) => mine.has(x.id))).sort(byBirth);
  };
  // Everyone a person is recorded as married to, whichever of the two pages says so.
  g.spousesOf = (id: string) => {
    const ids = new Set<string>([...g.person[id].data.spouses, ...people.filter((p: any) => p.data.spouses.includes(id)).map((p: any) => p.id)]);
    return [...ids].map((x) => g.person[x]).filter(Boolean);
  };
  // A generation named by when its members were born, so that no one person is the point it is counted from.
  g.generationLabel = (n: number) => {
    const years = people.filter((p: any) => p.data.generation === n && p.data.born?.date).map((p: any) => Number(year(p.data.born.date)));
    if (!years.length) return '';
    const lo = Math.floor(Math.min(...years) / 10) * 10, hi = Math.floor(Math.max(...years) / 10) * 10;
    return lo === hi ? `Born in the ${lo}s` : `Born ${lo}s–${hi}s`;
  };
  g.mediaOf = (id: string) => media.filter((m: any) => m.data.people.includes(id));
  g.eventsOf = (id: string) => events.filter((e: any) => e.data.participants.includes(id)).sort((a: any, b: any) => a.data.date.localeCompare(b.data.date));
  // The photographs of someone, for their plate and its gallery: the one their page names as `portrait` first,
  // then portraits, then group photographs, each oldest first. A gravestone is never one: with none, the plate says so.
  g.photosOf = (id: string) => {
    const mine = g.mediaOf(id);
    const pick = g.person[id]?.data.portrait;
    const order = (k: string) => mine.filter((m: any) => m.data.kind === k).sort((a: any, b: any) => (a.data.date ?? '9').localeCompare(b.data.date ?? '9'));
    const photos = [...order('portrait'), ...order('group')];
    const first = photos.find((m: any) => m.id === pick);
    return first ? [first, ...photos.filter((m: any) => m !== first)] : photos;
  };
  g.portraitItem = (id: string) => g.photosOf(id)[0] ?? null;
  g.portrait = (id: string) => {
    const item = g.portraitItem(id);
    return item ? thumb(item) : null;
  };

  // The latest year a record names someone: an event they took part in, or the birth of a child.
  g.lastSeen = (id: string) => {
    const years = [
      ...g.eventsOf(id).map((e: any) => e.data.date),
      ...g.childrenOf(id).filter((c: any) => c.data.parents.some((x: any) => x.id === id && x.kind === 'birth')).map((c: any) => c.data.born?.date),
    ].filter(Boolean).map((d: string) => Number(year(d)));
    return years.length ? Math.max(...years) : null;
  };

  // One life in order: the person's own dated facts and events, and what happened to their close kin meanwhile.
  g.chronologyOf = (id: string) => {
    const p = g.person[id], d = p.data, his = possessive(p), rows: any[] = [];
    const conf = (who: any, fact: string) => factsOf(who).find((f) => f.fact.toLowerCase().startsWith(fact))?.confidence;
    const start = d.born?.date, end = d.died?.date;
    const during = (date?: string) => !!date && (start || end) && (!start || date >= start) && (!end || date <= end) && (!start || Number(year(date)) - Number(year(start)) <= 105);
    if (start) rows.push({ kind: 'own', date: start, circa: d.born.circa, text: 'Born.', place: d.born.place, noPlace: 'Place not recorded', confidence: conf(p, 'born') });
    for (const e of g.eventsOf(id)) rows.push({ kind: 'own', date: e.data.date, link: { href: `/events/${e.id}`, text: e.data.name }, post: '.', place: e.data.place, confidence: e.data.confidence });
    // Every child's birth, an adopted child's too. A child with no birth date recorded still gets a row, marked
    // as a gap, and it is placed below.
    const undated: any[] = [];
    for (const c of g.childrenOf(id)) {
      const adopted = c.data.parents.find((x: any) => x.id === id)?.kind === 'adoptive';
      const row = { pre: `${his} ${adopted ? 'adopted ' : ''}${kinWord(c, 'son', 'daughter', 'child')} `, link: { href: `/people/${c.id}`, text: c.data.name }, post: ' is born.' };
      if (c.data.born?.date) rows.push({ kind: 'kin', date: c.data.born.date, circa: c.data.born.circa, ...row, place: c.data.born.place, confidence: conf(c, 'born') });
      else undated.push({ kind: 'gap', ...row, note: 'Date not found' });
    }
    for (const x of d.parents) {
      const k = g.person[x.id];
      if (k && during(k.data.died?.date)) rows.push({ kind: 'kin', date: k.data.died.date, pre: `${his} ${kinWord(k, 'father', 'mother', 'parent')}, `, link: { href: `/people/${k.id}`, text: k.data.name }, post: ', dies.', place: k.data.died.place, confidence: conf(k, 'died') });
    }
    for (const s of d.spouses) {
      const k = g.person[s];
      if (k && during(k.data.died?.date)) rows.push({ kind: 'kin', date: k.data.died.date, pre: `${his} ${kinWord(k, 'husband', 'wife', 'spouse')}, `, link: { href: `/people/${k.id}`, text: k.data.name }, post: ', dies.', place: k.data.died.place, confidence: conf(k, 'died') });
    }
    rows.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'own' ? -1 : 1) - (b.kind === 'own' ? -1 : 1));
    // Undated children go after their last dated brother or sister. When none has a date they go after the
    // person's first event after birth, usually the marriage, and failing that at the end.
    if (undated.length) {
      const born = (r: any) => r.kind === 'kin' && r.post === ' is born.';
      let at = rows.findLastIndex(born) + 1;
      if (!at) at = rows.findIndex((r: any, i: number) => r.kind === 'own' && i > 0) + 1 || rows.length;
      rows.splice(at, 0, ...undated);
    }
    if (end) rows.push({ kind: 'own', date: end, circa: d.died.circa, text: 'Died.', place: d.died.place, noPlace: 'Place not recorded', where: d.buried?.cemetery ? `Buried at ${g.place[d.buried.cemetery]?.data.name.split(',')[0] ?? d.buried.cemetery}` : undefined, confidence: conf(p, 'died') });
    else if (!d.living) rows.push({ kind: 'gap', text: `${his} death.` });
    return rows;
  };

  // What a page's own text links to on the site: the ids after /scrapbook/, /sources/ and so on, in order.
  g.linked = (e: any, route: string) => [...new Set([...(e.rendered?.html ?? '').matchAll(new RegExp(`href="/${route}/([^"#]+)"`, 'g'))].map((m: any) => m[1]))];
  g.item = byId(media);
  // The scrapbook items a page's text points at.
  g.shownIn = (e: any) => g.linked(e, 'scrapbook').map((id: string) => g.item[id]).filter(Boolean);
  // Every page that rests on a source: those whose text links to it or that name it in their frontmatter.
  const citing: Record<string, any[]> = {};
  for (const [route, list] of Object.entries({ people, families, places, events, organizations, topics })) {
    for (const e of list as any[]) for (const id of new Set([...g.linked(e, 'sources'), ...(e.data.sources ?? [])])) (citing[id as string] ??= []).push({ route, e });
  }
  g.citedBy = (id: string, route: string) => (citing[id] ?? []).filter((c) => c.route === route).map((c) => c.e);
  // The people named on an organization's or a topic's page, whether as an id or as { id, role, when }.
  g.named = (list: any[] = []) => list.map((x) => (typeof x === 'string' ? { id: x } : x)).filter((x) => g.person[x.id]).map((x) => ({ p: g.person[x.id], note: [x.role, x.when].filter(Boolean).join(', ') }));

  // Three things to try in the search panel, taken from the archive so that each one finds something: the surname of
  // the largest family line, the place the most people are linked to, and the year in which the most people were born.
  // The panel is on every page, so this is worked out once, here.
  const line = families.filter((f: any) => f.data.kind === 'line' && f.data.surname).sort((a: any, b: any) => b.data.people.length - a.data.people.length)[0] as any;
  const at: Record<string, number> = {}, years: Record<string, number> = {};
  for (const { data: d } of people as any[]) {
    for (const id of new Set([d.born?.place, d.died?.place, d.buried?.place, d.buried?.cemetery])) if (id) at[id as string] = (at[id as string] ?? 0) + 1;
    if (d.born?.date && !d.living) years[d.born.date.slice(0, 4)] = (years[d.born.date.slice(0, 4)] ?? 0) + 1;
  }
  const busy = places.filter((p: any) => p.data.kind !== 'cemetery').sort((a: any, b: any) => (at[b.id] ?? 0) - (at[a.id] ?? 0))[0] as any;
  const busiest = Object.entries(years).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  g.examples = [line?.data.surname, busy?.data.name.split(',')[0], busiest].filter(Boolean);

  cache = g;
  return g;
}

// Children in order of birth; where a date is missing, in the order the family lists them (sibling_order).
const byBirth = (a: any, b: any) => {
  if (a.data.sibling_order && b.data.sibling_order) return a.data.sibling_order - b.data.sibling_order;
  return (a.data.born?.date ?? '9').localeCompare(b.data.born?.date ?? '9');
};

// A page's text without its title, or titles, at the top: the page's head already gives it.
export const bodyOf = (e: any): string => (e.rendered?.html ?? '').replace(/^(?:\s*<h1[^>]*>[\s\S]*?<\/h1>)+/, '');

// The file to show for a scrapbook item, as src/lib/media.mjs chooses it.
export function thumb(item: any) {
  const pick = leadFile(item.data.files);
  return pick ? `/media/${pick}` : null;
}

// The small copy of an item's picture, made at build time by scripts/sync-media.mjs: for the places that show
// many pictures at once. Where the copy could not be made, the picture itself.
const made = new Map<string, boolean>();
export function small(item: any) {
  const t = thumb(item);
  if (!t) return null;
  const s = `${t.replace(/^\/media\//, '/small/')}.webp`;
  if (!made.has(s)) made.set(s, existsSync(join(process.cwd(), 'public', s)));
  return made.get(s) ? s : t;
}

export const year = (d?: string) => (d ? d.slice(0, 4) : '');

export function lifespan(p: any) {
  const b = year(p.data.born?.date), d = year(p.data.died?.date);
  const c = p.data.born?.circa ? 'c. ' : '';
  if (p.data.living) return b ? `born ${b}` : 'living';
  if (b && d) return `${c}${b}–${d}`;
  if (b) return `born ${c}${b}`;
  if (d) return `died ${d}`;
  return 'dates not found';
}

export function prettyDate(d?: string) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  if (day) return `${Number(day)} ${months[Number(m) - 1]} ${y}`;
  if (m) return `${months[Number(m) - 1]} ${y}`;
  return y;
}

// Title of a captured page, which has no name in its frontmatter.
export function captureTitle(entry: any) {
  const m = /^#\s+(.+)$/m.exec(entry.body ?? '');
  return m ? m[1] : entry.id;
}

// A name cut to fit a chart label: whole if it fits, then without the nickname in quotes,
// then without the bracketed birth surname or other given name, and only then cut short.
export function fitName(p: any, max: number) {
  const full: string = p.data.name;
  const plain = full.replace(/\s*[“"][^”"]*[”"]/g, '');
  const bare = plain.replace(/\s*\([^)]*\)/g, '');
  return [full, plain, bare].find((n) => n.length <= max) ?? `${bare.slice(0, max - 1).trimEnd()}…`;
}
export const possessive = (p: any) => (p.data.sex === 'm' ? 'His' : p.data.sex === 'f' ? 'Her' : 'Their');
const kinWord = (p: any, m: string, f: string, other: string) => (p.data.sex === 'm' ? m : p.data.sex === 'f' ? f : other);

// A person's two parents as [father, mother], each { p, kind } or null, for charts that give each a fixed place.
export function parentPair(g: any, p: any) {
  const ps = (p?.data.parents ?? []).filter((x: any) => g.person[x.id]).map((x: any) => ({ p: g.person[x.id], kind: x.kind }));
  const f = ps.find((x: any) => x.p.data.sex === 'm') ?? null;
  const m = ps.find((x: any) => x !== f) ?? null;
  return [f, m];
}

// Short dates for charts: "1837–1907", "b. 1867", "d. 1854", or nothing.
export function span(p: any) {
  const b = year(p.data.born?.date), d = year(p.data.died?.date), c = p.data.born?.circa ? 'c. ' : '';
  if (b && d && !p.data.living) return `${c}${b}–${d}`;
  if (b) return `b. ${c}${b}`;
  if (d && !p.data.living) return `d. ${d}`;
  return '';
}

// The rows of a page's facts table, as written in the wiki: Fact | What we know | Confidence | Source.
export function factsOf(entry: any) {
  const rows: { fact: string; what: string; confidence: string; source: string }[] = [];
  for (const line of (entry.body ?? '').split('\n')) {
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((c: string) => c.trim());
    if (cells.length < 4 || /^-+$/.test(cells[0]) || cells[0] === 'Fact') continue;
    rows.push({ fact: cells[0], what: cells[1], confidence: cells[2], source: cells[3] });
  }
  return rows;
}

// The confidence level a cell opens with, if it opens with one: "Verified for the year" is Verified.
const LEVELS = ['Verified', 'High', 'Low', 'Family knowledge', 'Family account', 'Inference'];
export function confLevel(text?: string) {
  const t = (text ?? '').trim().toLowerCase();
  const label = LEVELS.find((l) => t.startsWith(l.toLowerCase()) && !/[a-z]/.test(t[l.length] ?? ''));
  return label ? { label, slug: label.toLowerCase().replace(' ', '-') } : null;
}

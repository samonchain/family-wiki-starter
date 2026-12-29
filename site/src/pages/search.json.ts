// The search index: one row for every page a reader might look for, written once at build time and fetched
// by the search panel the first time it opens. Each row holds what is shown in a result (name, a line of
// context) and what is matched against it: the name and other names, the years, the places and families
// it belongs to, the page's story as plain text, and what its facts table says.
import { factsOf, graph, lifespan, prettyDate, year } from '../lib/graph';

// k kind, u address, n name, s line of context, r a person's nearest kin, a other names, y years, w places and
// families, t story, f facts.
type Row = { k: string; u: string; n: string; s?: string; r?: string; a?: string[]; y?: string[]; w?: string; t?: string; f?: string[] };

// The story: everything above the page's first section, with its Markdown taken out.
function story(body?: string, max = 2400) {
  const top = (body ?? '').split(/\n## /)[0].replace(/^\s*# .*\n/, '');
  const text = top
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>|]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max).replace(/\s\S*$/, '')}…` : text;
}

// The facts table, one "Fact: what we know" for each row, as plain text. Rows naming kin are left out: the kin
// have pages of their own, and their names would bring up everyone related to them.
const KIN_ROWS = /^(parents?|children|child|sons?|daughters?|siblings|brothers?( and sisters)?|sisters?|married|marriage|divorced|spouse|husband|wife)\b/i;
function facts(entry: any) {
  return factsOf(entry)
    .filter((r) => !KIN_ROWS.test(r.fact) && r.what)
    .map((r) => `${r.fact}: ${r.what}`.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim());
}

// A short name for a result's line of kin, as the stories write it: the name used in the family (a nickname in
// quotes, or the first given name that is not a title or an initial, or failing that the initials) and the surname,
// without Jr. or III, or what follows a comma ("John Moss, the immigrant").
const TITLE = /^(dr|col|colonel|maj|major|capt|captain|gen|general|judge|rev|lt|lieut|lieutenant|mrs|mr|miss|hon|dea|deacon|sgt|sergeant|ensign|esq)\.?$/i;
const SUFFIX = /^(jr|sr|ii|iii|iv|2d|3d|esq)\.?,?$/i;
function nameParts(p: any): [string, string] {
  const full: string = p.data.name;
  const nick = /[“"]([^”"]+)[”"]/.exec(full)?.[1];
  const words = full.split(',')[0].replace(/\([^)]*\)/g, ' ').replace(/[“"][^”"]*[”"]/g, ' ').split(/\s+/).map((w) => w.replace(/,$/, '')).filter(Boolean);
  while (words.length > 1 && SUFFIX.test(words[words.length - 1])) words.pop();
  const firsts = words.slice(0, -1).filter((w) => !TITLE.test(w));
  const given = nick ?? firsts.find((w) => !/^[A-Z]\.$/.test(w)) ?? firsts.join(' ');
  // A surname of two words keeps its particle: "Van Dyke", "de la Mare".
  const n = words.length, particle = n > 2 && /^(van|von|de|del|della|der|den|la|le|du|da|di|st\.?|ten|ter)$/i.test(words[n - 2]);
  return [given, n > 1 ? words.slice(particle ? n - 2 : n - 1).join(' ') : ''];
}
// Two people named together, the surname once when they share it: "John and Anna Moss".
function pair(a: any, b?: any) {
  const [ga, sa] = nameParts(a);
  if (!b) return `${ga} ${sa}`.trim();
  const [gb, sb] = nameParts(b);
  return sa === sb ? `${ga} and ${gb} ${sa}`.trim() : `${ga} ${sa} and ${gb} ${sb}`.trim();
}
const kinWord = (p: any, m: string, f: string, other: string) => (p.data.sex === 'm' ? m : p.data.sex === 'f' ? f : other);

const firstSentence = (text: string, max = 110) => {
  const s = (/^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text).trim();
  return s.length > max ? `${s.slice(0, max - 1).replace(/\s\S*$/, '')}…` : s;
};

export async function GET() {
  const g = await graph();
  const placeName = (id?: string) => (id && g.place[id] ? g.place[id].data.name : '');
  const rows: Row[] = [];

  // Who someone is the child of, or failing that married to, so that two people of one name can be told apart.
  // The parents who raised them: adoptive parents where the archive records them, otherwise birth parents.
  const kinLine = (p: any) => {
    const adoptive = p.data.parents.filter((x: any) => x.kind === 'adoptive');
    const ps = (adoptive.length ? adoptive : p.data.parents).map((x: any) => g.person[x.id]).filter(Boolean)
      .sort((a: any, b: any) => (a.data.sex === 'm' ? 0 : 1) - (b.data.sex === 'm' ? 0 : 1));
    if (ps.length) return `${adoptive.length ? 'adopted ' : ''}${kinWord(p, 'son', 'daughter', 'child')} of ${pair(ps[0], ps[1])}`;
    const sp = g.spousesOf(p.id);
    if (sp.length) return `${kinWord(p, 'husband', 'wife', 'spouse')} of ${sp.map((x: any) => pair(x)).join(' and ')}`;
    return undefined;
  };

  for (const p of g.people) {
    const d = p.data;
    const born = placeName(d.born?.place);
    const places = [d.born?.place, d.died?.place, d.buried?.place, d.buried?.cemetery].map(placeName).filter(Boolean);
    const fams = g.familiesOf(p.id).map((f: any) => f.data.surname ?? '').filter(Boolean);
    rows.push({
      k: 'person', u: `/people/${p.id}`, n: d.name,
      // "1837–1907 · born Riverton, Ohio", or for someone with no death date, "born 1845 in Riverton, Ohio".
      s: !born ? lifespan(p) : lifespan(p).startsWith('born') ? `${lifespan(p)} in ${born}` : `${lifespan(p)} · born ${born}`,
      r: kinLine(p),
      a: d.aliases.length ? d.aliases : undefined,
      y: [year(d.born?.date), year(d.died?.date)].filter(Boolean),
      w: [...new Set([...places, ...fams])].join(' '),
      t: story(p.body),
      f: facts(p),
    });
  }
  for (const f of g.families) {
    rows.push({ k: 'family', u: `/families/${f.id}`, n: f.data.name, s: f.data.summary, w: f.data.surname ?? '', t: story(f.body), f: facts(f) });
  }
  for (const pl of g.places) {
    const t = story(pl.body);
    rows.push({ k: 'place', u: `/places/${pl.id}`, n: pl.data.name, s: firstSentence(t), t, f: facts(pl) });
  }
  for (const e of g.events) {
    const d = e.data;
    rows.push({ k: 'event', u: `/events/${e.id}`, n: d.name, s: [prettyDate(d.date), placeName(d.place)].filter(Boolean).join(' · '), y: [year(d.date)], w: placeName(d.place), t: story(e.body), f: facts(e) });
  }
  for (const o of g.organizations) {
    const t = story(o.body);
    rows.push({ k: 'organization', u: `/organizations/${o.id}`, n: o.data.name, s: firstSentence(t), w: placeName(o.data.place as string), t, f: facts(o) });
  }
  // A scrapbook item's kind as the scrapbook names it.
  const kindLabel: Record<string, string> = {
    portrait: 'Portrait', group: 'Group photograph', place: 'Place', gravestone: 'Gravestone', newspaper: 'In the papers',
    'vital-record': 'Births, marriages & deaths', census: 'Census', military: 'Military', travel: 'Passports & travel',
    book: 'Books & histories', directory: 'Directories & registers', school: 'School & college', letter: 'Letters & papers',
  };
  for (const m of g.media) {
    const kind = (m.data as any).kind;
    rows.push({ k: 'scrapbook', u: `/scrapbook/${m.id}`, n: m.data.name, s: [kindLabel[kind] ?? kind, m.data.date && prettyDate(m.data.date)].filter(Boolean).join(' · '), y: m.data.date ? [year(m.data.date)] : undefined });
  }
  for (const t of g.topics) {
    const text = story(t.body);
    rows.push({ k: 'topic', u: `/topics/${t.id}`, n: t.data.name, s: firstSentence(text), t: text });
  }
  for (const s of g.sources) {
    const d: any = s.data;
    rows.push({ k: 'source', u: `/sources/${s.id}`, n: d.name, s: [d.kind && d.kind[0].toUpperCase() + d.kind.slice(1), d.date && year(d.date)].filter(Boolean).join(' · '), y: d.date ? [year(d.date)] : undefined });
  }

  for (const r of rows) if (r.f && !r.f.length) delete r.f;
  return new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

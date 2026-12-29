// Search over the index that search.json.ts writes. Runs in the browser.
//
// A query is split into words, and a page is found only when every word is found on it. Each word is looked
// for, best first, in the page's name, its other names, its years, its places and families, and its story and
// facts table; a
// word matches the start of a word there ("bar" finds Barnaby), and a word of four letters or more may also be one
// letter out ("Barnby" finds Barnaby), since old records spell names many ways; those
// count for less than a match as typed.
// Case, accents and punctuation are ignored.

export type Row = { k: string; u: string; n: string; s?: string; r?: string; a?: string[]; y?: string[]; w?: string; t?: string; f?: string[] };
type Prepared = Row & { nameW: string[]; aliasW: string[]; placeW: string[]; years: string[]; text: string; nameN: string };
// `named`: every word of the query was found in the page's name, other names or years, not only in its places or
// story.
export type Hit = { row: Row; score: number; named: boolean; viaAlias?: string; snippet?: string; tokens: string[] };

export const KINDS: Record<string, [string, number]> = {
  // kind: [group heading, weight when two pages score alike]
  person: ['People', 6],
  family: ['Families', 5],
  place: ['Places', 4],
  event: ['Events', 3],
  organization: ['Organizations', 3],
  topic: ['Topics', 2],
  scrapbook: ['Scrapbook items', 1],
  source: ['Sources', 1],
};

export const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = (s?: string) => (s ? norm(s).split(' ').filter(Boolean) : []);

export function prepare(rows: Row[]): Prepared[] {
  return rows.map((r) => ({
    ...r,
    nameW: words(r.n),
    aliasW: (r.a ?? []).flatMap(words),
    placeW: words(r.w),
    years: r.y ?? [],
    text: ` ${norm(r.t ?? '')} ${(r.f ?? []).map(norm).join(' ')} `,
    nameN: norm(r.n),
  }));
}

// Whether two words are at most `max` edits apart: a letter added, dropped or changed, or two letters swapped.
function near(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return false;
  const prev2: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      low = Math.min(low, v);
    }
    if (low > max) return false;
    prev2.splice(0, prev2.length, ...prev);
    prev.splice(0, prev.length, ...cur);
  }
  return prev[b.length] <= max;
}

// How well one query word matches a list of words: whole word, start of a word, or one letter out.
function inWords(tok: string, list: string[], [exact, prefix, fuzzy]: number[]) {
  let best = 0;
  const slack = tok.length >= 8 ? 2 : 1;
  for (const w of list) {
    if (w === tok) return exact;
    if (w.startsWith(tok)) best = Math.max(best, prefix);
    else if (fuzzy && tok.length >= 4 && !/\d/.test(tok) && (near(tok, w, slack) || (w.length > tok.length && near(tok, w.slice(0, tok.length), 1))))
      best = Math.max(best, fuzzy);
  }
  return best;
}

export function search(index: Prepared[], query: string): Hit[] {
  const q = norm(query);
  const tokens = q.split(' ').filter(Boolean);
  if (!tokens.length) return [];
  const hits: Hit[] = [];
  for (const r of index) {
    let score = 0, viaAlias: string | undefined, textTok = '';
    let ok = true, named = true;
    for (const tok of tokens) {
      const name = inWords(tok, r.nameW, [100, 80, 50]);
      const alias = inWords(tok, r.aliasW, [90, 70, 45]);
      // "1880s" finds any year in that decade.
      const decade = /^(\d{3})0s$/.exec(tok);
      const yr = r.years.some((y) => y === tok || (decade && y.startsWith(decade[1]))) ? 60 : 0;
      const place = inWords(tok, r.placeW, [40, 30, 0]);
      let text = 0;
      if (tok.length >= 3) {
        if (r.text.includes(` ${tok}`)) { text = 12; if (!textTok && Math.max(name, alias, yr, place) === 0) textTok = tok; }
      }
      const best = Math.max(name, alias, yr, place, text);
      if (!best) { ok = false; break; }
      if (!Math.max(name, alias, yr)) named = false;
      if (alias > name && alias === best) viaAlias = r.a?.find((a) => words(a).some((w) => w.startsWith(tok) || w === tok));
      score += best;
    }
    if (!ok) continue;
    // The whole query as the start of the name, or the whole name, counts most of all.
    if (r.nameN === q) score += 120;
    else if (r.nameN.startsWith(q)) score += 60;
    // A surname is often what is typed: a match on a name's last word counts a little more than one in the middle.
    if (r.nameW.length > 1 && r.nameW[r.nameW.length - 1].startsWith(tokens[tokens.length - 1])) score += 8;
    score += KINDS[r.k]?.[1] ?? 0;
    hits.push({ row: r, score, named, viaAlias, tokens, snippet: textTok ? snippetFor(r.t ?? '', textTok) ?? (r.f ?? []).map((f) => snippetFor(f, textTok)).find(Boolean) : undefined });
  }
  // Equal scores go in order of the first year a page gives (a birth, an event), the earliest first; then by name.
  const first = (h: Hit) => Number(h.row.y?.[0]) || 9999;
  return hits.sort((a, b) => b.score - a.score || first(a) - first(b) || a.row.n.localeCompare(b.row.n));
}

// The results in groups, one for each kind of page, in a fixed order: people, families, places and the rest. A
// group in which some page was found by its name comes before one whose pages were found only by their places or
// stories, so that "Riverton" shows the place before the people born there.
export function grouped(hits: Hit[]) {
  const groups = new Map<string, Hit[]>();
  for (const h of hits) (groups.get(h.row.k) ?? groups.set(h.row.k, []).get(h.row.k)!).push(h);
  const order = Object.keys(KINDS);
  const rank = ([k, list]: [string, Hit[]]) => (list.some((h) => h.named) ? 0 : 100) + (order.indexOf(k) + 1 || 99);
  return [...groups].sort((a, b) => rank(a) - rank(b));
}

// About a line of the story around the first place a query word starts a word in it, cut at word boundaries.
function snippetFor(orig: string, tok: string) {
  // The story folded letter for letter, so that a place found in it is the same place in the original.
  const folded = ` ${orig.split('').map((c) => { const b = c.normalize('NFD')[0].toLowerCase(); return /[\p{L}\p{N}]/u.test(b) ? b : ' '; }).join('')}`;
  const at = folded.indexOf(` ${tok}`);
  if (at < 0) return undefined;
  let start = Math.max(0, at - 50), end = Math.min(orig.length, at + 90);
  if (start > 0) start = orig.indexOf(' ', start) + 1 || start;
  if (end < orig.length && orig.lastIndexOf(' ', end) > at) end = orig.lastIndexOf(' ', end);
  return `${start > 0 ? '…' : ''}${orig.slice(start, end).trim()}${end < orig.length ? '…' : ''}`;
}

// Text as HTML, with the start of every word that a query word begins marked.
export function mark(text: string, tokens: string[]) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let out = '', last = 0;
  for (const m of text.matchAll(/[\p{L}\p{N}’']+/gu)) {
    const w = m[0], at = m.index!;
    const n = norm(w);
    const tok = tokens.filter((t) => n.startsWith(t)).sort((a, b) => b.length - a.length)[0];
    if (!tok) continue;
    // Find how many of the word's own characters make up the matched start.
    let len = 0, seen = 0;
    while (len < w.length && seen < tok.length) { seen += norm(w[len]).length; len++; }
    out += esc(text.slice(last, at)) + `<mark>${esc(w.slice(0, len))}</mark>`;
    last = at + len;
  }
  return out + esc(text.slice(last));
}

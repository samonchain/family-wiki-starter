// Family charts that read left to right, younger to older, as the home page's ancestor charts do. Each
// person has a line of their own: the name sits on it, or a card is set over it. Brothers and sisters meet
// in a bracket at their lines' right-hand ends, which runs on to their parents; a couple meets in a bracket at
// the left-hand ends, which runs on to their children. Solid is a birth, dashed an adoption, dotted a parent
// not found. Everything here is layout only: it returns segments and labels for a component to draw.
import { parentPair } from './graph';

export type Seg = { kind: string; x1: number; y1: number; x2: number; y2: number };
// A person's place: their line starts at `x` and runs `w` pixels, at height `y`. `max` is how many
// characters of name fit on it.
export type Label = { p?: any; x: number; y: number; w: number; max: number; cls?: string; pre?: string; text?: string };
export type Chart = { segs: Seg[]; labels: Label[]; width: number; height: number };

const chars = (w: number) => Math.floor((w - 14) / 7.6);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// Moves everything down so the topmost name clears the edge, and measures the drawing.
function finish(segs: Seg[], labels: Label[], width: number): Chart {
  const ys = [...segs.flatMap((s) => [s.y1, s.y2]), ...labels.map((l) => l.y)];
  const shift = 32 - Math.min(...ys);
  for (const s of segs) { s.y1 += shift; s.y2 += shift; }
  for (const l of labels) l.y += shift;
  return { segs, labels, width: Math.ceil(width), height: Math.ceil(Math.max(...ys) + shift + 30) };
}

// The marriages of one person, each with the children it had. A child whose other parent is not among the
// spouses goes in a last group with no spouse. Marriages are ordered by their eldest child; those with none last.
export function marriages(g: any, id: string) {
  const children = g.childrenOf(id).map((c: any) => ({ p: c, kind: c.data.parents.find((x: any) => x.id === id).kind }));
  const groups: any[] = g.spousesOf(id).map((s: any) => ({ spouse: s, kids: children.filter((c: any) => c.p.data.parents.some((x: any) => x.id === s.id)) }));
  const loose = children.filter((c: any) => !groups.some((gr) => gr.kids.includes(c)));
  if (loose.length) groups.push({ spouse: null, kids: loose });
  const first = (gr: any) => (gr.kids.length ? children.indexOf(gr.kids[0]) : Infinity);
  return { children, groups: groups.sort((a, b) => first(a) - first(b)) };
}

// One person's chart: their children on the left, then the person with each spouse, then their parents, and
// with `grand` their grandparents. Columns are `col` pixels wide; rows `row` apart.
export function hourglass(g: any, id: string, col: number, grand: boolean, row = 56): Chart {
  const self = g.person[id];
  const parents = parentPair(g, self);
  const { groups } = marriages(g, id);
  const kidsCol = groups.some((gr) => gr.kids.length);
  const a = kidsCol ? col : 0, b = a + col, c = b + col, d = c + col;
  const segs: Seg[] = [], labels: Label[] = [];
  const seg = (kind: string, x1: number, y1: number, x2: number, y2: number) => segs.push({ kind, x1, y1, x2, y2 });
  const fit = chars(col), half = row / 2;
  const S = 0;
  seg('birth', a, S, b, S);
  labels.push({ p: self, x: a, y: S, w: col, max: fit - 2, cls: 'self' });

  let deep = false;
  const up = parents.some(Boolean);
  if (up) {
    const py = (i: number) => (i === 0 ? S - row : S + row);
    seg('birth', b, py(0), b, py(1));
    parents.forEach((slot: any, i: number) => {
      const y = py(i);
      seg(slot ? slot.kind : 'unknown', b, y, c, y);
      labels.push(slot ? { p: slot.p, x: b, y, w: col, max: fit } : { x: b, y, w: col, max: fit, text: 'not found' });
      const gp = slot && grand ? parentPair(g, slot.p) : [null, null];
      if (gp.some(Boolean)) {
        deep = true;
        seg('birth', c, y - half, c, y + half);
        gp.forEach((gs: any, j: number) => {
          const gy = j === 0 ? y - half : y + half;
          seg(gs ? gs.kind : 'unknown', c, gy, d, gy);
          labels.push(gs ? { p: gs.p, x: c, y: gy, w: col, max: fit } : { x: c, y: gy, w: col, max: fit, text: 'not found' });
        });
      }
    });
  }

  // Each spouse sits below the person, the two lines joined at the left in one bracket with the children.
  // With more than one marriage, each marriage's children have a bracket of their own, set a little left.
  const multi = groups.length > 1, kb = multi ? a - 24 : a;
  let T = S, bottom = S;
  const spine: number[] = [S];
  groups.forEach((gr, k) => {
    const spread = half * Math.max(0, gr.kids.length - 1);
    T = k === 0 ? S + row * 1.5 : Math.max(T + row * 1.5, bottom + row + spread);
    seg(gr.spouse ? 'birth' : 'unknown', a, T, b, T);
    labels.push(gr.spouse ? { p: gr.spouse, x: a, y: T, w: col, max: fit - 3, pre: 'm. ' } : { x: a, y: T, w: col, max: fit, text: 'other parent not found' });
    spine.push(T);
    const kys = gr.kids.map((_: any, j: number) => T - spread + row * j);
    gr.kids.forEach((kid: any, j: number) => {
      seg(kid.kind, 0, kys[j], kb, kys[j]);
      labels.push({ p: kid.p, x: 0, y: kys[j], w: kb, max: chars(kb) });
    });
    if (multi && kys.length) {
      seg('birth', kb, Math.min(kys[0], T), kb, Math.max(kys[kys.length - 1], T));
      seg('birth', kb, T, a, T);
    } else spine.push(...kys);
    bottom = Math.max(T, kys.length ? kys[kys.length - 1] : T);
  });
  if (spine.length > 1) seg('birth', a, Math.min(...spine), a, Math.max(...spine));
  return finish(segs, labels, up ? (deep ? d : c) : b);
}

// A family line: everyone on the family page, one generation to a column, the youngest on the left. Order
// within a column follows the descent (a few passes that put children beside their parents and parents beside
// their children), then each couple is centred on its children where there is room.
//
// How it is drawn. Each column ends in a gutter `GUT` wide, and all the joining is done there, so a line that
// only happens to be level with another never touches it. A husband and wife are joined at the left-hand ends
// of their lines by a short bracket. Brothers and sisters run on to one upright in the gutter, and that upright
// is joined to their parents once: at the middle of the couple's bracket, or at the line of a parent who stands
// alone. People who are not that family's parents begin clear of the upright.
export function lineChart(g: any, ids: string[], COL = 276, ROW = 64): Chart {
  const GUT = 36, LEN = COL - GUT, PAD = 12;
  const M = new Set(ids.filter((x) => g.person[x]));
  const P = (x: string) => g.person[x];
  const gen = (x: string) => P(x).data.generation ?? 0;
  const parentsIn = (x: string) => P(x).data.parents.filter((r: any) => M.has(r.id));
  const parentIds = (m: string) => parentsIn(m).map((p: any) => p.id as string);
  const spousesIn = (x: string) => g.spousesOf(x).map((s: any) => s.id as string).filter((s: string) => M.has(s) && gen(s) === gen(x));
  const childrenIn = (x: string) => g.childrenOf(x).map((c: any) => c.id as string).filter((c: string) => M.has(c));
  const gens = [...new Set([...M].map(gen))].sort((a, b) => a - b);
  const colOf = (x: string) => gens.indexOf(gen(x));

  // Units: people joined by marriage in one column, as a chain (a person married twice sits between the two).
  const unitOf = new Map<string, string[]>();
  for (const x of M) {
    if (unitOf.has(x)) continue;
    const seen = new Set<string>([x]), stack = [x];
    while (stack.length) for (const s of spousesIn(stack.pop()!)) if (!seen.has(s)) { seen.add(s); stack.push(s); }
    let chain = [...seen];
    if (chain.length > 2) {
      const hub = chain.find((c) => spousesIn(c).length > 1) ?? chain[0];
      const others = chain.filter((c) => c !== hub);
      chain = [others[0], hub, ...others.slice(1)];
    }
    for (const c of chain) unitOf.set(c, chain);
  }
  const cols: string[][][] = gens.map(() => []);
  const visited = new Set<string[]>();
  const walk = (u: string[]) => {
    if (visited.has(u)) return;
    visited.add(u);
    cols[colOf(u[0])].push(u);
    for (const m of u) for (const k of childrenIn(m)) walk(unitOf.get(k)!);
  };
  for (const x of ids) if (M.has(x)) walk(unitOf.get(x)!);

  const slot = new Map<string, number>();
  const number = () => cols.forEach((column) => { let i = 0; for (const u of column) for (const m of u) slot.set(m, i++); });
  const key = (u: string[], rel: (m: string) => string[]) => {
    const xs = u.flatMap(rel).filter((x) => slot.has(x)).map((x) => slot.get(x)!);
    return xs.length ? mean(xs) : mean(u.map((m) => slot.get(m)!));
  };
  number();
  for (let pass = 0; pass < 4; pass++) {
    for (let c = cols.length - 2; c >= 0; c--) { cols[c].sort((a, b) => key(a, parentIds) - key(b, parentIds)); number(); }
    for (let c = 1; c < cols.length; c++) {
      // A couple with no children here stands after the brothers and sisters who have some, and not between
      // one of them and that one's children.
      const has = (u: string[]) => u.some((m) => childrenIn(m).some((k) => slot.has(k)));
      const k = new Map<string[], number>();
      for (const u of cols[c]) if (has(u)) k.set(u, key(u, childrenIn));
      for (const u of cols[c]) if (!has(u)) {
        const mine = new Set(u.flatMap(parentIds));
        const sibs = cols[c].filter((v) => has(v) && v.some((m) => parentIds(m).some((p) => mine.has(p))));
        k.set(u, sibs.length ? Math.max(...sibs.map((v) => k.get(v)!)) + 0.01 : key(u, childrenIn));
      }
      cols[c].sort((a, b) => k.get(a)! - k.get(b)!);
      number();
    }
  }
  for (const column of cols) for (const u of column) if (u.length === 2) {
    const k = (m: string) => { const xs = parentIds(m).map((p) => slot.get(p)!); return xs.length ? mean(xs) : slot.get(m)!; };
    if (k(u[0]) > k(u[1])) u.reverse();
  }
  number();

  // Heights. First a plain stacking: from the youngest column out, each unit level with its children where
  // the column leaves room. Then the columns are settled against each other: over and over, every unit asks to
  // stand level with its children and with its parents, and each column grants as much of that as it can
  // while keeping its order and its spacing. So a family that fans out toward the young and one that fans out
  // toward the old both end with short joins.
  const GAP = 36, y = new Map<string, number>();
  const size = (u: string[]) => u.length * ROW;
  const put = (u: string[], at: number) => u.forEach((m, i) => y.set(m, at + (i - (u.length - 1) / 2) * ROW));
  const centre = (u: string[]) => mean(u.map((m) => y.get(m)!));
  for (let c = 0; c < cols.length; c++) {
    let low = -GAP;
    for (const u of cols[c]) {
      const kids = u.flatMap(childrenIn).filter((k) => y.has(k));
      const want = kids.length ? mean(kids.map((k) => y.get(k)!)) : low + GAP + size(u) / 2;
      const at = Math.max(want, low + GAP + size(u) / 2);
      put(u, at);
      low = at + size(u) / 2;
    }
  }
  // Where a unit would stand if it had the column to itself.
  const wish = (u: string[]) => {
    const pulls: number[] = [];
    const kids = [...new Set(u.flatMap(childrenIn))];
    if (kids.length) pulls.push(mean(kids.map((k) => y.get(k)!)));
    const up = u.filter((m) => parentIds(m).length).map((m) => mean(parentIds(m).map((q) => y.get(q)!)) - (u.indexOf(m) - (u.length - 1) / 2) * ROW);
    if (up.length) pulls.push(mean(up));
    return pulls.length ? mean(pulls) : centre(u);
  };
  // The nearest places to those wishes that keep the column's order and spacing (pooling neighbours that
  // would otherwise overlap, so they share the move).
  const settle = (column: string[][]) => {
    const off: number[] = [];
    column.forEach((u, i) => off.push(i ? off[i - 1] + (size(column[i - 1]) + size(u)) / 2 + GAP : 0));
    const pools: { sum: number; n: number }[] = [];
    column.forEach((u, i) => {
      pools.push({ sum: wish(u) - off[i], n: 1 });
      while (pools.length > 1 && pools[pools.length - 2].sum / pools[pools.length - 2].n > pools[pools.length - 1].sum / pools[pools.length - 1].n) {
        const last = pools.pop()!;
        pools[pools.length - 1].sum += last.sum;
        pools[pools.length - 1].n += last.n;
      }
    });
    let i = 0;
    for (const pool of pools) for (let k = 0; k < pool.n; k++, i++) put(column[i], pool.sum / pool.n + off[i]);
  };
  for (let pass = 0; pass < 24; pass++) {
    for (let c = 0; c < cols.length; c++) settle(cols[c]);
    for (let c = cols.length - 1; c >= 0; c--) settle(cols[c]);
  }
  for (const [m, v] of y) y.set(m, Math.round(v));

  // Drawing: see the note above the function.
  const segs: Seg[] = [], labels: Label[] = [];
  const seg = (kind: string, x1: number, y1: number, x2: number, y2: number) => segs.push({ kind, x1, y1, x2, y2 });
  const x0 = (m: string) => PAD + colOf(m) * COL;
  const Y = (m: string) => y.get(m)!;
  const marriedIn = (m: string) => !parentsIn(m).length && spousesIn(m).some((s: string) => parentsIn(s).length);
  for (const m of M) {
    // The line of someone whose parents are not here stops short, well clear of the gutter's uprights.
    seg('birth', x0(m), Y(m), x0(m) + LEN - (parentsIn(m).length ? 0 : 18), Y(m));
    labels.push({ p: P(m), x: x0(m), y: Y(m), w: LEN, max: chars(LEN) - (marriedIn(m) ? 3 : 0), pre: marriedIn(m) ? 'm. ' : undefined });
  }
  // Couples: two people who stand together in a column are joined at the left.
  const WED = 10;
  for (const column of cols) for (const u of column) {
    for (let i = 0; i + 1 < u.length; i++) seg('birth', x0(u[i]) - WED, Y(u[i]), x0(u[i]) - WED, Y(u[i + 1]));
    if (u.length > 1) for (const m of u) seg('birth', x0(m) - WED, Y(m), x0(m), Y(m));
  }
  // Families: the children of the same parents, by birth or by adoption.
  type Fam = { from: string[]; kids: string[]; kind: string };
  const fams = new Map<string, Fam>();
  for (const k of M) for (const kind of ['birth', 'adoptive']) {
    const ps = parentsIn(k).filter((p: any) => p.kind === kind).map((p: any) => p.id as string).sort();
    if (!ps.length) continue;
    const id = `${kind}:${ps.join('+')}`;
    if (!fams.has(id)) fams.set(id, { from: ps, kids: [], kind });
    fams.get(id)!.kids.push(k);
  }
  const taken = new Map<number, { lo: number; hi: number; level: number }[]>();
  for (const f of fams.values()) {
    const c0 = Math.min(...f.from.map(colOf));
    const near = f.from.filter((m) => colOf(m) === c0), far = f.from.filter((m) => colOf(m) !== c0);
    const X = x0(near[0]);
    const unit = unitOf.get(near[0])!;
    const together = near.length === 2 && unit.includes(near[1]) && Math.abs(unit.indexOf(near[0]) - unit.indexOf(near[1])) === 1;
    // A couple's children join the couple's bracket at its middle. If someone else's line comes into the same
    // gutter at that very height it would seem to run on into this family, so the join moves up or down the
    // bracket until it is clear of them.
    let hang = near.map(Y);
    if (together) {
      const mid = mean(near.map(Y));
      const others = [...M].filter((m) => !f.kids.includes(m) && (colOf(m) === c0 - 1 || (colOf(m) < c0 && parentsIn(m).some((q: any) => colOf(q.id) >= c0)))).map(Y);
      const clear = (v: number) => others.every((o) => Math.abs(o - v) >= 10);
      hang = [[0, -12, 12, -20, 20].map((d) => mid + d).find(clear) ?? mid];
    }
    const ys = [...f.kids.map(Y), ...hang, ...far.map(Y)];
    const lo = Math.min(...ys), hi = Math.max(...ys);
    const here = taken.get(X) ?? [];
    let level = 0;
    while (here.some((t) => t.level === level && t.lo < hi + 6 && lo < t.hi + 6)) level++;
    here.push({ lo, hi, level });
    taken.set(X, here);
    // The first upright stands just past the children's lines; one that would overlap it steps to the right.
    const bx = X - GUT + 8 + 9 * Math.min(level, 1);
    if (hi > lo) seg(f.kind, bx, lo, bx, hi);
    if (together) seg(f.kind, bx, hang[0], X - WED, hang[0]);
    else for (const m of near) seg(f.kind, bx, Y(m), X, Y(m));
    for (const m of far) seg(f.kind, bx, Y(m), x0(m), Y(m));
    for (const k of f.kids) seg(f.kind, x0(k) + LEN, Y(k), bx, Y(k));
  }
  return finish(segs, labels, PAD + gens.length * COL - GUT);
}

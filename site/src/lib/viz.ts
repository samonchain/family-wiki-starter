// Queries and layouts for the pages that draw the family as a whole: the home page's wall of portraits and its
// bubbles, the maps, a family's page. All of it is read from the one graph, at build time.
import { execSync } from 'node:child_process';
import { hierarchy, pack } from 'd3-hierarchy';
import { geoAlbers, geoMercator, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import usTopo from 'us-atlas/states-10m.json';
import landTopo from 'world-atlas/land-50m.json';
import { REGIONS_SET, SIDES, type Region } from './family';
import { graph, small, thumb, year } from './graph';

const yearsOf = (p: any) => [p.data.born?.date, p.data.died?.date].filter(Boolean).map((d: string) => Number(year(d)));
const initials = (name: string) => name.replace(/[“"(][^”")]*[”")]/g, '').split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).slice(0, 2).join('');

// A list in a fixed scattered order: every seventh item, or the next step up that shares no factor with the
// list's length, so each item comes up exactly once.
function scatter<T>(list: T[]): T[] {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  let step = 7;
  while (list.length > 1 && gcd(step, list.length) !== 1) step++;
  return list.map((_, i) => list[(i * step) % list.length]);
}

// Worked out once and kept: nearly every page asks for it.
let modelled: Promise<any> | undefined;
export const model = () => (modelled ??= build());

async function build() {
  const g = await graph();
  const { media } = g;
  rememberPlaces(g.places);

  // A photograph of someone, never a gravestone: the portrait their page names, else the oldest.
  const face = (id: string) => {
    const item = g.photosOf(id).find((m: any) => m.data.kind === 'portrait' || m.data.kind === 'group');
    const src = item ? thumb(item) : null;
    return src ? { id, src, small: small(item), p: g.person[id], item } : null;
  };
  // One face per photograph file, so a group crop shared by several people appears once.
  const faces = (ids: string[], opts: { living?: boolean; groups?: boolean } = {}) => {
    const seen = new Set<string>(), out: any[] = [];
    for (const id of ids) {
      const f = face(id);
      if (!f || seen.has(f.src) || (!opts.living && f.p.data.living) || (!opts.groups && f.item.data.kind !== 'portrait')) continue;
      seen.add(f.src);
      out.push(f);
    }
    return out;
  };
  const byBirth = (a: any, b: any) => (a.p.data.born?.date ?? '9').localeCompare(b.p.data.born?.date ?? '9');
  const allFaces = faces(g.people.map((p: any) => p.id)).sort(byBirth);
  // The wall of portraits: people no longer living, each of them once, by the portrait their page leads with.
  // They are put in a fixed scattered order, so any stretch of the wall mixes the two sides and every era, and
  // the wall is the same on every visit until a portrait is added.
  const wall = scatter(allFaces);

  const stats = (f: any) => {
    const members = f.data.people.map((id: string) => g.person[id]).filter(Boolean);
    const ys = members.flatMap(yearsOf);
    // A family with someone living runs to the present: `to` is this year, for drawing, and `until` is the word
    // to print. Otherwise both are the latest year on any member's page.
    const living = members.some((p: any) => p.data.living);
    const last = ys.length ? Math.max(...ys) : null;
    return {
      f, members, count: members.length, living,
      from: ys.length ? Math.min(...ys) : null, to: living ? new Date().getFullYear() : last, until: living ? 'present' : last,
      generations: new Set(members.map((p: any) => p.data.generation)).size,
      places: f.data.places.length,
      faces: faces(f.data.people, { living: true, groups: true }),
    };
  };
  const family = Object.fromEntries(g.families.map((f: any) => [f.id, stats(f)]));
  const linesOf = (side: string) => g.families.filter((f: any) => f.data.kind === 'line' && f.data.side === side).map((f: any) => family[f.id]).sort((a: any, b: any) => b.count - a.count);
  // Everyone on a side, counted once: the side's own page and every line that joined it. The couple who join the
  // two families, and those who come after them, are of both sides and count in each.
  const sideTotal = (side: string) => g.people.filter((p: any) => p.data.side === side || p.data.side === 'both').length;

  // The earliest year on any of those pages; none where no date is known yet.
  const thisYear = new Date().getFullYear();
  const sideFrom = (side: string) => { const ys = g.people.filter((p: any) => p.data.side === side || p.data.side === 'both').flatMap(yearsOf); return ys.length ? Math.min(...ys) : null; };

  const allYears = g.people.flatMap(yearsOf);
  const totals = {
    dated: allYears.length > 0,
    people: g.people.length, living: g.people.filter((p: any) => p.data.living).length,
    generations: new Set(g.people.map((p: any) => p.data.generation)).size,
    from: Math.min(thisYear, ...allYears), to: Math.max(...(allYears.length ? allYears : [thisYear])),
    places: g.places.filter((p: any) => p.data.kind !== 'cemetery').length, cemeteries: g.places.filter((p: any) => p.data.kind === 'cemetery').length, events: g.events.length, media: g.media.length,
    photographs: g.media.filter((m: any) => ['portrait', 'group', 'place'].includes(m.data.kind)).length,
    sources: g.sources.length, families: g.families.length,
    withPhoto: g.people.filter((p: any) => face(p.id)).length,
  };

  // How many people and events point at each place, and from which side of the family.
  const placeUse: Record<string, { n: number; sides: Set<string> }> = {};
  const use = (place: string | undefined, side: string) => {
    if (!place || !g.place[place]) return;
    const u = (placeUse[place] ??= { n: 0, sides: new Set() });
    u.n++;
    if (side) u.sides.add(side);
  };
  for (const p of g.people) for (const k of ['born', 'died', 'buried']) use(p.data[k]?.place, p.data.side);
  for (const e of g.events) use(e.data.place, g.person[e.data.participants[0]]?.data.side ?? '');
  const placeSide = (id: string) => {
    const of = placeUse[id]?.sides ?? new Set<string>();
    if (of.size === 0) return 'none';
    return of.size > 1 || of.has('both') ? 'both' : [...of][0];
  };

  return { g, face, faces, allFaces, wall, family, linesOf, sideTotal, sideFrom, totals, placeUse, placeSide, initials, regions: REGIONS };
}

// ---- The bubbles: one circle per family, its area the number of people on its page; a side holds its own
// name line and every line that married into it.
export function bubbles(m: any, side: string, size: number, scale = 1) {
  const s = SIDES.find((x) => x.side === side)!;
  const own = m.family[s.id];
  const kids = [{ fam: own, core: true, value: own.count }, ...m.linesOf(side).map((fam: any) => ({ fam, core: false, value: fam.count }))];
  const root = hierarchy({ children: kids } as any).sum((d: any) => (d.fam ? Math.max(1, d.value) : 0));
  const d = size * scale, off = (size - d) / 2;
  pack().size([d, d]).padding(size * 0.012)(root as any);
  return {
    r: (root as any).r, cx: (root as any).x + off, cy: (root as any).y + off,
    nodes: (root.children ?? []).map((n: any) => ({ ...n.data, x: n.x + off, y: n.y + off, r: n.r })),
  };
}

// ---- Maps, drawn at build time from the wiki's own coordinates; no map service is called.
const land = feature(landTopo as any, (landTopo as any).objects.land);
const stateLines = mesh(usTopo as any, (usTopo as any).objects.states, (a: any, b: any) => a !== b);
const contiguousUS = (c: any) => c.lon > -125 && c.lon < -66 && c.lat > 24 && c.lat < 50;
export const within = (r: Region, c: any) => !!c && c.lon > r.west && c.lon < r.east && c.lat > r.south && c.lat < r.north;
// The state or country a place is in: the end of its name.
export const landOf = (p: any): string => { const n = p.data.name.replace(/\s*\([^)]*\)/g, '').split(',').pop()!.trim(); return n === 'New York City' ? 'New York' : n; };

// The parts of the world the maps show. family.json may name them (`regions`, each a box of longitude and latitude).
// Where it does not, they are worked out from the places themselves: those within two thousand kilometres of one
// another are drawn on one map, the four largest groups at most (a place on its own gets no map while there are others), each named for the states or countries in it.
const km = (a: any, b: any) => { const rad = Math.PI / 180, x = (b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad), y = (b.lat - a.lat) * rad; return 6371 * Math.hypot(x, y); };
function findRegions(places: any[]): Region[] {
  const left = places.filter((p) => p.data.coordinates), groups: any[][] = [];
  while (left.length) {
    const group = [left.shift()!];
    for (let i = 0; i < group.length; i++) {
      for (let j = left.length - 1; j >= 0; j--) if (km(group[i].data.coordinates, left[j].data.coordinates) < 2000) group.push(...left.splice(j, 1));
    }
    groups.push(group);
  }
  groups.sort((a, b) => b.length - a.length);
  return groups.filter((x, i) => i === 0 || x.length > 1).slice(0, 4).map((group, i) => {
    const lons = group.map((p) => p.data.coordinates.lon), lats = group.map((p) => p.data.coordinates.lat);
    const n: Record<string, number> = {};
    for (const p of group) n[landOf(p)] = (n[landOf(p)] ?? 0) + 1;
    const lands = Object.entries(n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
    const label = lands.length > 3 ? `${lands[0]}, ${lands[1]} and beyond` : lands.length > 1 ? `${lands.slice(0, -1).join(', ')} and ${lands.at(-1)}` : lands[0];
    return { id: `map-${i + 1}`, label, short: lands[0], west: Math.min(...lons) - 1, east: Math.max(...lons) + 1, south: Math.min(...lats) - 1, north: Math.max(...lats) + 1 };
  });
}

export function drawMap(places: any[], region: Region, w: number, h: number, pad = 28) {
  const inside = places.filter((p) => within(region, p.data.coordinates));
  const [lon, lat] = region.centre ?? [(region.west + region.east) / 2, (region.south + region.north) / 2], us = contiguousUS({ lon, lat });
  const bend = Math.max(3, (region.north - region.south) / 4);
  const proj = us ? geoAlbers().rotate([-lon, 0]).center([0, lat]).parallels([lat - bend, lat + bend]) : geoMercator();
  const at = inside.map((p) => [p.data.coordinates.lon, p.data.coordinates.lat]);
  // Places all in one spot have no extent to fit: the map is then drawn a degree about them.
  const one = at.length > 0 && at.every(([x, y]) => Math.abs(x - at[0][0]) < 0.02 && Math.abs(y - at[0][1]) < 0.02);
  const fit = one ? [[at[0][0] - 1, at[0][1] - 1], [at[0][0] + 1, at[0][1] + 1]] : at;
  proj.fitExtent([[pad, pad], [w - pad, h - pad]], { type: 'MultiPoint', coordinates: fit } as any);
  proj.clipExtent([[0, 0], [w, h]]);
  const path = geoPath(proj).digits(1);
  return {
    land: path(land as any) ?? '',
    borders: us ? path(stateLines as any) ?? '' : '',
    points: inside.map((p) => { const [x, y] = proj([p.data.coordinates.lon, p.data.coordinates.lat])!; return { p, x, y }; }),
  };
}

// One place and what lies about it. The window is close where the family's places are thick on the ground and wide
// where one stands alone; a cemetery with no coordinates of its own has no map.
const everyPlace: any[] = [], REGIONS: Region[] = [];
export function rememberPlaces(places: any[]) {
  if (everyPlace.length) return;
  everyPlace.push(...places);
  REGIONS.push(...(REGIONS_SET ?? findRegions(places)));
}
export function locator(place: any, w: number, h: number) {
  const c = place.data.coordinates;
  if (!c) return null;
  const inside = REGIONS.some((r) => within(r, c)), us = contiguousUS(c);
  const dy = inside ? 0.75 : us ? 3.5 : 7, dx = (dy * (w / h)) / Math.cos((c.lat * Math.PI) / 180);
  const proj = geoMercator().fitExtent([[0, 0], [w, h]], { type: 'MultiPoint', coordinates: [[c.lon - dx, c.lat - dy], [c.lon + dx, c.lat + dy]] } as any).clipExtent([[0, 0], [w, h]]);
  const path = geoPath(proj).digits(1), at = (p: any) => proj([p.data.coordinates.lon, p.data.coordinates.lat])!.map((v) => Math.round(v * 10) / 10);
  const [x, y] = at(place);
  const near = everyPlace.filter((p) => p.id !== place.id && p.data.kind !== 'cemetery' && p.data.coordinates).map((p) => { const [px, py] = at(p); return { p, x: px, y: py, label: '' }; })
    .filter((n) => n.x > 8 && n.x < w - 8 && n.y > 8 && n.y < h - 8 && Math.hypot(n.x - x, n.y - y) > 9)
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  // Names for the nearest few that have room for one.
  const name = (p: any) => p.data.name.split(',')[0].replace(/\s*\(.*/, '');
  const boxes = [[x - 16, y - 16, x + 26 + name(place).length * 10.5, y + 14]];
  for (const n of near) {
    const box = [n.x - 5, n.y - 11, n.x + 12 + name(n.p).length * 7.4, n.y + 9];
    if (boxes.length > 9 || box[2] > w - 4 || boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
    boxes.push(box);
    n.label = name(n.p);
  }
  return { x, y, near, land: path(land as any) ?? '', borders: us ? path(stateLines as any) ?? '' : '' };
}

// ---- What was lately added, from the log the archive already keeps: the last few "ingest:" commits.
export function latelyAdded(n: number) {
  try {
    const out = execSync('git log -n 60 --date=format:%Y-%m-%d --pretty=format:%ad%x09%s', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split('\n').map((l) => l.split('\t')).filter(([, s]) => s?.startsWith('ingest:')).slice(0, n)
      .map(([date, s]) => ({ date, text: s.replace(/^ingest:\s*/, '').replace(/^[a-z]/, (c) => c.toUpperCase()) }));
  } catch { return []; }
}

// ---- When the archive last changed: the day of its latest commit. Empty where the build has no history.
let updated: string | undefined;
export function lastUpdated() {
  if (updated === undefined) {
    try { updated = execSync('git log -n 1 --date=format:%Y-%m-%d --pretty=format:%ad', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { updated = ''; }
  }
  return updated;
}

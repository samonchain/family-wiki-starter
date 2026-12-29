// The one place the site learns whose family it shows. Everything particular to a family (its names, the couple who
// join its two sides, who keeps the wiki, the parts of the world to map) is in family.json at the top of the
// repository; this file reads it, checks it and works out the words the pages build from it.
import raw from '../../../family.json';

export type Side = { id: string; label: string; page: string };
// A box of longitude and latitude; `centre` is where its map lies flattest, the middle of the box unless given.
export type Region = { centre?: [number, number]; id: string; label: string; short: string; west: number; east: number; south: number; north: number };
const wrong = (why: string): never => { throw new Error(`family.json: ${why}`); };

const conf: any = raw;
for (const key of ['title', 'name', 'short_name']) if (!conf[key]) wrong(`"${key}" is missing`);
const sides: Side[] = conf.sides ?? [];
if (sides.length < 1 || sides.length > 2) wrong('"sides" must list one or two families');
for (const s of sides) {
  if (!/^[a-z0-9-]+$/.test(s.id ?? '') || ['both', 'none'].includes(s.id)) wrong(`the side id "${s.id}" must be lowercase letters, digits and hyphens, and not "both" or "none"`);
  if (!s.label || !s.page) wrong(`the side "${s.id}" needs a "label" and a "page"`);
}
const join: string[] = conf.join ?? [];
if (join.length !== 0 && join.length !== 2) wrong('"join" must name the two people in whom the sides meet, or be an empty list');

export const TITLE: string = conf.title;
export const NAME: string = conf.name;
export const SHORT_NAME: string = conf.short_name;
export const PLACES_LINE: string = conf.places_line ?? '';
export const CONTRIBUTE_NOTE: string = conf.contribute_note ?? '';
export const REGIONS_SET: Region[] | null = conf.regions?.length ? conf.regions : null;

// The one or two families the wiki is about. `side` is the word used in a page's frontmatter, `id` the family page.
export const SIDES = sides.map((s) => ({ side: s.id, id: s.page, label: s.label }));
export const TWO = SIDES.length === 2;
export const SIDE_IDS = [...SIDES.map((s) => s.side), 'both'] as [string, ...string[]];
// The couple in whom the two families join: the home page and the Families page show where the two families meet.
// Nothing else on the site is measured from anyone. Empty for a wiki of one family, or where nobody is named yet.
export const JOIN = join;

export const sideLabel: Record<string, string> = { ...Object.fromEntries(SIDES.map((s) => [s.side, `${s.label} family`])), both: NAME };
// The colour of a side comes from its place in the list, not its name, so the stylesheet names no family.
export const sideClass = (side?: string) => {
  if (!side) return '';
  const at = SIDES.findIndex((s) => s.side === side);
  return `rg-side-${at < 0 ? (side === 'both' ? 'both' : 'none') : at + 1}`;
};

// "Moss and Reed", or the one name.
export const NAMES = SIDES.map((s) => s.label).join(' and ');
// The name as the masthead sets it: text either side of an ampersand set in italic.
export const nameParts = (text: string) => text.split(/\s*&\s*/);

// Who receives what the family sends, and the words for them.
const keeper = conf.keeper ?? {};
if (!keeper.name || !keeper.email) wrong('"keeper" needs a "name" and an "email"');
const pronoun: string = keeper.pronoun ?? 'they';
export const KEEPER = { name: keeper.name as string, email: keeper.email as string, pronoun, adds: pronoun === 'they' ? 'they add' : `${pronoun} adds` };
export const mailto = (subject: string) => `mailto:${KEEPER.email}?subject=${encodeURIComponent(subject)}`;

export const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

// Where each kind of page lives on the site, keyed by its folder in the repo.
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

export const FOLDERS = {
  people: ['../wiki/people', '/people'],
  families: ['../wiki/families', '/families'],
  places: ['../wiki/places', '/places'],
  events: ['../wiki/events', '/events'],
  organizations: ['../wiki/organizations', '/organizations'],
  topics: ['../wiki/topics', '/topics'],
  sources: ['../sources', '/sources'],
  captures: ['../sources/captures', '/sources'],
  media: ['../media', '/scrapbook'],
};

// The ids of the pages in one of those folders. Builds run in site/, which the folders are given from. A new wiki may
// not have a folder of every kind yet.
export function pagesIn(key) {
  const dir = resolve(process.cwd(), FOLDERS[key][0]);
  return (existsSync(dir) ? readdirSync(dir) : []).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => f.slice(0, -3));
}

// id -> site path, for rewriting links between Markdown files.
export function routeMap() {
  const map = {};
  for (const key of Object.keys(FOLDERS)) for (const id of pagesIn(key)) map[id] = `${FOLDERS[key][1]}/${id}`;
  return map;
}

import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { glob, type Loader } from 'astro/loaders';
import { SIDE_IDS } from './lib/family';
import { FOLDERS, pagesIn } from './lib/routes.mjs';

const dated = z.object({ date: z.string().optional(), place: z.string().optional(), circa: z.boolean().optional(), cemetery: z.string().optional() });
const entity = z.object({ id: z.string(), type: z.string(), name: z.string() }).passthrough();

const person = entity.extend({
  aliases: z.array(z.string()).default([]),
  sex: z.enum(['m', 'f']).optional(),
  // A layer of the tree, for grouping only: people in one layer are of one generation. Lower is younger.
  generation: z.number(),
  // Which of the sides in family.json a person belongs to; 'both' from the couple who join them, down.
  side: z.enum(SIDE_IDS),
  born: dated.optional(),
  died: dated.optional(),
  buried: dated.optional(),
  living: z.boolean().default(false),
  parents: z.array(z.object({ id: z.string(), kind: z.enum(['birth', 'adoptive']), basis: z.string().optional() })).default([]),
  spouses: z.array(z.string()).default([]),
  sibling_order: z.number().optional(),
  // A short overview of the life, in plain text, shown at the head of the profile beside the portrait.
  summary: z.string().optional(),
  // The id of the media page to show first as the profile picture; otherwise the oldest portrait leads.
  portrait: z.string().optional(),
  stub: z.boolean().default(false),
});
const event = entity.extend({
  kind: z.string(), date: z.string(), place: z.string().optional(),
  participants: z.array(z.string()).default([]), confidence: z.string(), sources: z.array(z.string()).default([]),
});
// A cemetery is a place of kind 'cemetery', within the town it lies in; a person's buried.cemetery is its id.
const place = entity.extend({ coordinates: z.object({ lat: z.number(), lon: z.number() }).optional(), kind: z.string().optional(), within: z.string().optional() });
// A family: one surname line, or (kind 'side') a whole side of the family. Its members are listed here,
// eldest first, and a profile finds its families by looking for itself in these lists.
const family = entity.extend({
  kind: z.enum(['side', 'line']),
  side: z.enum(SIDE_IDS),
  surname: z.string().optional(),
  // One line for lists: who they were, where and when.
  summary: z.string().optional(),
  people: z.array(z.string()).default([]),
  places: z.array(z.string()).default([]),
  families: z.array(z.string()).default([]),
  sources: z.array(z.string()).default([]),
});
const media = entity.extend({ date: z.string().optional(), people: z.array(z.string()).default([]), files: z.array(z.string()).default([]) });

// One pattern, not a list with an exclusion in it: the watcher behind `npm run dev` reads such a list as "any file".
// Astro's loader leaves a folder with no pages alone, and so keeps showing the last page deleted from it. Here an
// empty folder empties its collection, and in `npm run dev` the first page added to it is picked up.
const load = (key: keyof typeof FOLDERS): Loader => {
  const pages = glob({ pattern: '!(README).md', base: FOLDERS[key][0] });
  return {
    ...pages,
    load: async (ctx) => {
      if (pagesIn(key).length) return pages.load(ctx);
      ctx.store.clear();
      if (!ctx.watcher) return;
      const dir = fileURLToPath(new URL(FOLDERS[key][0], ctx.config.root));
      const first = (path: string) => {
        if (dirname(path) !== dir || !pagesIn(key).length) return;
        ctx.watcher!.off('add', first);
        pages.load(ctx);
      };
      ctx.watcher.add(dir);
      ctx.watcher.on('add', first);
    },
  };
};

export const collections = {
  people: defineCollection({ loader: load('people'), schema: person }),
  families: defineCollection({ loader: load('families'), schema: family }),
  places: defineCollection({ loader: load('places'), schema: place }),
  events: defineCollection({ loader: load('events'), schema: event }),
  organizations: defineCollection({ loader: load('organizations'), schema: entity }),
  topics: defineCollection({ loader: load('topics'), schema: entity }),
  sources: defineCollection({ loader: load('sources'), schema: entity }),
  captures: defineCollection({ loader: load('captures'), schema: z.object({}).passthrough() }),
  media: defineCollection({ loader: load('media'), schema: media }),
};

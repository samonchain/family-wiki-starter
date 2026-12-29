import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkRepoLinks from './src/lib/remark-links.mjs';
import rehypeFacts from './src/lib/rehype-facts.mjs';

export default defineConfig({
  // Astro keeps each page's rendered text between builds and only a change to this file throws it away. So when a
  // plugin changes what it writes, raise its version here.
  // The two plugins are written for unified, so the pages are read by it and not by Astro's own Markdown reader.
  markdown: { processor: unified({ remarkPlugins: [remarkRepoLinks], rehypePlugins: [[rehypeFacts, { version: 3 }]] }), syntaxHighlight: false },
  // Keep a line break between two elements as a space, as HTML does. Astro's default drops it and runs words together.
  compressHTML: true,
  // Without a list of browsers the build strips the -webkit- styles that older iPhones and iPads still need.
  vite: { build: { cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari15', 'ios15'] } },
  devToolbar: { enabled: false },
  // The Tree page is gone: its first half is "Where they meet" on Families.
  // Topics is a part of The research.
  redirects: { '/tree': '/families#meet', '/topics': '/research#notes' },
});

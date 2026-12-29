// Rewrites links written for the repo (relative .md files, ./files/ images) into site paths.
import { routeMap } from './routes.mjs';

export default function remarkRepoLinks() {
  const routes = routeMap();
  const fix = (url) => {
    if (!url || /^(https?:|mailto:|#|\/)/.test(url)) return url;
    const file = url.split('#')[0].split('/').pop();
    if (/\/?files\/[^/]+$/.test(url)) return `/media/${file}`;
    if (file.endsWith('.md')) return routes[file.slice(0, -3)] ?? null;
    if (url.endsWith('/files/')) return '/scrapbook';
    return null;
  };
  const walk = (node, parent, index) => {
    if (node.type === 'image' || node.type === 'link') {
      const to = fix(node.url);
      if (to) node.url = to;
      else if (to === null && node.type === 'link') {
        // no page for this target on the site: keep the words, drop the link
        parent.children.splice(index, 1, ...node.children);
        return;
      }
    }
    if (node.children) for (let i = node.children.length - 1; i >= 0; i--) walk(node.children[i], node, i);
  };
  return (tree) => walk(tree, null, 0);
}

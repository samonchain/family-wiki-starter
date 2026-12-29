// A long list in folds with a box over it. Typing hides what does not match and opens the folds that still hold
// something; an empty box puts them back as they were. A list is [data-foldlist], holding an input [data-q], folds
// [data-group] with their entries, a count [data-count] and a line for no match [data-none]. An entry is a list item
// at the top level of a fold's lists, and, where a fold holds prose, a paragraph.
const entriesOf = (group: Element) => [...group.querySelectorAll<HTMLElement>('li, p, table')].filter((el) => !el.parentElement!.closest('li, table') );
for (const root of document.querySelectorAll<HTMLElement>('[data-foldlist]')) {
  const q = root.querySelector<HTMLInputElement>('[data-q]')!;
  const count = root.querySelector<HTMLElement>('[data-count]'), none = root.querySelector<HTMLElement>('[data-none]');
  const groups = [...root.querySelectorAll<HTMLDetailsElement>('[data-group]')].map((el) => ({
    el, n: el.querySelector<HTMLElement>('[data-n]'), was: el.querySelector('[data-n]')?.textContent ?? '', open: el.open,
    entries: entriesOf(el).map((e) => ({ e, text: (e.dataset.text ?? e.textContent ?? '').toLowerCase() })),
  }));
  let typed = false;
  const apply = () => {
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length && !typed) groups.forEach((g) => (g.open = g.el.open));
    let total = 0;
    for (const g of groups) {
      let n = 0;
      for (const { e, text } of g.entries) { const ok = words.every((w) => text.includes(w)); e.hidden = !ok; if (ok) n++; }
      total += n;
      g.el.hidden = words.length > 0 && n === 0;
      if (g.n) g.n.textContent = words.length ? `${n} found` : g.was;
      if (words.length) g.el.open = n > 0;
      else if (typed) g.el.open = g.open;
    }
    typed = words.length > 0;
    if (count) count.textContent = typed ? `${total} found` : count.dataset.all ?? '';
    if (none) none.hidden = !typed || total > 0;
  };
  q.addEventListener('input', apply);
  if (q.value) apply();
}
// A link to a fold, or to something in one, opens it.
const toHash = () => {
  const to = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const fold = to?.closest('details');
  if (fold && !fold.open) { fold.open = true; to!.scrollIntoView(); }
};
addEventListener('hashchange', toHash);
toHash();

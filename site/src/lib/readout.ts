// One readout for every chart: pointing at a mark, or tapping it on a phone, names it under the chart with a link
// to its page. On a phone the first tap names the mark and the second, or the link, opens it. A chart is a figure
// marked data-viz holding marks (links with data-name, data-detail and optionally data-go) and a .rg-readout.
for (const fig of document.querySelectorAll<HTMLElement>('[data-viz]')) {
  const out = fig.querySelector<HTMLElement>('.rg-readout');
  if (!out) continue;
  const rest = out.innerHTML;
  let cur: Element | null = null;
  const show = (a: HTMLElement | null) => {
    if (a === cur) return;
    cur?.classList.remove('is-on');
    cur = a;
    if (!a) { out.innerHTML = rest; return; }
    a.classList.add('is-on');
    const b = document.createElement('b'), s = document.createElement('span'), go = document.createElement('a');
    b.textContent = a.dataset.name ?? '';
    s.textContent = a.dataset.detail ?? '';
    go.textContent = a.dataset.go ?? 'Open their page';
    go.href = a.getAttribute('href') ?? '#';
    out.replaceChildren(b, s, go);
  };
  const mark = (e: Event) => (e.target as Element).closest<HTMLElement>('a[data-name]');
  fig.addEventListener('pointerover', (e) => { if ((e as PointerEvent).pointerType === 'mouse') { const a = mark(e); if (a) show(a); } });
  fig.addEventListener('focusin', (e) => { const a = mark(e); if (a) show(a); });
  fig.addEventListener('click', (e) => {
    const a = mark(e);
    if (a && a !== cur && window.matchMedia('(hover: none)').matches) { e.preventDefault(); show(a); }
  });
}

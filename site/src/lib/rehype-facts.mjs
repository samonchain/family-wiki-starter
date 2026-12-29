// Sets a wiki facts table as a Register book table: the confidence word gets its mark,
// and the source moves under it, so the table reads Fact | What we know | Confidence and source.
const LEVELS = ['verified', 'high', 'low', 'family knowledge', 'family account', 'inference'];

const isEl = (n, ...tags) => n.type === 'element' && tags.includes(n.tagName);
const text = (n) => (n.type === 'text' ? n.value : (n.children ?? []).map(text).join(''));
const cells = (tr) => tr.children.filter((c) => isEl(c, 'td', 'th'));

function rows(table) {
  const out = [];
  const find = (n) => { for (const c of n.children ?? []) { if (isEl(c, 'tr')) out.push(c); else if (c.type === 'element') find(c); } };
  find(table);
  return out;
}

// "Verified for the year" becomes <span class="rg-conf rg-conf--verified">Verified</span> for the year
function mark(cell) {
  const first = cell.children[0];
  if (!first || first.type !== 'text') return;
  const lead = first.value.length - first.value.trimStart().length;
  const rest = first.value.slice(lead);
  const level = LEVELS.find((l) => rest.toLowerCase().startsWith(l) && !/[a-z]/i.test(rest[l.length] ?? ''));
  if (!level) return;
  first.value = rest.slice(level.length);
  cell.children.unshift({
    type: 'element', tagName: 'span',
    properties: { className: ['rg-conf', `rg-conf--${level.replace(' ', '-')}`] },
    children: [{ type: 'text', value: rest.slice(0, level.length) }],
  });
}

function facts(table) {
  const trs = rows(table);
  if (!trs.length) return;
  const head = cells(trs[0]);
  const names = head.map((c) => text(c).trim().toLowerCase());
  const ci = names.indexOf('confidence'), si = names.indexOf('source');
  if (ci === -1) return;
  table.properties = { ...table.properties, className: ['rg-facts'] };
  const merge = si === ci + 1;
  if (merge) {
    head[ci].children = [{ type: 'text', value: 'Confidence and source' }];
    trs[0].children = trs[0].children.filter((c) => c !== head[si]);
  }
  for (const tr of trs.slice(1)) {
    const tds = cells(tr);
    if (!tds[ci]) continue;
    mark(tds[ci]);
    if (!merge || !tds[si]) continue;
    if (text(tds[si]).trim()) tds[ci].children.push({ type: 'element', tagName: 'span', properties: { className: ['rg-src'] }, children: tds[si].children });
    tr.children = tr.children.filter((c) => c !== tds[si]);
  }
}

// A table whose heading row is empty is a card: each row a name and what it is. The empty row goes.
function card(table) {
  const trs = rows(table);
  if (!trs.length || !cells(trs[0]).every((c) => isEl(c, 'th') && !text(c).trim())) return false;
  table.properties = { ...table.properties, className: ['rg-card-table'] };
  table.children = table.children.filter((c) => !isEl(c, 'thead'));
  return true;
}

// The wiki writes a date as 1811-08-06, which sorts and is exact; the site writes it 6 August 1811. Only a whole
// date is changed: 1886-87 is a run of years. What stands inside quotation marks is someone's own words and is left.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const writeDates = (value) => value.replace(/“[^”]*”|(?<![\w/-])(1[0-9]\d\d|20\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?![\w/-])/g,
  (m, y, mo, d) => (y ? `${Number(d)} ${MONTHS[Number(mo) - 1]} ${y}` : m));

export default function rehypeFacts() {
  return (tree, file) => {
    // A page kept as it was found is shown as it was found.
    const raw = /[\\/]captures[\\/]/.test(String(file?.path ?? file?.history?.[0] ?? ''));
    const walk = (node) => {
      if (isEl(node, 'table') && !card(node)) facts(node);
      if (node.type === 'text' && !raw) node.value = writeDates(node.value);
      if (isEl(node, 'code', 'pre')) return;
      for (const c of node.children ?? []) walk(c);
    };
    walk(tree);
  };
}

// The words the site uses for the kinds of evidence and the kinds of scrapbook item, kept once so that every page
// that names one says it the same way.

// What each kind of evidence is, as AGENTS.md defines it, and how far a fact resting on it alone can go.
export const EVIDENCE = [
  { k: 'record', label: 'Records', one: 'A record', most: 'Verified', note: 'Made at or near the event by someone whose business was to record it: a census sheet, a register, a gravestone, that week’s newspaper.' },
  { k: 'narrative', label: 'Accounts written afterwards', one: 'An account written afterwards', most: 'Verified for what it states outright', note: 'An obituary, a county history, a printed genealogy.' },
  { k: 'index', label: 'Indexes and transcriptions', one: 'An index or transcription', most: 'High', note: 'An entry for a record that has not itself been seen.' },
  { k: 'oral', label: 'Told by the family', one: 'Told by the family', most: 'Family knowledge', note: 'A call, a conversation, a letter of recollections.' },
  { k: 'finding-aid', label: 'Finding aids', one: 'A finding aid', most: 'High', note: 'Compiled by volunteers: memorial pages and online trees. A pointer to a record, not one.' },
];
export const evidenceOf = (s: any) => ([s.data.evidence].flat().filter(Boolean) as string[]).map((k) => EVIDENCE.find((x) => x.k === k)).filter(Boolean) as typeof EVIDENCE;

// The scrapbook's categories, and the kinds of item in each.
export const SECTIONS = [
  { id: 'people', label: 'People', kinds: ['portrait'] },
  { id: 'groups', label: 'Groups & places', kinds: ['group', 'place'] },
  { id: 'gravestones', label: 'Gravestones', kinds: ['gravestone'] },
  { id: 'papers', label: 'In the papers', kinds: ['newspaper'] },
  { id: 'records', label: 'Records', kinds: ['vital-record', 'census', 'military', 'travel'] },
  { id: 'print', label: 'In print', kinds: ['book', 'directory', 'school'] },
  { id: 'letters', label: 'Letters & papers', kinds: ['letter'] },
];
export const KIND: Record<string, string> = {
  portrait: 'Portrait', group: 'Group photograph', place: 'Place', gravestone: 'Gravestone', newspaper: 'Newspaper',
  'vital-record': 'Birth, marriage or death', census: 'Census', military: 'Military', travel: 'Passport or travel',
  book: 'Book or history', directory: 'Directory or register', school: 'School or college', letter: 'Letter or papers',
};
export const sectionOf = (kind: string) => SECTIONS.find((s) => s.kinds.includes(kind)) ?? SECTIONS[0];

// Draws the site's mark, the red ampersand on paper, as the icon files in public/: the browser tab's icon, the
// icon an iPhone puts on its home screen and the two an Android phone asks for. Run by hand when the mark changes
// (`node scripts/make-icons.mjs`); the files it writes are committed.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// The ampersand of EB Garamond Italic, the face the site is set in, as an outline (1000 units to the em, y upward,
// spanning 90..910 across and -15..718 up), so the icon needs no font where it is drawn.
const AMP = 'M413 -15Q318 -15 245 18.5Q172 52 131 111.5Q90 171 90 249Q90 322 116.5 378.5Q143 435 188.5 467.5Q234 500 290 499Q340 498 369.5 475.5Q399 453 399 416Q399 391 386 371Q373 351 350.5 339.5Q328 328 299 328Q254 328 220 354Q186 380 166.5 426.5Q147 473 147 534Q147 586 174 628Q201 670 245 694.5Q289 719 340 718Q384 717 410 695.5Q436 674 436 636Q436 616 424 603.5Q412 591 392 591Q381 591 370.5 601Q360 611 360 621Q360 638 349.5 648Q339 658 322 658Q289 658 261 641Q233 624 216 594Q199 564 199 525Q199 368 297 368Q324 368 340 382Q356 396 356 419Q356 439 337 451.5Q318 464 287 464Q222 464 184 415Q146 366 146 289Q146 231 173 180.5Q200 130 263.5 99Q327 68 436 68Q531 68 594 104Q657 140 688 198.5Q719 257 719 322Q719 382 692 420Q665 458 595 458Q561 458 542.5 439Q524 420 524 391Q524 372 533 357.5Q542 343 563 343Q574 343 579 348.5Q584 354 588 361Q593 369 599 377Q605 385 619 385Q642 385 652.5 373Q663 361 662 343Q661 321 644 303Q627 285 601 285Q549 285 517.5 314Q486 343 486 391Q486 428 507 458.5Q528 489 563 507.5Q598 526 641 526L728 527Q799 528 834 553.5Q869 579 869 630Q869 656 854.5 672.5Q840 689 817 689Q809 689 803.5 683.5Q798 678 798 671Q798 664 801.5 658Q805 652 813 650Q821 648 824.5 641Q828 634 828 627Q828 613 816 603Q804 593 787 593Q763 593 748 608Q733 623 733 647Q733 667 744.5 682.5Q756 698 776.5 707Q797 716 822 716Q862 716 886 686.5Q910 657 910 607Q910 562 888 528.5Q866 495 826.5 477Q787 459 732 459Q724 459 721 455.5Q718 452 722 446Q742 412 749.5 379Q757 346 757 300Q757 208 713 136.5Q669 65 591.5 25Q514 -15 413 -15Z';
const PAPER = '#f3ecdd', RED = '#7a1f1f', RULE = '#c9bda3';

// One icon on a 512 square. `fill` is how much of the square's width the ampersand takes; `weight` thickens its
// strokes, in the font's units, for the sizes where the hairlines would vanish; `round` rounds the corners, for a
// browser tab (a phone rounds its own).
export function icon({ fill, weight = 0, round = 0 }) {
  const k = (512 * fill) / 820;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${round}" fill="${PAPER}"/>${round ? `\n  <rect x="6" y="6" width="500" height="500" rx="${round - 6}" fill="none" stroke="${RULE}" stroke-width="12"/>` : ''}
  <path transform="translate(256 256) scale(${k.toFixed(4)} ${(-k).toFixed(4)}) translate(-500 -351.5)" d="${AMP}" fill="${RED}" stroke="${RED}" stroke-width="${weight}" stroke-linejoin="round"/>
</svg>
`;
}

const out = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));
const png = (svg, size, name) => sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toFile(out(name));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tab = icon({ fill: 0.74, weight: 22, round: 96 }), phone = icon({ fill: 0.6, weight: 8 });
  writeFileSync(out('favicon.svg'), tab);
  await png(tab, 32, 'favicon-32.png');
  await png(phone, 180, 'apple-touch-icon.png');
  await png(phone, 192, 'icon-192.png');
  await png(phone, 512, 'icon-512.png');
  console.log('icons written to public/');
}

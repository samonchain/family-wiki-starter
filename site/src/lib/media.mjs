// Which of a scrapbook item's files to show for it: the crop of the portrait first, then any other crop, never the
// full page scan while there is a choice, and never a crop of the caption alone. Only formats a browser can show
// are candidates: an original kept as JPEG 2000 or TIFF needs a JPEG or PNG beside it. Plain JavaScript, because
// the build script that makes the small copies (scripts/sync-media.mjs) has to make the same choice as the pages.
export function leadFile(all) {
  const files = all.filter((f) => /\.(jpe?g|png|gif|webp)$/i.test(f));
  const shown = files.filter((f) => !/-caption(-crop)?\./.test(f));
  return shown.find((f) => /crop-portrait|portrait-crop/.test(f)) ?? shown.find((f) => /-crop\./.test(f)) ?? shown.find((f) => !/-page\./.test(f)) ?? shown[0] ?? files[0] ?? null;
}

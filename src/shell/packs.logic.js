// Hides: which pack holds a file of the service worker's list, for the script that writes the packs
// (scripts/packs.mjs) and the worker that reads them (sw.js) alike: `first`, what the first screen
// needs; `shell`, the rest of what is outside the units; and one a unit, with one more for each
// other language it is written in, since a learner needs one of them.

/**
 * @param {string} path a file's path inside the app
 * @param {string} page index.html, which names every module its first screen loads (scripts/gen/preload.mjs)
 */
export function packOf(path, page) {
  // The second SQLite only opens a record an older Eruko kept (record/worker.js).
  if (/^record\/(?!sqlite-)/.test(path) || page.includes(`href="${path}"`)) return 'first'
  const [, unit, tag] = /^units\/([^/]+)\/(?:content\/(?:mathml\/)?(de|fr|it)\/)?/.exec(path) ?? []
  return unit ? (tag ? `${unit}-${tag}` : unit) : 'shell'
}

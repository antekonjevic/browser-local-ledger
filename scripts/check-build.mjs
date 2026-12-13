// Fails the build when index.html or the manifest points to a file that is not in dist/. In
// practice that means an icon missing from public/: the page would get a 404 for it on every
// visit, and the app could not be installed. Runs as part of `npm run build`.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.webmanifest'), 'utf8'));
// The manifest's scope is the site's base path, such as /browser-local-ledger/.
const base = manifest.scope;

const html = readFileSync(join(DIST, 'index.html'), 'utf8');
const fromHtml = [...html.matchAll(/(?:href|src)="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((url) => url.startsWith(base))
  .map((url) => url.slice(base.length));
// Icon paths in the manifest are relative to the manifest, which sits at the base path.
const fromManifest = manifest.icons.map((icon) => icon.src);

const missing = [...fromHtml, ...fromManifest].filter((file) => !existsSync(join(DIST, file)));
if (missing.length > 0) {
  console.error(`Missing from the build (add them to public/): ${missing.join(', ')}`);
  process.exit(1);
}
console.log(`check-build: all ${fromHtml.length + fromManifest.length} referenced files present.`);

// Builds the browser extension into extension/dist: the worker, the page chip and the popup as
// one self-contained script each (content scripts can't load modules), plus the manifest, popup
// page, styles and icons. Load extension/dist as an unpacked extension in Chrome or Edge.
// `--zip <file>` also packs it, for a download link.
import { copyFile, mkdir, rm, writeFile, readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { icons } from './ext-icons.mjs';
import { zip } from './zip.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ext = join(root, 'extension');
const out = join(ext, 'dist');

await rm(out, { recursive: true, force: true });
await mkdir(join(out, 'icons'), { recursive: true });

for (const name of ['background', 'content', 'popup']) {
  await build({
    configFile: false,
    logLevel: 'warn',
    publicDir: false,
    root,
    build: {
      outDir: out,
      emptyOutDir: false,
      minify: true,
      lib: { entry: join(ext, 'src', `${name}.ts`), formats: ['iife'], name: `fathom_${name}`, fileName: () => `${name}.js` },
    },
  });
}

for (const file of ['manifest.json', 'popup.html', 'popup.css']) await copyFile(join(ext, file), join(out, file));
for (const [size, png] of icons()) await writeFile(join(out, 'icons', `${size}.png`), png);

const zipAt = process.argv.indexOf('--zip');
if (zipAt > 0) {
  const target = resolve(root, process.argv[zipAt + 1]);
  const files = [];
  async function walk(dir, prefix) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path, `${prefix}${entry.name}/`);
      else files.push({ name: `${prefix}${entry.name}`, data: await readFile(path) });
    }
  }
  await walk(out, '');
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, zip(files));
  console.log(`Fathom extension → ${out}, packed → ${target}`);
} else {
  console.log(`Fathom extension → ${out}`);
}
